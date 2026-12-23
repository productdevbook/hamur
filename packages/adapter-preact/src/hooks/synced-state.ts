import { useEffect, useMemo, useState as useLocalState } from "preact/hooks"
import type { SyncedStateOptions } from "hamur/app"
import { syncedState } from "hamur/app"

export function useSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): [T, (value: T) => void] {
  const state = useMemo(() => syncedState(key, initial, options), [key, options.room])
  const [value, setValue] = useLocalState<T>(initial)
  useEffect(() => {
    setValue(() => state.get())
    return state.subscribe((next) => setValue(() => next))
  }, [state])
  return [value, state.set]
}
