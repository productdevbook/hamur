import { useMemo, useSyncExternalStore } from "react"
import type { SyncedStateOptions } from "hamur/app"
import { syncedState } from "hamur/app"

export function useSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): [T, (value: T) => void] {
  const state = useMemo(() => syncedState(key, initial, options), [key, options.room])
  const value = useSyncExternalStore(state.subscribe, state.get, () => initial)
  return [value, state.set]
}
