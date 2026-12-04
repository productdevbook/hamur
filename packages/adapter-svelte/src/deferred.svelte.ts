import { settledOf } from "hamur/adapter"
import type { Settled } from "hamur/adapter"

export interface Deferred<T> {
  readonly current: T | undefined
  readonly error: Error | undefined
  readonly pending: boolean
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

export function useDeferred<T>(promise: T): Deferred<Awaited<T>> {
  const known: Settled | undefined = isThenable(promise) ? settledOf(promise) : { status: "fulfilled", value: promise }
  let state = $state.raw<Settled | undefined>(known)
  if (!known && isThenable(promise)) {
    promise.then(
      (value) => void (state = { status: "fulfilled", value }),
      (reason) => void (state = { status: "rejected", reason }),
    )
  }
  return {
    get current() {
      return state?.status === "fulfilled" ? (state.value as Awaited<T>) : undefined
    },
    get error() {
      return state?.status === "rejected" ? (state.reason as Error) : undefined
    },
    get pending() {
      return state === undefined
    },
  }
}
