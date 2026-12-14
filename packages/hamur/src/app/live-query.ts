import { isHamurError, type HamurError } from "./error.ts"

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

export const branded = <Q extends object>(query: Q): Q => Object.defineProperty(query, LIVE, { value: true })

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
