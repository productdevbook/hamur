import type { ComponentChildren, FunctionComponent } from "preact"
import { createElement } from "preact"
import { Suspense } from "preact/compat"
import type { Settled } from "hamur/adapter"
import { settledOf } from "hamur/adapter"

const isDev = (import.meta as { dev?: boolean }).dev === true

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

const outcomes = new WeakMap<object, Settled>()

const waits = new WeakMap<object, PromiseLike<unknown>>()

function outcomeOf(promise: PromiseLike<unknown>): Settled {
  const known = settledOf(promise) ?? outcomes.get(promise)
  if (known) return known
  let wait = waits.get(promise)
  if (!wait) {
    wait = promise.then(
      (value) => void outcomes.set(promise, { status: "fulfilled", value }),
      (reason) => void outcomes.set(promise, { status: "rejected", reason }),
    )
    waits.set(promise, wait)
  }
  throw wait
}

export interface AwaitProps<T> {
  resolve: T
  fallback?: ComponentChildren
  error?: (error: Error) => ComponentChildren
  children: (value: Awaited<T>) => ComponentChildren
}

let warnedAwait = false

function Resolved<T>({ resolve, error, children }: Omit<AwaitProps<T>, "fallback">): ComponentChildren {
  const outcome: Settled = isThenable(resolve) ? outcomeOf(resolve) : { status: "fulfilled", value: resolve }
  if (outcome.status === "rejected") {
    if (error) return error(outcome.reason as Error)
    throw outcome.reason
  }
  if (typeof children !== "function") {
    if (isDev && !warnedAwait) {
      warnedAwait = true
      console.warn("Await has nothing to render for its value")
    }
    return null
  }
  return children(outcome.value as Awaited<T>)
}

export function Await<T>({ fallback, ...props }: AwaitProps<T>): ComponentChildren {
  return createElement(
    Suspense,
    { fallback: fallback ?? null },
    createElement(Resolved as FunctionComponent<Omit<AwaitProps<T>, "fallback">>, props),
  )
}

export function useDeferred<T>(promise: T): Awaited<T> {
  if (!isThenable(promise)) return promise as Awaited<T>
  const outcome = outcomeOf(promise)
  if (outcome.status === "rejected") throw outcome.reason
  return outcome.value as Awaited<T>
}
