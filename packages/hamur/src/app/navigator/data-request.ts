import type { DataResult, PartReader } from "../data.ts"
import type { ClientFeatures } from "../features.ts"
import type { HeldPayloads } from "../prefetch.ts"
import type { LazyRoute, PageModule, ShouldRefreshArgs, TableMatch } from "../routes.ts"
import type { BaseFunctions } from "./host.ts"
import type { createPayload, PayloadSource } from "./payload.ts"
import type { NavigatorState } from "./state.ts"
import type { NavigatorOptions } from "./types.ts"

type PayloadPart = ReturnType<typeof createPayload>

/** A payload file's `fetch` rejected with a `TypeError`; its URL is always valid, so it is the network. */
const networkFailure = (error: unknown) => error instanceof TypeError

/**
 * What the data request of a navigation or a page prefetch reads of `createNavigator`'s closure: the navigator state and
 * the parts of the payload and the loader cache the core keeps for a click before the engine loads.
 */
export interface DataRequestContext extends Pick<
  BaseFunctions,
  "isPrerenderedData" | "fetchData" | "fetchPayload" | "payloadURL" | "isEmptyPayload" | "EMPTY_PAYLOAD" | "loadedFor"
> {
  readonly baseURL: string
  readonly base: string
  readonly fetcher: NavigatorOptions["fetch"]
  readonly offlineRetry: boolean
  readonly features: ClientFeatures
  readonly marks: Map<string, number>
  readonly heldPayloads: HeldPayloads
  readonly readPart: PartReader
  readonly state: NavigatorState
  askPage(page: PageModule | undefined, args: ShouldRefreshArgs): boolean | undefined
  isLayoutRecord(record: LazyRoute): boolean
  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
  pageModules(chain: LazyRoute[]): Promise<Map<LazyRoute, PageModule>>
  readonly withList: PayloadPart["withList"]
  readonly needsNoFile: PayloadPart["needsNoFile"]
  readonly searchLoaders: PayloadPart["searchLoaders"]
  readonly narrowedSearch: PayloadPart["narrowedSearch"]
  readonly sourceKey: PayloadPart["sourceKey"]
  readonly payloadQuery: PayloadPart["payloadQuery"]
  readonly middlewareApplies: PayloadPart["middlewareApplies"]
}

export function createDataRequest(context: DataRequestContext) {
  const {
    baseURL,
    base,
    fetcher,
    offlineRetry,
    features,
    marks,
    heldPayloads,
    readPart,
    askPage,
    isLayoutRecord,
    loadModules,
    pageModules,
    withList,
    needsNoFile,
    searchLoaders,
    narrowedSearch,
    sourceKey,
    payloadQuery,
    middlewareApplies,
    isPrerenderedData,
    fetchData,
    fetchPayload,
    payloadURL,
    isEmptyPayload,
    EMPTY_PAYLOAD,
    loadedFor,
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

  /** What a data load is cached under: the page, the query its `load` files depend on and the routes that load. */
  async function loadSource(loaders: LazyRoute[], path: string, search: string): Promise<string> {
    // a prefetch runs before the target names its layout, so its answer lacks the layout load the navigation needs
    return sourceKey(loaders, path, await requestSearch(loaders, search))
  }

  /** The payload file a static build's page of `match` is read from, or `EMPTY_PAYLOAD` when the payload list names its key empty or the page needs no file. */
  function staticSource(match: TableMatch, loaders: LazyRoute[]): PayloadSource | Promise<PayloadSource> {
    const { path } = match
    const source = (none: boolean): PayloadSource => (none ? EMPTY_PAYLOAD : payloadURL(baseURL, path))
    const none = needsNoFile(match, loaders)
    if (none === undefined) return withList((list) => source(!!list && isEmptyPayload(path, list.empty)))
    return typeof none === "boolean" ? source(none) : none.then(source)
  }

  /** A file's `$async` entries are the build's answer for the URL only when it has no query key beyond its payload key's, since a handler may read any key. */
  function primesAsync(url: URL, chain: LazyRoute[]): boolean {
    const own = new URLSearchParams(payloadQuery(url.search, chain, middlewareApplies(chain) === true))
    return [...new URLSearchParams(url.search).keys()].every((key) => own.has(key))
  }

  /** `request`, waited out offline when `app.offlineRetry` is on. */
  const retry = offlineRetry ? features.offlineRetry : undefined
  const sendData = (request: () => Promise<DataResult>, signal?: AbortSignal) =>
    retry ? retry.retryOffline(request, networkFailure, signal) : request()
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
      if (marks.has(record.name) || state.dirty.has(record.name)) {
        forced.add(record.name)
        aboveRuns = true
        continue
      }
      if (state.fileRoutes.has(record.name)) {
        aboveRuns = true
        continue
      }
      const same = !aboveRuns && loaded === loadedFor(record, match.params, url.search, state.shownReads[record.name])
      const answer = askPage(modules.get(record), { currentUrl, nextUrl: url, defaultShouldRefresh: !same })
      if (!(typeof answer === "boolean" ? answer : !same)) kept.add(record.name)
      else {
        aboveRuns = true
        if (answer === true) forced.add(record.name)
      }
    }
    return kept
  }

  return { loadSource, staticSource, primesAsync, readFile, keptRoutes }
}
