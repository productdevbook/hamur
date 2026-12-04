import { SERVED_ORIGIN, wrapperDocument } from "../document.ts"
import { IMAGE_PREFIX } from "../url.ts"
import type { RasterJob } from "./job.ts"
import { createLimit, LOAD_TIMEOUT, loadTimeoutMessage, MAX_RENDERS, withTimeout } from "./limit.ts"

/** What the rasteriser uses of a `Bun.WebView`; the DevTools events come through the plain `EventTarget` signature. */
export type View = Pick<Bun.WebView, "navigate" | "cdp" | "evaluate" | "close"> & {
  addEventListener(type: string, listener: (event: Event) => void): void
  screenshot(options: { format: "png" }): Promise<Blob>
}

export type CreateView = (options: Bun.WebView.ConstructorOptions) => View

export type Cdp = View["cdp"]

/** Answers a request the image makes to `SERVED_ORIGIN`, by its path (with `app.baseURL`); `undefined` or a failed answer fails the request. */
export type Serve = (path: string) => Promise<Response | undefined>

export interface WebViewOptions {
  max?: number
  timeout?: number
  create?: CreateView
}

export interface WebViewPool {
  render(job: RasterJob, serve: Serve): Promise<Uint8Array>
  /** Closes every view and the browser. */
  close(): void
}

/** The build error of a job without Chrome; at run time the route answers SVG instead. */
export class NoChromeError extends Error {
  constructor(cause: unknown) {
    super("og-image needs Chrome for Bun.WebView; set BUN_CHROME_PATH or ogImage.prerender: false", { cause })
    this.name = "NoChromeError"
  }
}

interface PausedRequest {
  requestId: string
  resourceType?: string
  request: { url: string; method: string }
}

const LOADED =
  "document.readyState === 'complete' || new Promise((resolve) => addEventListener('load', () => resolve(true), { once: true }))"
const FONTS = "document.fonts.ready.then(() => true)"
const IMAGES =
  "Promise.all(Array.from(document.images, (image) => image.decode().catch(() => undefined))).then(() => true)"
// a tab that is not in front gets no animation frames, so layout is forced and a task waited instead
const NEXT_FRAMES =
  "new Promise((resolve) => { void document.documentElement.getBoundingClientRect(); setTimeout(() => resolve(true), 0); })"
/** Chrome is spawned by the first command of a view; a cold start on a busy runner is not the image's load time. */
const START_TIMEOUT = 60_000
const NO_CHROME = "Failed to spawn Chrome"

/** Bun's error when no Chrome binary is found; any other error is the image's own. */
export const isChromeMissing = (error: unknown): boolean => error instanceof Error && error.message.includes(NO_CHROME)

const createWebView: CreateView = (options) => new Bun.WebView(options)

function base64(bytes: Uint8Array): string {
  let binary = ""
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return btoa(binary)
}

/**
 * The path of a URL of `SERVED_ORIGIN` below `baseURL` that is not an image of this module, else `undefined`. The tests read the
 * decoded path, so `%5Fhamur` is `_hamur`; a segment that decodes to nothing, `.`, `..` or a slash is refused.
 */
export function servedPath(href: string, baseURL: string): string | undefined {
  let url: URL
  let segments: string[]
  try {
    url = new URL(href)
    segments = url.pathname.slice(1).split("/").map(decodeURIComponent)
  } catch {
    return undefined
  }
  if (url.origin !== SERVED_ORIGIN) return undefined
  if (
    segments.some(
      (segment, index) =>
        (segment === "" && index < segments.length - 1) ||
        segment === "." ||
        segment === ".." ||
        /[\\/\0]/.test(segment),
    )
  )
    return undefined
  const decoded = `/${segments.join("/")}`
  if (!decoded.startsWith(baseURL) || decoded.startsWith(`${baseURL}${IMAGE_PREFIX}`)) return undefined
  return url.pathname
}

/** Bun's view takes one `cdp()` at a time and throws on a second, so a request answered while the document is written waits its turn. */
export function queuedCdp(view: View): Cdp {
  let tail: Promise<unknown> = Promise.resolve()
  return function send<T>(method: string, params?: Record<string, unknown>): Promise<T> {
    const sent = tail.then(() => view.cdp<T>(method, params))
    tail = sent.catch(() => undefined)
    return sent
  }
}

/**
 * The only requests an image may make are subresources of `SERVED_ORIGIN` below `baseURL`, answered by `serve`; a document (a
 * navigation or a frame), another origin, a method other than GET and an image URL of this module are failed before they leave Chrome.
 */
export async function answerRequest(send: Cdp, paused: PausedRequest, baseURL: string, serve: Serve): Promise<void> {
  const { requestId, request } = paused
  const path = servedPath(request.url, baseURL)
  if (path === undefined || request.method !== "GET" || paused.resourceType === "Document")
    return void (await send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" }))
  const response = await serve(path).catch(() => undefined)
  if (!response?.ok) return void (await send("Fetch.failRequest", { requestId, errorReason: "Failed" }))
  const body = new Uint8Array(await response.arrayBuffer())
  await send("Fetch.fulfillRequest", {
    requestId,
    responseCode: 200,
    responseHeaders: [
      { name: "content-type", value: response.headers.get("content-type") ?? "application/octet-stream" },
    ],
    body: base64(body),
  })
}

/** What a capture is waiting for, read by the timeout message: its step and the requests not answered yet, by URL. */
interface Progress {
  step: string
  unanswered: Map<string, string>
}

const waitingFor = ({ step, unanswered }: Progress): string =>
  unanswered.size === 0 ? step : `${step}; unanswered requests: ${[...unanswered.values()].join(", ")}`

/**
 * Writes the document, then waits, within the image's timeout, for its `load`, its fonts and images, and for the requests the page made
 * to be answered; after a forced layout and a task, a page with no new request is captured (a CSS background asks for its image at layout).
 */
async function capture(view: View, job: RasterJob, serve: Serve, progress: Progress): Promise<Uint8Array> {
  const send = queuedCdp(view)
  let pending = 0
  const idle: Array<() => void> = []
  const quiet = () => (pending === 0 ? Promise.resolve() : new Promise<void>((resolve) => idle.push(resolve)))
  view.addEventListener("Fetch.requestPaused", (event) => {
    const paused = (event as MessageEvent<PausedRequest>).data
    pending++
    progress.unanswered.set(paused.requestId, paused.request.url)
    void answerRequest(send, paused, job.baseURL, serve)
      .then(
        () => progress.unanswered.delete(paused.requestId),
        (error: unknown) =>
          progress.unanswered.set(
            paused.requestId,
            `${paused.request.url} (${error instanceof Error ? error.message : String(error)})`,
          ),
      )
      .finally(() => {
        pending--
        if (pending === 0) for (const resolve of idle.splice(0)) resolve()
      })
  })
  const step = <T>(name: string, work: () => Promise<T>): Promise<T> => {
    progress.step = name
    return work()
  }
  const settle = async () => {
    await step("the load event", () => view.evaluate(LOADED))
    await step("the fonts", () => view.evaluate(FONTS))
    await step("the images", () => view.evaluate(IMAGES))
  }
  progress.step = "the document to be written"
  await send("Fetch.enable", { patterns: [{ urlPattern: "*", requestStage: "Request" }] })
  // headless Chrome takes the size Bun passes as its window, whose own frame leaves the page a shorter viewport
  await send("Emulation.setDeviceMetricsOverride", {
    width: job.width,
    height: job.height,
    deviceScaleFactor: 1,
    mobile: false,
  })
  const { frameTree } = await send<{ frameTree: { frame: { id: string } } }>("Page.getFrameTree")
  const html = wrapperDocument({
    html: job.html,
    width: job.width,
    height: job.height,
    origin: SERVED_ORIGIN,
    baseURL: job.baseURL,
  })
  await send("Page.setDocumentContent", { frameId: frameTree.frame.id, html })
  await settle()
  do {
    await step("the requests", quiet)
    await step("a forced layout", () => view.evaluate(NEXT_FRAMES))
  } while (pending > 0)
  await settle()
  const blob = await step("the screenshot", () => view.screenshot({ format: "png" }))
  return new Uint8Array(await blob.arrayBuffer())
}

/** Images as tabs of one Chrome, at most `max` at once, each closed after its screenshot or its timeout. */
export function createWebViewPool({
  max = MAX_RENDERS,
  timeout = LOAD_TIMEOUT,
  create = createWebView,
}: WebViewOptions = {}): WebViewPool {
  const limit = createLimit(max)
  const open = new Set<View>()
  const renderOne = async (job: RasterJob, serve: Serve): Promise<Uint8Array> => {
    let view: View
    try {
      view = create({ backend: { type: "chrome", url: false }, width: job.width, height: job.height })
    } catch (error) {
      throw isChromeMissing(error) ? new NoChromeError(error) : error
    }
    open.add(view)
    try {
      await withTimeout(
        view.navigate("about:blank"),
        START_TIMEOUT,
        `og-image: Chrome did not start in ${START_TIMEOUT / 1000} s`,
      )
      const progress: Progress = { step: "", unanswered: new Map() }
      return await withTimeout(capture(view, job, serve, progress), timeout, () =>
        loadTimeoutMessage(job.page, job.template, timeout, waitingFor(progress)),
      )
    } catch (error) {
      throw isChromeMissing(error) ? new NoChromeError(error) : error
    } finally {
      open.delete(view)
      view.close()
    }
  }
  return {
    render: (job, serve) => limit(() => renderOne(job, serve)),
    close() {
      for (const view of open) view.close()
      open.clear()
      if (create === createWebView) Bun.WebView.closeAll()
    },
  }
}
