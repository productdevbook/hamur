import type { ReactNode } from "react"
import { Suspense, createElement, use } from "react"
import type { Settled } from "hamur/adapter"
import { isHeld, settledOf } from "hamur/adapter"
import { HELD } from "../boundary.ts"

const isDev = (import.meta as { dev?: boolean }).dev === true

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

const outcomes = new WeakMap<object, PromiseLike<Settled>>()

function outcomeOf(promise: PromiseLike<unknown>): PromiseLike<Settled> {
  let outcome = outcomes.get(promise)
  if (!outcome) {
    const known = settledOf(promise)
    if (known) outcome = Object.assign(Promise.resolve(known), { status: "fulfilled", value: known })
    else
      outcome = promise.then(
        (value): Settled => ({ status: "fulfilled", value }),
        (reason): Settled => ({ status: "rejected", reason }),
      )
    outcomes.set(promise, outcome)
  }
  return outcome
}

export interface AwaitProps<T> {
  resolve: T
  fallback?: ReactNode
  error?: (error: Error) => ReactNode
  children: (value: Awaited<T>) => ReactNode
}

let warnedAwait = false

function Resolved<T>({ resolve, error, children }: Omit<AwaitProps<T>, "fallback">): ReactNode {
  if (isHeld(resolve)) throw HELD
  const outcome: Settled = isThenable(resolve) ? use(outcomeOf(resolve)) : { status: "fulfilled", value: resolve }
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

export function Await<T>({ fallback, ...props }: AwaitProps<T>): ReactNode {
  return createElement(
    Suspense,
    { fallback: fallback ?? null },
    createElement(Resolved as (props: Omit<AwaitProps<T>, "fallback">) => ReactNode, props),
  )
}

export function useDeferred<T>(promise: T): Awaited<T> {
  if (isHeld(promise)) throw HELD
  return (isThenable(promise) ? use(promise) : promise) as Awaited<T>
}
