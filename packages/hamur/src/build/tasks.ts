import { realpathSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import type { DbTaskQueue, PlatformTaskQueue } from "../config/types.ts"
import { show } from "../config/checks.ts"
import { kitState } from "../kit/context.ts"
import { ScanError } from "../scan/pages.ts"
import { CronError, parseCron, type ScheduledTask } from "../server/cron.ts"
import type { AppEventsScan } from "../scan/events.ts"
import { checkTaskPrefix, readTaskDescription, scanTasks, shownTaskFile, type TaskRecord } from "../scan/tasks.ts"
import type { HamurContext } from "./context.ts"
import { sourceDirs } from "./layers.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const APP_EVENTS = join(import.meta.dir, "../server/app-events.ts")
const MAINTENANCE = join(import.meta.dir, "../server/maintenance.ts")

const q = JSON.stringify

/** The app's tasks, then each layer's whose name the app has not taken, then the modules'; a module task of a taken name fails. */
export async function scanAllTasks(hamur: HamurContext, appEvents: AppEventsScan): Promise<TaskRecord[]> {
  const { rootDir } = hamur.options
  const lists = await Promise.all(
    sourceDirs(hamur.options).map(({ serverDir }) => scanTasks({ tasksDir: join(serverDir, "tasks"), rootDir })),
  )
  const tasks: TaskRecord[] = []
  for (const list of lists)
    for (const task of list) if (!tasks.some((other) => other.name === task.name)) tasks.push(task)
  for (const { name, file, on } of appEvents.listeners.filter((listener) => listener.queue)) {
    const taskName = `listener:${name}`
    const other = tasks.find((task) => task.name === taskName)
    if (other)
      throw new ScanError(
        "HAMUR_E1095",
        diagnostic("HAMUR_E1095", {
          name: q(taskName),
          first: shownTaskFile(rootDir, file),
          second: shownTaskFile(rootDir, other.file),
        }),
      )
    tasks.push({ name: taskName, file, listener: on })
  }
  if (hamur.options.server.maintenance) {
    tasks.push(
      { name: "hamur:down", file: MAINTENANCE, core: "down", description: "Put the app in maintenance mode" },
      { name: "hamur:up", file: MAINTENANCE, core: "up", description: "Take the app out of maintenance mode" },
    )
  }
  for (const { name, file, module } of kitState(hamur).tasks) {
    const shown = shownTaskFile(rootDir, file)
    checkTaskPrefix(name, shown)
    const other = tasks.find((task) => task.name === name)
    if (other) {
      const otherShown = shownTaskFile(rootDir, other.file)
      throw new ScanError(
        "HAMUR_E1095",
        other.module === undefined
          ? diagnostic("HAMUR_E1095", { name: q(name), first: `module ${module ?? shown}`, second: otherShown })
          : diagnostic("HAMUR_E1095", { name: q(name), first: otherShown, second: shown }),
      )
    }
    let code: string
    try {
      code = await readFile(file, "utf8")
    } catch {
      throw new ScanError("HAMUR_E1096", diagnostic("HAMUR_E1096", { name: q(name) }), { at: shown })
    }
    const description = readTaskDescription(code, shown)
    tasks.push({ name, file, ...(description !== undefined ? { description } : {}), module: module ?? shown })
  }
  return tasks
}

/** `#hamur/tasks`: each task's module loads at its first run. */
export function tasksModule(hamur: HamurContext, target: "client" | "server"): string {
  if (target === "client") return "export default [];\n"
  const { files, listeners } = hamur.appEvents
  const rows = hamur.tasks.map(({ name, description, file, listener, core }) =>
    core !== undefined
      ? `  { name: ${q(name)}, description: ${q(description)}, load: () => import(${q(file)}).then((module) => ({ default: module.${core} })) },`
      : listener === undefined
        ? `  { name: ${q(name)}, ${description !== undefined ? `description: ${q(description)}, ` : ""}load: () => import(${q(file)}) },`
        : `  { name: ${q(name)}, load: () => import(${q(file)}).then((module) => ({ default: listenerTask(module.default) })) },`,
  )
  const registry = files.length
    ? [
        `import { listenerTask, setAppEvents } from ${q(APP_EVENTS)};`,
        `setAppEvents({`,
        `  events: [${files.map(({ file }) => `() => import(${q(file)})`).join(", ")}],`,
        `  listeners: [`,
        ...listeners.map(
          ({ name, file, on, queue }) =>
            `    { name: ${q(name)}, on: ${q(on)}, queue: ${queue}, load: () => import(${q(file)}) },`,
        ),
        `  ],`,
        `});`,
      ]
    : []
  return [...registry, `export default [${rows.length ? `\n${rows.join("\n")}\n` : ""}];`, ""].join("\n")
}

/** `scheduledTasks` and `tasks.runOnStart` checked against the tasks, each expression parsed once and written in its POSIX form; every problem is one line of one error. */
export function scheduledTaskTable(hamur: HamurContext): ScheduledTask[] {
  const config: unknown = hamur.options.scheduledTasks
  if (config === null || typeof config !== "object" || Array.isArray(config))
    throw new ScanError("HAMUR_E1097", diagnostic("HAMUR_E1097", { got: show(config) }))
  const names = hamur.tasks.map((task) => task.name).sort()
  const table: ScheduledTask[] = []
  const problems: string[] = []
  for (const [cron, value] of Object.entries(config)) {
    let schedule: string | undefined
    try {
      schedule = parseCron(cron).posix
    } catch (error) {
      if (!(error instanceof CronError)) throw error
      problems.push(`scheduledTasks: ${error.message}`)
    }
    const tasks = typeof value === "string" ? [value] : value
    if (!Array.isArray(tasks) || !tasks.length || !tasks.every((name) => typeof name === "string")) {
      problems.push(`scheduledTasks[${q(cron)}] must be a task name or a list of task names (got ${show(value)})`)
      continue
    }
    for (const name of tasks)
      if (!names.includes(name))
        problems.push(
          diagnostic("HAMUR_E1098", {
            setting: `scheduledTasks[${q(cron)}]`,
            name: q(name),
            names: names.join(", ") || "none",
          }),
        )
    if (schedule !== undefined) table.push({ cron, schedule, tasks })
  }
  for (const name of hamur.options.tasks.runOnStart)
    if (!names.includes(name))
      problems.push(
        diagnostic("HAMUR_E1098", { setting: "tasks.runOnStart", name: q(name), names: names.join(", ") || "none" }),
      )
  if (problems.length) throw new ScanError("HAMUR_E1098", problems.join("\n"))
  return table
}

/** `x-hamur-root`, the first 16 hex digits of the SHA-256 of the root's real path, so `hamur task run` knows its own dev server. */
export function taskRootId(rootDir: string): string {
  let path = rootDir
  try {
    path = realpathSync(rootDir)
  } catch {}
  return new Bun.CryptoHasher("sha256").update(path).digest("hex").slice(0, 16)
}

/** `tasks.queue` when it names a platform queue (cloudflare, vercel); `undefined` for none and for `{ driver: "db" }`. */
export function platformQueue(hamur: HamurContext): PlatformTaskQueue | undefined {
  const { queue } = hamur.options.tasks
  return queue && !("driver" in queue) ? queue : undefined
}

/** `tasks.queue` when it is `{ driver: "db" }`. */
export function dbQueue(hamur: HamurContext): DbTaskQueue | undefined {
  const { queue } = hamur.options.tasks
  return queue && "driver" in queue ? queue : undefined
}

/** The producer binding of `tasks.queue` on cloudflare. */
export function queueBinding(queue: { binding?: string }): string {
  return queue.binding ?? "TASKS_QUEUE"
}
