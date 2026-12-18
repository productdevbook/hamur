/// <reference path="../env.d.ts" />
import { apply } from "#hamur/db/migrations"
import { definePlugin } from "hamur/server"
import { databases, opened } from "./databases.ts"
import { applyMigrations } from "./migrations.ts"
import { startQueue } from "./queue.ts"

export const dbPlugin = definePlugin(async (server) => {
  if (!import.meta.prerender) startQueue(server)
  server.hooks.hook("close", () => Promise.all([databases.close(), opened.close()]).then(() => {}))
  // Under hamur dev, and before a built server with migrate "start" listens; never in the build's prerender.
  if (!apply || import.meta.prerender) return
  await applyMigrations(server.log)
})
