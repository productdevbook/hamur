import { isAbsolute, relative } from "node:path"
import type { DevtoolsRegistry, TaskRunRecord } from "hamur/kit"
import { json, type DataRoute } from "./handler.ts"

/** One task of the build. */
export interface TaskRow {
  name: string
  description?: string
  /** From the app root. */
  file: string
  /** Set for a queued listener: the app event it runs on. */
  listener?: string
  /** Epoch ms of the next firing in UTC; none when the expression cannot be read. */
  schedules: Array<{ cron: string; next?: number }>
}

export function tasksAnswer(
  tasks: readonly { name: string; file: string; description?: string; listener?: string }[],
  scheduled: Readonly<Record<string, string | readonly string[]>>,
  rootDir: string,
  now = Date.now(),
): { tasks: TaskRow[] } {
  const next = (cron: string): number | undefined => {
    try {
      return Bun.cron.parse(cron, now, { tz: "UTC" })?.getTime()
    } catch {
      return undefined
    }
  }
  return {
    tasks: tasks.map(({ name, file, description, listener }) => {
      const shown = relative(rootDir, file)
      return {
        name,
        ...(description === undefined ? {} : { description }),
        file: shown.startsWith("..") || isAbsolute(shown) ? file : shown.replaceAll("\\", "/"),
        ...(listener === undefined ? {} : { listener }),
        schedules: Object.entries(scheduled)
          .filter(([, value]) => (typeof value === "string" ? value === name : value.includes(name)))
          .map(([cron]) => {
            const at = next(cron)
            return { cron, ...(at === undefined ? {} : { next: at }) }
          }),
      }
    }),
  }
}

const USE = "use tasks/runs, tasks/pending or tasks/cancel"

/** `api/tasks/runs` (GET), `api/tasks/pending` (GET) and `api/tasks/cancel` (POST, 204) over the RPCs `devtools:task-runs` and `devtools:task-cancel`. */
export function createTasksRoute(rpc: DevtoolsRegistry["rpc"]): DataRoute {
  const runs = () => rpc.get("devtools:task-runs")!.call(undefined) as Promise<TaskRunRecord[]>
  const only = (route: string, method: string, request: Request) =>
    request.method === method
      ? undefined
      : json({ error: `Devtools data route "tasks/${route}" answers ${method}` }, 405, { allow: method })

  return {
    method: ["GET", "POST"],
    param: true,
    async answer(request, param) {
      if (param === "runs") return only(param, "GET", request) ?? { runs: await runs() }
      if (param === "pending")
        return (
          only(param, "GET", request) ?? {
            runs: (await runs())
              .filter((run) => run.status === "pending")
              .sort((a, b) => (a.startsAt ?? a.createdAt) - (b.startsAt ?? b.createdAt)),
          }
        )
      if (param !== "cancel")
        return json({ error: `No devtools data route "tasks${param === undefined ? "" : `/${param}`}"; ${USE}` }, 404)
      const refused = only(param, "POST", request)
      if (refused) return refused
      const body: unknown = await request.json().catch(() => undefined)
      const id = typeof body === "object" && body !== null ? (body as { id?: unknown }).id : undefined
      if (typeof id !== "string") return json({ error: "The body must be a JSON object { id }" }, 400)
      const run = (await runs()).find((entry) => entry.id === id)
      if (!run) return json({ error: `No task run "${id}"` }, 404)
      if (run.status !== "pending")
        return json({ error: `Task run "${id}" is ${run.status}; only a pending run can be cancelled` }, 409)
      let cancelled: unknown
      try {
        cancelled = await rpc.get("devtools:task-cancel")!.call({ id })
      } catch (error) {
        return json({ error: error instanceof Error ? error.message : String(error) }, 504)
      }
      if (cancelled !== true) return json({ error: `Task run "${id}" started before the cancel reached it` }, 409)
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
    },
  }
}
