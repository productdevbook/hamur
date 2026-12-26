/** A promise's outcome in the fields React's `use()` reads on a thenable. */
export type Settled<T = unknown> = { status: "fulfilled"; value: T } | { status: "rejected"; reason: unknown }

type Thenable = { status?: unknown; value?: unknown; reason?: unknown }

/** Writes `settled` on `promise` as React's thenable fields, so a render reads the outcome without awaiting it. */
export function markSettled(promise: PromiseLike<unknown>, settled: Settled): void {
  const target = promise as Thenable
  target.status = settled.status
  if (settled.status === "fulfilled") target.value = settled.value
  else target.reason = settled.reason
}

/** The outcome `markSettled` (or React) wrote on `promise`, `undefined` while it is pending. */
export function settledOf<T>(promise: PromiseLike<T>): Settled<T> | undefined {
  const { status, value, reason } = promise as Thenable
  if (status === "fulfilled") return { status, value: value as T }
  if (status === "rejected") return { status, reason }
  return undefined
}

/** The promises of `reads`, one per read still pending, by level and read name, in order. */
export function deferredEntries(
  reads: Record<string, unknown>,
): Array<{ level: string; read: string; promise: Promise<unknown> }> {
  const pending = []
  for (const [level, values] of Object.entries(reads)) {
    for (const [read, value] of Object.entries(values as Record<string, unknown>)) {
      if (value instanceof Promise) pending.push({ level, read, promise: value as Promise<unknown> })
    }
  }
  return pending
}

/** The `deferred` sink of a payload's `stringify`: every promise of `reads`, numbered in order. */
export function deferredIds(reads: Record<string, unknown> = {}): Map<Promise<unknown>, number> {
  const ids = new Map<Promise<unknown>, number>()
  for (const { promise } of deferredEntries(reads)) if (!ids.has(promise)) ids.set(promise, ids.size)
  return ids
}

const HELD_KEY = Symbol.for("hamur.deferred.held")

type HeldRegistry = { [HELD_KEY]?: WeakSet<object> }

/** A promise that never settles, standing for a deferred value a shell build writes as its fallback (`isHeld`). */
export function heldPromise(): Promise<never> {
  const promise = new Promise<never>(() => {})
  markHeld(promise)
  return promise
}

/** Marks `promise` held, as the one that stands in the payload for a held value. */
export function markHeld(promise: object): void {
  ;((globalThis as HeldRegistry)[HELD_KEY] ??= new WeakSet()).add(promise)
}

/** Whether `value` is a deferred value a shell build holds: an `Await` given one renders its fallback for the client to fill, and the render does not wait for it. */
export function isHeld(value: unknown): boolean {
  return typeof value === "object" && value !== null && ((globalThis as HeldRegistry)[HELD_KEY]?.has(value) ?? false)
}
