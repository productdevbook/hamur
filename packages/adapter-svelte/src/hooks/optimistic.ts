import { createSubscriber } from "svelte/reactivity"
import { optimisticSource } from "hamur/adapter"
import type { PendingRun } from "hamur/app"
import { useAppState } from "../contexts.ts"

export function useOptimistic<T, A = PendingRun>(
  value: T | (() => T),
  reduce: (current: T, pending: A[]) => T,
): { readonly value: T } {
  const source = optimisticSource(useAppState("useOptimistic")().app)
  const subscribe = createSubscriber((update) => source.subscribe(update))
  return {
    get value() {
      subscribe()
      const current = typeof value === "function" ? (value as () => T)() : value
      const pending = source.get()
      return pending.length ? reduce(current, pending as unknown as A[]) : current
    },
  }
}
