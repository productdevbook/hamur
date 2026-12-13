import type { ResolvedRoute } from "../../adapter/types.ts"
import { appGlobal, nearestRoot, nodePath } from "../../shared/app-id.ts"
import { loadChunk } from "../chunk.ts"
import { localRoutes } from "../client-loader.ts"
import { hasRedirectRule, type ClientPaths } from "../client-paths.ts"
import { hasLoaders, isPrerenderedData, type DataResult } from "../data.ts"
import { toPageError } from "../error.ts"
import { linkOption } from "../link.ts"
import { withBase } from "../location.ts"
import { rewriteQuery } from "../../shared/rewrite-query.ts"
import { rewriteTarget, stripBase } from "../../shared/url.ts"
import type { createAssets } from "./assets.ts"
import type { NavigatorHost } from "./host.ts"
import type { NavigateState } from "./navigate-state.ts"
import type { NavigatorState } from "./state.ts"
import type { NavigatorOptions } from "./types.ts"
import {
  canAutoPrefetch,
  createPrefetchQueue,
  prefetchDelayOf,
  prefetchMode,
  VISIBLE_DATA_LIMIT,
  type DataCache,
  type HeldPayloads,
  type PrefetchOptions,
  type PrefetchResult,
} from "../prefetch.ts"
import { createRouteContextValues } from "../route-context.ts"
import {
  layoutName,
  resolveSearch,
  toResolvedRoute,
  type LayoutMap,
  type LazyRoute,
  type PageModule,
  type TableMatch,
} from "../routes.ts"

/** What link prefetch reads of `createNavigator`'s closure: `destroyed` on the navigator state. */
export interface PrefetchState {
  readonly dom: boolean
  readonly hashed: boolean
  readonly baseURL: string
  readonly root: Element
  readonly roots: WeakSet<object> | undefined
  readonly appId: string
  readonly dataPrefetch: boolean
  readonly cleanups: Array<() => void>
  readonly state: NavigatorState
  prefetch(to: string, options?: PrefetchOptions, asDocument?: boolean, visible?: boolean): Promise<PrefetchResult>
  listen<K extends keyof DocumentEventMap>(type: K, handler: (event: DocumentEventMap[K]) => void): void
  anchorOf(event: Event): HTMLAnchorElement | undefined
  speculated(anchor: Element): boolean
}

export function createPrefetch(context: PrefetchState) {
  const {
    dom,
    hashed,
    baseURL,
    root,
    roots,
    appId,
    dataPrefetch,
    cleanups,
    prefetch,
    listen,
    anchorOf,
    speculated,
    state,
  } = context
  /** The target of an anchor's `href`; under the hash history `#/about` is the app path `/about`. */
  const anchorTarget = (href: string) => (hashed && href.startsWith("#/") ? withBase(href.slice(1), baseURL) : href)
  const prefetchedMarks = new WeakMap<Element, { href: string; classes: string[] }>()
  let hrefWatch: MutationObserver | undefined
  function unmarkPrefetched(anchor: Element): void {
    const mark = prefetchedMarks.get(anchor)
    if (!mark) return
    prefetchedMarks.delete(anchor)
    anchor.classList.remove(...mark.classes)
  }
  /** Prefetches an anchor's target and adds its `data-hamur-prefetched-class` classes once it loaded, for as long as its `href` stays the same. */
  async function prefetchAnchor(
    anchor: Element,
    href: string,
    options: PrefetchOptions,
    visible = false,
  ): Promise<void> {
    const result = await prefetch(anchorTarget(href), options, anchor.hasAttribute("data-hamur-reload"), visible)
    const wanted = anchor.getAttribute("data-hamur-prefetched-class")?.split(/\s+/).filter(Boolean)
    if (
      !wanted?.length ||
      (result.type !== "loaded" && result.type !== "chunks") ||
      anchor.getAttribute("href") !== href
    )
      return
    const added = wanted.filter((token) => !anchor.classList.contains(token))
    anchor.classList.add(...added)
    prefetchedMarks.set(anchor, { href, classes: [...(prefetchedMarks.get(anchor)?.classes ?? []), ...added] })
    if (hrefWatch || !dom || typeof MutationObserver === "undefined" || !document.body) return
    hrefWatch = new MutationObserver((records) => {
      for (const { target } of records) {
        const mark = prefetchedMarks.get(target as Element)
        if (mark && (target as Element).getAttribute("href") !== mark.href) unmarkPrefetched(target as Element)
      }
    })
    hrefWatch.observe(document.body, { attributes: true, attributeFilter: ["href"], subtree: true })
    cleanups.push(() => hrefWatch?.disconnect())
  }
  let visibleStarted: (anchor: Element) => void = () => {}
  const visibleQueue = createPrefetchQueue<Element>(async (anchor) => {
    visibleStarted(anchor)
    const href = anchor.getAttribute("href")
    if (href) await prefetchAnchor(anchor, href, { data: false }, true)
  })
  const chunkGraphPrefetch = () =>
    (globalThis as unknown as Record<string, (() => void) | undefined>)[appGlobal("_prefetch", appId)]
  let chunkScan = false
  const chunkQueue = createPrefetchQueue<true>(async () => {
    chunkScan = false
    chunkGraphPrefetch()?.()
  })
  /** Once the page on screen has mounted or navigated, adds the `prefetch` links of the dynamic imports of its chunks at idle time. */
  function prefetchChunkGraph(): void {
    if (!dom || chunkScan || state.destroyed || !chunkGraphPrefetch() || !autoPrefetch()) return
    chunkScan = true
    chunkQueue.add(true)
  }
  const hoverTimers = new Map<Element, ReturnType<typeof setTimeout>>()
  function clearHoverTimers(): void {
    for (const timer of hoverTimers.values()) clearTimeout(timer)
    hoverTimers.clear()
  }
  let observeAgain: (anchors: Element[]) => void = () => {}
  const autoPrefetch = () =>
    canAutoPrefetch(
      (globalThis.navigator as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined)?.connection,
    )

  /** Starts hover, focus, tap, visible and render prefetch of the app's links. */
  function watchLinks(): void {
    let pressed: Element | undefined
    let hoverPrefetched: Element | undefined
    const onHover = (event: Event) => {
      const anchor = anchorOf(event)
      const href = anchor?.getAttribute("href")
      const mode = anchor && linkOption(anchor, "data-hamur-prefetch")
      if (
        !href ||
        mode == null ||
        !prefetchMode(mode).hover ||
        hoverTimers.has(anchor!) ||
        speculated(anchor!) ||
        !autoPrefetch()
      )
        return
      const delay = prefetchDelayOf(linkOption(anchor!, "data-hamur-prefetch-delay"))
      if (!delay) {
        hoverPrefetched = anchor!
        return void prefetchAnchor(anchor!, href, { data: dataPrefetch })
      }
      hoverTimers.set(
        anchor!,
        setTimeout(() => {
          hoverTimers.delete(anchor!)
          if (!anchor!.isConnected || anchor!.getAttribute("href") !== href) return
          hoverPrefetched = anchor!
          void prefetchAnchor(anchor!, href, { data: dataPrefetch })
        }, delay),
      )
    }
    const onLeave = (event: Event) => {
      const anchor = anchorOf(event)
      const timer = anchor && hoverTimers.get(anchor)
      if (timer === undefined) return
      const next = (event as MouseEvent).relatedTarget as Node | null
      if (next && typeof anchor!.contains === "function" && anchor!.contains(next)) return
      clearTimeout(timer)
      hoverTimers.delete(anchor!)
    }
    listen("mouseover", onHover)
    listen("focusin", (event) => void (anchorOf(event) === pressed || onHover(event)))
    listen("mouseout", onLeave)
    listen("focusout", onLeave)
    // A press focuses the link it is over; the hover has prefetched it, and a second request can only repeat a refused answer before the click.
    listen("mousedown", (event) => void (pressed = anchorOf(event)))
    listen("mouseup", () => void (pressed = undefined))
    cleanups.push(clearHoverTimers)
    // tap predicts the click about 100 ms later and fetches what it would, so canAutoPrefetch does not hold it back; a link the hover prefetched is not asked again.
    const onTap = (event: Event) => {
      const anchor = anchorOf(event)
      const href = anchor?.getAttribute("href")
      const mode = anchor && linkOption(anchor, "data-hamur-prefetch")
      if (href && mode != null && prefetchMode(mode).tap && anchor !== hoverPrefetched && !speculated(anchor!))
        void prefetchAnchor(anchor!, href, { data: dataPrefetch })
    }
    listen(typeof PointerEvent === "function" ? "pointerdown" : "touchstart", onTap)

    if (dom && dataPrefetch && typeof IntersectionObserver !== "undefined") {
      const seen = new WeakSet<Element>()
      const queue = (anchor: Element) => {
        if (anchor.getAttribute("href") && !speculated(anchor) && autoPrefetch()) visibleQueue.add(anchor)
      }
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          visibleQueue.remove(entry.target)
          if (entry.isIntersecting) queue(entry.target)
        }
      })
      visibleStarted = (anchor) => observer.unobserve(anchor)
      const scan = (within: ParentNode) => {
        for (const anchor of within.querySelectorAll<HTMLAnchorElement>(
          "a[data-hamur-prefetch], [data-hamur-prefetch] a[href]",
        )) {
          if (seen.has(anchor) || (roots && nearestRoot(nodePath(anchor), roots) !== root)) continue
          const mode = prefetchMode(linkOption(anchor, "data-hamur-prefetch"))
          if (!mode.render && !mode.visible) continue
          seen.add(anchor)
          if (mode.render) queue(anchor)
          else observer.observe(anchor)
        }
      }
      const scope = roots ? root : document
      scan(scope)
      observeAgain = (anchors) => {
        for (const anchor of anchors) {
          if (!anchor.isConnected) continue
          if (prefetchMode(linkOption(anchor, "data-hamur-prefetch")).render) queue(anchor)
          else {
            observer.unobserve(anchor)
            observer.observe(anchor)
          }
        }
      }
      let scanning = false
      let closed = false
      const mutations = new MutationObserver(() => {
        if (scanning) return
        scanning = true
        requestAnimationFrame(() => {
          scanning = false
          if (!closed) scan(scope)
        })
      })
      mutations.observe(roots ? root : document.body, { childList: true, subtree: true })
      cleanups.push(() => {
        closed = true
        observer.disconnect()
        mutations.disconnect()
      })
    }
  }

  return {
    visibleQueue,
    chunkQueue,
    hoverTimers,
    clearHoverTimers,
    prefetchChunkGraph,
    observeAgain: (anchors: Element[]) => observeAgain(anchors),
    watchLinks,
  }
}

/** What a page prefetch reads of `createNavigator`'s closure: the navigator state, which takes `visibleFiles` back. */
export interface PagePrefetchContext {
  readonly origin: string
  readonly baseURL: string
  readonly hasReroute: boolean
  readonly paths: ClientPaths
  readonly fixedParams: NavigatorOptions["fixedParams"]
  readonly layouts: LayoutMap
  readonly cssURL: NavigatorOptions["cssURL"]
  readonly prefetchPreloadTags: boolean
  readonly heldPayloads: HeldPayloads
  readonly inFlight: Map<string, Promise<DataResult>>
  readonly dataCache: DataCache
  readonly sharedPrefetches: NavigateState["sharedPrefetches"]

  readonly state: NavigatorState

  noop(): void
  appLocation(): string
  pageOf(href: string): string
  rerouteOf(url: URL): string | undefined | Promise<string | undefined>
  discover(pathname: string): Promise<void> | undefined
  matchPath(pathname: string): TableMatch | undefined
  isLayoutRecord(record: LazyRoute): boolean
  loaderChain(chain: LazyRoute[], meta: ResolvedRoute["meta"] | undefined): LazyRoute[]
  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
  readonly readPayloadList: NavigateState["readPayloadList"]
  readonly payloadSource: NavigateState["payloadSource"]
  readonly staticSource: NavigateState["staticSource"]
  readonly readFile: NavigateState["readFile"]
  readonly keptRoutes: NavigateState["keptRoutes"]
  readonly loadSource: NavigateState["loadSource"]
  readonly localData: NavigatorHost["localData"]
  readonly targetCss: NavigateState["targetCss"]
  readonly preloadRender: NavigateState["preloadRender"]
  readonly preloadIslands: NavigateState["preloadIslands"]
  readonly prefetchDocument: ReturnType<typeof createAssets>["prefetchDocument"]
  readonly announcePrefetch: ReturnType<typeof createAssets>["announcePrefetch"]
  readonly prefetchStyles: ReturnType<typeof createAssets>["prefetchStyles"]
  readonly forwardPreloads: ReturnType<typeof createAssets>["forwardPreloads"]
}

export function createPagePrefetch(parent: PagePrefetchContext) {
  const {
    origin,
    baseURL,
    hasReroute,
    paths,
    fixedParams,
    layouts,
    cssURL,
    prefetchPreloadTags,
    heldPayloads,
    inFlight,
    dataCache,
    sharedPrefetches,
    noop,
    appLocation,
    pageOf,
    rerouteOf,
    discover,
    matchPath,
    isLayoutRecord,
    loaderChain,
    loadModules,
    readPayloadList,
    payloadSource,
    staticSource,
    readFile,
    keptRoutes,
    loadSource,
    localData,
    targetCss,
    preloadRender,
    preloadIslands,
    prefetchDocument,
    announcePrefetch,
    prefetchStyles,
    forwardPreloads,
    state,
  } = parent

  /** `visible` is a visible or render link's prefetch: the chunks and, within the page's count, the payload file; never a `load`. */
  async function prefetch(
    to: string,
    { data = true }: PrefetchOptions = {},
    asDocument = false,
    visible = false,
  ): Promise<PrefetchResult> {
    let url: URL
    try {
      url = new URL(to, appLocation())
    } catch {
      return { type: "skipped" }
    }
    if (url.origin !== origin) return { type: "skipped" }
    if (asDocument) return prefetchDocument(url)
    const asked = url
    const below = hasReroute ? stripBase(url.pathname, baseURL) : undefined
    if (below !== undefined) {
      let mapped: string | undefined
      try {
        mapped = await rerouteOf(url)
      } catch {
        return { type: "skipped" }
      }
      const path = mapped === undefined ? undefined : rewriteQuery(rewriteTarget(mapped), url.search)
      if (path !== undefined && path !== `${below}${url.search}`)
        url = new URL(`${withBase(path, baseURL)}${url.hash}`, url)
    }
    const rerouted = url !== asked
    const discovering = discover(url.pathname)
    if (
      discovering &&
      (await discovering.then(
        () => false,
        () => true,
      ))
    )
      return { type: "skipped" }
    const match = matchPath(url.pathname)
    if (!match) return { type: "skipped" }
    if (!rerouted && hasRedirectRule(match.path, paths, url)) return prefetchDocument(url)
    if (fixedParams && !visible) for (const record of match.chain) Promise.resolve(fixedParams(record)).catch(noop)
    if (!visible) preloadRender(match.chain)
    announcePrefetch(asked)
    const shownLayout = state.shownChain.find(isLayoutRecord)
    const loaders = shownLayout ? [shownLayout, ...match.chain] : match.chain
    let held: Promise<DataResult> | undefined
    let run: AbortController | undefined
    const reading = data || (visible && state.visibleFiles < VISIBLE_DATA_LIMIT)
    const listing = reading && state.listed === undefined && readPayloadList() !== undefined
    if (listing) loadModules(match.chain, false).catch(noop)
    const source = !reading ? undefined : isPrerenderedData() ? staticSource(match.path) : payloadSource(url, match)
    const found = source instanceof Promise ? await source : source
    let payloadPath = typeof found === "object" ? undefined : found
    if (typeof found === "object") held = Promise.resolve(found)
    if (payloadPath !== undefined && visible && !heldPayloads.has(payloadPath)) {
      if (state.visibleFiles < VISIBLE_DATA_LIMIT) state.visibleFiles++
      else payloadPath = undefined
    }
    if (payloadPath !== undefined) {
      if (!listing) loadModules(match.chain, false).catch(noop)
      const file = readFile(payloadPath, visible ? "low" : undefined)
      const answer = await file
      if (!visible) preloadIslands(answer)
      if (answer.type === "data" || isPrerenderedData()) held = file
    }
    if (!held && data && !isPrerenderedData() && hasLoaders(loaders)) {
      const kept = await keptRoutes(url, match, loaders).catch(() => new Set<string>())
      const source = await loadSource(loaders, match.path, url.search)
      if (inFlight.has(source)) held = inFlight.get(source)
      else if (localRoutes(loaders, kept).size) {
        const shown = (state.shownPayload.data ?? {}) as Record<string, unknown>
        const heldRoutes = Object.fromEntries([...kept].map((name) => [name, shown[name]]))
        held = dataCache.prefetch(source, async () => {
          run = new AbortController()
          sharedPrefetches.set(source, { page: pageOf(url.href), held: heldRoutes, run })
          const modules = await loadModules(match.chain, false)
          const route = await resolveSearch(toResolvedRoute(url, match, modules), modules)
          const context = createRouteContextValues("prefetching")
          const result = await localData(loaders, url, route, kept, (name) => heldRoutes[name], run.signal, context)
          return context.missed ? { type: "error", error: context.missed } : result
        })
      }
    }
    let chunkError: unknown
    try {
      const modules = await loadModules(match.chain, false)
      const resolved = toResolvedRoute(url, match, modules)
      if (resolved.meta.scripts === false) return prefetchDocument(url)
      const name = layoutName(resolved.meta, layouts)
      if (!visible) preloadRender(undefined, name)
      if (cssURL) void targetCss(match.chain, name).then(prefetchStyles, () => {})
      const loadChunks = loaderChain(match.chain, resolved.meta).flatMap((record) =>
        record.hasLoader && typeof record.sharedLoader === "function" ? [loadChunk(record.sharedLoader, false)] : [],
      )
      if (name !== undefined) await loadChunk(layouts[name]!, false)
      await Promise.all(loadChunks)
    } catch (error) {
      chunkError = error
    }
    if (held) {
      const result = await held.catch((error: unknown): DataResult => ({ type: "error", error }))
      if (
        run?.signal.aborted ||
        (result.type === "error" && (result.error as { name?: unknown } | null)?.name === "AbortError")
      )
        return { type: "skipped" }
      if (result.type === "data") {
        if (prefetchPreloadTags) await forwardPreloads(url, match, loaders, result.data).catch(() => {})
        return { type: "loaded", data: result.data }
      }
      if (result.type === "redirect") return { type: "redirect", location: result.to }
      if (result.type === "error") return { type: "error", error: toPageError(result.error) }
      return { type: "chunks" }
    }
    // a failed chunk load is retried by the real navigation; an unknown layout is reported by the navigation
    return chunkError === undefined ? { type: "chunks" } : { type: "error", error: toPageError(chunkError) }
  }

  return { prefetch }
}
