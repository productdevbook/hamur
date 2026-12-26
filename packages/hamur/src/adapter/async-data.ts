import { asyncDataKey, FROM_PAGE } from "../app/async-data.ts"
import type { AsyncDataOptions, HandlerReference } from "../app/async-data.ts"
import type { AppContext } from "../app/app.ts"
import { $fetch } from "../app/fetch.ts"
import { fetchKey } from "../app/fetch-key.ts"
import { isPreviewMode } from "../app/preview.ts"
import type { $Fetch, FetchOptions } from "../shared/fetch.ts"
import type { AsyncDataHandler, FetchRequest, GetCachedData, GetCachedDataCause } from "./api.ts"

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

/** A getter fetch key; each key's handler fetches the url and request that key was made from. */
export function fetchSlots<R>(
  url: string | (() => string),
  options: FetchRequest,
  fetcher: $Fetch = $fetch,
  fixedKey?: string,
): { keyOf: () => string; handlerFor: (key: string) => AsyncDataHandler<R> } {
  const requests = new Map<string, { url: string; request: FetchOptions }>()
  return {
    keyOf() {
      const target = valueOf(url)
      const request = requestOf(options)
      const key = fixedKey ?? fetchKey(target, request)
      requests.set(key, { url: target, request })
      return key
    },
    handlerFor(key) {
      const { url: target, request } = requests.get(key)!
      return ({ signal }) => fetcher<R>(target, { ...request, signal: signalOf(request.signal, signal) })
    },
  }
}

/** The key of `useAsyncData(fn, input)` for the input as it reads now; each key's handler calls `fn` with the input that key was made from. */
export function handlerSlots<R>(
  app: AppContext,
  fn: HandlerReference,
  input: unknown,
): { keyOf: () => string; handlerFor: (key: string) => AsyncDataHandler<R> } {
  const inputs = new Map<string, unknown>()
  return {
    keyOf() {
      const value = valueOf(input)
      const key = asyncDataKey(fn, value)
      inputs.set(key, value)
      return key
    },
    handlerFor(key) {
      const value = inputs.get(key)
      return ({ signal }) =>
        (fn as (input: unknown, init: { signal: AbortSignal; event: AppContext["event"] }) => Promise<R>)(value, {
          signal,
          event: app.event,
        })
    },
  }
}

/** The restored payload entry's data while the app hydrates; for a component's first call, what a read of the page on screen has for `key`, as `fetch` of the store takes it; else `undefined`. */
export function defaultGetCachedData<T>(
  key: string,
  app: Omit<AppContext, "head">,
  context?: { cause: GetCachedDataCause },
): T | undefined {
  if (isPreviewMode(app)) return undefined
  const { asyncData } = app
  const entry = asyncData.hydrating ? asyncData.get<T>(key) : undefined
  if (entry?.status === "success") return entry.data
  return context?.cause === "initial" && asyncData.page ? (FROM_PAGE as unknown as T) : undefined
}

/** What `getCachedData` has for `key`. Under `hamur dev` a read of `app.head` in it throws on every page, as on a built island page without `useHead`. */
export function askCached<T>(
  app: AppContext,
  key: string,
  getCachedData: GetCachedData<T>,
  cause: GetCachedDataCause,
): T | undefined {
  if (!(import.meta as { dev?: boolean }).dev) return getCachedData(key, app, { cause })
  const head = Object.getOwnPropertyDescriptor(app, "head")
  Object.defineProperty(app, "head", {
    configurable: true,
    enumerable: head?.enumerable ?? false,
    get() {
      throw new Error("getCachedData() got an app without head: set the head with useHead() in the component")
    },
  })
  try {
    return getCachedData(key, app, { cause })
  } finally {
    if (head) Object.defineProperty(app, "head", head)
    else delete (app as { head?: unknown }).head
  }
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
  const cached = askCached(app, key, getCachedData, cause)
  if (cached !== undefined) {
    app.asyncData.fetch<T, R>(key, handler, { ...options, cached })
    return Promise.resolve()
  }
  if (!app.asyncData.has(key)) app.asyncData.fetch<T, R>(key, handler, { ...options, immediate: false })
  return app.asyncData.refresh(key, handler)
}

// Nuxt purges no entry whose caller reads it back through its own getCachedData: the entry is that cache.
export function keepCached<T>(app: AppContext, key: string, getCachedData: GetCachedData<T>): void {
  if (getCachedData === defaultGetCachedData) return
  const { cachedByApp } = app.asyncData
  if (cachedByApp.has(key)) return
  cachedByApp.add(key)
  app.asyncData.subscribe(key, () => {})
}

/** The run's signal, combined with a `signal` the caller gave to the fetch composable. */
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

/** Compare the key and watch list in the same update. A read started for a new key already uses the new inputs. */
export function asyncDataWatch() {
  let previous: { key: string; values: readonly unknown[] } | undefined
  return (key: string, values: readonly unknown[], started: boolean): boolean => {
    const seen = previous
    previous = { key, values }
    if (!seen || (seen.key !== key && started)) return false
    return seen.values.length !== values.length || values.some((value, index) => !Object.is(value, seen.values[index]))
  }
}

/** Only the active key can be refreshed. Runs already started hold their own handler. */
export function asyncDataSlot<R>(
  make: () => { keyOf: () => string; handlerFor: (key: string) => AsyncDataHandler<R> },
): { keyOf: () => string; handlerFor: () => AsyncDataHandler<R> } {
  let handler: AsyncDataHandler<R>
  return {
    keyOf() {
      const slot = make()
      const key = slot.keyOf()
      handler = slot.handlerFor(key)
      return key
    },
    handlerFor: () => handler,
  }
}
