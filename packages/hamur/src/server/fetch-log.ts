import { requestOf, type RequestInput } from "../shared/request-input.ts"
import type { FetchCall } from "../shared/fetch.ts"

/** What `devServer.logFetches` hands the server; unset, no `$fetch` call writes a record. */
export interface FetchLogOptions {
  fullUrl: boolean
}

export type FetchCacheState = "hit" | "miss" | "stale"

let options: FetchLogOptions | undefined

export function setFetchLog(next: FetchLogOptions | undefined): void {
  options = next
}

export const fetchLogOptions = (): FetchLogOptions | undefined => options

const states = new WeakMap<Request, FetchCacheState>()

/** The cache layer notes what it did for an in-process request, so the `$fetch` that sent it can say so. */
export function noteCacheState(request: RequestInput, state: FetchCacheState): void {
  if (options) states.set(requestOf(request), state)
}

export const cacheStateOf = (request: Request): FetchCacheState | undefined => states.get(request)

const sent = new WeakMap<FetchCall, Request>()
const logging = new WeakSet<FetchCall>()
const logged = new WeakSet<Request>()

/** The call will write a fetch record, so the request it sends needs no request line of its own. */
export function logCall(call: FetchCall): void {
  logging.add(call)
}

export function noteSentRequest(call: FetchCall, request: Request): void {
  sent.set(call, request)
  if (logging.has(call)) logged.add(request)
}

/** True for a request whose call writes a fetch record. */
export const hasFetchRecord = (request: Request | undefined): boolean => request !== undefined && logged.has(request)

export const sentRequestOf = (call: FetchCall): Request | undefined => sent.get(call)

/** The call's URL as the line shows it: no query or fragment unless `fullUrl`, which adds the origin of an in-process one. */
export function shownTarget(target: string, origin: string | undefined, fullUrl: boolean): string {
  if (fullUrl) return origin === undefined ? target : `${origin}${target}`
  const end = target.search(/[?#]/)
  return end === -1 ? target : target.slice(0, end)
}
