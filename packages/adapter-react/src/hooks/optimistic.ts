import { useContext, useMemo, useOptimistic as useReactOptimistic, useSyncExternalStore } from "react"
import { optimisticSource } from "hamur/adapter"
import type { PendingRun } from "hamur/app"
import { AppContextContext } from "../contexts.ts"

const NO_ENTRIES: readonly PendingRun[] = []

export function useOptimistic<T, A = PendingRun>(value: T, reduce: (current: T, pending: A[]) => T): T {
  const app = useContext(AppContextContext)
  const source = useMemo(() => optimisticSource(app), [app])
  const pending = useSyncExternalStore(source.subscribe, source.get, () => NO_ENTRIES)
  const [optimistic] = useReactOptimistic(pending.length ? reduce(value, pending as unknown as A[]) : value)
  return optimistic
}
