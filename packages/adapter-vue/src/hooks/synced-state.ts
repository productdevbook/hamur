import type { Ref } from "vue"
import { computed, onMounted, shallowRef, onUnmounted } from "vue"
import type { SyncedStateOptions } from "hamur/app"
import { syncedState } from "hamur/app"

export function useSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): Ref<T> {
  const state = syncedState(key, initial, options)
  const value = shallowRef(initial) as Ref<T>
  let off: (() => void) | undefined
  onMounted(() => {
    value.value = state.get()
    off = state.subscribe((next) => (value.value = next))
  })
  onUnmounted(() => off?.())
  return computed({ get: () => value.value, set: (next: T) => state.set(next) })
}
