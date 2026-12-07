import { $, type QRL, type Signal, createSignal, useComputed$, useConstant, useContext, useServerData, useStore, useTask$ } from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { fetchKey, isPending, stateArguments } from "hamur/adapter"
import type { RouteLoaderData, UseDataArgs } from "hamur/adapter"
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
} from "hamur/app"
import { clientContext } from "./client-context.ts"
import { HAMUR_LEVEL, HAMUR_STATE } from "./context.ts"
import { type Context, NO_PATH, appOf, contextOf } from "./routing.tsx"
import { treeAt } from "./store.ts"

/** The app context of the render, or of the started client; a component first rendered in the browser before the client started waits for it. */
function appContext(): AppContext {
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  return ctx.app
}

/** The loader data of the route the component renders for, a read-only signal; `null` when it has none. */
export function useData<T = unknown>(..._unknownRoute: UseDataArgs<T>): Readonly<Signal<RouteLoaderData<T>>> {
  const app = appOf("useData")
  const level = useContext(HAMUR_LEVEL, NO_PATH)
  return useComputed$(() => {
    const id = treeAt(app, level.path)?.components[level.index]?.id
    return (id === undefined ? null : (app.data[id] ?? null)) as RouteLoaderData<T>
  })
}

/** The options of `useAsyncData` and `useFetch`: those of the other adapters, with `default` and `transform` as QRLs. */
export interface QwikAsyncDataOptions<T = unknown, R = T, D = T> {
  /** `false`: the handler never runs while server-rendering; the client runs it on `refresh()`. */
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

type Source = { handler: QRL<(ctx: { signal: AbortSignal }) => unknown> } | { url: string; request: FetchOptions }

type Snapshot = Pick<QwikAsyncData<unknown, unknown>, "data" | "error" | "status" | "pending">

const runOf =
  (app: AppContext, source: Source) =>
  ({ signal }: { signal: AbortSignal }): unknown =>
    "handler" in source
      ? source.handler({ signal })
      : (app.fetch ?? $fetch)(source.url, { ...source.request, signal })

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

async function resolvedSettings(options: QwikAsyncDataOptions<any, any, any>): Promise<AsyncDataOptions<any, any, any>> {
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

const followed = new WeakSet<object>()

/** Writes each change of entry `key` into `result`, from the first time the browser touches it. */
function follow(app: AppContext, key: string, result: Snapshot): void {
  const write = () => {
    const entry = app.asyncData.get(key)
    if (entry) Object.assign(result, snapshotOf(app, entry))
  }
  write()
  if (followed.has(result)) return
  followed.add(result)
  app.asyncData.subscribe(key, write)
}

function asyncData<T, D>(key: string, source: Source, options: QwikAsyncDataOptions<any, any, any>): QwikAsyncData<T, D> {
  const ctx = contextOf(useServerData<Context>("hamur"))
  let initial: Snapshot = { data: undefined, error: undefined, status: "idle", pending: false }
  if (ctx) {
    const settings = settingsOf(options)
    if (settings instanceof Promise) throw settings
    const entry = ctx.app.asyncData.fetch(key, runOf(ctx.app, source), settings)
    // Qwik writes a component's state once its render ends, so the server waits here even for a lazy entry.
    if (isServer && entry.status === "pending" && entry.promise) throw entry.promise
    initial = snapshotOf(ctx.app, entry)
  }
  const result = useStore<Snapshot & { refresh?: QwikAsyncData<T, D>["refresh"]; clear?: QwikAsyncData<T, D>["clear"] }>(
    initial,
    { deep: false },
  )
  if (!result.refresh) {
    result.refresh = $(async () => {
      const { app } = await clientContext()
      const settings = await resolvedSettings(options)
      app.asyncData.fetch(key, runOf(app, source), { ...settings, immediate: false })
      follow(app, key, result)
      await app.asyncData.refresh(key, runOf(app, source))
    })
    result.clear = $(async () => {
      const { app } = await clientContext()
      clearAsyncData(app, key)
      follow(app, key, result)
    })
  }
  if (ctx && !isServer) follow(ctx.app, key, result)
  return result as QwikAsyncData<T, D>
}

/**
 * The entry `key` of the app's async data, a read-only store: the server awaits `handler`, a QRL, and its value reaches
 * both the page's state and the payload; `refresh` and `clear` are QRLs.
 */
export function useAsyncData<R, T = R, D = undefined>(
  key: string,
  handler: QRL<(ctx: { signal: AbortSignal }) => R | Promise<R>>,
  options: QwikAsyncDataOptions<T, R, D> = {},
): Readonly<QwikAsyncData<T, D>> {
  return asyncData<T, D>(key, { handler }, options)
}

/** The options of `useFetch`: the request (plain values, which the page's state holds for `refresh`), the store `key` and those of `useAsyncData`. */
export type QwikFetchOptions<T = unknown, R = T, D = T> = FetchOptions & QwikAsyncDataOptions<T, R, D> & { key?: string }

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

/** Pushes each later write of `signal` to the app with `write`, starting the app's client first on a resumed page; the first run (the render's) writes nothing. */
function useWrites<T>(signal: Signal<T>, write: QRL<(app: AppContext, value: T) => void>): void {
  const seen = useConstant(() => ({ ran: false }))
  useTask$(async ({ track }) => {
    const value = track(() => signal.value)
    if (!seen.ran) {
      seen.ran = true
      return
    }
    if (isServer) return
    const { app } = await clientContext()
    await write(app, value)
  })
}

/**
 * The app state `key`, a signal every component that reads the key shares: the server's value reaches the page with it,
 * and a write in the browser reaches Hamur's state, starting the app's client first on a resumed page.
 */
export function useState<T>(key: StateKey<T>): Signal<T>
export function useState<T = unknown>(key: string, init?: T | (() => T)): Signal<T>
export function useState<T = unknown>(...args: unknown[]): Signal<T> {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const shared = useContext(HAMUR_STATE)
  let signal = shared.state[key] as Signal<T> | undefined
  if (!signal) {
    signal = createSignal<T>(appContext().state.use<T>(key, init))
    shared.state[key] = signal as Signal<unknown>
  }
  useWrites(
    signal,
    $((app: AppContext, value: T) => app.state.set(key, value)),
  )
  return signal
}

/** The options of `useCookie` in Qwik: `encode` and `decode` are left out, as a write in the browser must serialize them; the value is JSON. */
export type QwikCookieOptions<T = string> = Omit<UseCookieOptions<T>, "app" | "encode" | "decode">

/**
 * The cookie `name`, a signal every component that reads it shares; a write in the browser sets the cookie, starting the
 * app's client first on a resumed page, and `undefined` deletes it.
 */
export function useCookie<T = string>(name: string, options: QwikCookieOptions<T> & { default: () => T }): Signal<T>
export function useCookie<T = string>(name: string, options?: QwikCookieOptions<T>): Signal<T | undefined>
export function useCookie<T = string>(name: string, options: QwikCookieOptions<T> = {}): Signal<T | undefined> {
  const shared = useContext(HAMUR_STATE)
  let signal = shared.cookies[name] as Signal<T | undefined> | undefined
  if (!signal) {
    signal = createSignal<T | undefined>(cookieOf<T>(name, { ...options, app: appContext() }).get())
    shared.cookies[name] = signal as Signal<unknown>
  }
  const { default: _default, ...written } = options
  useWrites(
    signal,
    $((app: AppContext, value: T | undefined) => cookieOf<T>(name, { ...written, app }).set(value)),
  )
  return signal
}
