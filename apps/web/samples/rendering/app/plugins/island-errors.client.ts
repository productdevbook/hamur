import { definePlugin } from "hamur/app"

export const islandFailures = new Map<string, number>()

export default definePlugin((app) => {
  app.hooks.hook("app:error", (_error, { source, island }) => {
    if (source !== "island" || island === undefined) return
    islandFailures.set(island, (islandFailures.get(island) ?? 0) + 1)
  })
})
