import type { Ref } from "vue"
import { onMounted, shallowRef, onUnmounted } from "vue"
import { isOnline, subscribeOnline } from "hamur/adapter"

export function useOnline(): Readonly<Ref<boolean>> {
  const online = shallowRef(true)
  let off: (() => void) | undefined
  onMounted(() => {
    online.value = isOnline()
    off = subscribeOnline((value) => (online.value = value))
  })
  onUnmounted(() => off?.())
  return online
}
