import type { Payload, ResolvedRoute } from "../../adapter/types.ts"
import { parsePattern } from "../../router/index.ts"
import { narrowSearch } from "../../shared/payload-key.ts"
import { runtimeConfigOf } from "../app.ts"
import { peekChunk } from "../chunk.ts"
import { chainData } from "../client-loader.ts"
import { hasPayloadFile, isEmptyPayload, type ClientPaths } from "../client-paths.ts"
import {
  createPartReader,
  depsOf,
  fetchData,
  fetchPayload,
  isPrerenderedData,
  payloadListURL,
  payloadURL,
  type DataResult,
  type PartReader,
} from "../data.ts"
import type { ClientFeatures } from "../features.ts"
import { fetchDependency } from "../fetch-dependency.ts"
import { $fetch } from "../fetch.ts"
import { createLoaderCache, type LoaderCacheEntry } from "../loader-cache.ts"
import { settledDeps } from "../loader.ts"
import type { MiddlewareRecord } from "../middleware.ts"
import type { DataCacheOptions, NavigatorOptions } from "./index.ts"
import { EMPTY_PAYLOAD, fetchPayloadList, type PayloadList } from "./payload-list.ts"
import type { NavigatorState } from "./state.ts"
import { createHeldPayloads, type DataCache } from "../prefetch.ts"
import { isPreviewMode, previewDraft } from "../preview.ts"
import { whenAppReady } from "../ready.ts"
import type { RouteContextValues } from "../route-context.ts"
import { metaOf, type LazyRoute, type PageModule, type ShouldRefreshArgs, type TableMatch } from "../routes.ts"
import { urlReadsOf, type UrlReads } from "../url-reads.ts"

const ownParamNames = /* @__PURE__ */ new WeakMap<LazyRoute, string[]>()

/** The params a route's own path pattern uses (`/dash/:id` uses `id`, `/dash` none). */
export function ownParams(record: LazyRoute): string[] {
  let names = ownParamNames.get(record)
  if (!names) {
    names = parsePattern(record.path).flatMap((segment) =>
      segment.kind === "static"
        ? []
        : segment.kind === "mixed"
          ? segment.parts.flatMap((part) => (typeof part === "string" ? [] : [part.param]))
          : [segment.name],
    )
    ownParamNames.set(record, names)
  }
  return names
}

/** Layout records, whose loader sees every param of the page, not the params of a path of its own. */
export const everyParam = /* @__PURE__ */ new WeakSet<LazyRoute>()

/**
 * What a route's data was loaded for, the values of the params and query keys its run read (`reads`) and the names of
 * all of them, since a run that only asked for a name (`in`, `Object.keys`) recorded nothing; without a record,
 * its own params (a layout: all of them) and the query (with `searchKeys`, those keys). Equal for a route that may be kept.
 */
function loadedFor(record: LazyRoute, params: ResolvedRoute["params"], search: string, reads?: UrlReads): string {
  const names = reads
    ? reads.params === true
      ? Object.keys(params).sort()
      : reads.params
    : everyParam.has(record)
      ? Object.keys(params).sort()
      : ownParams(record)
  const keys =
    reads && reads.search !== true
      ? record.searchKeys
        ? reads.search.filter((key) => record.searchKeys!.includes(key))
        : reads.search
      : record.searchKeys
  const values = [
    names.map((name) => [name, Object.hasOwn(params, name) ? params[name] : null]),
    keys ? narrowSearch(search, keys) : search,
  ]
  if (!reads) return JSON.stringify(values)
  const present = [...new Set(new URLSearchParams(search).keys())].filter(
    (key) => !record.searchKeys || record.searchKeys.includes(key),
  )
  return JSON.stringify([...values, Object.keys(params).sort(), present.sort()])
}

/**
 * The query a cache entry is keyed by, sorted by key; when the route and every loader above
 * it in `chain` declare `searchKeys`, only the union of those keys, since a loader may build on its parents' data.
 */
function cacheSearch(record: LazyRoute, search: string, chain: LazyRoute[]): string {
  const at = chain.indexOf(record)
  const loaders = (at < 0 ? [record] : chain.slice(0, at + 1)).filter((entry) => entry.hasLoader || entry === record)
  const keyed = loaders.every((entry) => entry.searchKeys)
  const query = new URLSearchParams(
    keyed
      ? narrowSearch(
          search,
          loaders.flatMap((entry) => [...entry.searchKeys!]),
        )
      : search,
  )
  query.sort()
  return query.toString()
}

/** A cached entry loaded under the parent runs `above` (the entries on screen above it, in chain order). */
export function underRuns(entry: LoaderCacheEntry, above: readonly number[] | undefined): boolean {
  return (
    above !== undefined &&
    entry.parents !== undefined &&
    entry.parents.length === above.length &&
    entry.parents.every((id, at) => id === above[at])
  )
}

/** Where a navigation takes a page's data from: its payload file's URL, or `EMPTY_PAYLOAD` for a key the payload list names empty. */
export type PayloadSource = string | DataResult

/** A payload file's `fetch` rejected with a `TypeError`; its URL is always valid, so it is the network. */
const networkFailure = (error: unknown) => error instanceof TypeError

/**
 * What the payload and data loading of a navigation reads of `createNavigator`'s closure: the navigator state, whose
 * `markCount` and data on screen it writes too.
 */
export interface PayloadState {
  readonly app: NavigatorOptions["app"]
  readonly named: NonNullable<NavigatorOptions["discovery"]>["names"] | NavigatorOptions["routes"]
  readonly baseURL: string
  readonly base: string
  readonly paths: ClientPaths
  readonly middleware: MiddlewareRecord[]
  readonly layoutRecords: Map<string, LazyRoute>
  readonly fetcher: NavigatorOptions["fetch"]
  readonly publicPath: string
  readonly subresource: NavigatorOptions["subresource"]
  readonly documentParts: PartReader | undefined
  readonly dom: boolean
  readonly offlineRetry: boolean
  readonly features: ClientFeatures
  readonly dataOptions: DataCacheOptions
  readonly dataCache: DataCache
  readonly marks: Map<string, number>
  readonly sharedPrefetches: Map<string, { page: string; held: Record<string, unknown>; run: AbortController }>
  readonly payload: Payload
  readonly hydrated: boolean
  readonly initialRoute: ResolvedRoute | undefined
  readonly initialMatch: TableMatch | undefined
  readonly startURL: URL

  readonly shownPages: WeakMap<LazyRoute, PageModule>
  readonly state: NavigatorState

  now(): number
  noop(): void
  askPage(page: PageModule | undefined, args: ShouldRefreshArgs): boolean | undefined
  isLayoutRecord(record: LazyRoute): boolean
  pageOf(href: string): string
  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
  pageModules(chain: LazyRoute[]): Promise<Map<LazyRoute, PageModule>>
  loaderChain(chain: LazyRoute[], meta: ResolvedRoute["meta"] | undefined): LazyRoute[]
}

export function createPayload(context: PayloadState) {
  const {
    app,
    named,
    baseURL,
    base,
    paths,
    middleware,
    layoutRecords,
    fetcher,
    publicPath,
    subresource,
    documentParts,
    dom,
    offlineRetry,
    features,
    dataOptions,
    dataCache,
    marks,
    sharedPrefetches,
    payload,
    hydrated,
    initialRoute,
    initialMatch,
    startURL,
    now,
    noop,
    askPage,
    isLayoutRecord,
    pageOf,
    loadModules,
    pageModules,
    loaderChain,
    shownPages,
    state,
  } = context

  /**
   * The query a load of `chain` depends on: the union of the `searchKeys` of its loaders and of every
   * layout loader when each of them declares some and no route middleware applies to the chain (a module's or a page's
   * `meta.middleware`, which see the request's query), else the whole query.
   */
  async function requestSearch(chain: LazyRoute[], search: string): Promise<string> {
    const loaders = searchLoaders(chain)
    if (!loaders) return search
    let modules: PageModule[]
    try {
      modules = await loadModules(
        chain.filter((record) => !isLayoutRecord(record)),
        false,
      )
    } catch {
      return search
    }
    return narrowedSearch(search, loaders, modules)
  }

  /** The loaders whose `searchKeys` narrow the query of `chain`; `undefined` when the whole query counts. */
  function searchLoaders(chain: LazyRoute[]): LazyRoute[] | undefined {
    const loaders = [
      ...layoutRecords.values(),
      ...chain.filter((record) => record.hasLoader && !isLayoutRecord(record)),
    ]
    return !loaders.length || loaders.some((record) => !record.searchKeys) || middleware.length ? undefined : loaders
  }

  function narrowedSearch(search: string, loaders: LazyRoute[], modules: PageModule[]): string {
    if (modules.some((mod) => metaOf(mod).middleware !== undefined)) return search
    return narrowSearch(
      search,
      loaders.flatMap((record) => [...record.searchKeys!]),
    )
  }

  /**
   * The data of `loaders` for the page at `url`, with its `load` files run here; `held` gives a kept route's data.
   */
  function localData(
    loaders: LazyRoute[],
    url: URL,
    route: ResolvedRoute,
    kept: ReadonlySet<string>,
    held: (name: string) => unknown,
    signal: AbortSignal,
    context: RouteContextValues,
  ): Promise<DataResult> {
    return chainData({
      chain: loaders,
      kept,
      held,
      context: {
        params: route.params,
        query: route.query,
        search: route.search,
        url,
        route,
        fetch: $fetch,
        setHeaders: noop,
        runtimeConfig: runtimeConfigOf(app) as never,
        signal,
        context,
        draft: previewDraft(app),
      },
      routes: named,
      baseURL,
      origin: base,
      fetchDependency,
    })
  }

  /** What a data load is cached under: the page, the query its `load` files depend on and the routes that load. */
  async function loadSource(loaders: LazyRoute[], path: string, search: string): Promise<string> {
    // a prefetch runs before the target names its layout, so its answer lacks the layout load the navigation needs
    return sourceKey(loaders, path, await requestSearch(loaders, search))
  }

  const sourceKey = (loaders: LazyRoute[], path: string, search: string) =>
    `${path}${search} ${loaders.filter((record) => record.hasLoader).map((record) => record.name)}`

  let partReader: PartReader | undefined = documentParts
  const readPart: PartReader = (hash, priority) =>
    (partReader ??= createPartReader(
      publicPath,
      fetcher,
      subresource?.(publicPath).crossOrigin === "use-credentials" ? "include" : undefined,
    ))(hash, priority)
  let payloadList: Promise<PayloadList> | undefined
  /** `_payloads.json`, asked for once per document where the build writes it. */
  const readPayloadList = (): Promise<PayloadList> | undefined =>
    paths.payloads
      ? (payloadList ??= fetchPayloadList(payloadListURL(baseURL), fetcher).then((found) => (state.listed = found)))
      : undefined
  if (dom && paths.payloads) whenAppReady(app, () => void readPayloadList())

  /** What `pick` makes of the payload list, waiting for it while it is on its way; `undefined` where the build writes none. */
  function withList<T>(pick: (list: PayloadList | undefined) => T): T | Promise<T> {
    if (state.listed) return pick(state.listed)
    const list = readPayloadList()
    return list ? list.then(pick) : pick(undefined)
  }

  /** The payload file a static build's page at `path` is read from, or `EMPTY_PAYLOAD` when the payload list names its key empty. */
  function staticSource(path: string): PayloadSource | Promise<PayloadSource> {
    return withList((list) => (list && isEmptyPayload(path, list.empty) ? EMPTY_PAYLOAD : payloadURL(baseURL, path)))
  }

  /**
   * Whether route middleware applies to `chain`, which sees the whole query: a module's global middleware or a page's
   * `meta.middleware`, as `narrowedSearch` reads it; `undefined` while a page's module is not loaded.
   */
  function middlewareApplies(chain: LazyRoute[]): boolean | undefined {
    if (middleware.length) return true
    const modules = chain.filter((record) => !isLayoutRecord(record)).map((record) => shownPages.get(record))
    if (modules.some((mod) => mod === undefined)) return undefined
    return modules.some((mod) => metaOf(mod!).middleware !== undefined)
  }

  /**
   * The query of the payload key of the page at `search` whose chain is `chain`: the union of the `searchKeys` of every layout
   * loader and every loader of the chain, narrowed from `search`, or the whole query sorted when route middleware applies
   * (`whole`); `undefined` when one declares none and `search` is not empty.
   */
  function payloadQuery(search: string, chain: LazyRoute[], whole: boolean): string | undefined {
    const loaders = [
      ...layoutRecords.values(),
      ...chain.filter((record) => record.hasLoader && !isLayoutRecord(record)),
    ]
    if (loaders.some((record) => !record.searchKeys)) return search ? undefined : ""
    const keys = whole ? new URLSearchParams(search).keys() : loaders.flatMap((record) => [...record.searchKeys!])
    return narrowSearch(search, keys).slice(1)
  }

  /** A file's `$async` entries are the build's answer for the URL only when it has no query key beyond its payload key's, since a handler may read any key. */
  function primesAsync(url: URL, chain: LazyRoute[]): boolean {
    const own = new URLSearchParams(payloadQuery(url.search, chain, middlewareApplies(chain) === true))
    return [...new URLSearchParams(url.search).keys()].every((key) => own.has(key))
  }

  /**
   * A navigation to `url` reads its payload file: another path, another key's query, or the same key while the data on screen is
   * the build's; the same key over data loaded here keeps that data. Unknown middleware leaves it to `payloadSource`.
   */
  function otherFile(url: URL, chain: LazyRoute[]): boolean {
    const at = state.rendered.indexOf("?")
    if ((at < 0 ? state.rendered : state.rendered.slice(0, at)) !== url.pathname) return true
    const whole = middlewareApplies(chain)
    if (whole === undefined) return true
    const query = payloadQuery(url.search, chain, whole)
    if (query === undefined) return false
    return fileRoutes.size > 0 || query !== payloadQuery(at < 0 ? "" : state.rendered.slice(at), chain, whole)
  }

  /**
   * The payload file a server preset's page at `url` is read from instead of running its `load`, or `EMPTY_PAYLOAD` when the payload
   * list names its key empty; none without a payload key or in preview mode. A promise only while `_payloads.json` or, for a URL with
   * a query, the page's module is on its way.
   */
  function payloadSource(url: URL, match: TableMatch): PayloadSource | undefined | Promise<PayloadSource | undefined> {
    if (isPrerenderedData() || isPreviewMode(app)) return undefined
    const whole = middlewareApplies(match.chain)
    if (whole === undefined && url.search)
      return loadModules(
        match.chain.filter((record) => !isLayoutRecord(record)),
        false,
      ).then(
        () => (middlewareApplies(match.chain) === undefined ? undefined : payloadSource(url, match)),
        () => undefined,
      )
    const query = payloadQuery(url.search, match.chain, whole === true)
    if (query === undefined) return undefined
    const { path } = match
    return withList((list) =>
      !query && list && isEmptyPayload(path, list.empty)
        ? EMPTY_PAYLOAD
        : hasPayloadFile(path, paths, list?.paths, query)
          ? payloadURL(baseURL, path, query)
          : undefined,
    )
  }

  /** `request`, waited out offline when `experimental.offlineRetry` is on. */
  const retry = offlineRetry ? features.offlineRetry : undefined
  const sendData = (request: () => Promise<DataResult>, signal?: AbortSignal) =>
    retry ? retry.retryOffline(request, networkFailure, signal) : request()
  const heldPayloads = createHeldPayloads()
  /** A payload file's answer, held for the life of the document; an answer of another build drops every held one. */
  function readFile(path: string, priority?: RequestPriority): Promise<DataResult> {
    return heldPayloads.read(path, async () => {
      const result = await (isPrerenderedData()
        ? sendData(() => fetchData(path, undefined, fetcher, undefined, readPart, priority))
        : fetchPayload(path, undefined, fetcher, readPart, priority))
      if (result.type === "reload") heldPayloads.clear()
      return result
    })
  }
  state.shownDeps = depsOf(payload.deps).deps ?? {}
  /**
   * The routes on screen whose data a `refresh()` made stale, with the number reserved when it was asked; a
   * navigation never keeps them, and a commit that started after that number clears them.
   */
  const dirty = new Map<string, number>()

  function markDirty(mark: number): void {
    for (const name of Object.keys(state.shownLoads)) dirty.set(name, Math.max(dirty.get(name) ?? 0, mark))
  }

  function clearDirty(names: Iterable<string>, marked: number): void {
    for (const name of names) if ((dirty.get(name) ?? 0) <= marked) dirty.delete(name)
  }

  /** The client loader-data cache; an answer whose request was sent before `droppedAt` is not stored. */
  const loaderCache = createLoaderCache()
  let droppedAt = 0
  /** The data each route on screen shows, so a `blocking = false` load that settles late updates only its own route's dependencies. */
  let shownData = new Map<string, unknown>()

  function dropCached(test?: (dependency: string) => boolean): void {
    loaderCache.drop(test)
    droppedAt = ++state.markCount
  }

  /** A mutation's success: the prefetched answers and every cache entry go. */
  function dropAll(): void {
    dataCache.clear()
    dropCached()
  }

  function cacheTimes(meta: ResolvedRoute["meta"] | undefined): {
    staleTime: number
    gcTime: number
    background: boolean
  } {
    return {
      staleTime: typeof meta?.staleTime === "number" ? meta.staleTime : (dataOptions.staleTime ?? 0),
      gcTime: typeof meta?.gcTime === "number" ? meta.gcTime : (dataOptions.gcTime ?? 300_000),
      background: dataOptions.staleReload === "background",
    }
  }

  /** A cache entry's key; with the reads of the run that stored it, the values of those reads only. */
  function cacheKey(
    record: LazyRoute,
    params: ResolvedRoute["params"],
    search: string,
    chain: LazyRoute[],
    reads?: UrlReads,
  ): string {
    if (reads) return `${record.name}|${JSON.stringify(reads)}|${loadedFor(record, params, search, reads)}`
    const own = (isLayoutRecord(record) ? Object.keys(params) : [...ownParams(record)])
      .sort()
      .map((name) => [name, params[name] ?? null])
    return `${record.name}|${JSON.stringify(own)}|${cacheSearch(record, search, chain)}`
  }
  state.shownChain = initialMatch ? loaderChain(initialMatch.chain, initialRoute?.meta) : []
  /** What the run that loaded each route on screen read from the URL, when it was recorded. */
  let shownReads: Record<string, UrlReads> = {}
  /** The routes on screen whose data is the build's, from a payload file or the prerendered document, so no other page keeps it. */
  let fileRoutes = new Set<string>()
  const payloadReads = urlReadsOf(payload.urlReads)
  for (const record of state.shownChain) {
    if (!record.hasLoader || !Object.hasOwn((payload.data ?? {}) as object, record.name)) continue
    const reads = Object.hasOwn(payloadReads, record.name) ? payloadReads[record.name] : undefined
    if (reads) shownReads[record.name] = reads
    state.shownLoads[record.name] = loadedFor(record, initialMatch!.params, startURL.search, reads)
  }
  if (hydrated && payload.prerendered === true && !isPrerenderedData()) {
    const loadedHere = Array.isArray(payload.omitted) ? payload.omitted : []
    fileRoutes = new Set(Object.keys(state.shownLoads).filter((name) => !loadedHere.includes(name)))
  }
  if (initialMatch && !isPrerenderedData()) {
    const loadedAt =
      typeof payload.loadedAt === "number" ? now() - Math.max(0, Date.now() - payload.loadedAt) : -Infinity
    const held = (payload.data ?? {}) as Record<string, unknown>
    let above: number[] | undefined = []
    for (const record of state.shownChain) {
      if (!record.hasLoader) continue
      const entry: LoaderCacheEntry | undefined =
        record.name in state.shownLoads && !fileRoutes.has(record.name)
          ? loaderCache.set(
              cacheKey(record, initialMatch.params, startURL.search, state.shownChain, shownReads[record.name]),
              held[record.name],
              state.shownDeps[record.name] ?? [],
              loadedAt,
              typeof payload.status === "number" ? payload.status : undefined,
              above,
              shownReads[record.name],
            )
          : undefined
      if (entry) state.shownEntries.set(record.name, entry)
      above = entry && above ? [...above, entry.id] : undefined
    }
    loaderCache.show(state.shownEntries.values(), state.key, cacheTimes(initialRoute?.meta).gcTime)
  }
  /**
   * The routes of `chain` are now on screen. A route that `ran` takes its dependencies from `deps`, is marked as loaded for `params`
   * and `search`, and drops a mark made before its request (`marked`); a kept route keeps all three. A route
   * that ran is stored in the cache when its request (sent at `sent`, mark `sentMark`) followed the last drop; a route
   * taken from `cached` is loaded for the target and shows that entry.
   */
  function commitRoutes(
    chain: LazyRoute[],
    params: ResolvedRoute["params"],
    search: string,
    ran: (name: string) => boolean,
    deps: Record<string, string[]>,
    marked: number,
    cache: {
      data: Record<string, unknown>
      cached?: ReadonlyMap<string, LoaderCacheEntry>
      /** What the run of each route that ran read from the URL. */
      urlReads?: Record<string, UrlReads>
      /** The routes that ran took their data from a payload file. */
      file?: boolean
      sent?: number
      sentMark?: number
      gcTime: number
      status?: number
    },
  ): void {
    const nextDeps: Record<string, string[]> = {}
    const nextLoads: Record<string, string> = {}
    const nextReads: Record<string, UrlReads> = {}
    const nextFile = new Set<string>()
    const nextEntries = new Map<string, LoaderCacheEntry>()
    const nextData = new Map<string, unknown>()
    const names: string[] = []
    const storing = !isPrerenderedData() && cache.sent !== undefined && (cache.sentMark ?? marked) >= droppedAt
    let above: number[] | undefined = []
    for (const record of chain) {
      if (!record.hasLoader) continue
      const { name } = record
      names.push(name)
      const fresh = ran(name)
      const from = fresh ? undefined : cache.cached?.get(name)
      const list = fresh ? deps[name] : from ? [...from.deps] : state.shownDeps[name]
      if (list?.length) nextDeps[name] = list
      const reads = fresh
        ? cache.urlReads && Object.hasOwn(cache.urlReads, name)
          ? cache.urlReads[name]
          : undefined
        : from
          ? from.reads
          : shownReads[name]
      if (reads) nextReads[name] = reads
      const loaded = fresh || from ? loadedFor(record, params, search, reads) : state.shownLoads[name]
      if (loaded !== undefined) nextLoads[name] = loaded
      if (fresh ? cache.file : !from && fileRoutes.has(name)) nextFile.add(name)
      if (fresh && (marks.get(name) ?? 0) <= marked) marks.delete(name)
      if (fresh && (dirty.get(name) ?? 0) <= marked) dirty.delete(name)
      const entry: LoaderCacheEntry | undefined = fresh
        ? storing && Object.hasOwn(cache.data, name)
          ? loaderCache.set(
              cacheKey(record, params, search, chain, reads),
              cache.data[name],
              list ?? [],
              cache.sent!,
              cache.status,
              above,
              reads,
            )
          : undefined
        : (from ?? state.shownEntries.get(name))
      if (entry) nextEntries.set(name, entry)
      above = entry && above ? [...above, entry.id] : undefined
      const shown = fresh ? cache.data[name] : from ? from.data : shownData.get(name)
      nextData.set(name, shown)
      const late = fresh ? settledDeps(shown) : undefined
      late?.then(
        (list) => {
          if (entry) loaderCache.depend(entry, list)
          if (list.length && shownData.get(name) === shown) state.shownDeps[name] = [...list]
        },
        () => entry && loaderCache.forget(entry),
      )
    }
    for (const name of marks.keys()) if (!names.includes(name)) marks.delete(name)
    for (const name of dirty.keys()) if (!names.includes(name)) dirty.delete(name)
    state.shownChain = chain
    state.shownDeps = nextDeps
    state.shownLoads = nextLoads
    shownReads = nextReads
    fileRoutes = nextFile
    state.shownEntries = nextEntries
    shownData = nextData
    if (!isPrerenderedData()) loaderCache.show(nextEntries.values(), state.screenKey, cache.gcTime)
  }

  /**
   * The routes of `match` whose data the page on screen holds and may keep: on screen, loaded for the same own
   * params and query, not marked by `refresh(key)`, and not sent again by `shouldRefresh` (asked with
   * `defaultShouldRefresh: false`; a route that fails the rule is asked with `true` and kept when it answers `false`).
   * `forced` gets the routes on screen that must load again: marked, dirty, or sent by `shouldRefresh` (the
   * cache is not asked for them).
   */
  async function keptRoutes(
    url: URL,
    match: TableMatch,
    loaders: LazyRoute[],
    forced = new Set<string>(),
  ): Promise<Set<string>> {
    const kept = new Set<string>()
    const chain = state.shownChain
    if (state.errorPageRendered || !loaders.some((record) => record.hasLoader && chain.includes(record))) return kept
    const modules = await pageModules(chain)
    if (state.errorPageRendered || chain !== state.shownChain) return kept
    const held = (state.shownPayload.data ?? {}) as Record<string, unknown>
    const currentUrl = new URL(state.rendered, base)
    let aboveRuns = false
    for (const record of loaders) {
      if (!record.hasLoader) continue
      const loaded = state.shownLoads[record.name]
      if (!chain.includes(record) || loaded === undefined || !Object.hasOwn(held, record.name)) {
        aboveRuns = true
        continue
      }
      if (marks.has(record.name) || dirty.has(record.name)) {
        forced.add(record.name)
        aboveRuns = true
        continue
      }
      if (fileRoutes.has(record.name)) {
        aboveRuns = true
        continue
      }
      const same = !aboveRuns && loaded === loadedFor(record, match.params, url.search, shownReads[record.name])
      const answer = askPage(modules.get(record), { currentUrl, nextUrl: url, defaultShouldRefresh: !same })
      if (!(typeof answer === "boolean" ? answer : !same)) kept.add(record.name)
      else {
        aboveRuns = true
        if (answer === true) forced.add(record.name)
      }
    }
    return kept
  }

  /** Drops the cache entries with a dependency `test` matches and marks the routes on screen that have one; true when it marked any. */
  function markChanged(test: (dependency: string) => boolean): boolean {
    dropCached(test)
    let matched = false
    if (state.errorPageRendered) return matched
    for (const [name, list] of Object.entries(state.shownDeps)) {
      if (!list.some(test)) continue
      marks.set(name, ++state.markCount)
      matched = true
    }
    return matched
  }

  /** The held page modules of `chain`, with their folder configs; `undefined` when one is not held. */
  function heldModules(chain: LazyRoute[]): PageModule[] | undefined {
    const modules: PageModule[] = []
    for (const record of chain) {
      const module = peekChunk(record.component)
      if (!module || record.folderConfig?.some((load) => peekChunk(load) === undefined)) return undefined
      modules.push(module)
    }
    return modules
  }

  /** The data part of `heldNavigation`: what a click's navigation reads in `navigate`, without running or fetching anything. */
  function heldData(url: URL, match: TableMatch, route: ResolvedRoute, loaders: LazyRoute[]): boolean {
    if (!loaders.some((record) => record.hasLoader)) return true
    if (pageOf(url.href) === state.rendered) return false
    if (isPrerenderedData()) return heldPayloads.ready(payloadURL(baseURL, match.path))
    const file = otherFile(url, match.chain) ? payloadSource(url, match) : undefined
    if (file instanceof Promise) return false
    if (loaders.some((record) => marks.has(record.name) || dirty.has(record.name))) return false
    if (typeof file === "string" && heldPayloads.ready(file)) return true
    const held = (state.shownPayload.data ?? {}) as Record<string, unknown>
    const kept = new Set<string>()
    let aboveRuns = false
    for (const record of state.errorPageRendered ? [] : loaders) {
      if (!record.hasLoader) continue
      const loaded = state.shownLoads[record.name]
      if (
        !state.shownChain.includes(record) ||
        loaded === undefined ||
        !Object.hasOwn(held, record.name) ||
        fileRoutes.has(record.name)
      ) {
        aboveRuns = true
        continue
      }
      if (!isLayoutRecord(record)) {
        const page = peekChunk(record.component)
        if (!page || typeof page.shouldRefresh === "function") return false
      }
      if (!aboveRuns && loaded === loadedFor(record, match.params, url.search, shownReads[record.name]))
        kept.add(record.name)
      else aboveRuns = true
    }
    const times = cacheTimes(route.meta)
    const cached = new Map<string, unknown>()
    let above: number[] | undefined = []
    for (const record of loaders) {
      if (!record.hasLoader) continue
      if (kept.has(record.name)) {
        const shown = state.shownEntries.get(record.name)
        above = shown && above ? [...above, shown.id] : undefined
        continue
      }
      const found = loaderCache.get((reads) => cacheKey(record, match.params, url.search, loaders, reads))
      if (!found || !underRuns(found, above) || now() - found.loadedAt >= times.staleTime) break
      cached.set(record.name, found.data)
      above = [...above!, found.id]
    }
    const allKept = loaders.every((record) => !record.hasLoader || kept.has(record.name) || cached.has(record.name))
    if (allKept) return file === undefined || cached.size > 0
    if (file !== undefined) return false
    const keyed = searchLoaders(loaders)
    const pages = keyed && heldModules(loaders.filter((record) => !isLayoutRecord(record)))
    if (keyed && !pages) return false
    const source = sourceKey(loaders, match.path, pages ? narrowedSearch(url.search, keyed!, pages) : url.search)
    const shared = sharedPrefetches.get(source)
    const names = [...kept, ...cached.keys()]
    const value = (name: string) => (cached.has(name) ? cached.get(name) : held[name])
    return (
      dataCache.ready(source) &&
      shared !== undefined &&
      names.length === Object.keys(shared.held).length &&
      names.every((name) => Object.hasOwn(shared.held, name) && shared.held[name] === value(name))
    )
  }

  return {
    readPart,
    readPayloadList,
    localData,
    loadSource,
    primesAsync,
    otherFile,
    payloadSource,
    staticSource,
    readFile,
    heldPayloads,
    loaderCache,
    markDirty,
    clearDirty,
    dropAll,
    cacheTimes,
    cacheKey,
    commitRoutes,
    keptRoutes,
    markChanged,
    heldModules,
    heldData,
  }
}
