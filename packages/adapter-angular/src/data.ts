import {
  DestroyRef,
  PendingTasks,
  assertInInjectionContext,
  computed,
  effect,
  inject,
  signal,
  untracked,
  type Resource,
  type ResourceSnapshot,
  type Signal,
} from "@angular/core"
import { asyncDataArguments, asyncDataKey, dataOfLevel, isHandlerReference, isPending } from "hamur/adapter"
import type {
  AsyncDataHandler,
  FetchRequest,
  GetCachedData,
  GetCachedDataCause,
  Handler,
  HandlerReference,
  RouteLoaderData,
  UseDataArgs,
} from "hamur/adapter"
import { callOnce as callOnceOf, clearAsyncData, clearState as clearStateOf } from "hamur/app"
import type {
  $Fetch,
  AppContext,
  AsyncDataEntry,
  AsyncDataOptions,
  FetchCheckedInput,
  FetchData,
  FetchInputField,
  PickFrom,
  DataOf,
  Reads,
} from "hamur/app"
import {
  HAMUR_APP,
  HAMUR_COVERING,
  HAMUR_PAYLOAD,
  HAMUR_ROOT_TREE,
  HAMUR_ROUTE,
  dataOf,
  entryOf,
  onServer,
  required,
} from "./context.ts"
import { defaultGetCachedData, fetchSlots, handlerSlots, keepCached, refreshCached, valueOf } from "hamur/adapter"

/**
 * Angular's `Resource<T>` over an entry of the core's store, with `refresh()` and `clear()`. The core's `idle`,
 * `pending`, `success` and `error` are `idle`, `loading` (`reloading` while there is a value), `resolved` and `error`; `value`
 * throws the error of a failed entry, as Angular's own resources do.
 */
export interface AsyncDataResource<T, D = undefined> extends Resource<T | D> {
  /** Runs the handler again (through `getCachedData`) and resolves when the run ends. */
  refresh(): Promise<void>
  /** Resets the entry of the current key to `idle` (`clearAsyncData`). */
  clear(): void
}

export interface InjectAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
  AsyncDataOptions<T, R, D>,
  "pick"
> {
  /** Signals (or any getters) whose change runs the handler again. `false` is accepted and does nothing: nothing watches implicitly. */
  watch?: ReadonlyArray<() => unknown> | false
  getCachedData?: GetCachedData<NoInfer<T>>
  /** Top-level keys of an object result to keep. */
  pick?: readonly K[]
}

export interface InjectFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
  extends FetchRequest, InjectAsyncDataOptions<T, R, K, D> {
  /** The store key, instead of the one derived from the url and the request. */
  key?: string
}

type Status = AsyncDataEntry["status"]

function resourceOf<V>(
  app: AppContext,
  current: () => Pick<AsyncDataEntry, "status" | "data" | "error"> | undefined,
  refresh: () => Promise<void>,
  clear: () => void,
): AsyncDataResource<V, never> {
  const snapshot = computed((): ResourceSnapshot<V> => {
    const entry = current()
    if (entry?.status === "error") return { status: "error", error: entry.error as Error }
    const value = entry?.data as V
    const status = (entry?.status ?? "idle") as Status
    if (status === "pending") return { status: value === undefined ? "loading" : "reloading", value }
    return { status: status === "success" ? "resolved" : "idle", value }
  })
  const value = computed(() => {
    const read = snapshot()
    if (read.status === "error") throw read.error
    return read.value
  })
  return {
    value,
    status: computed(() => snapshot().status),
    error: computed(() => {
      const read = snapshot()
      return read.status === "error" ? read.error : undefined
    }),
    isLoading: computed(() => {
      const entry = current()
      return entry !== undefined && isPending(app, entry)
    }),
    snapshot,
    hasValue: () => {
      const read = snapshot()
      return read.status !== "error" && read.value !== undefined
    },
    refresh,
    clear,
  } as unknown as AsyncDataResource<V, never>
}

function keyedAsyncData<T, R, K extends keyof T & string = never, D = T>(
  key: string | (() => string),
  handlerFor: (key: string) => AsyncDataHandler<R>,
  options: InjectAsyncDataOptions<T, R, K, D>,
  name: string,
): AsyncDataResource<PickFrom<T, K>, D> {
  const app = required(HAMUR_APP, name)
  const store = app.asyncData
  const tasks = inject(PendingTasks)
  const destroy = inject(DestroyRef)
  const server = onServer()
  const {
    server: runsOnServer,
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
    server: runsOnServer,
    lazy,
    default: init as AsyncDataOptions<T, R>["default"],
    transform,
    immediate,
    dedupe,
    pick,
  }
  // A page's non-lazy data holds the render and the navigation; a lazy entry is waited for on the server only (K38).
  const hold = (entry: AsyncDataEntry<T>) => {
    if (entry.status !== "pending" || !entry.promise || (lazy === true && !server)) return
    const release = tasks.add()
    // The store tells its subscribers in a microtask after the run ends; the task ends after that, so the signals have changed by the time the app is stable.
    void entry.promise.then(() => void setTimeout(release))
  }
  const first = (active: string) => {
    keepCached(app, active, getCachedData)
    const entry = store.fetch<T, R>(active, handlerFor(active), {
      ...settings,
      cached: getCachedData(active, app, { cause: "initial" }),
    })
    hold(entry)
    return entry
  }
  const keyNow = computed(() => valueOf(key))
  const initial = untracked(keyNow)
  let entry = first(initial)
  const active = signal(initial)
  const version = signal(0)
  const bump = () => version.update((count) => count + 1)
  let unsubscribe = store.subscribe(initial, bump)
  let unhook = store.onRefresh(initial, () => again("refresh:hook"))
  destroy.onDestroy(() => (unsubscribe(), unhook()))

  const again = (cause: GetCachedDataCause) => {
    const current = untracked(active)
    return refreshCached(app, current, handlerFor(current), settings, getCachedData, cause)
  }
  if (typeof key === "function")
    effect(() => {
      const next = keyNow()
      untracked(() => {
        if (next === active()) return
        unsubscribe()
        unhook()
        entry = first(next)
        unsubscribe = store.subscribe(next, bump)
        unhook = store.onRefresh(next, () => again("refresh:hook"))
        active.set(next)
        bump()
      })
    })
  if (Array.isArray(watch) && watch.length) {
    let started = false
    effect(() => {
      for (const source of watch) source()
      if (!started) {
        started = true
        return
      }
      untracked(() => void again("watch"))
    })
  }
  const current = () => {
    void version()
    return store.get<T>(active()) ?? entry
  }
  return resourceOf<PickFrom<T, K> | D>(
    app,
    current,
    () => again("refresh:manual"),
    () => clearAsyncData(app, untracked(active)),
  ) as unknown as AsyncDataResource<PickFrom<T, K>, D>
}

export function injectAsyncData<I, R, T = R, K extends keyof T & string = never, D = T>(
  fn: Handler<I, R>,
  input: NoInfer<I> | (() => NoInfer<I>) | undefined,
  options: InjectAsyncDataOptions<T, R, K, D> & { default: () => D },
): AsyncDataResource<PickFrom<T, K>, D>
export function injectAsyncData<I, R, T = R, K extends keyof T & string = never>(
  fn: Handler<I, R>,
  input?: NoInfer<I> | (() => NoInfer<I>),
  options?: InjectAsyncDataOptions<T, R, K, undefined>,
): AsyncDataResource<PickFrom<T, K>>
export function injectAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
  key: string | (() => string),
  handler: AsyncDataHandler<R>,
  options: InjectAsyncDataOptions<T, R, K, D> & { default: () => D },
): AsyncDataResource<PickFrom<T, K>, D>
export function injectAsyncData<R, T = R, K extends keyof T & string = never>(
  key: string | (() => string),
  handler: AsyncDataHandler<R>,
  options?: InjectAsyncDataOptions<T, R, K, undefined>,
): AsyncDataResource<PickFrom<T, K>>
export function injectAsyncData(...args: unknown[]): AsyncDataResource<any, any> {
  assertInInjectionContext(injectAsyncData)
  return asyncData("injectAsyncData", args)
}

function asyncData(name: string, args: unknown[]): AsyncDataResource<any, any> {
  const [first, second, given] = asyncDataArguments(name, args) as [
    string | (() => string) | HandlerReference,
    unknown,
    InjectAsyncDataOptions<any, any, any, any> | undefined,
  ]
  const options = given ?? {}
  if (!isHandlerReference(first))
    return keyedAsyncData(first as string | (() => string), () => second as AsyncDataHandler<unknown>, options, name)
  const { keyOf, handlerFor } = handlerSlots<unknown>(required(HAMUR_APP, name), first as HandlerReference, second)
  return keyedAsyncData(keyOf, handlerFor, options, name)
}

/** What a literal `injectFetch` call is checked against; any other call stays loose. */
type FetchInput<X> = X extends { key: infer K extends string; input: infer I }
  ? FetchInputField<I, K, I | (() => I)>
  : unknown
type Unkeyed<O, X> = X extends { key: infer K extends string } ? Omit<O, K> : O
type FetchCall<U extends string, M extends string, B extends string | undefined> = {
  method?: M | string
  baseURL?: B | string
} & FetchInput<FetchCheckedInput<U, M, B>>

export function injectFetch<
  U extends string,
  M extends string = "GET",
  K extends keyof FetchData<U, M> & string = never,
  D = undefined,
  B extends string | undefined = undefined,
>(
  url: U | (() => U),
  options?: Unkeyed<InjectFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D>, FetchCheckedInput<U, M, B>> &
    FetchCall<U, M, B>,
): AsyncDataResource<PickFrom<FetchData<U, M>, K>, D>
export function injectFetch<
  T = unknown,
  R = T,
  K extends keyof T & string = never,
  D = T,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  url: U | (() => U),
  options: Unkeyed<InjectFetchOptions<T, R, K, D>, FetchCheckedInput<U, M, B>> & { default: () => D } & FetchCall<
      U,
      M,
      B
    >,
): AsyncDataResource<PickFrom<T, K>, D>
export function injectFetch<
  T = unknown,
  R = T,
  K extends keyof T & string = never,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  url: U | (() => U),
  options?: Unkeyed<InjectFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
): AsyncDataResource<PickFrom<T, K>>
export function injectFetch<T = unknown, R = T, K extends keyof T & string = never, D = T>(
  url: string | (() => string),
  options: InjectFetchOptions<T, R, K, D> = {},
): AsyncDataResource<PickFrom<T, K>, D> {
  assertInInjectionContext(injectFetch)
  return fetchWith<T, R, K, D>(url, options, "injectFetch")
}

function fetchWith<T, R, K extends keyof T & string, D>(
  url: string | (() => string),
  options: InjectFetchOptions<T, R, K, D>,
  name: string,
): AsyncDataResource<PickFrom<T, K>, D> {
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
  const app = required(HAMUR_APP, name)
  const { keyOf, handlerFor } = fetchSlots<R>(url, rest, app.fetch as $Fetch | undefined, key)
  return keyedAsyncData<T, R, K, D>(
    keyOf,
    handlerFor,
    { server, lazy, default: init, transform, immediate, dedupe, pick, watch, getCachedData },
    name,
  )
}

type AnyFetchOptions = InjectFetchOptions<any, any, any, any>

export const injectLazyFetch: typeof injectFetch = ((url: string | (() => string), options?: AnyFetchOptions) => {
  assertInInjectionContext(injectLazyFetch)
  return fetchWith(url, { ...options, lazy: true }, "injectLazyFetch")
}) as typeof injectFetch

export const injectLazyAsyncData: typeof injectAsyncData = ((...args: unknown[]) => {
  assertInInjectionContext(injectLazyAsyncData)
  const [first, second, options] = asyncDataArguments("injectLazyAsyncData", args)
  return asyncData("injectLazyAsyncData", [
    first,
    second,
    { ...(options as InjectAsyncDataOptions<any, any, any, any>), lazy: true },
  ])
}) as typeof injectAsyncData

/** The entry another component made under `key`, or under the key of `fn` and `input`, read as a resource; it creates none. */
export function injectNuxtData<T = unknown>(key: string): AsyncDataResource<T>
export function injectNuxtData<I, O>(fn: Handler<I, O>, input?: I | (() => I)): AsyncDataResource<O>
export function injectNuxtData<T = unknown>(target: string | HandlerReference, input?: unknown): AsyncDataResource<T> {
  assertInInjectionContext(injectNuxtData)
  const app = required(HAMUR_APP, "injectNuxtData")
  const store = app.asyncData
  const key = typeof target === "string" ? target : asyncDataKey(target, valueOf(input))
  const version = signal(0)
  const off = store.subscribe(key, () => version.update((count) => count + 1))
  inject(DestroyRef).onDestroy(off)
  return resourceOf<T | undefined>(
    app,
    () => {
      void version()
      return store.get<T>(key)
    },
    () => (store.has(key) ? store.refresh(key) : Promise.resolve()),
    () => clearAsyncData(app, key),
  ) as unknown as AsyncDataResource<T>
}

/** The loader data of the page or layout the component belongs to, `null` for a route with no loader. */
export function injectData<R extends Reads>(reads: R): Signal<DataOf<R>>
export function injectData<T = unknown>(...unknownRoute: UseDataArgs<T>): Signal<RouteLoaderData<T>>
export function injectData(...args: unknown[]): unknown {
  assertInInjectionContext(injectData)
  const payload = required(HAMUR_PAYLOAD, "injectData")
  const entry = entryOf("injectData")
  if (args.length > 0) {
    const tree = required(HAMUR_ROOT_TREE, "injectData")
    const route = required(HAMUR_ROUTE, "injectData")
    // Another entry mounts another instance, so the id stays the call's own while its page is being left.
    const id = inject(HAMUR_COVERING, { optional: true }) ?? untracked(entry)
    const last = {}
    return computed(() => {
      const reads = payload().reads as Record<string, unknown> | undefined
      const source = { tree: tree(), id, reads, route: route() }
      return dataOfLevel("injectData", args[0] as Reads, source, last)
    })
  }
  return computed(() => dataOf(payload)[entry() as string] ?? null)
}

export function clearState(keys?: Parameters<typeof clearStateOf>[1], options?: { reset?: boolean }): void {
  assertInInjectionContext(clearState)
  clearStateOf(required(HAMUR_APP, "clearState"), keys, options)
}

export function callOnce(
  key: string,
  fn: () => unknown | Promise<unknown>,
  options?: { mode?: "render" | "navigation" },
): Promise<void> {
  assertInInjectionContext(callOnce)
  return callOnceOf(required(HAMUR_APP, "callOnce"), key, fn, options)
}
