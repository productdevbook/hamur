import type { Ref } from "vue"
import { computed, shallowRef } from "vue"
import type { AppUpdateActions, AppUpdateState } from "hamur/adapter"
import { APP_UPDATE_OFF, createAppUpdate } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"
import { whileMounted } from "./shared.ts"

export function useAppUpdate(): { [K in keyof AppUpdateState]: Readonly<Ref<AppUpdateState[K]>> } & AppUpdateActions {
  const store = createAppUpdate(useHeldApp())
  const state = shallowRef<AppUpdateState>(APP_UPDATE_OFF)
  whileMounted(() => {
    state.value = store.get()
    return store.subscribe(() => (state.value = store.get()))
  })
  return {
    available: computed(() => state.value.available),
    buildId: computed(() => state.value.buildId),
    time: computed(() => state.value.time),
    check: store.check,
  }
}
