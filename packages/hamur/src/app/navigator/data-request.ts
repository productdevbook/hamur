import type { DataResult, PartReader } from "../data.ts"
import type { ClientFeatures } from "../features.ts"
import type { HeldPayloads } from "../prefetch.ts"
import type { LazyRoute, TableMatch } from "../routes.ts"
import type { BaseFunctions } from "./host.ts"
import type { createPayload, PayloadSource } from "./payload.ts"
import type { NavigatorOptions } from "./types.ts"

type PayloadPart = ReturnType<typeof createPayload>

/** A payload file's `fetch` rejected with a `TypeError`; its URL is always valid, so it is the network. */
const networkFailure = (error: unknown) => error instanceof TypeError

/** What reading a payload file for a navigation or a page prefetch reads of `createNavigator`'s closure. */
export interface DataRequestContext extends Pick<
  BaseFunctions,
  "isPrerenderedData" | "fetchData" | "fetchPayload" | "payloadURL" | "isEmptyPayload" | "EMPTY_PAYLOAD"
> {
  readonly baseURL: string
  readonly fetcher: NavigatorOptions["fetch"]
  readonly offlineRetry: boolean
  readonly features: ClientFeatures
  readonly heldPayloads: HeldPayloads
  readonly readPart: PartReader
  readonly withList: PayloadPart["withList"]
  readonly needsNoFile: PayloadPart["needsNoFile"]
  readonly payloadQuery: PayloadPart["payloadQuery"]
  readonly middlewareApplies: PayloadPart["middlewareApplies"]
}

export function createDataRequest(context: DataRequestContext) {
  const {
    baseURL,
    fetcher,
    offlineRetry,
    features,
    heldPayloads,
    readPart,
    withList,
    needsNoFile,
    payloadQuery,
    middlewareApplies,
    isPrerenderedData,
    fetchData,
    fetchPayload,
    payloadURL,
    isEmptyPayload,
    EMPTY_PAYLOAD,
  } = context

  /** The payload file a static build's page of `match` is read from, or `EMPTY_PAYLOAD` when the payload list names its key empty or the page needs no file. */
  function staticSource(match: TableMatch): PayloadSource | Promise<PayloadSource> {
    const { path } = match
    const source = (none: boolean): PayloadSource => (none ? EMPTY_PAYLOAD : payloadURL(baseURL, path))
    const none = needsNoFile(match)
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

  return { staticSource, primesAsync, readFile }
}
