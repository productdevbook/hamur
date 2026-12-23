import type { Accessor, Setter } from "solid-js"
import { createSignal, onSettled } from "solid-js"
import type { SyncedStateOptions } from "hamur/app"
import { syncedState } from "hamur/app"

export function useSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): [Accessor<T>, Setter<T>] {
  const state = syncedState(key, initial, options)
  const [value, setValue] = createSignal<T>(initial as Exclude<T, Function>)
  onSettled(() => {
    setValue(() => state.get())
    return state.subscribe((next) => setValue(() => next))
  })
  const set = (next: T | ((previous: T) => T)) => {
    const resolved = typeof next === "function" ? (next as (previous: T) => T)(state.get()) : next
    state.set(resolved)
    return resolved
  }
  return [value, set as Setter<T>]
}
