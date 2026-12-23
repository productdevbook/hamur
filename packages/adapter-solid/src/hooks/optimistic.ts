import type { Accessor } from "solid-js"
import { createSignal, onSettled, untrack } from "solid-js"
import { optimisticSource } from "hamur/adapter"
import type { PendingRun } from "hamur/app"
import { useAppState } from "../contexts.ts"

export function useOptimistic<T, A = PendingRun>(
  value: T | Accessor<T>,
  reduce: (current: T, pending: A[]) => T,
): Accessor<T> {
  const source = optimisticSource(untrack(useAppState("useOptimistic")).app)
  const [pending, setPending] = createSignal(source.get())
  onSettled(() => {
    setPending(source.get)
    return source.subscribe(() => setPending(source.get))
  })
  return () => {
    const current = typeof value === "function" ? (value as Accessor<T>)() : value
    const list = pending()
    return list.length ? reduce(current, list as unknown as A[]) : current
  }
}
