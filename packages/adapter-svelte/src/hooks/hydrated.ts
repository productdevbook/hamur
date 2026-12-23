import { createSubscriber } from "svelte/reactivity"
import { asyncDataOf } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

const isServer = typeof document === "undefined"

export function useHydrated(): { readonly current: boolean } {
  const app = useHeldApp()
  const subscribe = createSubscriber((update) => app.hooks.hook("app:mounted", () => update()))
  return {
    get current() {
      subscribe()
      return !isServer && !asyncDataOf(app).hydrating
    },
  }
}
