import type { ResolvedRoute } from "../../adapter/types.ts"
import { appGlobal, chunkPrefix } from "../../shared/app-id.ts"
import { cspNonce, linkTakesNonce, setAssetAttributes } from "../../shared/csp.ts"
import { layoutRenderKey, ROOT_RENDER_KEY } from "../../shared/render-keys.ts"
import type { TrailingSlash } from "../../shared/url.ts"
import { runtimeConfigOf, siteConfigOf } from "../app.ts"
import { chainHeads, setFilesHead, setRouteHeads } from "../client-loader.ts"
import { logClient } from "../client-log.ts"
import type { DataResult } from "../data.ts"
import type { HamurError } from "../error.ts"
import { $fetch } from "../fetch.ts"
import { syncSiteHead } from "../head-defaults.ts"
import { setHeadNoindex, type Head, type HeadEntry, type HeadInput } from "../head.ts"
import type { NavigatorOptions } from "./index.ts"
import type { PrefetchResult } from "../prefetch.ts"
import { createRouteContextValues } from "../route-context.ts"
import { resolveSearch, toResolvedRoute, type LazyRoute, type PageModule, type TableMatch } from "../routes.ts"
import type { NavigatorState } from "./state.ts"

const PREFETCHED_MARK = "data-hamur-prefetched"
/** A stylesheet is a link or an inlined `<style data-hamur-href>`; route CSS carries `data-hamur-css` on either. */
const STYLESHEETS = 'link[rel="stylesheet"], style[data-hamur-href]'
const ROUTE_SHEETS = "link[data-hamur-css], style[data-hamur-css]"
const sheetURL = (sheet: Element) => sheet.getAttribute("href") ?? sheet.getAttribute("data-hamur-href") ?? ""

/**
 * What the stylesheets, the render and island preloads, the prefetch links and the head of a navigation read of
 * `createNavigator`'s closure: `currentRoute` and `layoutRendered` on the navigator state.
 */
export interface AssetsContext {
  readonly app: NavigatorOptions["app"]
  readonly appId: string
  readonly dom: boolean
  readonly baseURL: string
  readonly trailingSlash: TrailingSlash
  readonly cssURL: NavigatorOptions["cssURL"]
  readonly subresource: NavigatorOptions["subresource"]
  readonly prefetchPreloadTags: boolean
  readonly state: NavigatorState
  noop(): void
  layoutOf(route: ResolvedRoute): string | undefined
  appPathname(url: URL): string
  appRule(path: string): { noindex?: true }
  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
}

export function createAssets(context: AssetsContext) {
  const {
    app,
    appId,
    dom,
    baseURL,
    trailingSlash,
    cssURL,
    subresource,
    prefetchPreloadTags,
    noop,
    layoutOf,
    appPathname,
    appRule,
    loadModules,
    state,
  } = context

  let errorTitle: HeadEntry | undefined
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
      void Promise.all(keys.map((key) => cssURL(key))).then((urls) => prefetchStyles(cssList(urls)), noop)
  }
  // Read on the first navigation, before it adds a link: the stylesheets of the page the document was loaded with.
  let shownCss: Set<string> | undefined
  const shown = () => (shownCss ??= new Set(Array.from(document.querySelectorAll(ROUTE_SHEETS), sheetURL)))
  let wantedCss: { id: number; urls: Set<string> } | undefined
  const cssLoads = new WeakMap<Element, Promise<void>>()

  /** Each CSS key `cssURL` answered, with its URL; a rejection is not kept, so the next navigation asks again. */
  const knownCss = new Map<string, string | undefined>()

  function cssKeys(chain: LazyRoute[], layout: string | undefined, slots: string[]): string[] {
    return [
      "root",
      ...(layout === undefined ? [] : [`layout/${layout}`]),
      ...[...chain.map((record) => record.name), ...slots].flatMap((name) => [
        `route/${name}`,
        `error/${name}`,
        `not-found/${name}`,
        `template/${name}`,
        `pending/${name}`,
      ]),
    ]
  }

  const cssList = (urls: Array<string | undefined>): string[] => [
    ...new Set(urls.filter((url): url is string => url !== undefined)),
  ]

  /** The CSS URLs of the root, the layout and each route of `chain`, each once. */
  async function targetCss(chain: LazyRoute[], layout: string | undefined, slots: string[] = []): Promise<string[]> {
    if (!cssURL) return []
    const urls = await Promise.all(
      cssKeys(chain, layout, slots).map((key) =>
        knownCss.has(key) ? knownCss.get(key) : cssURL(key).then((url) => (knownCss.set(key, url), url)),
      ),
    )
    return cssList(urls)
  }

  /** `targetCss` known now without awaiting, or `undefined` while a key is not answered yet. */
  function heldCss(chain: LazyRoute[], layout: string | undefined): string[] | undefined {
    if (!cssURL) return []
    const keys = cssKeys(chain, layout, [])
    return keys.every((key) => knownCss.has(key)) ? cssList(keys.map((key) => knownCss.get(key))) : undefined
  }

  function stylesheet(url: string): Element | undefined {
    return Array.from(document.querySelectorAll(STYLESHEETS)).find((sheet) => sheetURL(sheet) === url)
  }

  /** Links each URL of `urls` the document lacks, in cascade order, and resolves with the added links once every one loaded or failed. */
  async function addStyles(id: number, urls: string[]): Promise<Element[]> {
    if (!cssURL) return []
    shown()
    wantedCss = { id, urls: new Set([...(wantedCss?.id === id ? wantedCss.urls : []), ...urls]) }
    const added: Element[] = []
    const waits: Promise<void>[] = []
    let nonce: string | undefined
    urls.forEach((url, at) => {
      const existing = stylesheet(url)
      if (existing) {
        const wait = cssLoads.get(existing)
        if (wait) waits.push(wait)
        return
      }
      const link = document.createElement("link")
      link.rel = "stylesheet"
      link.href = url
      link.setAttribute("data-hamur-css", "")
      nonce ??= cspNonce()
      setAssetAttributes(link, { ...subresource?.(url), ...(nonce ? { nonce } : {}) })
      const wait = new Promise<void>((resolve) => {
        link.addEventListener("load", () => resolve(), { once: true })
        link.addEventListener(
          "error",
          () => {
            logClient("error", `[hamur] The stylesheet ${url} did not load.`)
            resolve()
          },
          { once: true },
        )
      })
      cssLoads.set(link, wait)
      waits.push(wait)
      const next = urls
        .slice(at + 1)
        .map(stylesheet)
        .find((element) => element !== undefined)
      const last = Array.from(document.querySelectorAll(ROUTE_SHEETS)).at(-1)
      if (next) next.before(link)
      else if (last) last.after(link)
      else document.head.append(link)
      added.push(link)
    })
    await Promise.all(waits)
    return added
  }

  const keptForNewer = (id: number, url: string) =>
    wantedCss !== undefined && wantedCss.id !== id && wantedCss.urls.has(url)

  /** A stopped navigation removes the links it added that the page on screen does not list. */
  function dropStyles(id: number, added: Element[]): void {
    for (const link of added) {
      const url = sheetURL(link)
      if (!shown().has(url) && !keptForNewer(id, url)) link.remove()
    }
  }

  /** After `update`, the page has the stylesheets a direct load of it has. */
  function settleStyles(id: number, urls: string[]): void {
    if (!cssURL) return
    const kept = (shownCss = new Set(urls))
    for (const link of document.querySelectorAll(ROUTE_SHEETS)) {
      const url = sheetURL(link)
      if (!kept.has(url) && !keptForNewer(id, url)) link.remove()
    }
  }

  /** A target the navigator loads as a document is prefetched as one document, once per URL; a link the speculation rules select never gets here (`speculated`). */
  function prefetchDocument(url: URL): PrefetchResult {
    if (!dom) return { type: "chunks" }
    const href = url.href
    if (
      Array.from(document.querySelectorAll('link[rel="prefetch"]')).some((link) => link.getAttribute("href") === href)
    )
      return { type: "chunks" }
    announcePrefetch(url)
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

  /** The `link rel="preload"` of the `head` exports of the loads a prefetch ran, added to the document as `rel="prefetch"`; the next head sync removes them. */
  async function forwardPreloads(
    url: URL,
    match: TableMatch,
    loaders: Parameters<typeof chainHeads>[0],
    data: Record<string, unknown>,
  ): Promise<void> {
    const ran = loaders.filter((record) => Object.hasOwn(data, record.name))
    if (!ran.some((record) => record.hasLoader && record.sharedLoader)) return
    const modules = await loadModules(match.chain, false)
    const route = await resolveSearch(toResolvedRoute(url, match, modules), modules)
    const heads = await chainHeads(ran, data, {
      params: route.params,
      query: route.query,
      search: route.search,
      url,
      route,
      fetch: $fetch,
      setHeaders: noop,
      runtimeConfig: runtimeConfigOf(app) as never,
      signal: new AbortController().signal,
      context: createRouteContextValues("prefetching"),
    })
    for (const link of heads.flatMap((input) => input.link ?? [])) {
      const href = link.href
      if (
        !href ||
        !String(link.rel ?? "")
          .toLowerCase()
          .split(/\s+/)
          .includes("preload")
      )
        continue
      if (
        Array.from(document.querySelectorAll('link[rel="prefetch"]')).some(
          (found) => found.getAttribute("href") === href,
        )
      )
        continue
      const el = document.createElement("link")
      el.rel = "prefetch"
      el.href = href
      if (link.as) el.as = link.as
      if (link.type) el.type = String(link.type)
      if (link.crossorigin !== undefined) el.crossOrigin = String(link.crossorigin)
      el.setAttribute(PREFETCHED_MARK, "")
      const nonce = linkTakesNonce(el.rel, el.as) ? cspNonce() : undefined
      if (nonce) el.nonce = nonce
      document.head.append(el)
    }
  }

  /** The load heads and the site defaults of the page at `url`; true when the document needs `apply()`. */
  function syncHead(url: URL, loadHeads: HeadInput[], error = false, files?: HeadInput): boolean {
    if (prefetchPreloadTags)
      for (const hint of Array.from(document.querySelectorAll(`link[${PREFETCHED_MARK}]`))) hint.remove()
    const routed = setRouteHeads(app.head as Partial<Head> | undefined, loadHeads)
    const filed = setFilesHead(app.head as Partial<Head> | undefined, files)
    const site =
      !!app.head &&
      !!app.config &&
      syncSiteHead(app.head as Partial<Head>, siteConfigOf(app), {
        baseURL,
        trailingSlash,
        pathname: url.pathname,
        search: url.search,
        error,
      })
    const noindexed = setHeadNoindex(app.head as Partial<Head> | undefined, appRule(appPathname(url)).noindex === true)
    return routed || filed || site || noindexed
  }

  /** The title the server gives an error page, at the bottom of the stack so the app's head and the error page's own `useHead` win. */
  function pushErrorTitle(error: HamurError): void {
    errorTitle?.dispose()
    errorTitle = (app.head as Partial<Head> | undefined)?.push?.(
      { title: `${error.status} ${error.message}` },
      { layer: "base" },
    )
  }

  function dropErrorTitle(): void {
    if (!errorTitle) return
    errorTitle.dispose()
    errorTitle = undefined
    ;(app.head as Partial<Head> | undefined)?.apply?.()
  }

  return {
    preloadRender,
    preloadIslands,
    targetCss,
    heldCss,
    stylesheet,
    addStyles,
    dropStyles,
    settleStyles,
    prefetchDocument,
    announcePrefetch,
    prefetchStyles,
    forwardPreloads,
    syncHead,
    pushErrorTitle,
    dropErrorTitle,
  }
}
