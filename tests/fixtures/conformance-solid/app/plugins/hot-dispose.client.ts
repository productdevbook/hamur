import { definePlugin } from "hamur/app"

export default definePlugin(() => {
  const listeners = new Set<() => void>()
  if (import.meta.hot) import.meta.hot.dispose(() => listeners.clear())
  ;(globalThis as { k21HotDispose?: Set<() => void> }).k21HotDispose = listeners
})
