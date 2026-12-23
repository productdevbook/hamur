import { useCallback, useSyncExternalStore } from "react"
import { asyncDataOf } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useHydrated(): boolean {
  const app = useHeldApp()
  const subscribe = useCallback((notify: () => void) => app.hooks.hook("app:mounted", () => notify()), [app])
  return useSyncExternalStore(
    subscribe,
    () => !asyncDataOf(app).hydrating,
    () => false,
  )
}
