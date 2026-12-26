import { use, useCallback, useContext, useEffect, useRef, useSyncExternalStore } from "react"
import type {
  Handler,
  AsyncDataHandler,
  FetchRequest,
  GetCachedData,
  GetCachedDataCause,
  HandlerReference,
} from "hamur/adapter"
import {
  asyncDataArguments,
  asyncDataKey,
  fetchKey,
  isHandlerReference,
  isPending,
  resolveCallOptions,
  callHandler,
  defaultGetCachedData,
  askCached,
  asyncDataWatch,
  keepCached,
  refreshCached,
  requestOf,
  signalOf,
  valueOf,
  asyncDataOf,
} from "hamur/adapter"
import type {
  $Fetch,
  FetchCheckedInput,
  FetchInputField,
  PickFrom,
  AsyncDataOptions,
  FetchData,
  AsyncDataStatus,
  HamurError,
} from "hamur/app"
import { clearAsyncData, $fetch } from "hamur/app"
import { LazyPartContext, NeverHydratedContext } from "../contexts.ts"
import { lazyWaiting } from "../lazy-hydration.ts"
import { useHeldApp } from "./held-app.ts"

const isServer = typeof window === "undefined"

export function useAsyncDataEntry<T = unknown>(key: string): { data: T | undefined; setData(data: T): void }
export function useAsyncDataEntry<I, O>(fn: Handler<I, O>, input?: I): { data: O | undefined; setData(data: O): void }
export function useAsyncDataEntry<T = unknown>(
  target: string | HandlerReference,
  input?: unknown,
): { data: T | undefined; setData(data: T): void } {
  const key = typeof target === "string" ? target : asyncDataKey(target, input)
  const app = useHeldApp()
  const subscribe = useCallback((listener: () => void) => asyncDataOf(app).subscribe(key, listener), [app, key])
  const read = () => asyncDataOf(app).get<T>(key)?.data
  const data = useSyncExternalStore(subscribe, read, read)
  const setData = useCallback((next: T) => asyncDataOf(app).setData(key, next), [app, key])
  return { data, setData }
}

export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
  AsyncDataOptions<T, R, D>,
  "pick"
> {
  /** Values that re-run the handler when they change. `false` is accepted and does nothing: nothing watches implicitly. */
  watch?: readonly unknown[] | false
  getCachedData?: GetCachedData<NoInfer<T>>
  /** Top-level keys of an object result to keep. */
  pick?: readonly K[]
}

export interface UseAsyncDataResult<T, D = undefined> {
  data: T | D
  error: HamurError | undefined
  status: AsyncDataStatus
  /** `status === "pending"`, or `idle` without data under `app.asyncData.pendingWhenIdle`. */
  pending: boolean
  refresh(): Promise<void>
  /** The same function as `refresh`. */
  execute(): Promise<void>
  /** Resets the entry of this key to `idle` (`clearAsyncData`). */
  clear(): void
}

export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
  extends FetchRequest, UseAsyncDataOptions<T, R, K, D> {
  /** The store key, instead of the one derived from the url and the request. */
  key?: string
}

// Keys whose first call ran in a render that has not committed yet, with the promise it suspended on: a suspended render
// is retried with fresh refs and must call use() with that promise again, or React warns about a conditional use().
const mounting = new WeakMap<object, Map<string, Promise<void> | undefined>>()

export function useAsyncData<I, R, T = R, K extends keyof T & string = never, D = T>(
  fn: Handler<I, R>,
  input: NoInfer<I> | (() => NoInfer<I>) | undefined,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useAsyncData<I, R, T = R, K extends keyof T & string = never>(
  fn: Handler<I, R>,
  input?: NoInfer<I> | (() => NoInfer<I>),
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
  keyOrGetter: string | (() => string),
  handler: AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useAsyncData<R, T = R, K extends keyof T & string = never>(
  keyOrGetter: string | (() => string),
  handler: AsyncDataHandler<R>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useAsyncData(...args: unknown[]): UseAsyncDataResult<any, any> {
  const [first, second, given] = asyncDataArguments("useAsyncData", args) as [
    string | (() => string) | HandlerReference,
    unknown,
    UseAsyncDataOptions<any, any, any, any> | undefined,
  ]
  const options = given ?? {}
  const app = useHeldApp()
  if (!isHandlerReference(first))
    return keyedAsyncData(first as string | (() => string), second as AsyncDataHandler<unknown>, options)
  const input = valueOf(second)
  return keyedAsyncData(
    asyncDataKey(first as HandlerReference, input),
    callHandler(app, first as HandlerReference, input),
    options,
  )
}

function keyedAsyncData<T, R, K extends keyof T & string, D>(
  keyOrGetter: string | (() => string),
  handler: AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D>,
): UseAsyncDataResult<PickFrom<T, K>, D> {
  const key = valueOf(keyOrGetter)
  const app = useHeldApp()
  const store = asyncDataOf(app)
  store.neverHydrated(key, useContext(NeverHydratedContext))
  const inLazyPart = useContext(LazyPartContext)
  const {
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    watch,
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
  let pending = mounting.get(store)
  if (!pending) mounting.set(store, (pending = new Map()))
  const mounted = useRef<string | undefined>(undefined)
  const startedRead = useRef(false)
  const initial = mounted.current !== key && !pending.has(key)
  if (initial) {
    pending.set(key, undefined)
    keepCached(app, key, getCachedData)
  }
  const entry = store.fetch<T, R>(
    key,
    handler,
    initial ? { ...settings, cached: askCached(app, key, getCachedData, "initial") } : settings,
  )
  if (mounted.current !== key) startedRead.current = entry.status === "pending"
  useEffect(() => {
    mounted.current = key
    mounting.get(store)?.delete(key)
  }, [store, key])
  const shown = useRef(false)
  if (!shown.current) {
    if (entry.status === "pending" && entry.promise && (isServer || (!lazy && server !== false)))
      pending.set(key, entry.promise)
    const suspended = pending.get(key)
    if (suspended) {
      if (inLazyPart && isServer) lazyWaiting.add(store)
      use(suspended)
    }
  }
  shown.current = true
  const subscribe = useCallback((listener: () => void) => store.subscribe(key, listener), [store, key])
  const get = () => store.get<T>(key) ?? entry
  const current = useSyncExternalStore(subscribe, get, get)
  const latest = useRef({ handler, settings, getCachedData })
  latest.current = { handler, settings, getCachedData }
  const again = (cause: GetCachedDataCause) =>
    refreshCached(app, key, latest.current.handler, latest.current.settings, latest.current.getCachedData, cause)
  const refresh = useCallback(() => again("refresh:manual"), [app, key])
  useEffect(() => store.onRefresh(key, () => again("refresh:hook")), [store, key])
  const watched = useRef<ReturnType<typeof asyncDataWatch> | undefined>(undefined)
  useEffect(() => {
    const changed = (watched.current ??= asyncDataWatch())
    if (changed(key, watch || [], startedRead.current)) void again("watch")
  }, [key, ...(watch || [])])
  const clear = () => clearAsyncData(app, key)
  return {
    data: current.data as PickFrom<T, K> | D,
    error: current.error,
    status: current.status,
    pending: isPending(app, current),
    refresh,
    execute: refresh,
    clear,
  }
}

/** What a literal `useFetch` call is checked against; any other call stays loose. */
type FetchInput<X> = X extends { key: infer K extends string; input: infer I }
  ? FetchInputField<I, K, I | (() => I)>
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
  url: U | (() => U),
  options?: Unkeyed<UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D>, FetchCheckedInput<U, M, B>> &
    FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
export function useFetch<
  T = unknown,
  R = T,
  K extends keyof T & string = never,
  D = T,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  urlOrGetter: U | (() => U),
  options: Unkeyed<UseFetchOptions<T, R, K, D>, FetchCheckedInput<U, M, B>> & { default: () => D } & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useFetch<
  T = unknown,
  R = T,
  K extends keyof T & string = never,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  urlOrGetter: U | (() => U),
  options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useFetch<T = unknown, R = T, K extends keyof T & string = never, D = T>(
  urlOrGetter: string | (() => string),
  options: UseFetchOptions<T, R, K, D> = {},
): UseAsyncDataResult<PickFrom<T, K>, D> {
  return fetchWith<T, R, K, D>(undefined, urlOrGetter, options)
}

function fetchWith<T, R, K extends keyof T & string, D>(
  client: $Fetch | undefined,
  urlOrGetter: string | (() => string),
  options: UseFetchOptions<T, R, K, D>,
): UseAsyncDataResult<PickFrom<T, K>, D> {
  const {
    key,
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    watch,
    getCachedData,
    ...rest
  } = options
  const url = valueOf(urlOrGetter)
  const request = requestOf(rest)
  const app = useHeldApp()
  const fetcher = client ?? app.fetch ?? $fetch
  return useAsyncData<R, T, K, D>(
    key ?? fetchKey(url, request),
    ({ signal }) => fetcher<R>(url, { ...request, signal: signalOf(request.signal, signal) }),
    { server, lazy, default: init as () => D, transform, immediate, dedupe, pick, watch, getCachedData },
  )
}

/** `createUseFetch` defaults change what a call sends (method, body, query, baseURL), so its calls check nothing. */
interface UseFetchLoose {
  <U extends string, M extends string = "GET", K extends keyof FetchData<U, M> & string = never, D = undefined>(
    url: U | (() => U),
    options?: UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D> & { method?: M },
  ): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never, D = T>(
    url: string | (() => string),
    options: UseFetchOptions<T, R, K, D> & { default: () => D },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never>(
    url: string | (() => string),
    options?: UseFetchOptions<T, R, K, undefined>,
  ): UseAsyncDataResult<PickFrom<T, K>>
}

type AnyFetchOptions = UseFetchOptions<any, any, any, any>

/** `useFetch` with `defaults` under every call's options; `$fetch` replaces the request-bound client, e.g. a `$fetch.create` one. */
export function createUseFetch(
  defaults: AnyFetchOptions | ((options: AnyFetchOptions) => AnyFetchOptions),
  { $fetch: client }: { $fetch?: $Fetch } = {},
): UseFetchLoose {
  return ((url: string | (() => string), options?: AnyFetchOptions) =>
    fetchWith(client, url, resolveCallOptions(defaults, options))) as unknown as UseFetchLoose
}

/** `useAsyncData` with `defaults` under every call's options. */
export function createUseAsyncData(
  defaults:
    | UseAsyncDataOptions<any, any, any, any>
    | ((options: UseAsyncDataOptions<any, any, any, any>) => UseAsyncDataOptions<any, any, any, any>),
): typeof useAsyncData {
  return ((...args: unknown[]) => {
    const [first, second, options] = asyncDataArguments("useAsyncData", args)
    return useAsyncData(
      first as never,
      second as never,
      resolveCallOptions(defaults, options as UseAsyncDataOptions<any, any, any, any> | undefined),
    )
  }) as typeof useAsyncData
}

export const useLazyFetch: typeof useFetch = ((url: string | (() => string), options?: AnyFetchOptions) =>
  useFetch(url, { ...options, lazy: true })) as typeof useFetch

export const useLazyAsyncData: typeof useAsyncData = ((...args: unknown[]) => {
  const [first, second, options] = asyncDataArguments("useLazyAsyncData", args)
  return useAsyncData(first as never, second as never, {
    ...(options as UseAsyncDataOptions<any, any, any, any>),
    lazy: true,
  })
}) as typeof useAsyncData
