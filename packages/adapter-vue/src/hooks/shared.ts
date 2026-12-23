import { onMounted, onUnmounted } from "vue"

export function whileMounted(register: () => () => void): void {
  let off: (() => void) | undefined
  onMounted(() => (off = register()))
  onUnmounted(() => off?.())
}
