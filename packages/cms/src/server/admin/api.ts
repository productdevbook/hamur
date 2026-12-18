import type { Database } from "@hamur/db"
import { isHamurError, readBody, createError, type HamurEvent, type StandardSchemaV1 } from "hamur/server"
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
import { createMenu, deleteMenu, entryRef, listMenus, menuItems, updateMenu, type MenuWriter } from "../menus.ts"
import { deleteRedirect, listRedirects, saveRedirect, type RedirectSite } from "../redirects.ts"
import type { CmsMenuItem } from "../../types.ts"
import { isSingleton, SINGLETON_ID } from "../singletons.ts"
import { NOT_A_MEMBER, adminAccess } from "./access.ts"
import { dashboard, listEntries, listQuery, readEntry } from "./entries.ts"
import { appPathOf } from "./shell.ts"
import type { AdminDeps } from "./types.ts"
import { answerMessage, refuseWrite } from "./write.ts"

type Body = Record<string, unknown>

const answer = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "cache-control": "private, no-store" } })

const bad = (message: string) => createError({ status: 400, message })

/** The refusal of a publish, an unpublish, a schedule or a trash by a member who is not an admin of the site. */
export const ADMIN_ONLY = "Only an admin of this site can publish, unpublish, schedule or trash an entry"

/** The refusal of the menus and redirects to an author or a contributor. */
export const EDITORS_ONLY = "Only an admin or editor of this site can edit menus and redirects"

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

async function newEntry(
  body: Body,
  db: Database,
  tenant: string,
  collection: string,
): Promise<NewEntry & { id: string }> {
  const id =
    optionalText(body, "id") ?? ((await isSingleton(db, tenant, collection)) ? SINGLETON_ID : crypto.randomUUID())
  const locale = optionalText(body, "locale")
  const path = pathOf(body)
  return {
    data: dataOf(body, true)!,
    id,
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

const keyOf = (segment: PropertyKey | StandardSchemaV1.PathSegment) => {
  const key = typeof segment === "object" ? segment.key : segment
  return typeof key === "symbol" ? String(key) : key
}

/** The 422 of `data` the collection's schema refuses, with every issue; `undefined` when it passes or the collection has none. */
async function refuseData(
  deps: AdminDeps,
  collection: string,
  id: string,
  data: Record<string, unknown> | undefined,
): Promise<Response | undefined> {
  const schema = deps.schemas[collection]
  if (data === undefined || !schema) return undefined
  const result = await schema["~standard"].validate(data)
  if (!result.issues) return undefined
  const issues = result.issues.map(({ message, path }) => ({ message, path: (path ?? []).map(keyOf) }))
  const first = issues[0]
  const issue = first
    ? `${first.path.length ? `${first.path.join(".")}: ` : ""}${first.message}`
    : "data does not pass the schema"
  return Response.json(
    { message: `${collection}/${id}: ${issue}`, issues },
    { status: 422, headers: { "cache-control": "private, no-store" } },
  )
}

/** The status of an entry of the request's tenant, `undefined` when it has none. */
async function statusOf(db: Database, tenant: string, collection: string, id: string) {
  const row = await db.first<{
    status: string
  }>`SELECT status FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
  return row?.status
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

/** The items of a menu write, each `entry` of a collection the admin edits. */
function itemsOf(body: Body, collections: readonly string[]): CmsMenuItem[] {
  const items = menuItems(body.items)
  const check = (list: readonly CmsMenuItem[]): void => {
    for (const { entry, children } of list) {
      const collection = entry === undefined ? undefined : entryRef(entry)!.collection
      if (collection !== undefined && !collections.includes(collection))
        throw bad(`entry ${shown(entry)}: no collection ${shown(collection)} on this site`)
      if (children) check(children)
    }
  }
  check(items)
  return items
}

/** `menus` and `menus/<name>`. */
async function menus(
  event: HamurEvent,
  site: MenuWriter,
  collections: readonly string[],
  name: string | undefined,
): Promise<Response> {
  const { method } = event.request
  if (name === undefined) {
    if (method === "GET") return answer({ items: await listMenus(site.db, site.tenant) })
    if (method !== "POST") return answerMessage(404, "Not Found")
    const body = await bodyOf(event)
    if (typeof body.name !== "string" || body.name.trim() === "" || body.name.length > 191)
      throw bad(`name must be a string of 1 to 191 characters (got ${shown(body.name)})`)
    return answer(await createMenu(site, body.name, itemsOf(body, collections)), 201)
  }
  if (method === "PATCH") {
    const body = await bodyOf(event)
    return answer(await updateMenu(site, name, { version: versionOf(body), items: itemsOf(body, collections) }))
  }
  if (method === "DELETE") {
    await deleteMenu(site, name, { version: versionOf(await bodyOf(event)) })
    return answer({ name })
  }
  return answerMessage(404, "Not Found")
}

/** `redirects`. */
async function redirects(event: HamurEvent, site: RedirectSite): Promise<Response> {
  const { method } = event.request
  if (method === "GET") {
    const cursor = new URL(event.request.url).searchParams.get("cursor")
    return answer(await listRedirects(site, cursor ?? ""))
  }
  if (method === "POST") {
    const { from, to, status } = await bodyOf(event)
    return answer(await saveRedirect(site, { from, to, status }), 201)
  }
  if (method === "DELETE") return answer(await deleteRedirect(site, (await bodyOf(event)).from))
  return answerMessage(404, "Not Found")
}

async function route(event: HamurEvent, deps: AdminDeps): Promise<Response> {
  const db = deps.db()
  const tenant = deps.tenant(event)
  const access = await adminAccess(db, tenant, await deps.user(event))
  if (access.state === "signed-out") return answerMessage(401, "Unauthorized")
  if (access.state === "outsider") return answerMessage(403, NOT_A_MEMBER)
  const { method } = event.request
  const announce = deps.announce ? { announce: deps.announce } : {}
  const names = deps.admin.collections.map(({ name }) => name)
  const [first, collection, id, action, ...more] = segmentsOf(event, deps)
  if (first === "dashboard" && collection === undefined && method === "GET")
    return answer(await dashboard(db, tenant, names))
  if ((first === "menus" && id === undefined) || (first === "redirects" && collection === undefined)) {
    if (access.role !== "admin" && access.role !== "editor") return answerMessage(403, EDITORS_ONLY)
    return first === "menus"
      ? menus(event, { db, tenant, ...announce }, names, collection)
      : redirects(event, { db, tenant, ...(deps.mixed ? { files: deps.mixed } : {}) })
  }
  if (first !== "c" || collection === undefined || more.length) return answerMessage(404, "Not Found")
  if (!names.includes(collection)) return answerMessage(404, `no collection ${JSON.stringify(collection)} on this site`)
  const { mixed } = deps
  const writer: Writer = {
    db,
    tenant,
    user: access.user,
    ...announce,
    ...(mixed
      ? {
          mixed: {
            maxRows: mixed.maxRows,
            files: async (name) => (mixed.collections.includes(name) ? mixed.files(name) : undefined),
          },
        }
      : {}),
  }
  const publisher = access.role === "admin"
  if (id === undefined) {
    if (method === "GET")
      return answer(await listEntries(db, tenant, collection, listQuery(new URL(event.request.url).searchParams)))
    if (method === "POST") {
      const entry = await newEntry(await bodyOf(event), db, tenant, collection)
      return (
        (await refuseData(deps, collection, entry.id, entry.data)) ??
        answer(await createEntry(writer, collection, entry), 201)
      )
    }
    return answerMessage(404, "Not Found")
  }
  if (action === undefined) {
    if (method === "GET") {
      const entry = await readEntry(db, tenant, collection, id)
      return entry
        ? answer(entry)
        : answerMessage(404, `no entry ${JSON.stringify(id)} in collection ${JSON.stringify(collection)} on this site`)
    }
    if (method === "PATCH") {
      const edit = entryEdit(await bodyOf(event))
      if (!publisher) {
        const status = await statusOf(db, tenant, collection, id)
        if (status !== undefined && status !== "draft")
          return answerMessage(403, `${collection}/${id} is ${status}; only an admin of this site can save it`)
      }
      return (
        (await refuseData(deps, collection, id, edit.data)) ?? answer(await updateEntry(writer, collection, id, edit))
      )
    }
    if (method === "DELETE") {
      if (!publisher) return answerMessage(403, ADMIN_ONLY)
      return answer(await trashEntry(writer, collection, id, { version: versionOf(await bodyOf(event)) }))
    }
    return answerMessage(404, "Not Found")
  }
  if (method !== "POST" || (action !== "publish" && action !== "unpublish")) return answerMessage(404, "Not Found")
  if (!publisher) return answerMessage(403, ADMIN_ONLY)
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
  return answer(await unpublishEntry(writer, collection, id, { version: versionOf(await bodyOf(event)) }))
}

/**
 * `<admin.path>/api/**`: the dashboard, the lists, the entry writes, the menus and the redirects of the admin, for a member of the request's tenant. Every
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
