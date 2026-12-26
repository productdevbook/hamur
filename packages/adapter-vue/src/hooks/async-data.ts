import type { ComputedRef, MaybeRef, MaybeRefOrGetter, Ref, WatchSource } from "vue"
import {
  computed,
  customRef,
  getCurrentInstance,
  getCurrentScope,
  inject,
  isRef,
  onScopeDispose,
  onServerPrefetch,
  reactive,
  shallowRef,
  toValue,
  watch,
} from "vue"
import type { Handler, AsyncDataHandler, GetCachedData, GetCachedDataCause, HandlerReference } from "hamur/adapter"
import {
  asyncDataArguments,
  asyncDataKey,
  fetchKey,
  isHandlerReference,
  isOpaqueBody,
  isPending,
  resolveCallOptions,
  requireApp,
  defaultGetCachedData,
  askCached,
  keepCached,
  refreshCached,
  signalOf,
  asyncDataOf,
} from "hamur/adapter"
import type {
  $Fetch,
  FetchCheckedInput,
  FetchInputField,
  AppContext,
  PickFrom,
  AsyncDataEntry,
  FetchData,
  AsyncDataOptions,
  AsyncDataStatus,
  HamurError,
  FetchOptions,
} from "hamur/app"
import { clearAsyncData, $fetch } from "hamur/app"
import { AppKey, NeverHydratedKey } from "../keys.ts"
import { deepToValue } from "../async-data.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"
import { useHeldApp } from "./held-app.ts"

export function useAsyncDataEntry<T = unknown>(key: string): { data: Ref<T | undefined> }
export function useAsyncDataEntry<I, O>(fn: Handler<I, O>, input?: I): { data: Ref<O | undefined> }
export function useAsyncDataEntry<T = unknown>(
  target: string | HandlerReference,
  input?: unknown,
): { data: Ref<T | undefined> } {
  const store = asyncDataOf(useHeldApp())
  const key =
    typeof target === "string" ? target : asyncDataKey(target, deepToValue(input as MaybeRefOrGetter<unknown>))
  const data = customRef<T | undefined>((track, trigger) => {
    if (getCurrentScope()) onScopeDispose(store.subscribe(key, trigger))
    return {
      get() {
        track()
        return store.get<T>(key)?.data
      },
      set(next) {
        store.setData(key, next)
      },
    }
  })
  return { data }
}

export const useNuxtData = useAsyncDataEntry

export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
  AsyncDataOptions<T, R, D>,
  "pick"
> {
  /** Sources that re-run the handler when they change. In `useFetch`, `false` also stops `url`, `query` and `body` from re-fetching on change. */
  watch?: WatchSource[] | false
  getCachedData?: GetCachedData<NoInfer<T>>
  /** Top-level keys of an object result to keep. */
  pick?: readonly K[]
  /** `true` makes `data` deeply reactive; the default `false` keeps it a shallow ref, tracked by replacement only. */
  deep?: boolean
}

export interface UseAsyncDataResult<T, D = undefined> {
  data: ComputedRef<T | D>
  error: ComputedRef<HamurError | undefined>
  status: ComputedRef<AsyncDataStatus>
  /** `status === "pending"`, or `idle` without data under `app.asyncData.pendingWhenIdle`. */
  pending: ComputedRef<boolean>
  refresh(): Promise<void>
  /** The same function as `refresh`. */
  execute(): Promise<void>
  /** Resets the entry of the current key to `idle` (`clearAsyncData`). */
  clear(): void
}

/** What a call returns: the values at once, and `await` gives them once the run it started has ended. */
interface AsyncDataCall<T, D = undefined> extends UseAsyncDataResult<T, D>, PromiseLike<UseAsyncDataResult<T, D>> {}

export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
  extends Omit<FetchOptions, "query" | "body">, UseAsyncDataOptions<T, R, K, D> {
  /** The store key, instead of the one derived from the url and the request. */
  key?: string
  query?: MaybeRefOrGetter<Record<string, MaybeRef<unknown>> | undefined>
  body?: MaybeRefOrGetter<unknown>
}

export function useAsyncData<I, R, T = R, K extends keyof T & string = never, D = T>(
  fn: Handler<I, R>,
  input: MaybeRefOrGetter<NoInfer<I>> | undefined,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): AsyncDataCall<PickFrom<T, K>, D>
export function useAsyncData<I, R, T = R, K extends keyof T & string = never>(
  fn: Handler<I, R>,
  input?: MaybeRefOrGetter<NoInfer<I>>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): AsyncDataCall<PickFrom<T, K>>
export function useAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
  key: MaybeRefOrGetter<string>,
  handler: AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): AsyncDataCall<PickFrom<T, K>, D>
export function useAsyncData<R, T = R, K extends keyof T & string = never>(
  key: MaybeRefOrGetter<string>,
  handler: AsyncDataHandler<R>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): AsyncDataCall<PickFrom<T, K>>
export function useAsyncData(...args: unknown[]): AsyncDataCall<any, any> {
  const [first, second, given] = asyncDataArguments("useAsyncData", args, isRef) as [
    MaybeRefOrGetter<string> | HandlerReference,
    unknown,
    UseAsyncDataOptions<any, any, any, any> | undefined,
  ]
  const options = given ?? {}
  if (!isHandlerReference(first))
    return keyedAsyncData(first as MaybeRefOrGetter<string>, () => second as AsyncDataHandler<unknown>, options)
  return handlerAsyncData(first as HandlerReference, second as MaybeRefOrGetter<unknown>, options)
}

/** `input` is read deeply inside the watch of the key, so a ref or getter in it re-keys the entry. */
function handlerAsyncData(
  fn: HandlerReference,
  input: MaybeRefOrGetter<unknown>,
  options: UseAsyncDataOptions<any, any, any, any>,
): AsyncDataCall<any, any> {
  const app = useHeldApp()
  const inputs = new Map<string, unknown>()
  const keyOf = () => {
    const value = deepToValue(input)
    const name = asyncDataKey(fn, value)
    inputs.set(name, value)
    return name
  }
  const handlerFor = (name: string): AsyncDataHandler<unknown> => {
    const value = inputs.has(name) ? inputs.get(name) : deepToValue(input)
    return ({ signal }) =>
      (fn as (input: unknown, init: { signal: AbortSignal; event: AppContext["event"] }) => Promise<unknown>)(value, {
        signal,
        event: app.event,
      })
  }
  if (getCurrentScope()) onScopeDispose(() => inputs.clear())
  return keyedAsyncData(keyOf, handlerFor, options, (name) => inputs.delete(name))
}

function keyedAsyncData<T, R, K extends keyof T & string = never, D = T>(
  key: MaybeRefOrGetter<string>,
  handlerFor: (key: string) => AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D>,
  release?: (key: string) => void,
): AsyncDataCall<PickFrom<T, K>, D> {
  const app = inject(AppKey, null)
  if (!app) requireApp("useAsyncData", HAMUR_E4104)
  const store = asyncDataOf(app)
  const never = inject(NeverHydratedKey, false)
  const {
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    deep,
    watch: sources,
    getCachedData = defaultGetCachedData,
  } = options
  const settings = {
    server,
    lazy,
    default: init as AsyncDataOptions<T, R>["default"],
    transform,
    immediate,
    dedupe,
    pick,
  }
  const first = (name: string) => {
    store.neverHydrated(name, never)
    keepCached(app, name, getCachedData)
    return store.fetch<T, R>(name, handlerFor(name), {
      ...settings,
      cached: askCached(app, name, getCachedData, "initial"),
    })
  }
  const active = shallowRef(toValue(key))
  let entry = first(active.value)
  const changes = shallowRef(0)
  const changed = () => void changes.value++
  const scoped = getCurrentScope() !== undefined
  let unsubscribe = scoped ? store.subscribe(active.value, changed) : () => {}
  let unhook = scoped ? store.onRefresh(active.value, () => again("refresh:hook")) : () => {}
  let disposed = false
  if (scoped) onScopeDispose(() => ((disposed = true), unsubscribe(), unhook()))
  const snapshot = computed<AsyncDataEntry<T>>(() => {
    void changes.value
    return store.get<T>(active.value) ?? entry
  })
  // Vue starts a new useId() prefix below a component with this hook, so the browser needs it too, pending or not.
  if (getCurrentInstance()) {
    const { promise } = entry
    onServerPrefetch(() => promise)
  }
  const again = async (cause: GetCachedDataCause) => {
    const name = active.value
    // A disposed instance holds the key only for the run, so the purge rule removes an entry nobody reads.
    const hold = disposed ? store.subscribe(name, () => {}) : undefined
    try {
      await refreshCached(app, name, handlerFor(name), settings, getCachedData, cause)
    } finally {
      hold?.()
    }
  }
  const watched = sources || []
  if (typeof key !== "string" || watched.length) {
    watch([() => toValue(key), ...watched] as const, ([next, ...values], [previous, ...before]) => {
      if (next === previous) {
        void again("watch")
        return
      }
      unsubscribe()
      unhook()
      entry = first(next)
      if (scoped) {
        unsubscribe = store.subscribe(next, changed)
        unhook = store.onRefresh(next, () => again("refresh:hook"))
      }
      active.value = next
      release?.(previous)
      if (entry.status !== "pending" && values.some((value, i) => !Object.is(value, before[i]))) void again("watch")
    })
  }
  const refresh = () => again("refresh:manual")
  const result: UseAsyncDataResult<PickFrom<T, K>, D> = {
    data: computed(() => {
      const value = snapshot.value.data
      return (deep === true && value !== null && typeof value === "object" ? reactive(value) : value) as
        PickFrom<T, K> | D
    }),
    error: computed(() => snapshot.value.error),
    status: computed(() => snapshot.value.status),
    pending: computed(() => isPending(app, snapshot.value)),
    refresh,
    execute: refresh,
    clear: () => clearAsyncData(app, active.value),
  }
  // The server renders the data of a lazy call too, so only the browser goes on without it.
  const ended = async () => {
    if (lazy && typeof document !== "undefined") return result
    for (let run = entry.promise; run; run = store.get(active.value)?.promise) await run
    return result
  }
  // Not enumerable, so a copy of the values (`{ ...useFetch(url) }`) is no promise.
  return Object.defineProperty({ ...result }, "then", {
    value: (...then: Parameters<Promise<typeof result>["then"]>) => ended().then(...then),
  }) as AsyncDataCall<PickFrom<T, K>, D>
}

type DeepRef<T> = T extends
  | Date
  | Blob
  | ArrayBufferView
  | ArrayBuffer
  | FormData
  | URLSearchParams
  | ReadableStream
  | ((...args: never[]) => unknown)
  ? T
  : MaybeRef<T extends readonly (infer E)[] ? DeepRef<E>[] : T extends object ? { [K in keyof T]: DeepRef<T[K]> } : T>

/** What a literal `useFetch` call is checked against; any other call stays loose. `query` and `body` take refs, getters and refs inside, as `deepToValue` resolves them. */
type FetchInput<X> = X extends { key: infer K extends string; input: infer I }
  ? FetchInputField<I, K, MaybeRefOrGetter<DeepRef<I>>>
  : unknown

type Unkeyed<O, X> = X extends { key: infer K extends string } ? Omit<O, K> : O

type FetchCall<U extends string, M extends string, B extends string | undefined> = {
  method?: M | string
  baseURL?: B | string
} & FetchInput<FetchCheckedInput<U, M, B>>

export function useFetch<
  U extends string,
  M extends string = "GET",
  K extends keyof FetchData<U, M> & string = never,
  D = undefined,
  B extends string | undefined = undefined,
>(
  url: MaybeRefOrGetter<U>,
  options?: Unkeyed<UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D>, FetchCheckedInput<U, M, B>> &
    FetchCall<U, M, B>,
): AsyncDataCall<PickFrom<FetchData<U, M>, K>, D>
export function useFetch<
  T = unknown,
  R = T,
  K extends keyof T & string = never,
  D = T,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  url: MaybeRefOrGetter<U>,
  options: Unkeyed<UseFetchOptions<T, R, K, D>, FetchCheckedInput<U, M, B>> & { default: () => D } & FetchCall<U, M, B>,
): AsyncDataCall<PickFrom<T, K>, D>
export function useFetch<
  T = unknown,
  R = T,
  K extends keyof T & string = never,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  url: MaybeRefOrGetter<U>,
  options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
): AsyncDataCall<PickFrom<T, K>>
export function useFetch<T = unknown, R = T, K extends keyof T & string = never, D = T>(
  url: MaybeRefOrGetter<string>,
  options: UseFetchOptions<T, R, K, D> = {},
): AsyncDataCall<PickFrom<T, K>, D> {
  return fetchWith<T, R, K, D>(undefined, url, options)
}

function fetchWith<T, R, K extends keyof T & string, D>(
  client: $Fetch | undefined,
  url: MaybeRefOrGetter<string>,
  options: UseFetchOptions<T, R, K, D>,
): AsyncDataCall<PickFrom<T, K>, D> {
  const {
    key: fixedKey,
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    deep,
    watch: sources,
    getCachedData,
    query,
    body,
    ...rest
  } = options
  const request = (): FetchOptions => {
    const resolved: FetchOptions = { ...rest }
    const resolvedQuery = deepToValue(query) as FetchOptions["query"]
    const resolvedBody = deepToValue(body)
    if (resolvedQuery !== undefined) resolved.query = resolvedQuery
    if (resolvedBody !== undefined) resolved.body = resolvedBody
    return resolved
  }
  const fetcher = client ?? useHeldApp().fetch ?? $fetch
  const requests = new Map<string, { url: string; request: FetchOptions }>()
  const keyOf = () => {
    const target = toValue(url)
    const resolved = request()
    const name = fetchKey(target, resolved)
    requests.set(name, { url: target, request: resolved })
    return name
  }
  const fixed = fixedKey !== undefined || sources === false
  const handlerFor = (name: string): AsyncDataHandler<R> => {
    const { url: target, request: resolved } = (!fixed && requests.get(name)) || {
      url: toValue(url),
      request: request(),
    }
    return ({ signal }) => fetcher<R>(target, { ...resolved, signal: signalOf(resolved.signal, signal) })
  }
  if (getCurrentScope()) onScopeDispose(() => requests.clear())
  const key = fixed ? (fixedKey ?? fetchKey(toValue(url), request())) : keyOf
  // Under a fixed key the watch only has to notice a change: a body that cannot be read counts by identity.
  const readable = () => {
    const resolved = request()
    return fetchKey(toValue(url), isOpaqueBody(resolved.body) ? { ...resolved, body: undefined } : resolved)
  }
  const opaque = () => {
    const sent = deepToValue(body)
    return isOpaqueBody(sent) ? sent : undefined
  }
  const watched = fixedKey !== undefined && sources !== false ? [...(sources ?? []), readable, opaque] : sources
  return keyedAsyncData<T, R, K, D>(
    key,
    handlerFor,
    { server, lazy, default: init, transform, immediate, dedupe, pick, deep, watch: watched, getCachedData },
    (name) => requests.delete(name),
  )
}

/** `createUseFetch` defaults change what a call sends (method, body, query, baseURL), so its calls check nothing. */
interface UseFetchLoose {
  <U extends string, M extends string = "GET", K extends keyof FetchData<U, M> & string = never, D = undefined>(
    url: MaybeRefOrGetter<U>,
    options?: UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D> & { method?: M },
  ): AsyncDataCall<PickFrom<FetchData<U, M>, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never, D = T>(
    url: MaybeRefOrGetter<string>,
    options: UseFetchOptions<T, R, K, D> & { default: () => D },
  ): AsyncDataCall<PickFrom<T, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never>(
    url: MaybeRefOrGetter<string>,
    options?: UseFetchOptions<T, R, K, undefined>,
  ): AsyncDataCall<PickFrom<T, K>>
}

type AnyFetchOptions = UseFetchOptions<any, any, any, any>

/** `useFetch` with `defaults` under every call's options; `$fetch` replaces the request-bound client, e.g. a `$fetch.create` one. */
export function createUseFetch(
  defaults: AnyFetchOptions | ((options: AnyFetchOptions) => AnyFetchOptions),
  { $fetch: client }: { $fetch?: $Fetch } = {},
): UseFetchLoose {
  return ((url: MaybeRefOrGetter<string>, options?: AnyFetchOptions) =>
    fetchWith(
      client,
      url,
      resolveCallOptions(defaults, options, (value) => deepToValue(value)),
    )) as unknown as UseFetchLoose
}

/** `useAsyncData` with `defaults` under every call's options. */
export function createUseAsyncData(
  defaults:
    | UseAsyncDataOptions<any, any, any, any>
    | ((options: UseAsyncDataOptions<any, any, any, any>) => UseAsyncDataOptions<any, any, any, any>),
): typeof useAsyncData {
  return ((...args: unknown[]) => {
    const [first, second, options] = asyncDataArguments("useAsyncData", args, isRef)
    return useAsyncData(
      first as never,
      second as never,
      resolveCallOptions(defaults, options as UseAsyncDataOptions<any, any, any, any> | undefined),
    )
  }) as typeof useAsyncData
}

export const useLazyFetch: typeof useFetch = ((url: MaybeRefOrGetter<string>, options?: AnyFetchOptions) =>
  useFetch(url, { ...options, lazy: true })) as typeof useFetch

export const useLazyAsyncData: typeof useAsyncData = ((...args: unknown[]) => {
  const [first, second, options] = asyncDataArguments("useLazyAsyncData", args, isRef)
  return useAsyncData(first as never, second as never, {
    ...(options as UseAsyncDataOptions<any, any, any, any>),
    lazy: true,
  })
}) as typeof useAsyncData
