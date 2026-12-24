import { useContext, useEffect, useMemo, useState as useLocalState } from "preact/hooks"
import { optimisticSource } from "hamur/adapter"
import type { PendingRun } from "hamur/app"
import { AppContextContext } from "../contexts.ts"

export function useOptimistic<T, A = PendingRun>(value: T, reduce: (current: T, pending: A[]) => T): T {
  const app = useContext(AppContextContext)
  const source = useMemo(() => optimisticSource(app), [app])
  const [pending, setPending] = useLocalState(source.get)
  useEffect(() => {
    setPending(() => source.get())
    return source.subscribe(() => setPending(() => source.get()))
  }, [source])
  return pending.length ? reduce(value, pending as unknown as A[]) : value
}
