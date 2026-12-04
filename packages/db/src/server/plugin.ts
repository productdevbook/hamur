/// <reference path="../env.d.ts" />
import { apply } from "#hamur/db/migrations"
import { definePlugin } from "hamur/server"
import { databases } from "./databases.ts"
import { applyMigrations } from "./migrations.ts"
import { startQueue } from "./queue.ts"

export const dbPlugin = definePlugin(async (server) => {
  if (!import.meta.prerender) startQueue(server)
  server.hooks.hook("close", () => databases.close())
  // Under hamur dev, and before a built server with migrate "start" listens; never in the build's prerender.
  if (!apply || import.meta.prerender) return
  await applyMigrations(server.log)
})
