import type { Database } from "@hamur/db"
import { isHamurError, readBody, createError, type HamurEvent, type StandardSchemaV1 } from "hamur/server"
import { slashForm } from "hamur/server/internal"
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
import {
  collectionInput,
  createCollection,
  deleteCollection,
  listCollections,
  updateCollection,
  type SiteCollection,
} from "../collections.ts"
import { jsonSchema } from "../json-schema.ts"
import { createMenu, deleteMenu, entryRef, listMenus, menuItems, updateMenu, type MenuWriter } from "../menus.ts"
import { deleteRedirect, listRedirects, saveRedirect, type RedirectSite } from "../redirects.ts"
import type { CmsMenuItem } from "../../types.ts"
import { same } from "../mixed.ts"
import { isSingleton, SINGLETON_ID } from "../singletons.ts"
import { previewLink } from "../preview.ts"
import { below, inAdmin } from "../request.ts"
import { NOT_A_MEMBER, adminAccess } from "./access.ts"
import { checkFeeds } from "../feeds.ts"
import { checkWebhooks } from "../webhooks.ts"
import { dashboard, listEntries, listMixedEntries, listQuery, readEntry, type AdminEntry } from "./entries.ts"
import { readSettings, saveSettings, settingsForSave, type SettingsChange, type SettingsRead } from "./settings.ts"
import { appPathOf, urlOf } from "./shell.ts"
import type { AdminCollection, AdminDeps, AdminRole } from "./types.ts"
import { answerMessage, refuseWrite } from "./write.ts"

type Body = Record<string, unknown>

/** An item of `GET collections`; `version` is `null` for one of `content.config.ts`, which the admin only shows. */
export interface ListedCollection extends AdminCollection {
  singleton: boolean
  app: boolean
  version: number | null
}

const answer = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "cache-control": "private, no-store" } })

const bad = (message: string) => createError({ status: 400, message })

/** The refusal of a publish, an unpublish, a schedule or a trash by a member who is not an admin of the site. */
export const ADMIN_ONLY = "Only an admin of this site can publish, unpublish, schedule or trash an entry"

/** The refusal of the menus and redirects to an author or a contributor. */
export const EDITORS_ONLY = "Only an admin or editor of this site can edit menus and redirects"

/** The refusal of a settings save by a member who is not an admin of the site. */
export const SETTINGS_ADMIN_ONLY = "Only an admin of this site can change its settings"

/** The refusal of "Share preview" on the admin deployment of a static site. */
export const NO_PREVIEW = "This deployment serves the admin; a preview link needs a server that renders the site"

/** The refusal of webhooks in an app without `@hamur/notifications`, which the settings page shows in their place. */
export const WEBHOOKS_NEED = "Webhooks need @hamur/notifications in the app"

/** The refusal of a write of a collection by a member who is not an admin of the site. */
export const COLLECTIONS_ADMIN_ONLY = "Only an admin of this site can change its collections"

/** The fields `@hamur/content` gives every page entry, set or not. */
const PAGE_FIELDS = ["title", "description", "seo", "navigation", "draft"]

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
  { db, tenant, app }: Writer,
  collection: string,
): Promise<NewEntry & { id: string }> {
  const id =
    optionalText(body, "id") ?? ((await isSingleton(db, tenant, collection, app)) ? SINGLETON_ID : crypto.randomUUID())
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

/** A collection the request writes to, what its `data` must pass, whether files are under its rows and whether the site made it. */
interface Edited {
  name: string
  schema: StandardSchemaV1 | undefined
  form: AdminCollection["schema"]
  mixed: boolean
  made: boolean
}

/** The collection `name` of the request's site, one of `content.config.ts` first. */
function editedOf(deps: AdminDeps, made: readonly SiteCollection[], name: string): Edited | undefined {
  const own = deps.admin.collections.find((collection) => collection.name === name)
  if (own)
    return {
      name,
      schema: deps.schemas[name],
      form: own.schema,
      mixed: deps.mixed?.collections.includes(name) ?? false,
      made: false,
    }
  const found = made.find((collection) => collection.name === name)
  return found && { name, schema: jsonSchema(found.schema), form: found.schema, mixed: false, made: true }
}

/**
 * The `data` of a save its schema checks: what is sent, or what the entry keeps when none is, against the schema a site has changed since.
 * The editor of a merged entry sends the page fields of the file back as they are, which a closed schema need not name.
 */
async function savedData(
  { form, mixed, made }: Edited,
  data: Record<string, unknown> | undefined,
  read: () => Promise<Pick<AdminEntry, "entry"> | undefined>,
): Promise<Record<string, unknown> | undefined> {
  if (data === undefined) return made ? (await read())?.entry.data : undefined
  if (!mixed || form.additionalProperties !== false) return data
  const named = isObject(form.properties) ? form.properties : {}
  const kept = (await read())?.entry.data ?? {}
  const isKept = (field: string) =>
    PAGE_FIELDS.includes(field) && !Object.hasOwn(named, field) && same(data[field], kept[field])
  return Object.fromEntries(Object.entries(data).filter(([field]) => !isKept(field)))
}

/** The 422 of `data` the collection's schema refuses, with every issue; `undefined` when it passes or the collection has none. */
async function refuseData(
  edited: Edited,
  id: string,
  data: Record<string, unknown> | undefined,
): Promise<Response | undefined> {
  const { schema, name: collection } = edited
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

const noEntry = (collection: string, id: string) =>
  answerMessage(404, `no entry ${JSON.stringify(id)} in collection ${JSON.stringify(collection)} on this site`)

/** The origin of a page on the request's own host, which its address leaves out. */
const HERE = "http://this.invalid"
const originOf = ({ origin }: URL) => (origin === HERE ? "" : origin)

const ON_SITE = /^\/(?![/\\])[^\x00-\x1f\x7f]*$/

/** `url` in the form of `app.trailingSlash`: the redirect to it would leave a signature behind that covers the other path. */
function answeredAt({ baseURL, trailingSlash }: AdminDeps["admin"], url: URL): URL {
  const { pathname } = url
  if (trailingSlash === "always") url.pathname = slashForm(pathname, baseURL) ?? pathname
  else if (trailingSlash === "redirect" && (below(pathname, baseURL)?.length ?? 0) > 1)
    url.pathname = pathname.replace(/\/$/, "")
  return url
}

/** The URL of the page of an entry with a `path`, `app.baseURL` included: in the entry's locale when `@hamur/i18n` has it, whose domain it then may be on. */
async function pageOf(event: HamurEvent, deps: AdminDeps, entry: AdminEntry["entry"]): Promise<URL | undefined> {
  if (entry.path === null) return undefined
  const path = entry.path.split("/").map(encodeURIComponent).join("/")
  if (!ON_SITE.test(path)) return undefined
  const located = (await deps.localePath?.(event, path, entry.locale)) ?? path
  const url = new URL(located.startsWith("/") ? urlOf(deps.admin.baseURL, located) : located, HERE)
  return ON_SITE.test(url.pathname) ? answeredAt(deps.admin, url) : undefined
}

/** The page a `path` sent names: a path and query as the address bar shows it. */
function sentPage({ admin }: AdminDeps, path: unknown): URL {
  const url = typeof path === "string" && ON_SITE.test(path) ? new URL(path, HERE) : undefined
  if (!url || !ON_SITE.test(url.pathname))
    throw bad(`path must be a path on this site, one "/" first and never "//" or a scheme (got ${shown(path)})`)
  return answeredAt(admin, url)
}

/** The file entries of a collection of files and rows, `undefined` for any other. */
const filesOf = async ({ mixed }: AdminDeps, collection: string) =>
  mixed?.collections.includes(collection) ? mixed.files(collection) : undefined

/** "Share preview": the link of 24 hours that shows the entry's latest row at `path`, by default its own page, to whoever holds it. */
async function sharePreview(
  event: HamurEvent,
  deps: AdminDeps,
  db: Database,
  tenant: string,
  collection: string,
  id: string,
) {
  if (deps.admin.separate) return answerMessage(409, NO_PREVIEW)
  const { path } = await bodyOf(event)
  const found = await readEntry(db, tenant, collection, id, await filesOf(deps, collection))
  if (!found) return noEntry(collection, id)
  if (found.trashed) return answerMessage(409, `${collection}/${id} is in the trash; restore it first`)
  const page = path === undefined ? await pageOf(event, deps, found.entry) : sentPage(deps, path)
  if (!page) throw bad(`${collection}/${id} has no page of its own; send the path of a page that shows it`)
  const { baseURL, path: adminPath } = deps.admin
  const appPath = below(page.pathname, baseURL)
  if (appPath === undefined)
    throw bad(`${shown(page.pathname)} is not below ${shown(baseURL.replace(/\/+$/, ""))}, where this app answers`)
  if (inAdmin(appPath, adminPath)) throw bad(`${shown(page.pathname)} is in the admin, which opens no preview link`)
  const link = await previewLink(`${page.pathname}${page.search}`, { tenant, collection, id })
  return answer({ url: `${originOf(page)}${link}` })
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

/** `collections` and `collections/<name>`: the app's, which nothing writes, and those the site made. */
async function collections(
  event: HamurEvent,
  deps: AdminDeps,
  db: Database,
  tenant: string,
  { user, role, made }: { user: string; role: AdminRole; made: readonly SiteCollection[] },
  name: string | undefined,
): Promise<Response> {
  const { method } = event.request
  if (method === "GET" && name === undefined)
    return answer({
      items: [
        ...deps.admin.collections.map((collection) => ({ ...collection, singleton: false, app: true, version: null })),
        ...made.map((collection) => ({ ...collection, app: false })),
      ] satisfies ListedCollection[],
    })
  if (!(name === undefined ? ["POST"] : ["PATCH", "DELETE"]).includes(method)) return answerMessage(404, "Not Found")
  if (role !== "admin") return answerMessage(403, COLLECTIONS_ADMIN_ONLY)
  const body = await bodyOf(event)
  const writer = { db, tenant, user, app: deps.appCollections }
  if (name === undefined) return answer(await createCollection(writer, body.name, collectionInput(body, "name")), 201)
  if (deps.appCollections.includes(name))
    return answerMessage(403, `${name} is a collection of the app; content.config.ts defines it`)
  const current = made.find((collection) => collection.name === name)
  if (!current) return answerMessage(404, `no collection ${shown(name)} on this site`)
  const version = versionOf(body)
  if (method === "DELETE") return answer(await deleteCollection(writer, name, version))
  const { name: sent = name, ...change } = body
  if (sent !== name)
    throw bad(`the name of the collection ${shown(name)} never changes; it cannot become ${shown(sent)}`)
  return answer(await updateCollection(writer, current, version, collectionInput(change, "version", current)))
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

/** `PATCH settings`: the feeds, the webhooks or both, each key checked whole before one write. */
async function settingsChange(
  body: Body,
  deps: AdminDeps,
  stored: SettingsRead,
  pages: readonly string[],
): Promise<SettingsChange> {
  const other = Object.keys(body).find((key) => key !== "feeds" && key !== "webhooks")
  if (other !== undefined) throw bad(`settings has no key ${shown(other)} this API saves`)
  const { feeds, webhooks } = body
  if (webhooks !== undefined && !deps.webhooks) throw createError({ status: 409, message: WEBHOOKS_NEED })
  return {
    ...(feeds === undefined && webhooks !== undefined
      ? {}
      : { feeds: checkFeeds(feeds, pages, deps.admin.path, deps.answered) }),
    ...(webhooks === undefined ? {} : { webhooks: await checkWebhooks(webhooks, stored.webhooks) }),
  }
}

async function route(event: HamurEvent, deps: AdminDeps): Promise<Response> {
  const db = deps.db()
  const tenant = deps.tenant(event)
  const access = await adminAccess(db, tenant, await deps.user(event))
  if (access.state === "signed-out") return answerMessage(401, "Unauthorized")
  if (access.state === "outsider") return answerMessage(403, NOT_A_MEMBER)
  const { method } = event.request
  const announce = deps.announce ? { announce: deps.announce } : {}
  const [first, collection, id, action, ...more] = segmentsOf(event, deps)
  const made = await listCollections(db, tenant, deps.appCollections)
  const names = [...deps.admin.collections, ...made].map(({ name }) => name)
  if (first === "dashboard" && collection === undefined && method === "GET")
    return answer(await dashboard(db, tenant, names, await deps.searchIndex?.(tenant)))
  if ((first === "menus" && id === undefined) || (first === "redirects" && collection === undefined)) {
    if (access.role !== "admin" && access.role !== "editor") return answerMessage(403, EDITORS_ONLY)
    if (first === "menus") return menus(event, { db, tenant, ...announce }, names, collection)
    const { mixed: files, outputAt } = deps
    return redirects(event, {
      db,
      tenant,
      ...(files ? { files } : {}),
      ...(outputAt ? { outputAt: (path) => outputAt(event, path) } : {}),
    })
  }
  if (first === "collections" && id === undefined)
    return collections(event, deps, db, tenant, { user: access.user, role: access.role, made }, collection)
  if (first === "settings" && collection === undefined) {
    const editable = access.role === "admin"
    const read = { webhooks: editable && deps.webhooks === true }
    if (method === "GET") return answer(await readSettings(db, tenant, read))
    if (method !== "PATCH") return answerMessage(404, "Not Found")
    if (!editable) return answerMessage(403, SETTINGS_ADMIN_ONLY)
    const pages = [...deps.admin.collections, ...made].filter(({ type }) => type === "page").map(({ name }) => name)
    const body = await bodyOf(event)
    const stored = await settingsForSave(db, tenant)
    const change = await settingsChange(body, deps, stored, pages)
    await saveSettings(db, tenant, access.user, change, stored)
    if (change.feeds) deps.feedsSaved?.(tenant)
    return answer(await readSettings(db, tenant, read))
  }
  if (first !== "c" || collection === undefined || more.length) return answerMessage(404, "Not Found")
  const edited = editedOf(deps, made, collection)
  if (!edited) return answerMessage(404, `no collection ${JSON.stringify(collection)} on this site`)
  const { mixed } = deps
  const writer: Writer = {
    db,
    tenant,
    user: access.user,
    app: deps.appCollections,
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
    if (method === "GET") {
      const query = listQuery(new URL(event.request.url).searchParams)
      const files = await filesOf(deps, collection)
      return answer(
        files
          ? await listMixedEntries(db, tenant, collection, query, files)
          : await listEntries(db, tenant, collection, query),
      )
    }
    if (method === "POST") {
      const entry = await newEntry(await bodyOf(event), writer, collection)
      return (
        (await refuseData(edited, entry.id, entry.data)) ?? answer(await createEntry(writer, collection, entry), 201)
      )
    }
    return answerMessage(404, "Not Found")
  }
  if (action === undefined) {
    if (method === "GET") {
      const entry = await readEntry(db, tenant, collection, id, await filesOf(deps, collection))
      if (!entry) return noEntry(collection, id)
      const page = await pageOf(event, deps, entry.entry)
      return answer({ ...entry, page: page ? `${originOf(page)}${page.pathname}` : null } satisfies AdminEntry)
    }
    if (method === "PATCH") {
      const edit = entryEdit(await bodyOf(event))
      if (!publisher) {
        const status = await statusOf(db, tenant, collection, id)
        if (status !== undefined && status !== "draft")
          return answerMessage(403, `${collection}/${id} is ${status}; only an admin of this site can save it`)
      }
      const data = await savedData(edited, edit.data, async () =>
        readEntry(db, tenant, collection, id, await filesOf(deps, collection)),
      )
      return (await refuseData(edited, id, data)) ?? answer(await updateEntry(writer, collection, id, edit))
    }
    if (method === "DELETE") {
      if (!publisher) return answerMessage(403, ADMIN_ONLY)
      return answer(await trashEntry(writer, collection, id, { version: versionOf(await bodyOf(event)) }))
    }
    return answerMessage(404, "Not Found")
  }
  if (method === "POST" && action === "preview") return sharePreview(event, deps, db, tenant, collection, id)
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
 * `<admin.path>/api/**`: the dashboard, the lists, the entry writes, the collections, the menus, the redirects and the settings of the admin, for a
 * member of the request's tenant. Every write passes `refuseWrite` first and is one write batch, whose 409 answers as it is thrown.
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
