import {
  $,
  type QRL,
  type Signal,
  createSignal,
  useComputed$,
  useConstant,
  useContext,
  useServerData,
  useSignal,
  useStore,
  useTask$,
  useVisibleTask$,
} from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { _SERIALIZABLE_STATE } from "@qwik.dev/core/internal"
import { dataOfLevel, fetchKey, isPending, isPreviewMode, signalOf, stateArguments } from "hamur/adapter"
import type { RenderEntry, RenderTree } from "hamur/adapter"
export { param, read, searchParam } from "hamur/app"
import { $fetch, clearAsyncData, useCookie as cookieOf } from "hamur/app"
import type {
  AppContext,
  AsyncDataEntry,
  AsyncDataOptions,
  AsyncDataStatus,
  FetchOptions,
  HamurError,
  StateKey,
  UseCookieOptions,
  DataOf,
  ReadContext,
  Reads,
} from "hamur/app"
import { clientContext, startedClientContext } from "./client-context.ts"
import { HAMUR_ERROR, HAMUR_LEVEL, HAMUR_STATE, type SharedValue } from "./context.ts"
import { rendered } from "./rendered.ts"
import { type Context, NO_PATH, appOf, contextOf } from "./routing.tsx"
import { useStarted } from "./started.tsx"
import { routeAt, treeAt } from "./store.ts"

/** The app context of the render, or of the started client; a component first rendered in the browser before the client started waits for it. */
function appContext(): AppContext {
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  return ctx.app
}

/** The declaration without its functions, which a page's state cannot hold: a level is found by their ids. */
const plainReads = (reads: Reads): Reads =>
  Object.fromEntries(
    Object.entries(reads).map(([name, { fn, input, lazy }]) => [
      name,
      { fn: { id: (fn as { id?: string }).id }, input, lazy },
    ]),
  ) as unknown as Reads

/** The hash Qwik compares two components by: one restored from the page's state is another function than the one its module exports. */
const componentHash = (component: unknown): unknown => {
  const [qrl] = (component as { [_SERIALIZABLE_STATE]?: [QRL | null] })[_SERIALIZABLE_STATE] ?? []
  return qrl?.getHash() ?? component
}

/** Whether Qwik keeps the instance `Level` rendered for `was` when it renders `now`: by the element's key, then the component's hash. */
const keepsInstance = (was: RenderEntry, now: RenderEntry): boolean =>
  (was.key ?? was.id) === (now.key ?? now.id) && componentHash(was.component) === componentHash(now.component)

/** The values of `reads` for the route the component renders in, a read-only signal. */
export function useData<R extends Reads>(reads: R): Readonly<Signal<DataOf<R>>> {
  const app = appOf("useData")
  const level = useContext(HAMUR_LEVEL, NO_PATH)
  const scope = useContext(HAMUR_ERROR, null)
  const declared = plainReads(reads) as R
  // Qwik evaluates the signals of the page being left as soon as the store holds the next tree.
  const last = useConstant(() => ({}))
  return useComputed$(() => {
    const id = scope?.id ?? treeAt(app, level.path)?.components[level.index]?.id
    const tree = { components: app.tree } as unknown as RenderTree
    const route = routeAt(app, level.path)
    return dataOfLevel("useData", declared, { tree, id, reads: app.reads, route, keeps: keepsInstance }, last)
  })
}

/** The options of `useAsyncData` and `useFetch`: those of the other adapters, with `default` and `transform` as QRLs. */
export interface QwikAsyncDataOptions<T = unknown, R = T, D = T> {
  /** `false`: the handler never runs while server-rendering; the browser runs it once the document is ready, which loads Qwik on load. */
  server?: boolean
  /** Kept on the entry; the server still waits for it, as a resumed page has no client to receive it later. */
  lazy?: boolean
  /** `false`: the entry stays `idle` until `refresh()`. */
  immediate?: boolean
  dedupe?: "cancel" | "defer"
  /** Top-level keys of an object result to keep. */
  pick?: readonly string[]
  /** The value of `data` while there is no result. */
  default?: QRL<() => D>
  transform?: QRL<(value: R) => T | Promise<T>>
}

/** What `useAsyncData` and `useFetch` give: a read-only store of the entry, with `refresh` and `clear` as QRLs. */
export interface QwikAsyncData<T, D = undefined> {
  readonly data: T | D
  readonly error: HamurError | undefined
  readonly status: AsyncDataStatus
  /** `status === "pending"`, or `idle` without data under `app.asyncData.pendingWhenIdle`. */
  readonly pending: boolean
  /** Runs the handler again; on a resumed page it starts the app's client first. */
  readonly refresh: QRL<() => Promise<void>>
  /** Resets the entry to `idle` with `default()`. */
  readonly clear: QRL<() => Promise<void>>
}

type Source = { handler: QRL<(ctx: ReadContext) => unknown> } | { url: string; request: FetchOptions }

type Snapshot = Pick<QwikAsyncData<unknown, unknown>, "data" | "error" | "status" | "pending">

type Result = Snapshot & { refresh?: QRL<() => Promise<void>>; clear?: QRL<() => Promise<void>> }

/** The arguments of the component's latest call, which `refresh` and `clear` act on. */
interface Latest {
  key: string | undefined
  source: Source
  options: QwikAsyncDataOptions<any, any, any>
}

const runOf =
  (app: AppContext, source: Source) =>
  (ctx: ReadContext): unknown =>
    "handler" in source
      ? source.handler(ctx)
      : (app.fetch ?? $fetch)(source.url, { ...source.request, signal: signalOf(source.request.signal, ctx.signal) })

/** The options with `default` and `transform` resolved, or the promise of resolving them. */
function settingsOf(options: QwikAsyncDataOptions<any, any, any>): AsyncDataOptions<any, any, any> | Promise<unknown> {
  const { default: init, transform, ...rest } = options
  const waiting = [init, transform].filter((qrl) => qrl && !qrl.resolved)
  if (waiting.length) return Promise.all(waiting.map((qrl) => qrl!.resolve()))
  return {
    ...rest,
    ...(init ? { default: init.resolved } : {}),
    ...(transform ? { transform: transform.resolved } : {}),
  }
}

async function resolvedSettings(
  options: QwikAsyncDataOptions<any, any, any>,
): Promise<AsyncDataOptions<any, any, any>> {
  const settings = settingsOf(options)
  if (settings instanceof Promise) {
    await settings
    return resolvedSettings(options)
  }
  return settings
}

const snapshotOf = (app: AppContext, entry: AsyncDataEntry<unknown>): Snapshot => ({
  data: entry.data,
  error: entry.error,
  status: entry.status,
  pending: isPending(app, entry),
})

/** The entry's data while the app hydrates a payload that holds it, so a component's first call takes it without running. */
function cachedOf(app: AppContext, key: string): unknown {
  if (!app.asyncData.hydrating || isPreviewMode(app)) return undefined
  const entry = app.asyncData.get(key)
  return entry?.status === "success" ? entry.data : undefined
}

const bindings = new WeakMap<object, { key: string; stop: () => void }>()
/** The results whose component is gone: a `refresh` that was still starting follows nothing for it. */
const left = new WeakSet<object>()

/** The results whose render as pending is not on the page yet: an answer that came first is written once it is. */
const unpainted = new WeakMap<object, Promise<void>>()

function write(app: AppContext, key: string, result: Result): void {
  const entry = app.asyncData.get(key)
  if (entry) Object.assign(result, snapshotOf(app, entry))
}

/** Holds the changes of `result` back until Qwik has written the render that shows it pending. */
function paintFirst(app: AppContext, root: Element, result: Result): void {
  const painted = rendered(root)
  unpainted.set(result, painted)
  void painted.then(() => {
    if (unpainted.get(result) !== painted) return
    unpainted.delete(result)
    const bound = bindings.get(result)
    if (bound) write(app, bound.key, result)
  })
}

/** Writes entry `key` into `result` now and on each change, and has `router.refresh()` run it, leaving the key it followed before. */
function bind(app: AppContext, key: string, result: Result): void {
  const bound = bindings.get(result)
  if (bound?.key === key || left.has(result)) return
  bound?.stop()
  const changed = () => {
    if (!unpainted.has(result)) write(app, key, result)
  }
  const stops = [app.asyncData.subscribe(key, changed), app.asyncData.onRefresh(key, async () => result.refresh?.())]
  bindings.set(result, { key, stop: () => stops.forEach((stop) => stop()) })
  write(app, key, result)
}

/** Follows `key` from a task, which runs again after its cleanup only while the component is there. */
function follow(app: AppContext, key: string, result: Result): void {
  left.delete(result)
  bind(app, key, result)
}

/** Whether nothing is left to refresh: the component of `result` is gone, and the store dropped the entry with it. */
const isDropped = (app: AppContext, key: string, result: Result) => left.has(result) && !app.asyncData.has(key)

/** Stops following `key`; the store drops the entry once nothing follows it. */
function unbind(result: Result, key: string): void {
  left.add(result)
  const bound = bindings.get(result)
  if (bound?.key !== key) return
  bound.stop()
  bindings.delete(result)
}

function asyncData<T, D>(
  key: string,
  source: Source,
  options: QwikAsyncDataOptions<any, any, any>,
): QwikAsyncData<T, D> {
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  const { app } = ctx
  const latest = useConstant((): Latest => ({ key: undefined, source, options }))
  const settings = settingsOf(options)
  if (settings instanceof Promise) throw settings
  const entry = app.asyncData.fetch(
    key,
    runOf(app, source),
    latest.key === key ? settings : { ...settings, cached: cachedOf(app, key) },
  )
  Object.assign(latest, { key, source, options })
  // Qwik writes a component's state once its render ends, so the server waits here even for a lazy entry.
  if (isServer && entry.status === "pending" && entry.promise) throw entry.promise
  const result = useStore<Result>(snapshotOf(app, entry), { deep: false })
  const followed = useSignal<string>()
  const started = useStarted()
  if (!result.refresh) {
    result.refresh = $(async () => {
      const { app } = await clientContext()
      const { key, source, options } = latest as Latest & { key: string }
      const settings = await resolvedSettings(options)
      if (isDropped(app, key, result)) return
      app.asyncData.fetch(key, runOf(app, source), { ...settings, immediate: false })
      bind(app, key, result)
      followed.value = key
      await app.asyncData.refresh(key, runOf(app, source))
    })
    result.clear = $(async () => {
      const { app } = await clientContext()
      const key = latest.key as string
      bind(app, key, result)
      followed.value = key
      clearAsyncData(app, key)
    })
  }
  if (!isServer) {
    bind(app, key, result)
    if (entry.status === "pending" && "root" in ctx) paintFirst(app, ctx.root, result)
    followed.value = key
  }
  const ready = result as QwikAsyncData<unknown, unknown>
  if (options.server === false && options.immediate !== false)
    useVisibleTask$(
      () => {
        if (ready.status === "idle") void ready.refresh()
      },
      { strategy: "document-ready" },
    )
  useTask$(({ track, cleanup }) => {
    const key = track(() => followed.value) ?? (track(() => started.value) ? latest.key : undefined)
    const client = startedClientContext()
    if (isServer || key === undefined || !client) return
    follow(client.app, key, result)
    cleanup(() => unbind(result, key))
  })
  return ready as QwikAsyncData<T, D>
}

/**
 * The entry `key` of the app's async data, a read-only store: the server awaits `handler`, a QRL, and its value reaches
 * both the page's state and the payload; `refresh` and `clear` are QRLs. In the browser it follows the key of the latest
 * render, and a component's first call runs the handler again for an entry it finds settled.
 */
export function useAsyncData<R, T = R, D = undefined>(
  key: string,
  handler: QRL<(ctx: ReadContext) => R | Promise<R>>,
  options: QwikAsyncDataOptions<T, R, D> = {},
): Readonly<QwikAsyncData<T, D>> {
  return asyncData<T, D>(key, { handler }, options)
}

/** The options of `useFetch`: the request (plain values, which the page's state holds for `refresh`), the store `key` and those of `useAsyncData`. */
export type QwikFetchOptions<T = unknown, R = T, D = T> = FetchOptions &
  QwikAsyncDataOptions<T, R, D> & { key?: string }

/** `useAsyncData` over a `$fetch` of `url`, keyed by the url and the request unless `key` is given. */
export function useFetch<T = unknown, R = T, D = undefined>(
  url: string,
  options: QwikFetchOptions<T, R, D> = {},
): Readonly<QwikAsyncData<T, D>> {
  const { key, server, lazy, immediate, dedupe, pick, default: init, transform, ...request } = options
  return asyncData<T, D>(
    key ?? fetchKey(url, request),
    { url, request },
    { server, lazy, immediate, dedupe, pick, default: init, transform },
  )
}

/** What a shared signal follows in the browser: the app's value and its changes. */
interface Followed<T> {
  get(): T
  subscribe(listener: (value: T) => void): () => void
}

const following = new WeakSet<object>()

const sharedValue = <T,>(value: T): SharedValue<T> => ({ signal: createSignal<T>(value) as Signal<T>, synced: value })

/**
 * Keeps the signal at the app's value from the client's start on (`clearState`, `refreshCookie`, another tab, the state a reload
 * carried over), and pushes each write of it in the browser to the app with `write`, starting the app's client first on a
 * resumed page. A write the app has not been told of is never replaced by a value from the app.
 */
function useShared<T>(
  shared: SharedValue<T>,
  source: QRL<(app: AppContext) => Followed<T>>,
  write: QRL<(app: AppContext, value: T) => void>,
): void {
  const started = useStarted()
  useTask$(async ({ track }) => {
    const value = track(() => shared.signal.value)
    if (isServer) {
      shared.synced = value
      return
    }
    if (Object.is(value, shared.synced)) return
    shared.unsent = true
    const { app } = await clientContext()
    if (!shared.unsent) return
    shared.unsent = false
    shared.synced = shared.signal.value
    await write(app, shared.synced)
  })
  useTask$(async ({ track }) => {
    if (!track(() => started.value) || following.has(shared.signal)) return
    following.add(shared.signal)
    const { app } = await clientContext()
    const followed = await source(app)
    const take = (value: T) => {
      const written = shared.unsent || !Object.is(shared.signal.value, shared.synced)
      shared.synced = value
      if (!written) shared.signal.value = value
    }
    followed.subscribe(take)
    take(followed.get())
  })
}

const sameValue = (a: unknown, b: unknown): boolean => Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b)

/**
 * The app state `key`, a signal every component that reads the key shares: the server's value reaches the page with it,
 * a write in the browser reaches Hamur's state, starting the app's client first on a resumed page, and a change made
 * elsewhere reaches the signal once the client started.
 */
export function useState<T>(key: StateKey<T>): Signal<T>
export function useState<T = unknown>(key: string, init?: T | (() => T)): Signal<T>
export function useState<T = unknown>(...args: unknown[]): Signal<T> {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const { state } = useContext(HAMUR_STATE)
  let shared = state.get(key) as SharedValue<T> | undefined
  if (!shared) {
    shared = sharedValue(appContext().state.use<T>(key, init))
    state.set(key, shared as SharedValue)
  }
  useShared(
    shared,
    $((app: AppContext): Followed<T> => ({
      get: () => app.state.get<T>(key) as T,
      subscribe: (listener) => app.state.subscribe(key, listener as (value: unknown) => void),
    })),
    $((app: AppContext, value: T) => app.state.set(key, value)),
  )
  return shared.signal
}

/** The options of `useCookie` in Qwik: `encode` and `decode` are left out, as a write in the browser must serialize them; the value is JSON. */
export type QwikCookieOptions<T = string> = Omit<UseCookieOptions<T>, "app" | "encode" | "decode">

/**
 * The cookie `name`, a signal every component that reads it shares; a write in the browser sets the cookie, starting the
 * app's client first on a resumed page, and `undefined` deletes it. Once the client started, a change made elsewhere
 * (`refreshCookie`, another tab) reaches the signal.
 */
export function useCookie<T = string>(name: string, options: QwikCookieOptions<T> & { default: () => T }): Signal<T>
export function useCookie<T = string>(name: string, options?: QwikCookieOptions<T>): Signal<T | undefined>
export function useCookie<T = string>(name: string, options: QwikCookieOptions<T> = {}): Signal<T | undefined> {
  const { cookies } = useContext(HAMUR_STATE)
  const reader = options.signed ? `signed:${name}` : name
  let shared = cookies.get(reader) as SharedValue<T | undefined> | undefined
  if (!shared) {
    shared = sharedValue<T | undefined>(cookieOf<T>(name, { ...options, app: appContext() }).get())
    cookies.set(reader, shared as SharedValue)
  }
  const { default: init, ...written } = options
  // The default's value, not the function, which the page's state cannot hold.
  const fallback = useConstant(() => init?.())
  useShared(
    shared,
    $((app: AppContext): Followed<T | undefined> =>
      cookieOf<T>(name, { ...written, default: () => fallback as T, app }),
    ),
    $((app: AppContext, value: T | undefined) => {
      const cookie = cookieOf<T>(name, { ...written, default: () => fallback as T, app })
      if (!sameValue(value, cookie.get())) cookie.set(value)
    }),
  )
  return shared.signal
}
