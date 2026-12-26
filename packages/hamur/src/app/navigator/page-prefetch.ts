import type { ClientPaths } from "../client-paths.ts"
import type { DataResult } from "../data.ts"
import type { ClientFeatures } from "../features.ts"
import type { createPreloads } from "./preloads.ts"
import type { BaseFunctions, NavigatorHost } from "./host.ts"
import type { NavigateState } from "./navigate-state.ts"
import type { NavigatorState } from "./state.ts"
import type { NavigatorOptions } from "./types.ts"
import type { HeldPayloads, PrefetchOptions, PrefetchResult } from "../prefetch.ts"
import type { LayoutMap, LazyRoute, PageModule, TableMatch } from "../routes.ts"

/** How many payload files visible and render prefetches read for one page shown. */
export const VISIBLE_DATA_LIMIT = 32

/** What a page prefetch reads of `createNavigator`'s closure: the navigator state, which takes `visibleFiles` back. */
export interface PagePrefetchContext extends Pick<
  BaseFunctions,
  | "loadChunk"
  | "hasRedirectRule"
  | "isPrerenderedData"
  | "toPageError"
  | "withBase"
  | "rewriteQuery"
  | "rewriteTarget"
  | "stripBase"
  | "layoutName"
  | "toResolvedRoute"
> {
  readonly origin: string
  readonly features: ClientFeatures
  readonly baseURL: string
  readonly hasReroute: boolean
  readonly paths: ClientPaths
  readonly fixedParams: NavigatorOptions["fixedParams"]
  readonly layouts: LayoutMap
  readonly cssURL: NavigatorOptions["cssURL"]
  readonly heldPayloads: HeldPayloads

  readonly state: NavigatorState

  noop(): void
  appLocation(): string
  rerouteOf(url: URL): string | undefined | Promise<string | undefined>
  discover(pathname: string): Promise<void> | undefined
  matchPath(pathname: string): TableMatch | undefined
  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
  readonly readPayloadList: NavigateState["readPayloadList"]
  readonly payloadSource: NavigateState["payloadSource"]
  readonly staticSource: NavigateState["staticSource"]
  readonly readFile: NavigateState["readFile"]
  readonly pageReads: NavigatorHost["pageReads"]
  readonly interceptOf: NavigateState["interceptOf"]
  readonly targetCss: NavigateState["targetCss"]
  readonly preloadRender: NavigateState["preloadRender"]
  readonly preloadIslands: NavigateState["preloadIslands"]
  readonly prefetchDocument: ReturnType<typeof createPreloads>["prefetchDocument"]
  readonly announcePrefetch: ReturnType<typeof createPreloads>["announcePrefetch"]
  readonly prefetchStyles: ReturnType<typeof createPreloads>["prefetchStyles"]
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
    heldPayloads,
    noop,
    appLocation,
    rerouteOf,
    discover,
    matchPath,
    loadModules,
    readPayloadList,
    payloadSource,
    staticSource,
    readFile,
    features,
    pageReads,
    interceptOf,
    targetCss,
    preloadRender,
    preloadIslands,
    prefetchDocument,
    announcePrefetch,
    prefetchStyles,
    loadChunk,
    hasRedirectRule,
    isPrerenderedData,
    toPageError,
    withBase,
    rewriteQuery,
    rewriteTarget,
    stripBase,
    layoutName,
    toResolvedRoute,
    state,
  } = parent

  /** `visible` is a visible or render link's prefetch: the chunks and, within the page's count, the payload file; never a read. */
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
    // A 401 to a prefetch would open the browser's login dialog.
    if (match && features.documentRoutes?.opensDocument(match)) return { type: "skipped" }
    if (asDocument) return prefetchDocument(asked)
    if (!match) return { type: "skipped" }
    if (!rerouted && hasRedirectRule(match.path, paths, url)) return prefetchDocument(url)
    if (fixedParams && !visible) for (const record of match.chain) Promise.resolve(fixedParams(record)).catch(noop)
    if (!visible) preloadRender(match.chain)
    announcePrefetch(asked)
    const over = interceptOf(match)
    const startReads = data && !visible ? pageReads()?.prefetch(over?.match ?? match, url, !!over) : undefined
    let file: DataResult | undefined
    const reading = data || (visible && state.visibleFiles < VISIBLE_DATA_LIMIT)
    const listing = reading && state.listed === undefined && readPayloadList() !== undefined
    if (listing) loadModules(match.chain, false).catch(noop)
    const source = !reading ? undefined : isPrerenderedData() ? staticSource(match) : payloadSource(url, match)
    const found = source instanceof Promise ? await source : source
    let payloadPath = typeof found === "object" ? undefined : found
    if (typeof found === "object") file = found
    if (payloadPath !== undefined && visible && !heldPayloads.has(payloadPath)) {
      if (state.visibleFiles < VISIBLE_DATA_LIMIT) state.visibleFiles++
      else payloadPath = undefined
    }
    if (payloadPath !== undefined) {
      if (!listing) loadModules(match.chain, false).catch(noop)
      const answer = await readFile(payloadPath, visible ? "low" : undefined)
      if (!visible) preloadIslands(answer)
      if (answer.type === "data" || isPrerenderedData()) file = answer
    }
    const reads = over ? startReads?.(undefined, false) : startReads?.(file, found !== undefined)
    reads?.catch(noop)
    let chunkError: unknown
    try {
      const modules = await loadModules(match.chain, false)
      const resolved = toResolvedRoute(url, match, modules)
      if (resolved.meta.scripts === false) return prefetchDocument(asked, true)
      const name = layoutName(resolved.meta, layouts)
      if (!visible) preloadRender(undefined, name)
      if (cssURL) void targetCss(match.chain, name).then(prefetchStyles, () => {})
      if (name !== undefined) await loadChunk(layouts[name]!, false)
    } catch (error) {
      chunkError = error
    }
    if (file || reads) {
      let result = file
      if (reads) {
        const join = await reads.catch(() => undefined)
        const failed = (error: unknown): DataResult => ({ type: "error", error })
        const read = await join?.(over ? undefined : file).catch(failed)
        if (read && !(over && file && read.type === "data")) result = read
      }
      if (!result)
        return chunkError === undefined ? { type: "chunks" } : { type: "error", error: toPageError(chunkError) }
      if (result.type === "error" && (result.error as { name?: unknown } | null)?.name === "AbortError")
        return { type: "skipped" }
      if (result.type === "data") return { type: "loaded" }
      if (result.type === "redirect") return { type: "redirect", location: result.to }
      if (result.type === "error") return { type: "error", error: toPageError(result.error) }
      return { type: "chunks" }
    }
    // a failed chunk load is retried by the real navigation; an unknown layout is reported by the navigation
    return chunkError === undefined ? { type: "chunks" } : { type: "error", error: toPageError(chunkError) }
  }

  return {
    prefetch: (...args: Parameters<typeof prefetch>): Promise<PrefetchResult> =>
      prefetch(...args).catch((error: unknown) =>
        (error as { name?: unknown } | null)?.name === "AbortError" || state.destroyed
          ? { type: "skipped" }
          : { type: "error", error: toPageError(error) },
      ),
  }
}
