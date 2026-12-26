import type { Accessor } from "solid-js"
import { createEffect, createMemo, createSignal, onSettled, untrack, useContext } from "solid-js"
import { isServer } from "@solidjs/web"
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
import { NeverHydratedContext } from "../contexts.ts"
import { useHeldApp } from "./held-app.ts"

export function useAsyncDataEntry<T = unknown>(key: string): { data: Accessor<T | undefined>; setData(data: T): void }
export function useAsyncDataEntry<I, O>(
  fn: Handler<I, O>,
  input?: I,
): { data: Accessor<O | undefined>; setData(data: O): void }
export function useAsyncDataEntry<T = unknown>(
  target: string | HandlerReference,
  input?: unknown,
): { data: Accessor<T | undefined>; setData(data: T): void } {
  const key = typeof target === "string" ? target : asyncDataKey(target, input)
  const store = asyncDataOf(useHeldApp())
  const [data, setLocal] = createSignal<T | undefined>(store.get<T>(key)?.data as Exclude<T, Function> | undefined)
  onSettled(() => {
    setLocal(() => store.get<T>(key)?.data)
    return store.subscribe(key, () => setLocal(() => store.get<T>(key)?.data))
  })
  return { data, setData: (next: T) => store.setData(key, next) }
}

export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
  AsyncDataOptions<T, R, D>,
  "pick"
> {
  /** Accessors whose change re-runs the handler. `false` is accepted and does nothing: nothing watches implicitly. */
  watch?: ReadonlyArray<() => unknown> | false
  getCachedData?: GetCachedData<NoInfer<T>>
  /** Top-level keys of an object result to keep. */
  pick?: readonly K[]
}

export interface UseAsyncDataResult<T, D = undefined> {
  data: Accessor<T | D>
  error: Accessor<HamurError | undefined>
  status: Accessor<AsyncDataStatus>
  /** `status === "pending"`, or `idle` without data under `app.asyncData.pendingWhenIdle`. */
  pending: Accessor<boolean>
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
  input: NoInfer<I> | Accessor<NoInfer<I>> | undefined,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useAsyncData<I, R, T = R, K extends keyof T & string = never>(
  fn: Handler<I, R>,
  input?: NoInfer<I> | Accessor<NoInfer<I>>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
  key: string | Accessor<string>,
  handler: AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useAsyncData<R, T = R, K extends keyof T & string = never>(
  key: string | Accessor<string>,
  handler: AsyncDataHandler<R>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useAsyncData(...args: unknown[]): UseAsyncDataResult<any, any> {
  const [first, second, given] = asyncDataArguments("useAsyncData", args) as [
    string | Accessor<string> | HandlerReference,
    unknown,
    UseAsyncDataOptions<any, any, any, any> | undefined,
  ]
  const options = given ?? {}
  if (!isHandlerReference(first))
    return keyedAsyncData(first as string | Accessor<string>, () => second as AsyncDataHandler<unknown>, options)
  const app = useHeldApp()
  const { keyOf, handlerFor } = asyncDataSlot(() => handlerSlots<unknown>(app, first as HandlerReference, second))
  return keyedAsyncData(keyOf, handlerFor, options)
}

function keyedAsyncData<T, R, K extends keyof T & string = never, D = T>(
  key: string | Accessor<string>,
  handlerFor: (key: string) => AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D>,
): UseAsyncDataResult<PickFrom<T, K>, D> {
  const app = useHeldApp()
  const store = asyncDataOf(app)
  const never = useContext(NeverHydratedContext)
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
  const first = (name: string) => {
    store.neverHydrated(name, never)
    keepCached(app, name, getCachedData)
    return store.fetch<T, R>(name, handlerFor(name), {
      ...settings,
      cached: askCached(app, name, getCachedData, "initial"),
    })
  }
  let entry = first(untrack(() => valueOf(key)))
  let name = untrack(() => valueOf(key))
  const active = createMemo(() => {
    const next = valueOf(key)
    if (next !== name) {
      name = next
      entry = untrack(() => first(next))
    }
    return next
  })
  const again = (cause: GetCachedDataCause) => {
    const name = untrack(active)
    return refreshCached(app, name, handlerFor(name), settings, getCachedData, cause)
  }
  const read = () => store.get<T>(active()) ?? entry
  const [snapshot, setSnapshot] = createSignal(entry)
  const current = () => (isServer ? read() : snapshot())
  createEffect(active, (name) => {
    setSnapshot(() => store.get<T>(name) ?? entry)
    const unsubscribe = store.subscribe(name, () => setSnapshot(() => store.get<T>(name) ?? entry))
    const unhook = store.onRefresh(name, () => again("refresh:hook"))
    return () => {
      unsubscribe()
      unhook()
    }
  })
  if (watch && watch.length) {
    const changed = asyncDataWatch()
    let previous: string | undefined
    createEffect(
      () => ({ key: active(), values: watch.map((source) => source()) }),
      ({ key, values }) => {
        const refresh = changed(key, values, entry.status === "pending") || previous === key
        previous = key
        if (refresh) void again("watch")
      },
    )
  }
  if (isServer && entry.status === "pending") markWaiting(store)
  const refresh = () => again("refresh:manual")
  return {
    data: () => current().data as PickFrom<T, K> | D,
    error: () => current().error,
    status: () => current().status,
    pending: () => isPending(app, current()),
    refresh,
    execute: refresh,
    clear: () => clearAsyncData(app, untrack(active)),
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
  url: U | Accessor<U>,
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
  url: U | Accessor<U>,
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
  url: U | Accessor<U>,
  options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useFetch<T = unknown, R = T, K extends keyof T & string = never, D = T>(
  url: string | Accessor<string>,
  options: UseFetchOptions<T, R, K, D> = {},
): UseAsyncDataResult<PickFrom<T, K>, D> {
  return fetchWith<T, R, K, D>(undefined, url, options)
}

function fetchWith<T, R, K extends keyof T & string, D>(
  client: $Fetch | undefined,
  url: string | Accessor<string>,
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
    watch,
    getCachedData,
  })
}

/** `createUseFetch` defaults change what a call sends (method, body, query, baseURL), so its calls check nothing. */
interface UseFetchLoose {
  <U extends string, M extends string = "GET", K extends keyof FetchData<U, M> & string = never, D = undefined>(
    url: U | Accessor<U>,
    options?: UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D> & { method?: M },
  ): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never, D = T>(
    url: string | Accessor<string>,
    options: UseFetchOptions<T, R, K, D> & { default: () => D },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never>(
    url: string | Accessor<string>,
    options?: UseFetchOptions<T, R, K, undefined>,
  ): UseAsyncDataResult<PickFrom<T, K>>
}

type AnyFetchOptions = UseFetchOptions<any, any, any, any>

/** `useFetch` with `defaults` under every call's options; `$fetch` replaces the request-bound client, e.g. a `$fetch.create` one. */
export function createUseFetch(
  defaults: AnyFetchOptions | ((options: AnyFetchOptions) => AnyFetchOptions),
  { $fetch: client }: { $fetch?: $Fetch } = {},
): UseFetchLoose {
  return ((url: string | Accessor<string>, options?: AnyFetchOptions) =>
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

export const useLazyFetch: typeof useFetch = ((url: string | Accessor<string>, options?: AnyFetchOptions) =>
  useFetch(url, { ...options, lazy: true })) as typeof useFetch

export const useLazyAsyncData: typeof useAsyncData = ((...args: unknown[]) => {
  const [first, second, options] = asyncDataArguments("useLazyAsyncData", args)
  return useAsyncData(first as never, second as never, {
    ...(options as UseAsyncDataOptions<any, any, any, any>),
    lazy: true,
  })
}) as typeof useAsyncData
