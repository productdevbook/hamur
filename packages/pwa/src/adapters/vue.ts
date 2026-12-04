import { computed, onMounted, onUnmounted, shallowRef, type Ref } from "vue"
import { useApp } from "@hamur/adapter-vue"
import { PWA_OFF, type PwaActions, type PwaState } from "../client/store.ts"
import { pwaOf } from "./bind.ts"

export type { PwaActions, PwaState }

export function usePwa(): { [K in keyof PwaState]: Readonly<Ref<PwaState[K]>> } & PwaActions {
  const store = pwaOf(useApp())
  const state = shallowRef<PwaState>(PWA_OFF)
  let stop: (() => void) | undefined
  onMounted(() => {
    state.value = store.get()
    stop = store.subscribe(() => (state.value = store.get()))
  })
  onUnmounted(() => stop?.())
  return {
    needRefresh: computed(() => state.value.needRefresh),
    offlineReady: computed(() => state.value.offlineReady),
    installable: computed(() => state.value.installable),
    update: store.update,
    install: store.install,
  }
}
