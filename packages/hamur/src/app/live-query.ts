import { createError, isHamurError, type HamurError } from "./error.ts"
import { isRedirect } from "./redirect.ts"
import { subscribeOnline } from "./online.ts"
import { trackPage } from "./page-cache.ts"
import { logRenderFailure } from "./client-error.ts"

const LIVE = Symbol.for("hamur.live")

/**
 * What a call of a live handler returns. Every call with the same handler and input shares one; it opens at
 * the first `subscribe` or `then` and closes a microtask after the last holder leaves.
 */
export interface LiveQuery<T> extends PromiseLike<T> {
  /** The last value; it stays after `event: end`. */
  readonly current: T | undefined
  readonly connected: boolean
  /** The last error the server sent; a later value clears it. */
  readonly error: HamurError | undefined
  /** Calls `callback` with each later value; returns the unsubscribe function. */
  subscribe(callback: (value: T) => void): () => void
  /** Resets the backoff and opens at once. */
  reconnect(): void
}

/** The first wait after a dropped connection, doubling up to `max`. */
export const LIVE_RETRY = { first: 1000, max: 30_000 } as const

export function isLiveQuery(value: unknown): value is LiveQuery<unknown> {
  return typeof value === "object" && value !== null && (value as Record<symbol, unknown>)[LIVE] === true
}

/**
 * One connection: the values the server yields, ending at `event: end`. It throws a `HamurError` the server sent
 * (`event: error` or an error answer) or a redirect; any other throw is a dropped connection.
 */
export type LiveSource<T> = (signal: AbortSignal) => Promise<AsyncIterable<T>>

const branded = <Q extends object>(query: Q): Q => Object.defineProperty(query, LIVE, { value: true })

type Waiter<T> = { resolve(value: T): void; reject(reason: unknown): void }

/** The first value of a query, the waiter dropped when `signal` aborts. */
const firstValues = new WeakMap<object, (signal: AbortSignal | undefined) => Promise<unknown>>()

const endedEarly = () => createError({ status: 500, message: "The live handler ended before its first value" })

/** The waits between attempts: `LIVE_RETRY.first` doubling to `LIVE_RETRY.max`, ended early by `online`, `wake` or `signal`. */
function pause(ms: number, signal: AbortSignal, onWake: (wake: () => void) => void): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      signal.removeEventListener("abort", done)
      unlisten()
      resolve()
    }
    const timer = setTimeout(done, ms)
    signal.addEventListener("abort", done, { once: true })
    const unlisten = subscribeOnline((online) => online && done())
    onWake(done)
  })
}

/** A query over `open`, reconnecting after a drop or a 5xx, stopping at `event: end`, a status below 500 or a redirect. */
export function createLiveQuery<T>(
  open: LiveSource<T>,
  registry: { opened(query: LiveQuery<T>): void; closed(query: LiveQuery<T>): void } = { opened() {}, closed() {} },
): LiveQuery<T> {
  let current: T | undefined
  let has = false
  let connected = false
  let error: HamurError | undefined
  let failure: unknown
  let ended = false
  let stale = false
  let attempts = 0
  let controller: AbortController | undefined
  let wake: (() => void) | undefined
  let suspended = false
  let untrack = () => {}
  const listeners = new Set<{ callback: (value: T) => void }>()
  let waiters: Waiter<T>[] = []

  const held = () => listeners.size > 0 || waiters.length > 0

  const settle = (done: (waiter: Waiter<T>) => void) => {
    const list = waiters
    waiters = []
    for (const waiter of list) done(waiter)
    if (list.length && !held()) closeSoon()
  }

  const close = () => {
    untrack()
    suspended = false
    controller?.abort()
    controller = undefined
    wake = undefined
    connected = false
    stale = ended || failure !== undefined || error !== undefined
    ended = false
    registry.closed(query)
  }

  /** A closed query that ended or failed starts over for its next holder, so it never hands on the old end or error. */
  const reopen = () => {
    if (!stale) return
    stale = false
    has = false
    failure = undefined
    error = undefined
    attempts = 0
  }

  const closeSoon = () => queueMicrotask(() => !held() && close())

  const stop = (signal: AbortSignal) => {
    connected = false
    ended = true
    if (controller?.signal === signal) controller = undefined
  }

  const run = async (signal: AbortSignal) => {
    while (!signal.aborted) {
      try {
        const values = await open(signal)
        if (signal.aborted) return
        connected = true
        for await (const value of values) {
          if (signal.aborted) return
          attempts = 0
          current = value
          has = true
          error = undefined
          failure = undefined
          settle((waiter) => waiter.resolve(value))
          for (const listener of [...listeners]) {
            try {
              listener.callback(value)
            } catch (thrown) {
              logRenderFailure(thrown)
            }
          }
        }
        if (signal.aborted) return
        if (!has) {
          failure = endedEarly()
          settle((waiter) => waiter.reject(failure))
        }
        return stop(signal)
      } catch (raw) {
        if (signal.aborted) return
        connected = false
        if (isRedirect(raw)) {
          failure = raw
          settle((waiter) => waiter.reject(raw))
          return stop(signal)
        }
        if (isHamurError(raw)) {
          error = raw
          if (!has) {
            failure = raw
            settle((waiter) => waiter.reject(raw))
          }
          if (raw.status < 500) return stop(signal)
        }
        attempts++
        await pause(Math.min(LIVE_RETRY.first * 2 ** (attempts - 1), LIVE_RETRY.max), signal, (done) => (wake = done))
        wake = undefined
      }
    }
  }

  const start = () => {
    if (controller || ended) return
    suspended = false
    const own = (controller = new AbortController())
    registry.opened(query)
    untrack()
    untrack = trackPage({
      hide() {
        if (!controller || suspended) return
        suspended = true
        controller.abort()
        controller = undefined
        wake = undefined
        connected = false
      },
      show() {
        if (!suspended) return
        suspended = false
        attempts = 0
        if (!held()) return
        const again = (controller = new AbortController())
        void run(again.signal)
      },
    })
    void run(own.signal)
  }

  const query: LiveQuery<T> = branded({
    get current() {
      return current
    },
    get connected() {
      return connected
    },
    get error() {
      return error
    },
    subscribe(callback: (value: T) => void) {
      reopen()
      const listener = { callback }
      listeners.add(listener)
      start()
      return () => {
        if (listeners.delete(listener) && !held()) closeSoon()
      }
    },
    reconnect() {
      attempts = 0
      has = false
      failure = undefined
      ended = false
      stale = false
      if (wake) return wake()
      if (!held()) return
      controller?.abort()
      controller = undefined
      start()
    },
    then<A = T, B = never>(
      onfulfilled?: ((value: T) => A | PromiseLike<A>) | null,
      onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
    ): PromiseLike<A | B> {
      return first(undefined).then(onfulfilled, onrejected)
    },
  })

  const first = (signal: AbortSignal | undefined) =>
    new Promise<T>((resolve, reject) => {
      reopen()
      if (has) return resolve(current as T)
      if (failure !== undefined) return reject(failure)
      if (signal?.aborted) return reject(signal.reason)
      const drop = () => {
        const at = waiters.indexOf(waiter)
        if (at === -1) return
        waiters.splice(at, 1)
        reject(signal!.reason)
        if (!held()) closeSoon()
      }
      const waiter: Waiter<T> = {
        resolve: (value) => (signal?.removeEventListener("abort", drop), resolve(value)),
        reject: (reason) => (signal?.removeEventListener("abort", drop), reject(reason)),
      }
      waiters.push(waiter)
      signal?.addEventListener("abort", drop, { once: true })
      start()
    })
  firstValues.set(query, first as (signal: AbortSignal | undefined) => Promise<unknown>)
  return query
}

/** `query` whose `then` drops its wait when `signal` aborts, so a caller that left does not hold the connection. */
export function signalledQuery<T>(query: LiveQuery<T>, signal: AbortSignal): LiveQuery<T> {
  const first = firstValues.get(query) as ((signal: AbortSignal | undefined) => Promise<T>) | undefined
  if (!first) return query
  return branded({
    get current() {
      return query.current
    },
    get connected() {
      return query.connected
    },
    get error() {
      return query.error
    },
    subscribe: (callback: (value: T) => void) => query.subscribe(callback),
    reconnect: () => query.reconnect(),
    then<A = T, B = never>(
      onfulfilled?: ((value: T) => A | PromiseLike<A>) | null,
      onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
    ): PromiseLike<A | B> {
      return first(signal).then(onfulfilled, onrejected)
    },
  })
}

// Weak, so a query nobody holds is collected and its key forgotten; an open query is kept strongly in `open`.
const shared = new Map<string, { deref(): LiveQuery<unknown> | undefined }>()
const open = new Set<LiveQuery<unknown>>()
// Vercel's Edge runtime has neither WeakRef nor FinalizationRegistry; there a query is held strongly.
const weak = <T extends object>(value: T): { deref(): T | undefined } =>
  typeof WeakRef === "function" ? new WeakRef(value) : { deref: () => value }
const forget =
  typeof FinalizationRegistry === "function"
    ? new FinalizationRegistry<string>((key) => {
        if (shared.get(key)?.deref() === undefined) shared.delete(key)
      })
    : undefined

/** The query of `key` (`$fn:<id>:<input hash>`), made from `source` when none is alive; a closed one is reused, so one key never has two connections. */
export function sharedLiveQuery<T>(key: string, source: LiveSource<T>): LiveQuery<T> {
  const known = shared.get(key)?.deref() as LiveQuery<T> | undefined
  if (known) return known
  const query = createLiveQuery(source, {
    opened: (self) => void open.add(self as LiveQuery<unknown>),
    closed: (self) => void open.delete(self as LiveQuery<unknown>),
  })
  shared.set(key, weak(query as LiveQuery<unknown>))
  forget?.register(query, key)
  return query
}

/** A live handler called in process: `first` runs once, at the first `then` or `subscribe`, and nothing follows it. */
export function firstValueQuery<T>(first: () => Promise<T>): LiveQuery<T> {
  let current: T | undefined
  let error: HamurError | undefined
  let result: Promise<T> | undefined
  const load = () =>
    (result ??= first().then(
      (value) => (current = value),
      (reason: unknown) => {
        if (isHamurError(reason)) error = reason
        throw reason
      },
    ))
  return branded({
    get current() {
      return current
    },
    connected: false,
    get error() {
      return error
    },
    subscribe(callback: (value: T) => void) {
      let on = true
      load().then(
        (value) => on && callback(value),
        () => {},
      )
      return () => void (on = false)
    },
    reconnect() {},
    then<A = T, B = never>(
      onfulfilled?: ((value: T) => A | PromiseLike<A>) | null,
      onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
    ): PromiseLike<A | B> {
      return load().then(onfulfilled, onrejected)
    },
  })
}
