import type { ResolvedRoute } from "../../adapter/types.ts"
import { layoutRenderKey, ROOT_RENDER_KEY } from "../../shared/render-keys.ts"
import type { DataResult } from "../data.ts"
import type { PrefetchResult } from "../prefetch.ts"
import type { LazyRoute } from "../routes.ts"
import type { BaseFunctions } from "./host.ts"
import type { NavigatorState } from "./state.ts"
import type { NavigatorOptions } from "./types.ts"

/** What the render and island preloads and the prefetch links of a navigation or a page prefetch read of `createNavigator`'s closure. */
export interface PreloadsContext extends Pick<
  BaseFunctions,
  "logClient" | "appGlobal" | "chunkPrefix" | "cspNonce" | "linkTakesNonce"
> {
  readonly app: NavigatorOptions["app"]
  readonly appId: string
  readonly dom: boolean
  readonly cssURL: NavigatorOptions["cssURL"]
  readonly subresource: NavigatorOptions["subresource"]
  readonly state: NavigatorState
  noop(): void
  layoutOf(route: ResolvedRoute): string | undefined
  appPathname(url: URL): string
  stylesheet(url: string): Element | undefined
}

export function createPreloads(context: PreloadsContext) {
  const {
    app,
    appId,
    dom,
    cssURL,
    subresource,
    noop,
    layoutOf,
    appPathname,
    stylesheet,
    logClient,
    appGlobal,
    chunkPrefix,
    cspNonce,
    linkTakesNonce,
    state,
  } = context

  /**
   * Preloads the render imports of the routes `chain` names and the app root, and of `layout` when the page on screen shows another.
   * Until a navigation has rendered, the layout on screen of a resumed page never ran in the browser, so it is preloaded too.
   */
  function preloadRender(chain: LazyRoute[] | undefined, layout?: string): void {
    const render = (globalThis as unknown as Record<string, ((names: string[]) => void) | undefined>)[
      appGlobal("_render", appId)
    ]
    if (!render) return
    const shown = state.currentRoute && layoutOf(state.currentRoute)
    if (chain)
      render([
        ...chain.map((record) => record.name),
        ROOT_RENDER_KEY,
        ...(!state.layoutRendered && shown !== undefined ? [layoutRenderKey(shown)] : []),
      ])
    if (layout !== undefined && (!state.layoutRendered || layout !== shown)) render([layoutRenderKey(layout)])
  }

  /** Preloads the chunks of the islands a payload file names, each with its static closure, and prefetches their stylesheets; `__<appId>_preload` links each chunk once per document. */
  function preloadIslands(result: DataResult): void {
    if (result.type !== "data" || !result.islandKeys) return
    const preload = (
      globalThis as unknown as Record<string, ((specifier: string, withRoot?: boolean) => void) | undefined>
    )[appGlobal("_preload", appId)]
    if (!preload) return
    const keys = [...new Set(result.islandKeys)]
    for (const key of keys) preload(`${chunkPrefix(appId)}${key}`, true)
    if (cssURL && keys.length)
      void Promise.all(keys.map((key) => cssURL(key))).then(
        (urls) => prefetchStyles([...new Set(urls.filter((url): url is string => url !== undefined))]),
        noop,
      )
  }

  /** Loads the component files a payload file names and links their stylesheets, so the page shows its documents whole; nothing while no module made their list. The wait ends with `signal`, the files go on loading. */
  async function loadDocuments(
    { documentComponents }: DataResult & { type: "data" },
    signal: AbortSignal,
  ): Promise<void> {
    if (!documentComponents) return
    const documents = (
      globalThis as unknown as Record<
        string,
        { load?: (names: string[], optional: boolean, link: boolean) => Promise<void> | undefined } | undefined
      >
    )[appGlobal("_documents", appId)]
    const loading = documents?.load?.(documentComponents, false, true)
    if (!loading) return
    await new Promise<void>((resolve) => {
      const done = () => {
        signal.removeEventListener("abort", done)
        resolve()
      }
      signal.addEventListener("abort", done, { once: true })
      if (signal.aborted) done()
      loading.then(done, done)
    })
  }

  /** A target the navigator loads as a document is prefetched as one document, once per URL; a link the speculation rules select never gets here (`speculated`). */
  function prefetchDocument(url: URL, announced = false): PrefetchResult {
    if (!dom) return { type: "chunks" }
    const href = url.href
    if (
      Array.from(document.querySelectorAll('link[rel="prefetch"]')).some((link) => link.getAttribute("href") === href)
    )
      return { type: "chunks" }
    if (!announced) announcePrefetch(url)
    const link = document.createElement("link")
    link.rel = "prefetch"
    link.as = "document"
    link.href = href
    document.head.append(link)
    return { type: "chunks" }
  }

  function announcePrefetch(url: URL): void {
    void app.hooks
      ?.callHook("link:prefetch", `${appPathname(url)}${url.search}`)
      .catch((error) => logClient("error", error))
  }

  function prefetchStyles(urls: string[]): void {
    for (const url of urls) {
      if (
        stylesheet(url) ||
        Array.from(document.querySelectorAll('link[rel="prefetch"]')).some((link) => link.getAttribute("href") === url)
      )
        continue
      const link = document.createElement("link")
      link.rel = "prefetch"
      link.as = "style"
      link.href = url
      const nonce = linkTakesNonce(link.rel, link.as) ? cspNonce() : undefined
      if (nonce) link.nonce = nonce
      // The stylesheet link that follows carries crossorigin; a prefetch without it is another request mode and is fetched again.
      const crossOrigin = subresource?.(url).crossOrigin
      if (crossOrigin) link.setAttribute("crossorigin", crossOrigin)
      document.head.append(link)
    }
  }

  return {
    preloadRender,
    preloadIslands,
    loadDocuments,
    prefetchDocument,
    announcePrefetch,
    prefetchStyles,
  }
}
