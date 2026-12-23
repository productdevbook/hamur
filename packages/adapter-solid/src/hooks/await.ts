import type { Accessor } from "solid-js"
import { Loading, createComponent, createMemo, untrack } from "solid-js"
import type { JSX } from "@solidjs/web"
import type { Settled } from "hamur/adapter"
import { settledOf } from "hamur/adapter"

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

export interface AwaitProps<T> {
  resolve: T
  fallback?: JSX.Element
  error?: (error: Error) => JSX.Element
  children: (value: Awaited<T>) => JSX.Element
}

let warnedAwait = false

function showOutcome<T>(props: Omit<AwaitProps<T>, "fallback">, outcome: Settled): JSX.Element {
  if (outcome.status === "rejected") {
    if (props.error) return props.error(outcome.reason as Error)
    throw outcome.reason
  }
  if (typeof props.children !== "function") {
    if ((import.meta as { dev?: boolean }).dev === true && !warnedAwait) {
      warnedAwait = true
      console.warn("Await has nothing to render for its value")
    }
    return undefined
  }
  return props.children(outcome.value as Awaited<T>)
}

const settledNow = (value: unknown): Settled | undefined =>
  isThenable(value) ? settledOf(value) : { status: "fulfilled", value }

const settle = (value: unknown): Settled | Promise<Settled> =>
  settledNow(value) ??
  Promise.resolve(value).then(
    (fulfilled): Settled => ({ status: "fulfilled", value: fulfilled }),
    (reason): Settled => ({ status: "rejected", reason }),
  )

/** An async memo under `Loading`, so the server streams the fallback and the client hydrates the settled outcome; a settled value renders in place on both sides. */
export function Await<T>(props: AwaitProps<T>): JSX.Element {
  return createComponent(Loading, {
    get fallback() {
      return props.fallback
    },
    // Without it the page of a navigation, whose value is on its way, would wait behind the old one.
    get on() {
      return props.resolve
    },
    get children() {
      const outcome = createMemo(() => settle(props.resolve))
      return createMemo(() => {
        const settled = outcome()
        return untrack(() => showOutcome(props, settled))
      }) as unknown as JSX.Element
    },
  })
}

export function useDeferred<T>(promise: T): Accessor<Awaited<T> | undefined> {
  const outcome = settledNow(promise)
  if (outcome) {
    return () => {
      if (outcome.status === "rejected") throw outcome.reason
      return outcome.value as Awaited<T>
    }
  }
  return createMemo(() => Promise.resolve(promise) as Promise<Awaited<T>>)
}
