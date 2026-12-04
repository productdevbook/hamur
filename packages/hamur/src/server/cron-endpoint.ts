import { createError } from "../app/error.ts"
import type { Logger } from "../log/index.ts"
import type { ScheduledTask } from "./cron.ts"
import { timingSafeEqual } from "./crypto/timing-safe-equal.ts"
import type { HamurEvent } from "./event.ts"
import { errorJson } from "./handler.ts"
import { runScheduled } from "./task.ts"

/** `<baseURL>_hamur/cron`, after the base. */
export const CRON_PATH = "/_hamur/cron"

export interface CronEndpointOptions {
  /** The vercel build's table; `schedule` is the Vercel form a `crons` entry carries in `expr`. */
  schedules: readonly ScheduledTask[]
}

const MINUTE = 60_000

/** vercel: `undefined` for a path other than `<baseURL>_hamur/cron`. Vercel's cron call is a `GET` with `authorization: Bearer <CRON_SECRET>`; it runs the tasks of every expression whose Vercel form is `expr`, once, and answers when they have settled. */
export function createCronEndpoint(
  options: CronEndpointOptions,
  log: () => Logger,
): (event: HamurEvent, path: string) => Promise<Response> | undefined {
  let warned = false

  async function run(event: HamurEvent): Promise<Response> {
    const { request } = event
    const expr = new URL(request.url).searchParams.get("expr")
    const secret = globalThis.process?.env?.CRON_SECRET
    if (!secret) {
      if (!warned && options.schedules.some((entry) => entry.schedule === expr)) {
        warned = true
        log().error(`vercel cron ${JSON.stringify(expr)} was refused: set CRON_SECRET in the project's environment`)
      }
      throw createError({ status: 404 })
    }
    const match = /^Bearer +(\S+) *$/i.exec(request.headers.get("authorization") ?? "")
    if (match === null || !timingSafeEqual(match[1]!, secret))
      return errorJson(createError({ status: 401 }), new Headers({ "www-authenticate": "Bearer" }))
    const entries = options.schedules.filter((entry) => entry.schedule === expr)
    if (!entries.length) throw createError({ status: 404 })
    const time = Math.floor(Date.now() / MINUTE) * MINUTE
    for (const entry of entries) await runScheduled(entry.cron, entry.tasks, time)
    return Response.json({ ran: entries.flatMap((entry) => entry.tasks) }, { headers: { "cache-control": "no-store" } })
  }

  return (event, path) => {
    if (path !== CRON_PATH) return undefined
    if (event.request.method !== "GET" && globalThis.process?.env?.CRON_SECRET)
      return Promise.resolve(errorJson(createError({ status: 405 }), new Headers({ allow: "GET" })))
    return run(event)
  }
}
