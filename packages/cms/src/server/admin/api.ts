import { isHamurError, readBody, createError, type HamurEvent } from "hamur/server"
import {
  createEntry,
  publishEntry,
  trashEntry,
  unpublishEntry,
  updateEntry,
  type EntryEdit,
  type NewEntry,
  type Writer,
} from "../publish.ts"
import { NOT_A_MEMBER, adminAccess } from "./access.ts"
import { dashboard, listEntries, listQuery, readEntry } from "./entries.ts"
import { appPathOf } from "./shell.ts"
import type { AdminDeps } from "./types.ts"
import { answerMessage, refuseWrite } from "./write.ts"

type Body = Record<string, unknown>

const answer = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "cache-control": "private, no-store" } })

const bad = (message: string) => createError({ status: 400, message })

const shown = (value: unknown) => JSON.stringify(value) ?? String(value)

const isObject = (value: unknown): value is Body => typeof value === "object" && value !== null && !Array.isArray(value)

async function bodyOf(event: HamurEvent): Promise<Body> {
  const body = await readBody(event)
  if (!isObject(body)) throw bad("The body must be a JSON object")
  return body
}

/** The `version` a change carries: the version of the entry the editor opened. */
function versionOf(body: Body): number {
  const { version } = body
  if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 0)
    throw bad(`version must be the version of the entry you opened, an integer (got ${shown(version)})`)
  return version
}

function dateOf(body: Body, key: "at" | "until"): Date | null | undefined {
  const value = body[key]
  if (value === undefined || (value === null && key === "until")) return value as null | undefined
  const date = typeof value === "string" ? new Date(value) : undefined
  if (!date || Number.isNaN(date.getTime())) throw bad(`${key} must be an ISO date (got ${shown(value)})`)
  return date
}

function optionalText(body: Body, key: "id" | "locale"): string | undefined {
  const value = body[key]
  if (value === undefined) return undefined
  if (typeof value !== "string" || value === "") throw bad(`${key} must be a string (got ${shown(value)})`)
  return value
}

function pathOf(body: Body): string | null | undefined {
  const { path } = body
  if (path === undefined || path === null) return path
  if (typeof path !== "string" || !path.startsWith("/")) throw bad(`path must start with "/" (got ${shown(path)})`)
  return path
}

function dataOf(body: Body, required: boolean): Record<string, unknown> | undefined {
  if (body.data === undefined && !required) return undefined
  if (!isObject(body.data)) throw bad(`data must be an object (got ${shown(body.data)})`)
  return body.data
}

function newEntry(body: Body): NewEntry {
  const id = optionalText(body, "id")
  const locale = optionalText(body, "locale")
  const path = pathOf(body)
  return {
    data: dataOf(body, true)!,
    ...(id === undefined ? {} : { id }),
    ...(locale === undefined ? {} : { locale }),
    ...(path === undefined ? {} : { path }),
    ...(body.body === undefined ? {} : { body: body.body }),
  }
}

function entryEdit(body: Body): EntryEdit {
  const data = dataOf(body, false)
  const path = pathOf(body)
  return {
    version: versionOf(body),
    ...(data === undefined ? {} : { data }),
    ...(path === undefined ? {} : { path }),
    ...(body.body === undefined ? {} : { body: body.body }),
  }
}

/** The segments of the path below `<admin.path>/api/`, decoded. */
function segmentsOf(event: HamurEvent, deps: AdminDeps): string[] {
  const path = appPathOf(deps.admin.baseURL, new URL(event.request.url).pathname)
  try {
    return path
      .slice(`${deps.admin.path}/api/`.length)
      .split("/")
      .map((segment) => decodeURIComponent(segment))
  } catch {
    throw bad("The path is not valid percent-encoded text")
  }
}

async function route(event: HamurEvent, deps: AdminDeps): Promise<Response> {
  const db = deps.db()
  const tenant = deps.tenant(event)
  const access = await adminAccess(db, tenant, await deps.user(event))
  if (access.state === "signed-out") return answerMessage(401, "Unauthorized")
  if (access.state === "outsider") return answerMessage(403, NOT_A_MEMBER)
  const { method } = event.request
  const names = deps.admin.collections.map(({ name }) => name)
  const [first, collection, id, action, ...more] = segmentsOf(event, deps)
  if (first === "dashboard" && collection === undefined && method === "GET")
    return answer(await dashboard(db, tenant, names))
  if (first !== "c" || collection === undefined || more.length) return answerMessage(404, "Not Found")
  if (!names.includes(collection)) return answerMessage(404, `no collection ${JSON.stringify(collection)} on this site`)
  const writer: Writer = { db, tenant, user: access.user, ...(deps.announce ? { announce: deps.announce } : {}) }
  if (id === undefined) {
    if (method === "GET")
      return answer(await listEntries(db, tenant, collection, listQuery(new URL(event.request.url).searchParams)))
    if (method === "POST") return answer(await createEntry(writer, collection, newEntry(await bodyOf(event))), 201)
    return answerMessage(404, "Not Found")
  }
  if (action === undefined) {
    if (method === "GET") {
      const entry = await readEntry(db, tenant, collection, id)
      return entry
        ? answer(entry)
        : answerMessage(404, `no entry ${JSON.stringify(id)} in collection ${JSON.stringify(collection)} on this site`)
    }
    if (method === "PATCH") return answer(await updateEntry(writer, collection, id, entryEdit(await bodyOf(event))))
    if (method === "DELETE")
      return answer(await trashEntry(writer, collection, id, { version: versionOf(await bodyOf(event)) }))
    return answerMessage(404, "Not Found")
  }
  if (method !== "POST") return answerMessage(404, "Not Found")
  if (action === "publish") {
    const body = await bodyOf(event)
    const at = dateOf(body, "at")
    const until = dateOf(body, "until")
    return answer(
      await publishEntry(writer, collection, id, {
        version: versionOf(body),
        ...(at ? { at } : {}),
        ...(until === undefined ? {} : { until }),
      }),
    )
  }
  if (action === "unpublish")
    return answer(await unpublishEntry(writer, collection, id, { version: versionOf(await bodyOf(event)) }))
  return answerMessage(404, "Not Found")
}

/**
 * `<admin.path>/api/**`: the dashboard, the lists and the entry writes of the admin, for a member of the request's tenant. Every
 * write passes `refuseWrite` first and is one write batch, whose 409 answers as it is thrown.
 */
export async function answerAdminApi(event: HamurEvent, deps: AdminDeps): Promise<Response> {
  const refusal = refuseWrite(event)
  if (refusal) return refusal
  try {
    return await route(event, deps)
  } catch (error) {
    if (isHamurError(error)) return answerMessage(error.status, error.message)
    throw error
  }
}
