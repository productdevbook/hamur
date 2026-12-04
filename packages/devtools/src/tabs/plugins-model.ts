import type { PluginsAnswer } from "../dev/modules.ts"
import type { MarkLike } from "./timeline-model.ts"

export interface PluginRow {
  kind: "app" | "server"
  name: string
  file: string
  order: number
  mode?: string
  /** The page's `hamur:plugin:<name>` measure in milliseconds; `null` for a server plugin and an app plugin the page has not run. */
  ms: number | null
}

const PREFIX = "hamur:plugin:"

/** The setup time of each app plugin the page ran, by name; a plugin measured twice (a reload of the page's app) keeps the latest. */
export function pluginTimes(marks: readonly MarkLike[]): Map<string, number> {
  const times = new Map<string, number>()
  for (const mark of [...marks].sort((a, b) => a.startTime - b.startTime))
    if (mark.name.startsWith(PREFIX)) times.set(mark.name.slice(PREFIX.length), mark.duration)
  return times
}

/** App plugins in run order with their measured setup time, then server plugins in the order `defineServer` lists them. */
export function pluginRows(answer: PluginsAnswer, marks: readonly MarkLike[]): PluginRow[] {
  const times = pluginTimes(marks)
  return [
    ...answer.app.map((plugin): PluginRow => ({
      kind: "app",
      name: plugin.name,
      file: plugin.file,
      order: plugin.order,
      mode: plugin.mode,
      ms: plugin.mode === "server" ? null : (times.get(plugin.name) ?? null),
    })),
    ...answer.server.map((plugin, order): PluginRow => ({
      kind: "server",
      name: plugin.module ? `${plugin.file} (${plugin.module})` : plugin.file,
      file: plugin.file,
      order,
      ms: null,
    })),
  ]
}
