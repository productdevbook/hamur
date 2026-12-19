import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import {
  addTask,
  addTemplate,
  createResolver,
  hasModule,
  runsScheduledTasks,
  useInstalledModules,
  type HamurContext,
} from "hamur/kit"
import { REVIEW_NOTIFICATION } from "../server/review-notice.ts"
import { NOTIFICATION } from "../server/webhooks.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { isSeparate } from "./admin.ts"

/** Every minute, in UTC. */
export const DUE_SCHEDULE = "* * * * *"
/** Every night, in UTC. */
export const PURGE_SCHEDULE = "30 3 * * *"

/**
 * The tasks `cms:announce`, `cms:due`, `cms:export` and, with `cms.tenancy`, `cms:purge`, the connection they open, and `cms:due` every
 * minute and `cms:purge` every night beside the app's own tasks of those expressions, on a preset that runs scheduled tasks. A static site has no server to sweep: its admin deployment, on a server
 * preset, does. With `@hamur/notifications`, the notification that sends a site's webhooks and, where `@hamur/mail` and `cms.users` give it
 * a way to the members, the one that mails them of reviews; without those a file of the app or a layer with its name still gets them.
 */
export async function setupPublish(options: ResolvedCmsOptions, hamur: HamurContext): Promise<void> {
  const { resolve } = createResolver(import.meta.url)
  addTask({ name: "cms:announce", file: resolve("../server/tasks/announce.ts") })
  addTask({ name: "cms:due", file: resolve("../server/tasks/due.ts") })
  addTask({ name: "cms:export", file: resolve("../server/tasks/export.ts") })
  if (options.tenancy !== false) addTask({ name: "cms:purge", file: resolve("../server/tasks/purge.ts") })
  let notifications: string | undefined
  const mailsReviews = options.users !== undefined && hasModule("@hamur/mail")
  if (hasModule("@hamur/notifications")) {
    const { addNotification } = await import("@hamur/notifications")
    addNotification(NOTIFICATION, resolve("../server/notifications/entry.ts"))
    if (mailsReviews) addNotification(REVIEW_NOTIFICATION, resolve("../server/notifications/review.ts"))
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
  const serverDirs = [hamur.options.serverDir, ...hamur.options.layers.map((layer) => layer.serverDir)]
  const reviewFile = join("notifications", `${REVIEW_NOTIFICATION.replace(":", "/")}.ts`)
  addTemplate({
    filename: "cms/reviews",
    getContents: () =>
      `export const tellsReviews = ${notifications !== undefined && (mailsReviews || serverDirs.some((dir) => existsSync(join(dir, reviewFile))))};\n`,
  })
  if (!runsScheduledTasks(hamur.options.preset)) return
  const schedule = (expression: string, task: string) => {
    const scheduled = hamur.options.scheduledTasks
    const own = scheduled[expression]
    const tasks = own === undefined ? [] : Array.isArray(own) ? own : [own]
    hamur.options.scheduledTasks = { ...scheduled, [expression]: [...tasks, task] }
  }
  schedule(DUE_SCHEDULE, "cms:due")
  if (options.tenancy !== false) schedule(PURGE_SCHEDULE, "cms:purge")
}
