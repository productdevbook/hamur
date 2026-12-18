import { addTask, addTemplate, createResolver, runsScheduledTasks, type HamurContext } from "hamur/kit"
import type { ResolvedCmsOptions } from "../types.ts"

/** Every minute, in UTC. */
export const DUE_SCHEDULE = "* * * * *"

/**
 * The tasks `cms:announce` and `cms:due`, the connection they open, and `cms:due` every minute beside the app's own tasks of that
 * expression, on a preset that runs scheduled tasks. A static site has no server to sweep: its admin deployment, on a server
 * preset, does.
 */
export function setupPublish({ connection }: ResolvedCmsOptions, hamur: HamurContext): void {
  const { resolve } = createResolver(import.meta.url)
  addTask({ name: "cms:announce", file: resolve("../server/tasks/announce.ts") })
  addTask({ name: "cms:due", file: resolve("../server/tasks/due.ts") })
  addTemplate({
    filename: "cms/publish",
    getContents: () => `export const connection = ${JSON.stringify(connection)};\n`,
  })
  if (!runsScheduledTasks(hamur.options.preset)) return
  const scheduled = hamur.options.scheduledTasks
  const own = scheduled[DUE_SCHEDULE]
  const tasks = own === undefined ? [] : Array.isArray(own) ? own : [own]
  hamur.options.scheduledTasks = { ...scheduled, [DUE_SCHEDULE]: [...tasks, "cms:due"] }
}
