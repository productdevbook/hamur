import { definePlugin, useHydration } from "hamur/app"

export default definePlugin((app) => {
  const prefs = { locale: "en", startedAt: 0 }
  useHydration(
    app,
    "prefs",
    () => prefs,
    (value) => Object.assign(prefs, value),
  )
  return { provide: { prefs } }
})
