import { expect, test } from "bun:test"
import type { RasterJob } from "./job.ts"
import {
  answerRequest,
  createWebViewPool,
  NoChromeError,
  queuedCdp,
  servedPath,
  type Serve,
  type View,
} from "./webview.ts"

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const JOB: RasterJob = { html: "<h1>A</h1>", width: 1200, height: 630, baseURL: "/", page: "/blog/a", template: "Post" }

/** Holds Bun's one `cdp()` slot for a task and throws on a second call, as `Bun.WebView` does. */
class FakeView implements View {
  calls: Array<[string, unknown?]> = []
  closed = false
  busy = false
  listeners = new Map<string, (event: Event) => void>()
  constructor(
    readonly options: Bun.WebView.ConstructorOptions,
    readonly settle: (script: string) => Promise<unknown> = async () => true,
    readonly onDocument: (view: FakeView) => void = () => {},
  ) {}
  async navigate(url: string): Promise<void> {
    this.calls.push(["navigate", url])
  }
  addEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.set(type, listener)
  }
  async cdp<T>(method: string, params?: Record<string, unknown>): Promise<T> {
    if (this.busy) throw new Error("a cdp() is already pending")
    this.busy = true
    this.calls.push([method, params])
    if (method === "Page.setDocumentContent") this.onDocument(this)
    await Bun.sleep(1)
    this.busy = false
    return (method === "Page.getFrameTree" ? { frameTree: { frame: { id: "main" } } } : {}) as T
  }
  async evaluate<T>(script: string): Promise<T> {
    this.calls.push(["evaluate", script])
    return (await this.settle(script)) as T
  }
  async screenshot(options: { format: "png" }): Promise<Blob> {
    this.calls.push(["screenshot", options])
    return new Blob([PNG])
  }
  close(): void {
    this.closed = true
  }
}

const noServe: Serve = async () => undefined

/** Far above the few milliseconds the fake view needs to reach the step a test hangs it on, so a stalled runner still names that step. */
const HANG_TIMEOUT = 500

test("an image opens a tab of a fresh headless Chrome at its size, writes the wrapper document with network interception on, waits for fonts and images, and closes the tab", async () => {
  const views: FakeView[] = []
  const pool = createWebViewPool({ create: (options) => (views.push(new FakeView(options)), views.at(-1)!) })
  expect(await pool.render(JOB, noServe)).toEqual(PNG)
  const [view] = views
  expect(view!.options).toEqual({ backend: { type: "chrome", url: false }, width: 1200, height: 630 })
  expect(view!.calls.map(([name]) => name)).toEqual([
    "navigate",
    "Fetch.enable",
    "Emulation.setDeviceMetricsOverride",
    "Page.getFrameTree",
    "Page.setDocumentContent",
    ...Array(7).fill("evaluate"),
    "screenshot",
  ])
  expect(view!.calls[0]).toEqual(["navigate", "about:blank"])
  expect(view!.calls[1]).toEqual(["Fetch.enable", { patterns: [{ urlPattern: "*", requestStage: "Request" }] }])
  expect(view!.calls[2]).toEqual([
    "Emulation.setDeviceMetricsOverride",
    { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false },
  ])
  const { frameId, html } = view!.calls[4]![1] as { frameId: string; html: string }
  expect(frameId).toBe("main")
  expect(html).toContain(
    `content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; img-src data: https://og.hamur.invalid; font-src data:"`,
  )
  expect(html).toContain('<base href="https://og.hamur.invalid/">')
  expect(html).toContain("<body><h1>A</h1></body>")
  expect(view!.calls[5]![1]).toContain("document.readyState === 'complete'")
  expect(view!.calls[5]![1]).toContain("addEventListener('load'")
  expect(view!.calls[6]![1]).toContain("document.fonts.ready")
  expect(view!.calls[7]![1]).toContain("image.decode()")
  expect(view!.calls[8]![1]).toContain("getBoundingClientRect")
  expect(view!.calls[12]).toEqual(["screenshot", { format: "png" }])
  expect([...view!.listeners.keys()]).toEqual(["Fetch.requestPaused"])
  expect(view!.closed).toBe(true)
})

test("Bun's missing-Chrome error, at the view or at its first step, fails with the Chrome message, the error of the build without Chrome", async () => {
  const missing = new Error("Failed to spawn Chrome (set BUN_CHROME_PATH, backend.path, or install Chrome/Chromium)")
  const atCreate = createWebViewPool({
    create: () => {
      throw missing
    },
  })
  const atNavigate = createWebViewPool({
    create: (options) => Object.assign(new FakeView(options), { navigate: async () => Promise.reject(missing) }),
  })
  for (const pool of [atCreate, atNavigate]) {
    const error = await pool.render(JOB, noServe).catch((error: unknown) => error)
    expect(error).toBeInstanceOf(NoChromeError)
    expect((error as Error).message).toBe(
      "og-image needs Chrome for Bun.WebView; set BUN_CHROME_PATH or ogImage.prerender: false",
    )
    expect((error as Error).cause).toBe(missing)
  }
})

test("any other error making a view is rethrown as it is, not taken for a missing Chrome", async () => {
  const other = new Error("Too many open files")
  const pool = createWebViewPool({
    create: () => {
      throw other
    },
  })
  expect(await pool.render(JOB, noServe).catch((error: unknown) => error)).toBe(other)
})

test("the screenshot waits for every request the page made to be answered, also one asked at layout", async () => {
  const order: string[] = []
  let release!: () => void
  const slow = new Promise<void>((resolve) => (release = resolve))
  const serve: Serve = async (path) => {
    order.push(`serve ${path}`)
    if (path === "/bg.png") await slow
    order.push(`served ${path}`)
    return new Response(new Uint8Array([1]))
  }
  const pause = (view: FakeView, url: string, requestId: string) =>
    view.listeners.get("Fetch.requestPaused")!(
      new MessageEvent("Fetch.requestPaused", {
        data: { requestId, resourceType: "Image", request: { url, method: "GET" } },
      }),
    )
  const views: FakeView[] = []
  let layouts = 0
  const pool = createWebViewPool({
    create: (options) => {
      const view = new FakeView(
        options,
        async (script) => {
          if (script.includes("getBoundingClientRect") && ++layouts === 1) {
            pause(view, "https://og.hamur.invalid/bg.png", "r2")
            setTimeout(release, 10)
          }
          return true
        },
        (opened) => pause(opened, "https://og.hamur.invalid/logo.png", "r1"),
      )
      views.push(view)
      return view
    },
  })
  await pool.render(JOB, serve)
  const calls = views[0]!.calls
  const shot = calls.findIndex(([name]) => name === "screenshot")
  const fulfilled = calls.flatMap(([name, params], index) =>
    name === "Fetch.fulfillRequest" ? [{ index, id: (params as { requestId: string }).requestId }] : [],
  )
  expect(fulfilled.map(({ id }) => id).sort()).toEqual(["r1", "r2"])
  for (const { index } of fulfilled) expect(index).toBeLessThan(shot)
  expect(order).toEqual(["serve /logo.png", "served /logo.png", "serve /bg.png", "served /bg.png"])
})

test("requests paused at once, and one paused while the document is written, are each answered in turn on the one cdp() of the view", async () => {
  const pause = (view: FakeView, requestId: string) =>
    view.listeners.get("Fetch.requestPaused")!(
      new MessageEvent("Fetch.requestPaused", {
        data: {
          requestId,
          resourceType: "Image",
          request: { url: `https://og.hamur.invalid/${requestId}.png`, method: "GET" },
        },
      }),
    )
  const views: FakeView[] = []
  const pool = createWebViewPool({
    create: (options) => {
      const view = new FakeView(
        options,
        async () => true,
        (opened) => ["r1", "r2", "r3"].forEach((id) => pause(opened, id)),
      )
      views.push(view)
      return view
    },
  })
  await pool.render(JOB, async () => new Response(new Uint8Array([1])))
  const fulfilled = views[0]!.calls.flatMap(([name, params]) =>
    name === "Fetch.fulfillRequest" ? [(params as { requestId: string }).requestId] : [],
  )
  expect(fulfilled.sort()).toEqual(["r1", "r2", "r3"])
})

test("queued cdp() calls run one after another in call order, and a failed one does not stop the next", async () => {
  const view = new FakeView({})
  const send = queuedCdp(view)
  const failing = Object.assign(new FakeView({}), { cdp: async () => Promise.reject(new Error("gone")) })
  const sendFailing = queuedCdp(failing)
  const results = await Promise.allSettled([send("A.one"), send("A.two"), send("A.three")])
  expect(results.map(({ status }) => status)).toEqual(["fulfilled", "fulfilled", "fulfilled"])
  expect(view.calls.map(([name]) => name)).toEqual(["A.one", "A.two", "A.three"])
  await expect(sendFailing("B.one")).rejects.toThrow("gone")
  failing.cdp = async () => ({}) as never
  expect(await sendFailing("B.two")).toEqual({})
})

test("an image that does not settle in time names the step it waited on and the requests not answered, by URL", async () => {
  const never = () => new Promise<never>(() => {})
  const hanging = (on: string, onDocument?: (view: FakeView) => void) =>
    createWebViewPool({
      timeout: HANG_TIMEOUT,
      create: (options) => new FakeView(options, async (script) => (script.includes(on) ? never() : true), onDocument),
    })
  const pause = (view: FakeView) =>
    view.listeners.get("Fetch.requestPaused")!(
      new MessageEvent("Fetch.requestPaused", {
        data: {
          requestId: "r1",
          resourceType: "Image",
          request: { url: "https://og.hamur.invalid/logo.svg", method: "GET" },
        },
      }),
    )
  const message = (pool: ReturnType<typeof createWebViewPool>, serve: Serve = noServe) =>
    pool.render(JOB, serve).catch((error: Error) => error.message)
  const base = `og-image: /blog/a: template "Post" did not finish loading in ${HANG_TIMEOUT / 1000} s`
  expect(await message(hanging("addEventListener('load'", pause), never)).toBe(
    `${base} (waiting for the load event; unanswered requests: https://og.hamur.invalid/logo.svg)`,
  )
  expect(await message(hanging("document.fonts.ready"))).toBe(`${base} (waiting for the fonts)`)
  expect(await message(hanging("image.decode()"))).toBe(`${base} (waiting for the images)`)
  const refused = createWebViewPool({
    timeout: HANG_TIMEOUT,
    create: (options) => {
      const view = new FakeView(
        options,
        async (script) => (script.includes("addEventListener('load'") ? never() : true),
        pause,
      )
      const cdp = view.cdp.bind(view)
      view.cdp = async <T>(method: string, params?: Record<string, unknown>) =>
        method === "Fetch.fulfillRequest"
          ? Promise.reject(new Error("a cdp() is already pending"))
          : cdp<T>(method, params)
      return view
    },
  })
  expect(await message(refused, async () => new Response("x"))).toBe(
    `${base} (waiting for the load event; unanswered requests: https://og.hamur.invalid/logo.svg (a cdp() is already pending))`,
  )
})

test("the served-path test reads the decoded path: an encoded image URL of the module, a dot segment or an encoded slash is refused", () => {
  expect(servedPath("https://og.hamur.invalid/docs/img/logo%20%C3%A9.png", "/docs/")).toBe(
    "/docs/img/logo%20%C3%A9.png",
  )
  for (const href of [
    "https://og.hamur.invalid/docs/%5Fhamur/og/a.0123abcd.png",
    "https://og.hamur.invalid/docs/%5f%68amur/og/a.0123abcd.png",
    "https://og.hamur.invalid/%64ocs/_hamur/og/a.0123abcd.png",
    "https://og.hamur.invalid/docs/img/%2E%2E/%2E%2E/secret",
    "https://og.hamur.invalid/docs/a%2Fb.png",
    "https://og.hamur.invalid/docs/a%5Cb.png",
    "https://og.hamur.invalid/docs//a.png",
    "https://og.hamur.invalid/docs/%E0%A4%A",
    "https://og.hamur.invalid/other/a.png",
  ]) {
    expect(servedPath(href, "/docs/")).toBeUndefined()
  }
})

test("at most four images render at once; the others wait for a tab to close", async () => {
  let open = 0
  let peak = 0
  const pool = createWebViewPool({
    create: (options) =>
      new FakeView(options, async () => {
        peak = Math.max(peak, ++open)
        await Bun.sleep(5)
        open--
        return true
      }),
  })
  const images = await Promise.all(Array.from({ length: 10 }, () => pool.render(JOB, noServe)))
  expect(images).toHaveLength(10)
  expect(peak).toBe(4)
})

test("close closes the tabs still open", async () => {
  const views: FakeView[] = []
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const pool = createWebViewPool({
    create: (options) => (views.push(new FakeView(options, () => gate)), views.at(-1)!),
  })
  const pending = pool.render(JOB, noServe)
  await Bun.sleep(1)
  pool.close()
  expect(views[0]!.closed).toBe(true)
  release()
  await pending
})

const paused = (url: string, method = "GET", resourceType = "Image") => ({
  requestId: "r1",
  resourceType,
  request: { url, method },
})

async function answered(request: ReturnType<typeof paused>, serve: Serve, baseURL = "/") {
  const view = new FakeView({})
  await answerRequest(queuedCdp(view), request, baseURL, serve)
  return view.calls
}

test("a subresource of the served origin below baseURL is answered from the public files", async () => {
  const asked: string[] = []
  const serve: Serve = async (path) => (
    asked.push(path),
    new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "image/png" } })
  )
  expect(await answered(paused("https://og.hamur.invalid/docs/logo.png"), serve, "/docs/")).toEqual([
    [
      "Fetch.fulfillRequest",
      {
        requestId: "r1",
        responseCode: 200,
        responseHeaders: [{ name: "content-type", value: "image/png" }],
        body: "AQID",
      },
    ],
  ])
  expect(asked).toEqual(["/docs/logo.png"])
})

test("every other request is failed before it leaves Chrome: another origin, a document, a method other than GET, a path outside baseURL, an image URL of the module", async () => {
  const asked: string[] = []
  const serve: Serve = async (path) => (asked.push(path), new Response("x"))
  const blocked = [
    paused("https://example.com/logo.png"),
    paused("http://og.hamur.invalid/logo.png"),
    paused("http://169.254.169.254/latest/meta-data/"),
    paused("https://og.hamur.invalid/page.html", "GET", "Document"),
    paused("https://og.hamur.invalid/logo.png", "POST"),
    paused("https://og.hamur.invalid/other/logo.png"),
    paused("https://og.hamur.invalid/docs/_hamur/og/a.0123abcd.png"),
    paused("not a url"),
  ]
  for (const request of blocked)
    expect(await answered(request, serve, "/docs/")).toEqual([
      ["Fetch.failRequest", { requestId: "r1", errorReason: "BlockedByClient" }],
    ])
  expect(asked).toEqual([])
})

test("a served path with no file, or a failed answer, fails the request", async () => {
  for (const serve of [
    noServe,
    async () => new Response("no", { status: 404 }),
    async () => Promise.reject(new Error("io")),
  ] as Serve[]) {
    expect(await answered(paused("https://og.hamur.invalid/missing.png"), serve)).toEqual([
      ["Fetch.failRequest", { requestId: "r1", errorReason: "Failed" }],
    ])
  }
})
