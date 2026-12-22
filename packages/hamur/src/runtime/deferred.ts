import { createError } from "../app/error.ts"
import { deferredEntries, isHeld, markHeld, markSettled, settledOf, type Settled } from "../shared/deferred.ts"
import { formatPath } from "../shared/serialize.ts"

export const DEFERRED_TIMEOUT_MESSAGE = "Deferred value timed out"

/** Promises waited on by index, each settled and marked within the timeout. */
export interface SettlingValues {
  /** By index: the promise the render and the payload see, settled and marked within the timeout. */
  promises: readonly Promise<unknown>[]
  /** Settles once every value settled, or once `stop` ran or the request aborted. */
  all(): Promise<void>
  /** The indexes whose value has not settled yet. */
  unsettled(): Set<number>
  /** Reads the indexes of `pending` in the order their values settle; `undefined` once all were read or the wait stopped. */
  settling(pending: readonly number[]): () => Promise<number | undefined>
  /** Clears the timers and ends every wait; a value settling after it is no longer masked or marked. */
  stop(): void
}

/** The deferred values of one page render, by id. */
export interface DeferredValues extends SettlingValues {
  /** The `deferred` sink of the page payload's `stringify`: each value's promise and its id. */
  ids: ReadonlyMap<Promise<unknown>, number>
  /** By id: the payload path a resolve script serializes the value from. */
  roots: readonly string[]
}

export interface DeferOptions {
  /** `app.streamTimeout`: ms after which a value still pending is rejected with a 504. */
  timeout: number
  /** The rejection a value's own rejection becomes. */
  mask: (raw: unknown) => unknown
  signal: AbortSignal
}

/**
 * Replaces each promise at the top level of a route's data in `data`, then of a level's values in `reads` (the object of
 * the route or level is copied, never changed), and a route's data that is itself a promise, with one that settles as it
 * does, with the masked error when it rejects, or with a 504 after `timeout`, and is marked when it settles. `undefined`
 * when neither holds a promise.
 */
export function deferValues(
  data: Record<string, unknown>,
  options: DeferOptions,
  reads: Record<string, unknown> = {},
): DeferredValues | undefined {
  const entries = [
    ...deferredEntries(data).map((entry) => ({ ...entry, at: "payload.data", held: data })),
    ...deferredEntries(reads).map((entry) => ({ ...entry, at: "payload.reads", held: reads })),
  ]
  if (!entries.length) return undefined
  const values = settleWithin(
    entries.map(({ promise }) => promise),
    options,
  )
  const ids = new Map<Promise<unknown>, number>()
  const roots: string[] = []
  const copies = new Set<unknown>()
  entries.forEach(({ route, key, at, held }, id) => {
    const promise = values.promises[id]!
    if (isHeld(entries[id]!.promise)) markHeld(promise)
    ids.set(promise, id)
    if (key === undefined) {
      held[route] = promise
      roots.push(formatPath(at, [route]))
      return
    }
    if (!copies.has(held[route])) copies.add((held[route] = { ...(held[route] as Record<string, unknown>) }))
    ;(held[route] as Record<string, unknown>)[key] = promise
    roots.push(formatPath(at, [route, key]))
  })
  return { ...values, ids, roots }
}

/**
 * A promise per one of `raws` that settles as it does, with the masked error when it rejects, or with a 504 after
 * `timeout`, and is marked when it settles.
 */
export function settleWithin(
  raws: readonly Promise<unknown>[],
  { timeout, mask, signal }: DeferOptions,
): SettlingValues {
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const { promise: stopped, resolve: halt } = Promise.withResolvers<undefined>()
  let halted = false
  const stop = () => {
    if (halted) return
    halted = true
    for (const timer of timers) clearTimeout(timer)
    timers.clear()
    signal.removeEventListener("abort", stop)
    halt(undefined)
  }
  const promises = raws.map((raw) => {
    const { promise, resolve, reject } = Promise.withResolvers<unknown>()
    promise.catch(() => {})
    let timer: ReturnType<typeof setTimeout> | undefined
    const settle = (settled: Settled) => {
      if (halted || settledOf(promise)) return
      if (timer !== undefined) {
        clearTimeout(timer)
        timers.delete(timer)
      }
      markSettled(promise, settled)
      if (settled.status === "fulfilled") resolve(settled.value)
      else reject(settled.reason)
    }
    timer = setTimeout(
      () => settle({ status: "rejected", reason: createError({ status: 504, message: DEFERRED_TIMEOUT_MESSAGE }) }),
      timeout,
    )
    timers.add(timer)
    raw.then(
      (value) => settle({ status: "fulfilled", value }),
      (error) => !halted && settle({ status: "rejected", reason: mask(error) }),
    )
    return promise
  })
  if (signal.aborted) stop()
  else signal.addEventListener("abort", stop, { once: true })

  const done = promises.map((promise, id) =>
    promise.then(
      () => id,
      () => id,
    ),
  )
  return {
    promises,
    all: async () => {
      await Promise.race([Promise.allSettled(promises), stopped])
    },
    unsettled: () => new Set(promises.flatMap((promise, id) => (settledOf(promise) ? [] : [id]))),
    settling(pending) {
      const left = new Set(pending)
      return async () => {
        if (!left.size || halted) return undefined
        const id = await Promise.race([stopped, ...[...left].map((id) => done[id]!)])
        if (id !== undefined) left.delete(id)
        return id
      }
    },
    stop,
  }
}
