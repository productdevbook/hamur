import type { ResolvedRoute } from "../../adapter/types.ts"
import { parsePagePath } from "../../router/index.ts"
import { searchNames } from "../../shared/page-reads.ts"
import { narrowSearch } from "../../shared/payload-key.ts"
import { peekChunk } from "../chunk.ts"
import { hasPayloadFile, isEmptyPayload, type ClientPaths } from "../client-paths.ts"
import {
  createPartReader,
  isPrerenderedData,
  payloadListURL,
  payloadURL,
  type DataResult,
  type PartReader,
} from "../data.ts"
import { setDevStaleTime } from "../dev-reads.ts"
import type { MiddlewareRecord } from "../middleware.ts"
import type { DataCacheOptions, NavigatorOptions } from "./index.ts"
import { EMPTY_PAYLOAD, fetchPayloadList, type PayloadList } from "./payload-list.ts"
import type { NavigatorState } from "./state.ts"
import { createHeldPayloads } from "../prefetch.ts"
import { isPreviewMode } from "../preview.ts"
import { whenAppReady } from "../ready.ts"
import { metaOf, type LayoutMap, type LazyRoute, type PageModule, type TableMatch } from "../routes.ts"

const ownParamNames = /* @__PURE__ */ new WeakMap<LazyRoute, string[]>()

/** The params a route's own path pattern uses (`/dash/:id` uses `id`, `/dash` none). */
export function ownParams(record: LazyRoute): string[] {
  let names = ownParamNames.get(record)
  if (!names) {
    names = parsePagePath(record.path).flatMap((segment) =>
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

/** Where a navigation takes a page's data from: its payload file's URL, or `EMPTY_PAYLOAD` for a key the payload list names empty. */
export type PayloadSource = string | DataResult

/** What the payload files of a navigation read of `createNavigator`'s closure: the navigator state, whose `drops` it writes too. */
export interface PayloadState {
  readonly app: NavigatorOptions["app"]
  readonly baseURL: string
  readonly paths: ClientPaths
  readonly middleware: MiddlewareRecord[]
  readonly layouts: LayoutMap
  readonly fetcher: NavigatorOptions["fetch"]
  readonly publicPath: string
  readonly subresource: NavigatorOptions["subresource"]
  readonly documentParts: PartReader | undefined
  readonly dom: boolean
  readonly dataOptions: DataCacheOptions

  readonly shownPages: WeakMap<LazyRoute, PageModule>
  readonly state: NavigatorState

  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
  dropReads(): void
}

export function createPayload(context: PayloadState) {
  const {
    app,
    baseURL,
    paths,
    middleware,
    layouts,
    fetcher,
    publicPath,
    subresource,
    documentParts,
    dom,
    dataOptions,
    loadModules,
    dropReads,
    shownPages,
    state,
  } = context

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

  /**
   * The payload list says the page of `match` has no file to read; `undefined` where the list does not name every page that has
   * one. Every page of an unread list reads its file.
   */
  function needsNoFile(match: TableMatch): boolean | Promise<boolean> | undefined {
    if (paths.payloads !== "all") return undefined
    return withList((list) => !!list && !list.unread && !hasPayloadFile(match.path, paths, list.paths))
  }

  /**
   * Whether route middleware applies to `chain`, which sees the whole query: a module's global middleware or a page's
   * `meta.middleware`; `undefined` while a page's module is not loaded.
   */
  function middlewareApplies(chain: LazyRoute[]): boolean | undefined {
    if (middleware.length) return true
    const modules = chain.map((record) => shownPages.get(record))
    if (modules.some((mod) => mod === undefined)) return undefined
    return modules.some((mod) => metaOf(mod!).middleware !== undefined)
  }

  /**
   * The query of the payload key of the page at `search` whose chain is `chain`: `search` narrowed to the `searchParam()` names of
   * the reads, of every layout and the chain, or the whole query sorted when route middleware applies (`whole`). A static build
   * writes one file for a path, so no name of a read counts there.
   */
  function payloadQuery(search: string, chain: LazyRoute[], whole: boolean): string {
    const reading = isPrerenderedData() ? [] : [...Object.values(layouts), ...chain]
    const keys = whole ? new URLSearchParams(search).keys() : reading.flatMap(({ reads }) => searchNames(reads))
    return narrowSearch(search, keys).slice(1)
  }

  /**
   * A navigation to `url` reads its payload file: another path, or another key's query. Unknown middleware leaves it to
   * `payloadSource`.
   */
  function otherFile(url: URL, chain: LazyRoute[]): boolean {
    const at = state.rendered.indexOf("?")
    if ((at < 0 ? state.rendered : state.rendered.slice(0, at)) !== url.pathname) return true
    const whole = middlewareApplies(chain)
    if (whole === undefined) return true
    return payloadQuery(url.search, chain, whole) !== payloadQuery(at < 0 ? "" : state.rendered.slice(at), chain, whole)
  }

  /**
   * The payload file a server preset's page at `url` is read from instead of running its reads, or `EMPTY_PAYLOAD` when the payload
   * list names its key empty; none without a payload key or in preview mode. A promise only while `_payloads.json` or, for a URL with
   * a query and no `whole`, the page's module is on its way.
   */
  function payloadSource(
    url: URL,
    match: TableMatch,
    whole = middlewareApplies(match.chain),
  ): PayloadSource | undefined | Promise<PayloadSource | undefined> {
    if (isPrerenderedData() || isPreviewMode(app)) return undefined
    if (whole === undefined && url.search)
      return loadModules(match.chain, false).then(
        () => (middlewareApplies(match.chain) === undefined ? undefined : payloadSource(url, match)),
        () => undefined,
      )
    const query = payloadQuery(url.search, match.chain, whole === true)
    const { path } = match
    return withList((list) =>
      !query && list && isEmptyPayload(path, list.empty)
        ? EMPTY_PAYLOAD
        : hasPayloadFile(path, paths, list?.paths, query)
          ? payloadURL(baseURL, path, query)
          : undefined,
    )
  }

  const heldPayloads = createHeldPayloads()

  /** What `refresh()` and a mutation's success do at their call: the values of the reads go. */
  function dropAll(): void {
    state.drops++
    dropReads()
  }

  function cacheTimes(meta: ResolvedRoute["meta"] | undefined): {
    staleTime: number
    gcTime: number
    background: boolean
  } {
    return {
      staleTime: typeof meta?.staleTime === "number" ? meta.staleTime : (dataOptions.staleTime ?? 0),
      gcTime: typeof meta?.gcTime === "number" ? meta.gcTime : (dataOptions.gcTime ?? 300_000),
      background: dataOptions.staleReload !== "blocking",
    }
  }

  if (import.meta.dev !== false) setDevStaleTime(() => cacheTimes(state.currentRoute?.meta).staleTime)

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

  return {
    readPart,
    readPayloadList,
    withList,
    needsNoFile,
    payloadQuery,
    middlewareApplies,
    otherFile,
    payloadSource,
    heldPayloads,
    dropAll,
    cacheTimes,
    heldModules,
  }
}
