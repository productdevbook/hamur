import type { AppContext, AsyncDataOptions, FetchOptions } from "hamur/app"
import { isPreviewMode } from "hamur/adapter"
import type { AsyncDataHandler, FetchRequest, GetCachedData, GetCachedDataCause, HandlerReference } from "hamur/adapter"

export const valueOf = <T>(value: T | (() => T)): T => (typeof value === "function" ? (value as () => T)() : value)

// A function is never a body to send, so a function `query` or `body` is a getter.
export function requestOf({ query, body, ...rest }: FetchRequest): FetchOptions {
  const request: FetchOptions = rest
  const resolvedQuery = valueOf(query)
  const resolvedBody = valueOf(body)
  if (resolvedQuery !== undefined) request.query = resolvedQuery
  if (resolvedBody !== undefined) request.body = resolvedBody
  return request
}

/** The restored payload entry's data while the app hydrates, else `undefined`. */
export function defaultGetCachedData<T>(key: string, app: AppContext): T | undefined {
  if (!app.asyncData.hydrating || isPreviewMode(app)) return undefined
  const entry = app.asyncData.get<T>(key)
  return entry?.status === "success" ? entry.data : undefined
}

/** `refresh()`, `execute()` and a `watch` change: ask `getCachedData` with their cause, run `handler` when it has nothing. */
export function refreshCached<T, R>(
  app: AppContext,
  key: string,
  handler: AsyncDataHandler<R>,
  options: AsyncDataOptions<T, R>,
  getCachedData: GetCachedData<T>,
  cause: GetCachedDataCause,
): Promise<void> {
  const cached = getCachedData(key, app, { cause })
  if (cached !== undefined) {
    app.asyncData.fetch<T, R>(key, handler, { ...options, cached })
    return Promise.resolve()
  }
  if (!app.asyncData.has(key)) app.asyncData.fetch<T, R>(key, handler, { ...options, immediate: false })
  return app.asyncData.refresh(key, handler)
}

const kept = new WeakMap<object, Set<string>>()

// Nuxt purges no entry whose caller reads it back through its own getCachedData: the entry is that cache.
export function keepCached<T>(app: AppContext, key: string, getCachedData: GetCachedData<T>): void {
  if (getCachedData === defaultGetCachedData) return
  let keys = kept.get(app.asyncData)
  if (!keys) kept.set(app.asyncData, (keys = new Set()))
  if (keys.has(key)) return
  keys.add(key)
  app.asyncData.subscribe(key, () => {})
}

/** The run's signal, combined with a `signal` the caller gave to `useFetch`. */
export const signalOf = (own: AbortSignal | undefined, run: AbortSignal): AbortSignal =>
  own ? AbortSignal.any([own, run]) : run

/** The call of `useAsyncData(fn, input)`: in process with the request's event on the server, through the stub in the browser. */
export const callHandler =
  <R>(app: AppContext, fn: HandlerReference, input: unknown): AsyncDataHandler<R> =>
  ({ signal }) =>
    (fn as (input: unknown, init: { signal: AbortSignal; event: AppContext["event"] }) => Promise<R>)(input, {
      signal,
      event: app.event,
    })
