import type { Accessor } from "solid-js"
import { createSignal, onSettled } from "solid-js"
import { isServer } from "@solidjs/web"
import { asyncDataOf } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useHydrated(): Accessor<boolean> {
  const app = useHeldApp()
  const [hydrated, setHydrated] = createSignal(!isServer && !asyncDataOf(app).hydrating)
  onSettled(() => {
    setHydrated(!asyncDataOf(app).hydrating)
    return app.hooks.hook("app:mounted", () => {
      setHydrated(true)
    })
  })
  return hydrated
}
