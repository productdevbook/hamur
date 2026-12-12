import { isDev } from "@qwik.dev/core/build"
import { routeStateOf, setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import { setClientContext } from "./client-context.ts"
import { seedHead } from "./head-entries.ts"
import {
  NAVIGATION_EVENT,
  type NavigationDetail,
  START_EVENT,
  type StartDetail,
  UPDATE_EVENT,
  type UpdateDetail,
  inRoot,
  navigationOf,
} from "./store.ts"
import { connectWidgets, watchWidgets } from "./widgets.ts"

let unsubscribe: (() => void) | undefined

function follow(ctx: ClientContext): void {
  setClientContext(ctx)
  unsubscribe?.()
  unsubscribe = ctx.navigator.subscribe(() => {
    const detail: NavigationDetail = { root: ctx.root, navigation: navigationOf(ctx.navigator.get()) }
    document.dispatchEvent(new CustomEvent(NAVIGATION_EVENT, { detail }))
  })
}

/**
 * The server's document resumes through qwikloader on its first event: nothing hydrates, the client keeps the context, the head
 * takes the server's `useHead` entries, and `hamur-start` tells the resumed components that follow the app. Under `hamur dev`
 * the root's module loads too, so its listeners' segments are registered before an event asks for them.
 */
export async function hydrate(ctx: ClientContext): Promise<void> {
  await setAdapterInstance(ctx.app, null)
  // Records the page load's render mode, which later navigations keep; a resumed page renders nothing that would.
  routeStateOf({ payload: ctx.payload, app: ctx.app })
  follow(ctx)
  seedHead(ctx.root, ctx.head)
  connectWidgets(ctx, true)
  watchWidgets(ctx)
  if (isDev) void import("./app.tsx")
  else preloadUpdateHandler(ctx.root)
  const detail: StartDetail = { root: ctx.root }
  document.dispatchEvent(new CustomEvent(START_EVENT, { detail }))
}

/** A route rendered in the browser only: Qwik renders every component of it into the root, and qwikloader, which the server did not send, dispatches its events. */
export async function mount(ctx: ClientContext): Promise<void> {
  await setAdapterInstance(ctx.app, null)
  const [{ jsx, render }, { HamurQwikApp }] = await Promise.all([
    import("@qwik.dev/core"),
    import("./app.tsx"),
    import("@qwik.dev/core/qwikloader.js"),
  ])
  follow(ctx)
  ctx.setRootHTML("")
  await render(ctx.root, jsx(HamurQwikApp, {}), { serverData: { hamur: ctx } })
  connectWidgets(ctx)
  watchWidgets(ctx)
}

/** What qwikloader puts in the `qerror` event on `document` when a handler's chunk cannot be imported (`importError` is then set) or the handler throws. */
interface LoaderError {
  importError?: "async" | "sync" | "no-symbol"
  error: unknown
  element?: Element
}

/** The attribute qwikloader finds the root's `hamur-update` handler by. */
const UPDATE_ATTRIBUTE = `q-d:${UPDATE_EVENT.replace(/-/g, "--")}`

/**
 * The URLs qwikloader imports for the root's `hamur-update` handler: each QRL of the attribute is `chunk#symbol#captures#chunks`, the
 * chunks resolved against the `q:base` of the element's container.
 */
export function updateHandlerChunks(root: ParentNode, baseURI: string): string[] {
  const urls = new Set<string>()
  for (const element of Array.from(root.querySelectorAll(`[${UPDATE_ATTRIBUTE.replace(":", "\\:")}]`))) {
    const container = element.closest("[q\\:container]:not([q\\:container=html]):not([q\\:container=text])")
    const base = new URL(container?.getAttribute("q:base") ?? "", baseURI)
    for (const qrl of element.getAttribute(UPDATE_ATTRIBUTE)!.split("|")) {
      const [chunk, , , more] = qrl.split("#")
      for (const file of [chunk, ...(more ? more.split(",") : [])]) if (file) urls.add(new URL(file, base).href)
    }
  }
  return [...urls]
}

/** The `integrity` of each URL the document's import maps list. */
function mappedIntegrity(doc: Document): Record<string, string> {
  const integrity: Record<string, string> = {}
  for (const map of Array.from(doc.querySelectorAll('script[type="importmap"]'))) {
    try {
      const listed = (JSON.parse(map.textContent ?? "{}") as { integrity?: Record<string, string> }).integrity
      for (const url in listed) integrity[new URL(url, doc.baseURI).href] ??= listed[url]!
    } catch {}
  }
  return integrity
}

/**
 * Every navigation waits for the root's `hamur-update` handler, which qwikloader would import only once the page's data is in: its
 * chunks are linked at the start instead, with the `crossorigin` of the document's `modulepreload` links, the import map's `integrity`
 * and the `csp-nonce` meta's nonce.
 */
export function preloadUpdateHandler(root: ParentNode, doc: Document = document): void {
  const links = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]'))
  const linked = new Set(links.map((link) => link.href))
  const crossOrigin = links.find((link) => link.hasAttribute("crossorigin"))?.getAttribute("crossorigin")
  const integrity = mappedIntegrity(doc)
  const nonce = doc.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.nonce
  for (const url of updateHandlerChunks(root, doc.baseURI)) {
    if (linked.has(url)) continue
    const link = doc.createElement("link")
    link.rel = "modulepreload"
    link.href = url
    if (crossOrigin != null) link.setAttribute("crossorigin", crossOrigin)
    if (integrity[url]) link.integrity = integrity[url]
    if (nonce) link.nonce = nonce
    doc.head.append(link)
  }
}

/**
 * Hands the new tree, route and data to the root's `hamur-update` listener, which qwikloader resumes if needed; resolves once Qwik
 * rendered them. When qwikloader cannot load the listener's chunk (a page of an earlier deploy), the listener never runs: the update
 * rejects with the loader's error, so the navigator's reload path runs.
 */
export function update(ctx: ClientContext): Promise<void> {
  setClientContext(ctx)
  return new Promise((resolve, reject) => {
    const settle = (error?: unknown) => {
      document.removeEventListener("qerror", failed)
      if (error !== undefined) return reject(error)
      connectWidgets(ctx)
      resolve()
    }
    function failed(event: Event): void {
      const { importError, error, element } = (event as CustomEvent<LoaderError>).detail ?? {}
      if (importError !== undefined && element?.hasAttribute(UPDATE_ATTRIBUTE) && inRoot(ctx.root, element))
        settle(
          error ??
            new Error(`@hamur/adapter-qwik: qwikloader could not load the page's update handler (${importError})`),
        )
    }
    document.addEventListener("qerror", failed)
    const detail: UpdateDetail = { ctx, done: settle }
    document.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail }))
  })
}
