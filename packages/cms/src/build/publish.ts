import { dirname } from "node:path"
import {
  addTask,
  addTemplate,
  createResolver,
  hasModule,
  runsScheduledTasks,
  useInstalledModules,
  type HamurContext,
} from "hamur/kit"
import { NOTIFICATION } from "../server/webhooks.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { isSeparate } from "./admin.ts"

/** Every minute, in UTC. */
export const DUE_SCHEDULE = "* * * * *"

/**
 * The tasks `cms:announce` and `cms:due`, the connection they open, and `cms:due` every minute beside the app's own tasks of that
 * expression, on a preset that runs scheduled tasks. A static site has no server to sweep: its admin deployment, on a server
 * preset, does. With `@hamur/notifications`, the notification that sends a site's webhooks.
 */
export async function setupPublish(options: ResolvedCmsOptions, hamur: HamurContext): Promise<void> {
  const { resolve } = createResolver(import.meta.url)
  addTask({ name: "cms:announce", file: resolve("../server/tasks/announce.ts") })
  addTask({ name: "cms:due", file: resolve("../server/tasks/due.ts") })
  let notifications: string | undefined
  if (hasModule("@hamur/notifications")) {
    const { addNotification } = await import("@hamur/notifications")
    addNotification(NOTIFICATION, resolve("../server/notifications/entry.ts"))
    hamur.hooks.hook("modules:done", () => {
      const file = useInstalledModules().find(({ name }) => name === "notifications")?.file
      notifications = Bun.resolveSync("@hamur/notifications/server", file ? dirname(file) : hamur.options.rootDir)
    })
  }
  addTemplate({
    filename: "cms/publish",
    getContents: () =>
      [
        `export const connection = ${JSON.stringify(options.connection)};`,
        `export const rebuildHook = ${isSeparate(options, hamur) ? JSON.stringify(options.rebuildHook) : "undefined"};`,
        "",
      ].join("\n"),
  })
  addTemplate({
    filename: "cms/webhooks",
    getContents: (_hamur, module) =>
      `export const loadNotify = ${notifications === undefined ? "undefined" : `() => import(${JSON.stringify(module.importPath(notifications))})`};\n`,
  })
  if (!runsScheduledTasks(hamur.options.preset)) return
  const scheduled = hamur.options.scheduledTasks
  const own = scheduled[DUE_SCHEDULE]
  const tasks = own === undefined ? [] : Array.isArray(own) ? own : [own]
  hamur.options.scheduledTasks = { ...scheduled, [DUE_SCHEDULE]: [...tasks, "cms:due"] }
}
