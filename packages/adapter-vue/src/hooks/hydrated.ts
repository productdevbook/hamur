import type { Ref } from "vue"
import { onMounted, shallowRef, onUnmounted } from "vue"
import { asyncDataOf } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useHydrated(): Readonly<Ref<boolean>> {
  const app = useHeldApp()
  const hydrated = shallowRef(typeof document !== "undefined" && !asyncDataOf(app).hydrating)
  let off: (() => void) | undefined
  onMounted(() => {
    hydrated.value = !asyncDataOf(app).hydrating
    off = app.hooks.hook("app:mounted", () => void (hydrated.value = true))
  })
  onUnmounted(() => off?.())
  return hydrated
}
