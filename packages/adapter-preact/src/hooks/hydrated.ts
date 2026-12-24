import { useEffect, useState as useLocalState } from "preact/hooks"
import { asyncDataOf } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

const isServer = typeof window === "undefined"

export function useHydrated(): boolean {
  const app = useHeldApp()
  const [hydrated, setHydrated] = useLocalState(!isServer && !asyncDataOf(app).hydrating)
  useEffect(() => {
    const sync = () => setHydrated(!asyncDataOf(app).hydrating)
    sync()
    return app.hooks.hook("app:mounted", sync)
  }, [app])
  return hydrated
}
