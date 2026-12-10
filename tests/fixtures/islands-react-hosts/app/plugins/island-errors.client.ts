import { definePlugin } from "hamur/app"

const seen: object[] = ((globalThis as { __islandErrors?: object[] }).__islandErrors ??= [])

export default definePlugin((app) => {
  app.hooks.hook("app:error", (error, info) => {
    const cause = error.cause instanceof Error ? error.cause.message : null
    seen.push({ source: info.source, island: info.island ?? null, message: error.message, cause })
  })
})
