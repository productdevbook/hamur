import { isRef, toValue } from "vue"
import type { MaybeRefOrGetter } from "vue"
import type { AppContext, AsyncDataOptions } from "hamur/app"
import { isPreviewMode } from "hamur/adapter"
import type { AsyncDataHandler, GetCachedData, GetCachedDataCause } from "hamur/adapter"

const isPlain = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== "object") return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** A `titleTemplate` and a script's `innerHTML` may be functions of their own, not getters. */
const plainFunction = (key: string | undefined, list: string | undefined) =>
  key === "titleTemplate" || (list === "script" && key === "innerHTML")

function unwrap(value: unknown, getters: boolean, key?: string, list?: string): unknown {
  if (isRef(value)) return unwrap(value.value, getters, key, list)
  if (getters && typeof value === "function" && !plainFunction(key, list)) return unwrap(value(), getters, key, list)
  if (Array.isArray(value)) return value.map((item) => unwrap(item, getters, undefined, key))
  if (isPlain(value))
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, unwrap(item, getters, name, list)]))
  return value
}

/** Whether head input holds a ref or a getter at any depth (a `titleTemplate` function and a script's `innerHTML` function are plain values). */
export function hasReactive(value: unknown, key?: string, list?: string): boolean {
  if (isRef(value) || (typeof value === "function" && !plainFunction(key, list))) return true
  if (Array.isArray(value)) return value.some((item) => hasReactive(item, undefined, key))
  if (isPlain(value)) return Object.entries(value).some(([name, item]) => hasReactive(item, name, list))
  return false
}

/** `toValue` of an option, then every ref nested in plain objects and arrays replaced by its value, in a new object. With `getters` (head input) a nested function is called too, except `titleTemplate`. */
export const deepToValue = (source: MaybeRefOrGetter<unknown>, getters = false): unknown =>
  unwrap(toValue(source), getters)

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
