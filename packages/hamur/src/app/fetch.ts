import { loadChunk } from "./chunk.ts"
import {
  createFetchLoop,
  hookList,
  withStream,
  type $Fetch,
  type FetchContext,
  type FetchOptions,
} from "../shared/fetch.ts"
import { noteCall, notePrincipal } from "./authz.ts"
import { dropCachedData } from "./data.ts"
import { isOnline, markNetworkError } from "./online.ts"
import { serverSide } from "./server-side.ts"

declare global {
  interface ImportMeta {
    /** Set by the build's `define`; `undefined` where no build ran, which reads as the client. */
    readonly server?: boolean
  }
}

/** The options of `hamur/app`'s `createFetch`; the server's `local`, `event`, `cookies`, `hooks` and `binding` are `hamur/server`'s. */
export interface AppFetchOptions {
  /** `app.baseURL`: joined before a URL starting with `/` when the call passes no `baseURL`. A function is read on every call. */
  baseURL?: string | (() => string | undefined)
}

const loadStream = () => loadChunk(() => import("../shared/fetch-stream.ts"))

let clientBase: string | undefined

/** Called by the client entry with `app.baseURL`, which the browser `$fetch` puts before URLs starting with `/`. */
export function setFetchBaseURL(baseURL: string): void {
  clientBase = baseURL
}

/** `base`, with a call whose method is not GET dropping the client's kept read values when it is sent and when it ends. */
export function droppingCache(base: $Fetch): $Fetch {
  const raw = (<T>(url: string, options?: FetchOptions) => {
    if ((options?.method ?? "GET").toUpperCase() === "GET") return base.raw<T>(url, options)
    dropCachedData()
    const call = noteCall()
    const onResponse = [
      ({ response, options: { method } }: FetchContext) => {
        if (!/^(?:HEAD|OPTIONS)$/i.test(method)) notePrincipal(response!, call)
      },
      ...hookList(options?.onResponse),
    ]
    return base.raw<T>(url, { ...options, onResponse }).finally(dropCachedData)
  }) as $Fetch["raw"]
  const client = (async (url: string, options?: FetchOptions) => (await raw(url, options)).data) as $Fetch
  client.raw = raw
  client.create = (defaults, { fetch = client } = {}) => base.create(defaults, { fetch })
  return withStream(client, loadStream)
}

/**
 * `base`, with a GET or HEAD whose `fetch` rejected with a `TypeError` (not an abort) while the browser was offline
 * marked as a network error for `app.offlineRetry`; a CORS or body `TypeError` looks the same, so online it is not marked.
 */
function markingNetwork(base: $Fetch): $Fetch {
  const raw = (<T>(url: string, options?: FetchOptions) => {
    const method = (options?.method ?? "GET").toUpperCase()
    return base.raw<T>(url, options).catch((error: unknown) => {
      if (
        error instanceof TypeError &&
        (method === "GET" || method === "HEAD") &&
        !isOnline() &&
        !options?.signal?.aborted
      )
        markNetworkError(error)
      throw error
    })
  }) as $Fetch["raw"]
  const client = (async (url: string, options?: FetchOptions) => (await raw(url, options)).data) as $Fetch
  client.raw = raw
  client.create = (defaults, { fetch = client } = {}) => base.create(defaults, { fetch })
  return withStream(client, loadStream)
}

/** A client bound on its first call, so making one at module scope never reads the server side early. */
function boundOnCall(resolve: () => $Fetch): $Fetch {
  let bound: $Fetch | undefined
  const current = () => (bound ??= resolve())
  const raw = (<T>(url: string, options?: FetchOptions) => current().raw<T>(url, options)) as $Fetch["raw"]
  const client = (async (url: string, options?: FetchOptions) => (await raw(url, options)).data) as $Fetch
  client.raw = raw
  client.stream = ((url: string, options?: FetchOptions) => current().stream(url, options)) as $Fetch["stream"]
  client.create = ((...args: Parameters<$Fetch["create"]>) =>
    boundOnCall(() => current().create(...args))) as $Fetch["create"]
  return client
}

/** A client of its own; in the browser its non-GET calls drop the client's kept read values as `$fetch`'s do. */
export function createFetch(options?: AppFetchOptions): $Fetch {
  return import.meta.server
    ? boundOnCall(() => serverSide("hamur/app createFetch").createFetch(options))
    : droppingCache(markingNetwork(createFetchLoop(options)))
}

/** `$fetch` without the cache drop, for calls known not to change server data (a GraphQL query sent with POST). */
export const readingFetch: $Fetch = import.meta.server
  ? boundOnCall(() => serverSide("hamur/app $fetch").$fetch)
  : /* @__PURE__ */ markingNetwork(/* @__PURE__ */ createFetchLoop({ baseURL: () => clientBase }))

/** In process on the server; a plain `fetch` client in the browser. Both put `app.baseURL` before a URL starting with `/`. */
export const $fetch: $Fetch = import.meta.server ? readingFetch : /* @__PURE__ */ droppingCache(readingFetch)
