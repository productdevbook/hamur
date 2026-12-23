import { requestOf } from "../shared/request-input.ts"
import { createError } from "../app/error.ts"
import type { Logger } from "../log/index.ts"
import { stringify } from "../shared/serialize.ts"
import { readBodyBytes } from "./body.ts"
import { envValue } from "../runtime/env.ts"
import type { EnvRef } from "../shared/env-ref.ts"
import { timingSafeEqual } from "./crypto/timing-safe-equal.ts"
import { eventInternals, type HamurEvent } from "./event.ts"
import { errorJson } from "./handler.ts"
import { jsonHolds, listTasks, runTaskWith } from "./task.ts"

/** `<baseURL>_hamur/tasks`, after the base. */
export const TASKS_PATH = "/_hamur/tasks"

const JSON_TYPE = "application/json; charset=utf-8"
const MIN_TOKEN_LENGTH = 32

export interface TaskEndpointOptions {
  /** `hamur dev`: `GET` lists the tasks, `POST` runs one without a token, answered in the serializer's text; `root` is `x-hamur-root`. */
  dev?: { root: string; scheduledTasks: readonly { cron: string; tasks: readonly string[] }[] }
  /** `tasks.http` of a build. */
  http?: { token: EnvRef<string> }
}

/** `undefined` for a path outside `<baseURL>_hamur/tasks`, which the handler serves as usual. */
export type TaskEndpoint = (event: HamurEvent, path: string) => Promise<Response> | undefined

/** True for `<baseURL>_hamur/tasks` and the paths below it, after the base. */
export const isTaskPath = (path: string | undefined): path is string =>
  path === TASKS_PATH || path?.startsWith(`${TASKS_PATH}/`) === true

const json = (body: unknown, headers?: HeadersInit) => {
  const merged = new Headers(headers)
  merged.set("content-type", JSON_TYPE)
  merged.set("cache-control", "no-store")
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { headers: merged })
}

function notAllowed(allow: string): Response {
  return errorJson(createError({ status: 405 }), new Headers({ allow }))
}

async function readPayload(event: HamurEvent): Promise<unknown> {
  const raw = await readBodyBytes(event)
  if (!raw) return undefined
  let body: unknown
  try {
    body = JSON.parse(new TextDecoder().decode(raw))
  } catch (cause) {
    throw createError({ status: 400, message: "Invalid JSON body", cause })
  }
  if (body === null || typeof body !== "object" || Array.isArray(body))
    throw createError({ status: 400, message: "The body must be a JSON object { payload? }" })
  return (body as { payload?: unknown }).payload
}

/** The dev endpoints, else `tasks.http`; in a build every other request to a task path, and every one without `tasks.http`, is a 404, so a caller without the token cannot tell whether the endpoint is on. */
export function createTaskEndpoint(options: TaskEndpointOptions, log: () => Logger): TaskEndpoint {
  const { dev, http } = options
  let warned = false

  function tokenRefusal(event: HamurEvent): Response | undefined {
    const name = http!.token["~env"]
    const token = envValue(name)
    if (typeof token !== "string" || token.length < MIN_TOKEN_LENGTH) {
      if (!warned) log().error(`tasks.http needs env ${JSON.stringify(name)} (at least ${MIN_TOKEN_LENGTH} characters)`)
      warned = true
      return errorJson(createError({ status: 503, message: "Task endpoint is not configured" }))
    }
    const match = /^Bearer +(\S+) *$/i.exec(event.request.headers.get("authorization") ?? "")
    if (match !== null && timingSafeEqual(match[1]!, token)) return undefined
    return errorJson(createError({ status: 401 }), new Headers({ "www-authenticate": "Bearer" }))
  }

  async function run(event: HamurEvent, name: string): Promise<Response> {
    const { disableTimeout, native } = eventInternals(event)
    disableTimeout?.(requestOf(native))
    const result = await runTaskWith(name, await readPayload(event), { trigger: "http" })
    if (dev) {
      let text: string
      try {
        text = stringify({ result }, "task")
      } catch (error) {
        throw createError({
          status: 500,
          message: `Task ${JSON.stringify(name)} returned a value the serializer cannot write: ${(error as Error).message}`,
        })
      }
      return json(text)
    }
    if (result !== undefined && !jsonHolds(result))
      throw createError({ status: 500, message: `Task ${JSON.stringify(name)} returned a value JSON cannot hold` })
    return json({ result })
  }

  const notFound = () => Promise.reject(createError({ status: 404 }))

  return (event, path) => {
    if (!isTaskPath(path)) return undefined
    const { method } = event.request
    if (!dev && (!http || method !== "POST" || path === TASKS_PATH)) return notFound()
    if (dev && path === TASKS_PATH) {
      if (method !== "GET" && method !== "HEAD") return Promise.resolve(notAllowed("GET, HEAD"))
      const tasks = Object.fromEntries(
        listTasks().map(({ name, description }) => [name, description === undefined ? {} : { description }]),
      )
      return Promise.resolve(
        json(
          { tasks, scheduledTasks: dev.scheduledTasks.map(({ cron, tasks }) => ({ cron, tasks })) },
          { "x-hamur-root": dev.root },
        ),
      )
    }
    let name: string
    try {
      name = decodeURIComponent(path.slice(TASKS_PATH.length + 1))
    } catch {
      return notFound()
    }
    if (method !== "POST") return Promise.resolve(notAllowed("POST"))
    if (!dev) {
      const refused = tokenRefusal(event)
      if (refused) return Promise.resolve(refused)
    }
    return run(event, name)
  }
}
