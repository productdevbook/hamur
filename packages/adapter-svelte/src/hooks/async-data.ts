import { getContext, onDestroy, untrack } from "svelte"
import { createSubscriber } from "svelte/reactivity"
import type {
  $Fetch,
  FetchCheckedInput,
  FetchInputField,
  PickFrom,
  AsyncDataEntry,
  FetchData,
  AsyncDataOptions,
  AsyncDataStatus,
  HamurError,
} from "hamur/app"
import { clearAsyncData } from "hamur/app"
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
  isHandlerReference,
  isPending,
  markWaiting,
  resolveCallOptions,
  defaultGetCachedData,
  fetchSlots,
  handlerSlots,
  askCached,
  asyncDataSlot,
  asyncDataWatch,
  keepCached,
  refreshCached,
  valueOf,
  asyncDataOf,
} from "hamur/adapter"
import { watch, watchPre } from "../effect.svelte.ts"
import { watchSources } from "../watch-sources.svelte.ts"
import { NEVER_HYDRATED_KEY } from "../contexts.ts"
import { useHeldApp } from "./held-app.ts"

const isServer = typeof document === "undefined"

export function useAsyncDataEntry<T = unknown>(key: string): { data: T | undefined }
export function useAsyncDataEntry<I, O>(fn: Handler<I, O>, input?: I): { data: O | undefined }
export function useAsyncDataEntry<T = unknown>(
  target: string | HandlerReference,
  input?: unknown,
): { data: T | undefined } {
  const key = typeof target === "string" ? target : asyncDataKey(target, input)
  const store = asyncDataOf(useHeldApp())
  const subscribe = createSubscriber((update) => store.subscribe(key, update))
  return {
    get data() {
      subscribe()
      return store.get<T>(key)?.data
    },
    set data(next: T | undefined) {
      store.setData(key, next)
    },
  }
}

export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
  AsyncDataOptions<T, R, D>,
  "pick"
> {
  /** Getters whose change re-runs the handler. `false` is accepted and does nothing: nothing watches implicitly. */
  watch?: ReadonlyArray<() => unknown> | false
  getCachedData?: GetCachedData<NoInfer<T>>
  /** Top-level keys of an object result to keep. */
  pick?: readonly K[]
}

export interface UseAsyncDataResult<T, D = undefined> {
  readonly data: T | D
  readonly error: HamurError | undefined
  readonly status: AsyncDataStatus
  /** `status === "pending"`, or `idle` without data under `app.asyncData.pendingWhenIdle`. */
  readonly pending: boolean
  refresh(): Promise<void>
  /** The same function as `refresh`. */
  execute(): Promise<void>
  /** Resets the entry of the current key to `idle` (`clearAsyncData`). */
  clear(): void
}

export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
  extends FetchRequest, UseAsyncDataOptions<T, R, K, D> {
  /** The store key, instead of the one derived from the url and the request. */
  key?: string
}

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
  key: string | (() => string),
  handler: AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useAsyncData<R, T = R, K extends keyof T & string = never>(
  key: string | (() => string),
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
  if (!isHandlerReference(first))
    return keyedAsyncData(first as string | (() => string), () => second as AsyncDataHandler<unknown>, options)
  const app = useHeldApp()
  const { keyOf, handlerFor } = asyncDataSlot(() => handlerSlots<unknown>(app, first as HandlerReference, second))
  return keyedAsyncData(keyOf, handlerFor, options)
}

function keyedAsyncData<T, R, K extends keyof T & string = never, D = T>(
  key: string | (() => string),
  handlerFor: (key: string) => AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D>,
): UseAsyncDataResult<PickFrom<T, K>, D> {
  const app = useHeldApp()
  const store = asyncDataOf(app)
  const never = getContext<boolean | undefined>(NEVER_HYDRATED_KEY) === true
  const {
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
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
  const fetchWith = (name: string, cached: T | undefined) => {
    store.neverHydrated(name, never)
    keepCached(app, name, getCachedData)
    return store.fetch<T, R>(name, handlerFor(name), { ...settings, cached })
  }
  const initial = (name: string) => fetchWith(name, askCached(app, name, getCachedData, "initial"))
  const again = (cause: GetCachedDataCause) =>
    refreshCached(app, active, handlerFor(active), settings, getCachedData, cause)
  let active = valueOf(key)
  let started = initial(active).status === "pending"
  if (started && isServer) markWaiting(store)
  const hold = (name: string) => (isServer ? () => {} : store.subscribe(name, () => {}))
  let held = hold(active)
  let unhook = store.onRefresh(active, () => again("refresh:hook"))
  onDestroy(() => unhook())
  if (!isServer) onDestroy(() => held())
  const idle: AsyncDataEntry<T> = {
    data: init?.() as T | undefined,
    error: undefined,
    status: "idle",
    promise: undefined,
  }
  let rekey: (() => void) | undefined
  const subscribe = createSubscriber((update) => {
    let unsubscribe = store.subscribe(active, update)
    rekey = () => {
      unsubscribe()
      unsubscribe = store.subscribe(active, update)
      update()
    }
    return () => {
      unsubscribe()
      rekey = undefined
    }
  })
  const read = () => {
    subscribe()
    return store.get<T>(active) ?? idle
  }
  if (typeof key === "function") {
    watchPre(() => {
      const next = key()
      if (next === active) return
      active = next
      started = untrack(() => initial(next)).status === "pending"
      const previous = held
      held = hold(next)
      unhook()
      unhook = store.onRefresh(next, () => again("refresh:hook"))
      previous()
      rekey?.()
    })
  }
  if (sources && sources.length) {
    const changed = asyncDataWatch()
    const values = watchSources(sources)
    watch(() => {
      if (changed(valueOf(key), [values()], started)) untrack(() => void again("watch"))
    })
  }
  const refresh = () => again("refresh:manual")
  return {
    get data() {
      return read().data as PickFrom<T, K> | D
    },
    get error() {
      return read().error
    },
    get status() {
      return read().status
    },
    get pending() {
      return isPending(app, read())
    },
    refresh,
    execute: refresh,
    clear: () => clearAsyncData(app, active),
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
  url: U | (() => U),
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
  url: U | (() => U),
  options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useFetch<T = unknown, R = T, K extends keyof T & string = never, D = T>(
  url: string | (() => string),
  options: UseFetchOptions<T, R, K, D> = {},
): UseAsyncDataResult<PickFrom<T, K>, D> {
  return fetchWith<T, R, K, D>(undefined, url, options)
}

function fetchWith<T, R, K extends keyof T & string, D>(
  client: $Fetch | undefined,
  url: string | (() => string),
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
    watch: sources,
    getCachedData,
    ...rest
  } = options
  const fetcher = client ?? useHeldApp().fetch
  const { keyOf, handlerFor } = asyncDataSlot(() => fetchSlots<R>(url, rest, fetcher, key))
  return keyedAsyncData<T, R, K, D>(keyOf, handlerFor, {
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    watch: sources,
    getCachedData,
  })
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
