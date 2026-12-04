import { definePlugin, useHydration } from "hamur/app"

interface Probe {
  value: string
  events: string[]
}

export default definePlugin((app) => {
  if (app.cookies?.get("hydration-probe") === undefined) return
  useHydration(
    app,
    "stamp",
    () => `server-${crypto.randomUUID()}`,
    (value) => {
      const probe: Probe = { value, events: ["set"] }
      ;(window as { __hydration?: Probe }).__hydration = probe
      app.hooks.hook("page:start", () => void probe.events.push("page:start"))
      app.hooks.hook("app:mounted", () => void probe.events.push("app:mounted"))
    },
  )
})
