import { onMount } from "svelte"
import { createSubscriber } from "svelte/reactivity"
import type { SyncedStateOptions } from "hamur/app"
import { syncedState } from "hamur/app"

export function useSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): { value: T } {
  const state = syncedState(key, initial, options)
  let mounted = false
  const subscribe = createSubscriber((update) => {
    mounted = true
    const off = state.subscribe(() => update())
    update()
    return off
  })
  onMount(() => void (mounted = true))
  return {
    get value() {
      subscribe()
      return mounted ? state.get() : initial
    },
    set value(next: T) {
      state.set(next)
    },
  }
}
