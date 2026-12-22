import { toHamurError, type HamurError } from "./error.ts"
import { functionInputHash } from "../shared/function-hash.ts"
import { isNetworkError, offlineRetryOf } from "./online.ts"
import { logClient } from "./client-log.ts"
import { watchSlow } from "./dev-warn.ts"
import { asPageCall, isRedirect, type HamurRedirect } from "./redirect.ts"
import { isLiveQuery, type LiveQuery } from "./live-query.ts"
import type { ClientRuntimeConfig } from "./app.ts"
import type { ReadContext } from "./read.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { HAMUR_W3007 } from "../shared/diagnostics/client/HAMUR_W3007.ts"

/** A handler as a key: its client stub, or the function on the server. */
export type HandlerReference = ((...args: any[]) => unknown) & { readonly id: string }

/** A handler, or a function of `app/`: what `read` takes and `refresh` names. */
export type ReadFunction = (...args: any[]) => unknown

/** What `router.refresh` takes: names of dependencies and entries, or functions. */
export type RefreshTarget = string | readonly string[] | ReadFunction | readonly ReadFunction[]

/** The functions `target` names; `undefined` for a name, a list of names and none. */
export function functionsOf(target: RefreshTarget | undefined): ReadFunction[] | undefined {
  const [first, ...rest] = [target].flat()
  return typeof first === "function" ? ([first, ...rest] as ReadFunction[]) : undefined
}

export type AsyncDataStatus = "idle" | "pending" | "success" | "error" | "redirect"

/** A snapshot: a new object whenever the entry changes, so `get(key)` can back a subscription. */
export interface AsyncDataEntry<T = unknown> {
  data: T | undefined
  error: HamurError | undefined
  status: AsyncDataStatus
  /** The target of a run that threw `redirect()`; `status` is `"redirect"`, `data` stays and `error` is `undefined`. */
  redirect?: { to: string; status: number }
  /** Resolves when the current run ends, never rejects: read `error` after it. `undefined` when no run was started. */
  promise: Promise<void> | undefined
}

export interface AsyncDataOptions<T = unknown, R = T, D = T> {
  /** `false`: the handler never runs while server-rendering; the client runs it. Default `true`. */
  server?: boolean
  /** Kept on the entry for adapters: a lazy entry should not block rendering or navigation. Default `false`. */
  lazy?: boolean
  /** Value of `data` while there is no result (idle, pending, error). */
  default?: () => D
  transform?: (value: R) => T | Promise<T>
  /** Top-level keys of an object result to keep, after `transform`; a result that is not a plain object is stored as is. */
  pick?: readonly string[]
  /** `false`: a new entry stays `idle` until `refresh()`, on the server and on the client. Default `true`. */
  immediate?: boolean
  /** A `refresh` while a run is pending: `"cancel"` supersedes and aborts it, `"defer"` returns its promise. Default `"cancel"`. */
  dedupe?: "cancel" | "defer"
}

/** The type of a result narrowed by `pick`; `T` when there is no `pick` (`K` is `never`). */
export type PickFrom<T, K extends keyof T> = [K] extends [never] ? T : Pick<T, K>

/** What a read of the page has for a key. */
export interface PageValue {
  /** When its request was sent, on the clock of `performance.now()`. */
  sent: number
  /** The value; absent beside `join`. */
  data?: unknown
  /** For a value on its way: what it ends with, and `undefined` or a rejection when it is no value of this page any more. */
  join?(signal: AbortSignal): Promise<Pick<PageValue, "sent" | "data"> | undefined>
}

/** How the call an entry made for the key of a read ended. */
export interface PageAnswer {
  gave(data: unknown): void
  failed(error: unknown): void
}

/** The reads of the page on screen, for the entries of its components. */
export interface PageValues {
  /** The value of the read on screen with this key. */
  take(key: string): PageValue | undefined
  /** An entry calls its handler for `key` now: what tells the read on screen with that key how it ended; `undefined` without one. */
  asks(key: string): PageAnswer | undefined
}

/** As `cached`: the entry takes the value a read of the page has, and runs its handler without one. */
export const FROM_PAGE: unique symbol = Symbol("hamur.from-page")

const picked = (value: unknown, keys: readonly string[] | undefined): unknown => {
  if (!keys || value === null || typeof value !== "object" || Array.isArray(value)) return value
  const source = value as Record<string, unknown>
  return Object.fromEntries(keys.filter((name) => name in source).map((name) => [name, source[name]]))
}

export interface AsyncData {
  /** `true` from restoring `payload.data["$async"]` until `endHydration()`, just before `app:mounted`. */
  hydrating: boolean
  /** Gives the `runtimeConfig` each handler gets; `createAppContext` sets it, so a store made without an app has none. */
  runtimeConfig?: () => ClientRuntimeConfig
  /** The reads of the page on screen; the navigator sets it, in an app with `reads`. */
  page?: PageValues
  /** A read of the page has a value for `key`: its entry shows it too, unless what it has or asks for is newer. */
  offer(key: string, value: PageValue): void
  /** The keys a component reads through a `getCachedData` of its own, which decides alone: `offer` leaves their entries. */
  readonly cachedByApp: Set<string>
  /** Whether the entry of `key` takes what `offer` gives: an idle one waits for a run of its own. */
  follows(key: string): boolean
  /** Ends hydration: sets `hydrating` to `false` and starts the deferred runs of the `server: false` entries first called while hydrating, in call order. */
  endHydration(): void
  /** Whether a `server: false` entry was called and left `idle` for the client (the server writes `payload.data.$deferred`), or is waiting for `endHydration()`. */
  hasDeferred(): boolean
  has(key: string): boolean
  /** The key of every entry. */
  keys(): string[]
  get<T = unknown>(key: string): AsyncDataEntry<T> | undefined
  /** Whether the entry was created with `lazy: true`. */
  isLazy(key: string): boolean
  /**
   * Returns the entry of `key`, creating it and starting `handler` when it does not exist. A second call with the
   * same key shares the entry and the call. An entry restored from the payload attaches `handler` without running it.
   * With `cached` among the options (a component's first call): a value other than `undefined` is stored as a `success`
   * entry and no handler runs; `undefined` re-runs a settled entry, except on the server and for an entry restored as an
   * error while hydrating. `FROM_PAGE` is `undefined` that takes the value a read of the page has before it runs `handler`. On the client while hydrating, a new `server: false` entry stays `idle` and its run is
   * deferred to `endHydration()`. Subscribers hear of a change made here in a microtask, never during the call.
   */
  fetch<T = unknown, R = T>(
    key: string,
    handler: (ctx: ReadContext) => R | Promise<R>,
    options?: AsyncDataOptions<T, R> & { cached?: T },
  ): AsyncDataEntry<T>
  /** Re-runs the handler of `key`, replaced by `handler` when given; a run in flight is superseded and aborted, or with `dedupe: "defer"` its promise is returned. */
  refresh(key: string, handler?: (ctx: ReadContext) => unknown): Promise<void>
  /** Replaces `data` of the entry `key` and notifies its subscribers; `status` and `error` stay. Does nothing for a key with no entry. */
  setData(key: string, data: unknown): void
  /** Resets the entries of `key` (all entries without it) to `idle` with `default()`, aborting their runs; an entry with no subscriber is deleted. */
  clear(key?: string | string[]): void
  /** Registers what `router.refresh()` runs for `key`: an adapter's mounted `useAsyncData`, which asks its own `getCachedData`. Returns the unregister function. */
  onRefresh(key: string, hook: () => Promise<void>): () => void
  /** The first hook registered for `key`. */
  refreshHook(key: string): (() => Promise<void>) | undefined
  /** The keys that have a hook. */
  hookedKeys(): string[]
  /** On the client an entry is deleted a microtask after its last subscriber left (at `endHydration()` while hydrating), unless one came back. */
  subscribe(key: string, listener: () => void): () => void
  /** Keeps every key that has a subscriber now from being deleted until the returned function is called, so a kept page's entries stay while it is hidden. */
  retain(): () => void
  /** Resolves when no entry is pending, including entries started while waiting. */
  settled(): Promise<void>
  /** The target of the first entry that holds a redirect. */
  redirected(): { to: string; status: number } | undefined
  /**
   * An adapter tells the store, on the server, whether a call of `key` runs under a `"never"` component. `dump()` leaves
   * out a key called only from there; in dev, a key called from both places logs once and stays.
   */
  neverHydrated(key: string, inside: boolean): void
  /** Plain object for `payload.data["$async"]`: `{ data }`, `{ error }` or `{ redirect }` per finished entry, `live: true` beside the data of a live handler's; idle and pending entries are skipped. Keys called only under a `"never"` component are left out. */
  dump(): Record<string, AsyncDataSaved>
  /**
   * A static navigation's `$async` or a data answer's primed entries: each entry is stored as `initial`
   * stores it, replacing one of the same key (its run aborted, its subscribers notified), and `hydrating` is `true` until
   * `endHydration()`. With `since` (a `performance.now()` time, when the answer was requested), a key whose entry started,
   * settled or was stored after it is left as it is.
   */
  restore(entries: Record<string, AsyncDataSaved>, since?: number): void
  /**
   * The `$async` of a prerendered page a server preset navigates to. An entry a component on screen uses stays as it is; any other is
   * stored, and until `endHydration()` a component's first call of it attaches its handler without running it.
   */
  prime(entries: Record<string, AsyncDataSaved>): void
  /** A page not read from a payload file is on screen: each entry with the build's data that a component still uses runs its handler. */
  renewPrimed(): void
}

/** One entry of `payload.data["$async"]`. */
export interface AsyncDataSaved {
  data?: unknown
  error?: unknown
  redirect?: string
  /** The data is a live handler's first value; the client follows its stream from it. */
  live?: true
}

export interface CreateAsyncDataOptions {
  /** `true` on the server: honours `server: false` and never purges. Default `false`. */
  ssr?: boolean
  /** `payload.data["$async"]` of the server render. */
  initial?: Record<string, AsyncDataSaved>
  /** `initial` is of a prerendered page, so `renewPrimed()` runs its entries too. */
  prerendered?: boolean
  /** What a rejected run stores as `error` (the server's masking); `toHamurError` by default. */
  mask?: (error: unknown) => HamurError
  /** What a thrown redirect stores as `redirect` (the server's target checks); a throw here is the run's error. */
  redirect?: (redirect: HamurRedirect) => HamurRedirect
  /** Runs a derived-key `useFetch` `GET` (`$fetch:GET:` keys) through the prerender's run-wide map; the server passes it during a prerender run. */
  shared?: <T>(key: string, run: () => T | Promise<T>) => Promise<T>
}

interface Slot {
  entry: AsyncDataEntry
  handler?: (ctx: ReadContext) => unknown
  options: AsyncDataOptions<any, any>
  run: number
  controller?: AbortController
  /** When the entry last started, settled or was stored, on the navigator's clock. */
  changedAt?: number
  /** When what it shows or waits for was asked. */
  sent?: number | undefined
  /** What the handler or a read of the page gave, and the data `transform` and `pick` made of it. */
  from?: { raw: unknown; made: unknown } | undefined
  /** What the entry had, and since when, before `setData` changed it. */
  before?: { data: unknown; sent: number | undefined } | undefined
  /** The data came with the page, as the values of its reads did. */
  served?: boolean
  /** Its first run takes the value a read of the page has. */
  takes?: boolean
  /** The data is the build's: `prime` stored it, or the prerendered page the app started on. */
  primed?: boolean
  /** The handler returned a `LiveQuery`. */
  live?: boolean
  /** Ends the following of that `LiveQuery`. */
  unfollow?: () => void
}

const warnedMixed = new Set<string>()

const clock = () => globalThis.performance?.now() ?? Date.now()

export function createAsyncData({
  ssr = false,
  initial,
  prerendered = false,
  mask = toHamurError,
  redirect = (target) => target,
  shared,
}: CreateAsyncDataOptions = {}): AsyncData {
  const slots = new Map<string, Slot>()
  const hooks = new Map<string, Set<() => Promise<void>>>()
  const listeners = new Map<string, Set<() => void>>()
  const queued = new Set<string>()
  const deferred = new Set<string>()
  const unpurged = new Set<string>()
  const primed = new Set<string>()
  const retained = new Map<string, number>()
  const callers = new Map<string, { inside: boolean; outside: boolean }>()

  const contextOf = ({ signal }: AbortController) => ({ signal, runtimeConfig: store.runtimeConfig?.() }) as ReadContext

  const notify = (key: string) => {
    queued.delete(key)
    for (const listener of [...(listeners.get(key) ?? [])]) listener()
  }

  const notifySoon = (key: string) => {
    if (queued.has(key)) return
    queued.add(key)
    queueMicrotask(() => {
      if (queued.has(key)) notify(key)
    })
  }

  const update = (key: string, slot: Slot, patch: Partial<AsyncDataEntry>, soon = false) => {
    slot.entry = { ...slot.entry, ...patch }
    slot.primed = false
    slot.served = false
    slot.before = undefined
    slot.changedAt = clock()
    if (soon) notifySoon(key)
    else notify(key)
  }

  const fallback = (slot: Slot) => slot.options.default?.()

  const unfollow = (slot: Slot) => {
    slot.unfollow?.()
    slot.unfollow = undefined
  }

  const stop = (slot: Slot) => {
    slot.run++
    slot.controller?.abort()
    slot.controller = undefined
    unfollow(slot)
  }

  /** What each followed live entry applies once hydration ends. */
  const afterHydration = new Set<() => void>()

  /**
   * Each value of `query` replaces the entry's data while the run that made it is current. Until `open()` (the
   * run's own first value is stored) and while the app hydrates, only the latest value is kept, then stored.
   */
  const follow = (key: string, slot: Slot, query: LiveQuery<unknown>, run: number, ready: boolean) => {
    const current = () => slots.get(key) === slot && slot.run === run
    let turn = 0
    const apply = (value: unknown) => {
      const mine = ++turn
      const latest = () => current() && mine === turn
      const keep = (shown: unknown) =>
        latest() &&
        update(key, slot, {
          data: picked(shown, slot.options.pick) as never,
          error: undefined,
          redirect: undefined,
          status: "success",
          promise: undefined,
        })
      const { transform } = slot.options
      if (!transform) return void keep(value)
      void Promise.resolve()
        .then(() => transform(value))
        .then(
          keep,
          (error: unknown) =>
            latest() &&
            update(key, slot, { data: fallback(slot), error: mask(error), status: "error", promise: undefined }),
        )
    }
    let waiting: { value: unknown } | undefined
    const release = () => {
      afterHydration.delete(release)
      const next = waiting
      waiting = undefined
      if (next && current()) apply(next.value)
    }
    const stop = query.subscribe((value) => {
      if (!current()) return
      if (!ready) return void (waiting = { value })
      if (!store.hydrating) return apply(value)
      waiting = { value }
      afterHydration.add(release)
    })
    return {
      stop: () => {
        afterHydration.delete(release)
        stop()
      },
      open(first: unknown) {
        ready = true
        if (waiting && Object.is(waiting.value, first)) waiting = undefined
        if (!waiting) return
        if (store.hydrating) afterHydration.add(release)
        else release()
      },
    }
  }

  /** A live entry restored from the payload follows its handler's stream, keeping the restored data until the next value. */
  const resume = (key: string, slot: Slot) => {
    if (ssr || !slot.live || slot.unfollow || !slot.handler || slot.entry.status !== "success") return
    const query = asPageCall(() => slot.handler!(contextOf(new AbortController())))
    if (isLiveQuery(query)) slot.unfollow = follow(key, slot, query, slot.run, true).stop
  }

  const purge = (key: string) => {
    const slot = slots.get(key)
    if (!slot || listeners.has(key) || retained.has(key)) return
    if (store.hydrating) return void unpurged.add(key)
    stop(slot)
    slots.delete(key)
  }

  const restored = (saved: AsyncDataSaved): Slot => {
    const failed = "error" in saved
    if (typeof saved.redirect === "string")
      return {
        entry: {
          data: undefined,
          error: undefined,
          status: "redirect",
          redirect: { to: saved.redirect, status: 302 },
          promise: undefined,
        },
        options: {},
        run: 0,
        changedAt: clock(),
        sent: clock(),
      }
    return {
      entry: {
        data: failed ? undefined : saved.data,
        error: failed ? toHamurError(saved.error) : undefined,
        status: failed ? "error" : "success",
        promise: undefined,
      },
      options: {},
      run: 0,
      changedAt: clock(),
      sent: clock(),
      ...(saved.live === true && !failed ? { live: true } : {}),
    }
  }

  if (initial)
    for (const [key, saved] of Object.entries(initial))
      slots.set(key, { ...restored(saved), primed: prerendered, served: true })

  /** Runs the handler of `key`, or stores what `held`, a value of the page, ends with. */
  function start(key: string, slot: Slot, soon = false, held?: PageValue): Promise<void> {
    unfollow(slot)
    slot.controller?.abort()
    const controller = (slot.controller = new AbortController())
    const run = ++slot.run
    const current = () => slots.get(key) === slot && slot.run === run
    let asked: ReturnType<PageValues["asks"]>
    let sent = (slot.sent = held ? held.sent : clock())
    let finish!: () => void
    const promise = new Promise<void>((resolve) => (finish = resolve))
    let sync = true
    update(
      key,
      slot,
      { data: slot.entry.data ?? fallback(slot), error: undefined, redirect: undefined, status: "pending", promise },
      soon,
    )
    let following: ReturnType<typeof follow> | undefined
    let reread = slot.live === true
    void (async () => {
      try {
        const handler = slot.handler!
        const call = () => {
          const made = asPageCall(() =>
            shared && key.startsWith("$fetch:GET:")
              ? shared(key, () => handler(contextOf(controller)))
              : handler(contextOf(controller)),
          )
          if (isLiveQuery(made)) {
            if (reread) made.reconnect()
            reread = false
            slot.live = true
            if (!ssr && !following && current()) slot.unfollow = (following = follow(key, slot, made, run, false)).stop
          }
          return made
        }
        const retry = ssr ? undefined : offlineRetryOf()
        const own = () => {
          asked = store.page?.asks(key)
          return watchSlow("async data", key, undefined, () =>
            retry ? retry.retryOffline(async () => call(), isNetworkError, controller.signal) : call(),
          )
        }
        const ofPage = async (value: PageValue): Promise<PageValue> => {
          if (!value.join) return value
          const { signal } = controller
          const left = new Promise<undefined>((resolve) =>
            signal.addEventListener("abort", () => resolve(undefined), { once: true }),
          )
          const given = await Promise.race([value.join(signal), left]).catch(() => undefined)
          if (given) return given
          signal.throwIfAborted()
          const sent = (slot.sent = clock())
          return { sent, data: await own() }
        }
        let raw: unknown
        if (held) {
          const value = await ofPage(held)
          raw = value.data
          sent = value.sent
          if (current()) slot.sent = sent
        } else raw = await own()
        const value = picked(slot.options.transform ? await slot.options.transform(raw) : raw, slot.options.pick)
        if (!current()) return
        slot.controller = undefined
        slot.sent = sent
        slot.from = store.page && { raw, made: value }
        update(key, slot, { data: value as never, error: undefined, status: "success", promise: undefined })
        asked?.gave(raw)
        following?.open(raw)
      } catch (error) {
        if (!current()) return
        slot.controller = undefined
        slot.from = undefined
        asked?.failed(error)
        let failure = error
        if (isRedirect(error)) {
          try {
            const { to, status } = redirect(error)
            return update(
              key,
              slot,
              { error: undefined, status: "redirect", redirect: { to, status }, promise: undefined },
              sync && soon,
            )
          } catch (refused) {
            failure = refused
          }
        }
        update(
          key,
          slot,
          { data: fallback(slot), error: mask(failure), status: "error", promise: undefined },
          sync && soon,
        )
        following?.open(undefined)
      } finally {
        finish()
      }
    })()
    sync = false
    return promise
  }

  /** Stores `value`, which a read of the page has. */
  const adopt = (key: string, slot: Slot, value: PageValue, soon = false): void => {
    if (value.join || slot.options.transform) return void start(key, slot, soon, value)
    stop(slot)
    slot.sent = value.sent
    const data = picked(value.data, slot.options.pick) as never
    slot.from = { raw: value.data, made: data }
    update(key, slot, { data, error: undefined, redirect: undefined, status: "success", promise: undefined }, soon)
  }

  /**
   * The first run for a component: the value a read of the page has, or the newer one the entry was made of, with the options of this
   * component, else the handler.
   */
  const begin = (key: string, slot: Slot, soon = false): void => {
    const value = slot.takes ? store.page?.take(key) : undefined
    if (!value) return void start(key, slot, soon)
    const { entry, from, options } = slot
    if (entry.status !== "success" || slot.sent! < value.sent) return adopt(key, slot, value, soon)
    if (!from || !Object.is(entry.data, from.made))
      return slot.served ? adopt(key, slot, value, soon) : void start(key, slot, soon)
    if (options.transform || options.pick || !Object.is(from.made, from.raw))
      adopt(key, slot, { sent: slot.sent!, data: from.raw }, soon)
  }

  const runs = (options: AsyncDataOptions<any, any>) =>
    options.immediate !== false && (!ssr || options.server !== false)
  const defers = (options: AsyncDataOptions<any, any>) =>
    (ssr || store.hydrating) && options.server === false && options.immediate !== false

  const store: AsyncData = {
    hydrating: initial !== undefined,
    has: (key) => slots.has(key),
    keys: () => [...slots.keys()],
    get: (key) => slots.get(key)?.entry as never,
    isLazy: (key) => slots.get(key)?.options.lazy === true,
    hasDeferred: () => deferred.size > 0,
    endHydration() {
      store.hydrating = false
      primed.clear()
      for (const release of [...afterHydration]) release()
      const skipped = [...unpurged]
      unpurged.clear()
      for (const key of skipped) purge(key)
      const keys = [...deferred]
      deferred.clear()
      for (const key of keys) {
        const slot = slots.get(key)
        if (slot?.handler && slot.entry.status === "idle") begin(key, slot)
      }
    },
    cachedByApp: new Set(),
    follows(key) {
      const slot = slots.get(key)
      return slot?.handler !== undefined && slot.entry.status !== "idle" && !store.cachedByApp.has(key)
    },
    offer(key, value) {
      const slot = slots.get(key)
      if (!slot || !store.follows(key) || value.sent < slot.sent!) return
      const { entry, from } = slot
      const shown =
        entry.status === "success" &&
        from !== undefined &&
        Object.is(from.raw, value.data) &&
        (value.sent === slot.sent || Object.is(entry.data, from.made))
      if (!shown) adopt(key, slot, value)
    },
    fetch(key, handler, options = {}) {
      let slot = slots.get(key)
      let takes = false
      if ("cached" in options) {
        const { cached: given, ...rest } = options
        takes = (given as unknown) === FROM_PAGE
        const cached = takes ? undefined : given
        if (slot) {
          const heldForHydration = !slot.handler && (slot.entry.status === "error" || slot.entry.status === "redirect")
          slot.handler = handler
          slot.options = rest
          slot.takes = takes
          if (cached !== undefined) {
            if (slot.entry.status === "success" && Object.is(slot.entry.data, cached)) {
              resume(key, slot)
              return slot.entry as never
            }
            stop(slot)
            slot.sent = clock()
            slot.from = undefined
            update(
              key,
              slot,
              { data: cached, error: undefined, redirect: undefined, status: "success", promise: undefined },
              true,
            )
          } else if (slot.entry.status === "idle") {
            if (defers(rest)) deferred.add(key)
            else if (runs(rest)) begin(key, slot, true)
          } else if (primed.has(key) && slot.entry.status === "success") {
            resume(key, slot)
          } else if (
            slot.entry.status !== "pending" &&
            !ssr &&
            rest.immediate !== false &&
            !(heldForHydration && store.hydrating)
          )
            begin(key, slot, true)
          return slot.entry as never
        }
        if (cached !== undefined) {
          slot = {
            entry: { data: cached, error: undefined, status: "success", promise: undefined },
            handler,
            options: rest,
            run: 0,
            changedAt: clock(),
            sent: clock(),
          }
          slots.set(key, slot)
          notifySoon(key)
          return slot.entry as never
        }
        options = rest
      }
      if (slot) {
        slot.handler ??= handler
        if (!Object.keys(slot.options).length) slot.options = options
        resume(key, slot)
        return slot.entry as never
      }
      slot = {
        entry: { data: undefined, error: undefined, status: "idle", promise: undefined },
        handler,
        options,
        run: 0,
        takes,
      }
      slot.entry.data = fallback(slot)
      slots.set(key, slot)
      if (defers(options)) {
        deferred.add(key)
        notifySoon(key)
      } else if (runs(options)) begin(key, slot, true)
      else notifySoon(key)
      return slot.entry as never
    },
    refresh(key, handler) {
      const slot = slots.get(key)
      if (!slot) return Promise.resolve()
      if (handler) slot.handler = handler
      if (!slot.handler) return Promise.resolve()
      if (slot.options.dedupe === "defer" && slot.entry.status === "pending" && slot.entry.promise)
        return slot.entry.promise
      return start(key, slot)
    },
    setData(key, data) {
      const slot = slots.get(key)
      if (!slot) return
      const { before = { data: slot.entry.data, sent: slot.sent } } = slot
      // No value asked for before replaces what the app sets; one it takes back is as old as it was.
      slot.sent = Object.is(data, before.data) ? before.sent : clock()
      update(key, slot, { data })
      slot.before = before
    },
    clear(key) {
      const keys = key === undefined ? [...slots.keys()] : Array.isArray(key) ? key : [key]
      for (const name of keys) {
        deferred.delete(name)
        const slot = slots.get(name)
        if (!slot) continue
        stop(slot)
        if (!listeners.has(name)) {
          slots.delete(name)
          continue
        }
        update(name, slot, { data: fallback(slot), error: undefined, status: "idle", promise: undefined })
      }
    },
    onRefresh(key, hook) {
      let set = hooks.get(key)
      if (!set) hooks.set(key, (set = new Set()))
      set.add(hook)
      return () => {
        set.delete(hook)
        if (!set.size && hooks.get(key) === set) hooks.delete(key)
      }
    },
    refreshHook: (key) => hooks.get(key)?.values().next().value,
    hookedKeys: () => [...hooks.keys()],
    retain() {
      const keys = [...listeners.keys()]
      for (const key of keys) retained.set(key, (retained.get(key) ?? 0) + 1)
      let released = false
      return () => {
        if (released) return
        released = true
        for (const key of keys) {
          const count = retained.get(key)! - 1
          if (count) retained.set(key, count)
          else {
            retained.delete(key)
            if (!ssr) queueMicrotask(() => purge(key))
          }
        }
      }
    },
    subscribe(key, listener) {
      let set = listeners.get(key)
      if (!set) listeners.set(key, (set = new Set()))
      set.add(listener)
      return () => {
        if (!set.delete(listener) || set.size || listeners.get(key) !== set) return
        listeners.delete(key)
        if (!ssr) queueMicrotask(() => purge(key))
      }
    },
    async settled() {
      for (;;) {
        const pending = [...slots.values()].flatMap((slot) =>
          slot.entry.status === "pending" && slot.entry.promise ? [slot.entry.promise] : [],
        )
        if (!pending.length) return
        await Promise.all(pending)
      }
    },
    restore(entries, since) {
      store.hydrating = true
      for (const [key, saved] of Object.entries(entries)) {
        const previous = slots.get(key)
        if (since !== undefined && previous?.changedAt !== undefined && previous.changedAt > since) continue
        if (previous) stop(previous)
        deferred.delete(key)
        // Without `since` the data may be `initial` again, revived by the plugins' types.
        slots.set(key, {
          ...restored(saved),
          primed: since === undefined && previous?.primed === true,
          served: since === undefined,
        })
        notify(key)
      }
    },
    prime(entries) {
      for (const [key, saved] of Object.entries(entries)) {
        if (!("data" in saved) || listeners.has(key) || retained.has(key)) continue
        const previous = slots.get(key)
        if (previous) stop(previous)
        deferred.delete(key)
        slots.set(key, { ...restored(saved), primed: true, served: true })
        primed.add(key)
      }
    },
    renewPrimed() {
      for (const [key, slot] of slots) {
        if (!slot.primed || !slot.handler || !listeners.has(key)) continue
        if (runs(slot.options)) start(key, slot)
        else store.clear(key)
      }
    },
    redirected() {
      for (const { entry } of slots.values()) if (entry.redirect) return entry.redirect
      return undefined
    },
    neverHydrated(key, inside) {
      if (!ssr) return
      let seen = callers.get(key)
      if (!seen) callers.set(key, (seen = { inside: false, outside: false }))
      seen[inside ? "inside" : "outside"] = true
      if (!(import.meta as { dev?: boolean }).dev || !seen.inside || !seen.outside || warnedMixed.has(key)) return
      if (warnedMixed.size >= 256) warnedMixed.clear()
      warnedMixed.add(key)
      logClient("warn", `[hamur] ${diagnostic(HAMUR_W3007, { key })}`)
    },
    dump() {
      const out: Record<string, AsyncDataSaved> = {}
      for (const [key, { entry, live }] of slots) {
        const seen = callers.get(key)
        if (seen?.inside && !seen.outside) continue
        if (entry.status === "success")
          Object.defineProperty(out, key, {
            value: live ? { data: entry.data, live: true } : { data: entry.data },
            enumerable: true,
            writable: true,
            configurable: true,
          })
        else if (entry.status === "error")
          Object.defineProperty(out, key, {
            value: { error: entry.error },
            enumerable: true,
            writable: true,
            configurable: true,
          })
        else if (entry.redirect)
          Object.defineProperty(out, key, {
            value: { redirect: entry.redirect.to },
            enumerable: true,
            writable: true,
            configurable: true,
          })
      }
      return out
    },
  }
  return store
}

/** `$fn:<handler id>:<functionInputHash(input)>`. */
export function asyncDataKey(fn: Pick<HandlerReference, "id">, input?: unknown): string {
  return `$fn:${fn.id}:${functionInputHash(input)}`
}

/** The keys `(fn, input)` names: that entry, or every input of `fn` with no `input`. */
export function asyncDataKeys(store: AsyncData, fn: HandlerReference, input: unknown): string[] {
  return input === undefined ? store.keys().filter((key) => key.startsWith(`$fn:${fn.id}:`)) : [asyncDataKey(fn, input)]
}

/** `clearAsyncData(key)`: resets the entries of the app's store to `idle`; no key resets all. */
export function clearAsyncData(app: { asyncData: AsyncData }, key?: string | string[]): void
/** Resets the entry of `fn` and `input`; every input of `fn` with no `input`. */
export function clearAsyncData(app: { asyncData: AsyncData }, fn: HandlerReference, input?: unknown): void
export function clearAsyncData(
  app: { asyncData: AsyncData },
  target?: string | string[] | HandlerReference,
  input?: unknown,
): void {
  app.asyncData.clear(typeof target === "function" ? asyncDataKeys(app.asyncData, target, input) : target)
}
