import type { Database } from "@hamur/db"
import {
  isHamurError,
  readBody,
  createError,
  revalidateTag,
  useDraftMode,
  useLogger,
  type HamurEvent,
  type StandardSchemaV1,
} from "hamur/server"
import { clearMemo, slashForm } from "hamur/server/internal"
import { placeText } from "../../body.ts"
import {
  changed,
  createEntry,
  deleteEntry,
  dropEdit,
  entryState,
  entryVersion,
  publishEntry,
  refuseEnd,
  rescheduleEntry,
  restoreEntry,
  reviewEntry,
  TRANSLATIONS_NEED,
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
import { collectionTag } from "../cache-tags.ts"
import { checkComments } from "../comment-settings.ts"
import { jsonSchema } from "../json-schema.ts"
import { pageIn, pagesFor } from "../locales.ts"
import { createMenu, deleteMenu, listMenus, menuItems, updateMenu, type MenuWriter } from "../menus.ts"
import { deleteRedirect, listRedirects, saveRedirect, type RedirectSite } from "../redirects.ts"
import { same } from "../mixed.ts"
import { unsavedFields } from "../props.ts"
import { isSingleton, SINGLETON_ID } from "../singletons.ts"
import { previewLink } from "../preview.ts"
import { below, inAdmin } from "../request.ts"
import {
  NOT_A_MEMBER,
  SITE_ACTIONS,
  adminAccess,
  allow,
  allows,
  allowsEach,
  scopesOf,
  type CmsAction,
} from "./access.ts"
import { checkExtensions, checkTheme, fieldTypes } from "./extensions.ts"
import { urlPath } from "../paths.ts"
import { draftsReader, hidesDrafts, readableDrafts } from "../drafts.ts"
import { checkFeeds } from "../feeds.ts"
import {
  addDomain,
  checkDomain,
  hasDomains,
  listDomains,
  makePrimary,
  NO_RESOLVER,
  removeDomain,
  type AdminDomain,
} from "./domains.ts"
import { isForm } from "../../form.ts"
import { checkFormsTo, refuseFormsTo } from "../forms-to.ts"
import { sharedOf } from "../shared.ts"
import { refuseSuspended, writeDeps } from "../site-writes.ts"
import { TYPING_FORM } from "../../typing-format.ts"
import {
  checkedMessage,
  freeSite,
  openTyping,
  otherForm,
  rowsAfter,
  senderOf,
  type SentTyping,
  type TypingDocument,
} from "../typing.ts"
import { checkWebhooks, webhooksOf } from "../webhooks.ts"
import { auditQuery, listAudit } from "./audit.ts"
import { comments } from "./comments.ts"
import {
  dashboard,
  listEntries,
  listMixedEntries,
  listQuery,
  listTrash,
  filesOf,
  readEntry,
  type AdminEntry,
  type StoredEntry,
} from "./entries.ts"
import { answerExport, deletedSites, listExports, makeExport } from "./exports.ts"
import { keptItems, shownMenus } from "./hidden-items.ts"
import { isAlone, joinEntry, refuseHeld, TAB, tellEntry } from "./holds.ts"
import { entryDifferences, entryRevisions, revisionEdit } from "./history.ts"
import { readReview, tellReview } from "./review.ts"
import { translationsOf } from "./translations.ts"
import {
  checkLocaleFallback,
  checkTimeZone,
  saveSettings,
  settingsChanged,
  shownSettings,
  storedSettings,
  type SettingsChange,
  type StoredSettings,
} from "./settings.ts"
import {
  acceptInvite,
  cancelInvite,
  GONE_INVITE,
  inviteOf,
  listInvites,
  roleOf,
  sendInvite,
  standingInvite,
} from "./invites.ts"
import { media } from "./media.ts"
import { shownUsage } from "../usage.ts"
import { changeMember, listMembers, removeMember } from "./members.ts"
import { changeTenant, deleteTenant, listTenants, onBaseHost, requirePlatform } from "./platform.ts"
import { appPathOf, urlOf } from "./shell.ts"
import { setUp } from "./setup.ts"
import { offersSignup, signUp } from "./signup.ts"
import { listSites, openSite } from "./sites.ts"
import { submissions } from "./submissions.ts"
import type { AdminCollection, AdminDeps } from "./types.ts"
import { answerMessage, refuseWrite } from "./write.ts"

type Body = Record<string, unknown>

/** An item of `GET collections`; `read` is always set, and `version` is `null` for one of `content.config.ts`, which the admin only shows. */
export interface ListedCollection extends AdminCollection {
  singleton: boolean
  app: boolean
  version: number | null
}

export const answer = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "cache-control": "private, no-store" } })

export const bad = (message: string) => createError({ status: 400, message })

const STATIC_READ = 'read must be "everyone": this site is built as files that everyone can read'

/** The refusal of "Share preview" on the admin deployment of a static site. */
export const NO_PREVIEW = "This deployment serves the admin; a preview link needs a server that renders the site"

/** The refusal of webhooks in an app without `@hamur/notifications`, which the settings page shows in their place. */
export const WEBHOOKS_NEED = "Webhooks need @hamur/notifications in the app"

/** The refusal of an address for the messages of forms in an app without `@hamur/mail`. */
export const FORMS_MAIL_NEEDS = "settings.formsTo needs @hamur/mail in the app"

/** The fields `@hamur/content` gives every page entry, set or not. */
const PAGE_FIELDS = ["title", "description", "seo", "navigation", "draft"]

export const shown = (value: unknown) => JSON.stringify(value) ?? String(value)

const isObject = (value: unknown): value is Body => typeof value === "object" && value !== null && !Array.isArray(value)

export async function bodyOf(event: HamurEvent): Promise<Body> {
  const body = await readBody(event)
  if (!isObject(body)) throw bad("The body must be a JSON object")
  return body
}

/** The `version` a change carries: the version of the entry the editor opened. */
function versionOf(body: Body, opened = "entry"): number {
  const { version } = body
  if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 0)
    throw bad(`version must be the version of the ${opened} you opened, an integer (got ${shown(version)})`)
  return version
}

/** The texts `Date` reads the same on every server: an ISO date alone, which is UTC, and a time with its offset. */
const ZONED = /^\d{4}(?:-\d\d){0,2}$|:\d\d(?:\.\d+)?\s*(?:Z|[+-]\d\d:?\d\d)$/i

/** Whether the month of an ISO date has its day: `Date` reads February 30 as March 2. */
function isDay(text: string): boolean {
  const [, year, month, day] = /^(\d{4})-(\d\d)-(\d\d)/.exec(text) ?? []
  return day === undefined || Number(day) <= new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate()
}

function dateOf(body: Body, key: "at" | "until"): Date | null | undefined {
  const value = body[key]
  if (value === undefined || (value === null && key === "until")) return value as null | undefined
  const date = typeof value === "string" ? new Date(value) : undefined
  if (!date || Number.isNaN(date.getTime()) || !isDay(value as string))
    throw bad(`${key} must be an ISO date (got ${shown(value)})`)
  if (!ZONED.test(value as string))
    throw bad(`${key} must end in its offset, such as "2026-03-29T09:00:00Z" (got ${shown(value)})`)
  return date
}

/** The most characters of the note an entry is sent back with. */
const NOTE_MAX = 2000

/** What `POST …/review` asks: a review, or the changes an editor wants. */
function reviewOf({ review, note }: Body): { review: "requested" } | { review: "changes"; note: string } {
  if (review === "requested") return { review }
  if (review !== "changes") throw bad(`review must be "requested" or "changes" (got ${shown(review)})`)
  const text = typeof note === "string" ? note.trim() : ""
  if (text === "" || text.length > NOTE_MAX || text.includes("\0") || !text.isWellFormed())
    throw bad(`note must be a text of 1 to ${NOTE_MAX} characters that says what to change`)
  return { review, note: text }
}

function optionalText(body: Body, key: "id" | "locale" | "translationOf"): string | undefined {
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
  const translationOf = optionalText(body, "translationOf")
  const path = pathOf(body)
  return {
    data: dataOf(body, true)!,
    id,
    ...(locale === undefined ? {} : { locale }),
    ...(translationOf === undefined ? {} : { translationOf }),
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

/** The changes the editor sends in place of the body. */
function typingOf({ body, typing }: Body): SentTyping | undefined {
  if (typing === undefined) return undefined
  if (body !== undefined) throw bad("Send body or typing, not both")
  if (!isObject(typing) || typeof typing.doc !== "string" || !Array.isArray(typing.changes))
    throw bad("typing must have doc, a string, and changes, an array")
  if (typing.form !== TYPING_FORM) throw otherForm("typing", typing.form)
  return { doc: typing.doc, changes: typing.changes }
}

const keyOf = (segment: PropertyKey | StandardSchemaV1.PathSegment) => {
  const key = typeof segment === "object" ? segment.key : segment
  return typeof key === "symbol" ? String(key) : key
}

/** A collection the request writes to, what its `data` must pass, whether files are under its rows and whether the site made it. */
interface Edited {
  name: string
  type: "page" | "data"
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
      type: own.type,
      schema: deps.schemas[name],
      form: own.schema,
      mixed: deps.mixed?.collections.includes(name) ?? false,
      made: false,
    }
  const found = made.find((collection) => collection.name === name)
  return (
    found && {
      name,
      type: found.type,
      schema: jsonSchema(found.schema),
      form: found.schema,
      mixed: false,
      made: true,
    }
  )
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

/** Throws the 422 of `data` the collection's schema refuses, with every issue. */
async function refuseData(edited: Edited, id: string, data: Record<string, unknown> | undefined): Promise<void> {
  const { schema, name: collection } = edited
  if (data === undefined || !schema) return
  const result = await schema["~standard"].validate(data)
  if (!result.issues) return
  const issues = result.issues.map(({ message, path }) => ({ message, path: (path ?? []).map(keyOf) }))
  const first = issues[0]
  const issue = first
    ? `${first.path.length ? `${placeText(first.path)}: ` : ""}${first.message}`
    : "data does not pass the schema"
  throw createError({ status: 422, message: `${collection}/${id}: ${issue}`, data: { issues } })
}

const noEntryText = (collection: string, id: string) =>
  `no entry ${JSON.stringify(id)} in collection ${JSON.stringify(collection)} on this site`

const noEntry = (collection: string, id: string) => answerMessage(404, noEntryText(collection, id))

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
  const path = urlPath(entry.path)
  if (!ON_SITE.test(path)) return undefined
  const located = await pageIn(event, deps.locales, path, entry.locale)
  if (located === undefined) return undefined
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

/**
 * The entry `id` once `Cms::readDrafts` allows it, `undefined` when there is none. The check loads the row itself, so one that
 * another write moved meanwhile is the 409: what is answered is what the policies saw.
 */
async function readableEntry(
  event: HamurEvent,
  deps: AdminDeps,
  db: Database,
  tenant: string,
  collection: string,
  id: string,
): Promise<StoredEntry | undefined> {
  const entry = await readEntry(db, tenant, collection, id, await filesOf(deps, collection))
  if (!entry) return undefined
  await allow(event, tenant, "Cms::readDrafts", { collection, id })
  const now = await entryVersion(db, tenant, collection, id)
  if (now !== entry.version) throw changed(entry.version, now)
  return entry
}

/** The page a preview shows the entry at, its own unless `path` names another, once the member may read the entry; or the refusal. */
async function previewedPage(
  event: HamurEvent,
  deps: AdminDeps,
  db: Database,
  tenant: string,
  { collection, id }: { collection: string; id: string },
  path: unknown,
): Promise<URL | Response> {
  if (deps.admin.separate) return answerMessage(409, NO_PREVIEW)
  const found = await readableEntry(event, deps, db, tenant, collection, id)
  if (!found) return noEntry(collection, id)
  if (found.trashed) return answerMessage(409, `${collection}/${id} is in the trash; restore it first`)
  const page = path === undefined ? await pageOf(event, deps, found.entry) : sentPage(deps, path)
  if (!page) throw bad(`${collection}/${id} has no page of its own; send the path of a page that shows it`)
  const { baseURL, path: adminPath } = deps.admin
  const appPath = below(page.pathname, baseURL)
  if (appPath === undefined)
    throw bad(`${shown(page.pathname)} is not below ${shown(baseURL.replace(/\/+$/, ""))}, where this app answers`)
  if (inAdmin(appPath, adminPath)) throw bad(`${shown(page.pathname)} is in the admin, which opens no preview link`)
  return page
}

/** "Share preview": the link of 24 hours that shows the entry's latest row at `path`, by default its own page, to whoever holds it. */
async function sharePreview(
  event: HamurEvent,
  deps: AdminDeps,
  db: Database,
  tenant: string,
  collection: string,
  id: string,
  { path }: Body,
) {
  const page = await previewedPage(event, deps, db, tenant, { collection, id }, path)
  if (page instanceof Response) return page
  const link = await previewLink(`${page.pathname}${page.search}`, { tenant, collection, id })
  return answer({ url: `${originOf(page)}${link}` })
}

/**
 * "Live preview": `POST` turns draft mode on for the member who may read the entry and answers the page its frame opens, on the admin's
 * own address, since the two windows exchange messages with no other; `DELETE` turns it off.
 */
async function livePreview(event: HamurEvent, deps: AdminDeps, db: Database, tenant: string, body: Body) {
  const { method } = event.request
  if (method === "DELETE") {
    useDraftMode(event).disable()
    return answer({})
  }
  if (method !== "POST") return answerMessage(404, "Not Found")
  const { collection, id, path } = body
  if (typeof collection !== "string") throw bad(`collection must be a string (got ${shown(collection)})`)
  if (typeof id !== "string") throw bad(`id must be a string (got ${shown(id)})`)
  const page = await previewedPage(event, deps, db, tenant, { collection, id }, path)
  if (page instanceof Response) return page
  const origin = originOf(page)
  if (origin !== "")
    return answerMessage(
      409,
      `${collection}/${id} is shown at ${origin}, and the live preview opens pages of this address only; use "Share preview"`,
    )
  useDraftMode(event).enable()
  return answer({ url: `${page.pathname}${page.search}` })
}

/**
 * `POST preview/fields`: fields of the entry that are not saved, as the page in the frame may render them, for a member who may read the
 * entry: the admin alone cannot tell which props a block takes, and others who type in the body send theirs unchecked. It stores nothing.
 */
async function previewedFields(event: HamurEvent, deps: AdminDeps, db: Database, tenant: string, body: Body) {
  if (event.request.method !== "POST") return answerMessage(404, "Not Found")
  const { collection, id, fields } = body
  if (typeof collection !== "string") throw bad(`collection must be a string (got ${shown(collection)})`)
  if (typeof id !== "string") throw bad(`id must be a string (got ${shown(id)})`)
  if (!isObject(fields)) throw bad(`fields must be a JSON object (got ${shown(fields)})`)
  const found = await readEntry(db, tenant, collection, id, await filesOf(deps, collection))
  if (!found) return noEntry(collection, id)
  await allow(event, tenant, "Cms::readDrafts", { collection, id })
  const blocks = deps.blocks ?? { list: [], schemas: {} }
  return answer({ fields: await unsavedFields(blocks, fields, async () => found.entry) })
}

/**
 * `POST markdown`: the nodes of the Markdown source of a document of the entry `id`, or of a new one without it, for a member who may save
 * that entry; it stores nothing. 404 where the server does not run on Bun.
 */
async function markdownNodes(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  made: readonly SiteCollection[],
  { collection, id, markdown }: Body,
): Promise<Response> {
  if (event.request.method !== "POST" || !deps.markdown) return answerMessage(404, "Not Found")
  if (typeof collection !== "string") throw bad(`collection must be a string (got ${shown(collection)})`)
  if (id !== undefined && typeof id !== "string") throw bad(`id must be a string (got ${shown(id)})`)
  if (typeof markdown !== "string") throw bad(`markdown must be a string (got ${shown(markdown)})`)
  const { db, tenant } = (await openCollection(event, deps, user, collection, made)).writer
  if (id === undefined) await allow(event, tenant, "Cms::create", { collection })
  else await allow(event, tenant, "Cms::update", { collection, id })
  const stored = async () =>
    id === undefined ? undefined : (await readEntry(db, tenant, collection, id, await filesOf(deps, collection)))?.entry
  return answer({ body: await deps.markdown(markdown, stored) })
}

/**
 * `POST c/<collection>/<id>/presence`: who has the entry open, for a member who may read it. The `fields` sent are held while the stream is
 * open when the member may save the entry; one that is no field of it is not. With `tab` the
 * stream of such a member has what the other tabs send with `POST c/<collection>/<id>/typing` too.
 */
async function entryPresence(
  event: HamurEvent,
  { deps, edited, writer: { db, tenant } }: OpenCollection,
  user: string,
  id: string,
  { fields = [], tab }: Body,
): Promise<Response> {
  const collection = edited.name
  if (!Array.isArray(fields) || fields.some((field) => typeof field !== "string"))
    throw bad(`fields must be an array of strings (got ${shown(fields)})`)
  const listens = tab === undefined ? undefined : tabOf(tab)
  const found = await readEntry(db, tenant, collection, id, await filesOf(deps, collection))
  if (!found) return noEntry(collection, id)
  await allow(event, tenant, "Cms::readDrafts", { collection, id })
  if (found.trashed) return answerMessage(409, `${collection}/${id} is in the trash; restore it first`)
  const named = isObject(edited.form.properties) ? edited.form.properties : {}
  const own = (fields as string[]).filter(
    (field) => field === "path" || Object.hasOwn(named, field) || Object.hasOwn(found.entry.data, field),
  )
  const may = (action: CmsAction) => allows(event, tenant, action, { collection, id })
  const saves =
    (own.length > 0 || listens !== undefined) &&
    (await may("Cms::update")) &&
    (found.status !== "scheduled" || (await may("Cms::schedule")))
  const entry = { tenant, collection, id }
  return joinEntry(event, deps, entry, user, found.version, saves ? own : [], saves ? listens : undefined)
}

function tabOf(tab: unknown): string {
  if (typeof tab === "string" && TAB.test(tab)) return tab
  throw bad(`tab must be 8 to 64 letters, digits, "_" and "-" (got ${shown(tab)})`)
}

/** The refusal of one who types in an entry they may not save now, `undefined` for one who may. */
async function typingRefused(
  event: HamurEvent,
  { deps, edited: { name: collection }, writer: { db, tenant } }: OpenCollection,
  id: string,
): Promise<Response | undefined> {
  const state = await entryState(db, tenant, collection, id)
  const isThere = state ? !state.hidden : (await filesOf(deps, collection))?.some((file) => file.id === id)
  if (!isThere) return noEntry(collection, id)
  await allow(event, tenant, "Cms::readDrafts", { collection, id })
  await allow(event, tenant, "Cms::update", { collection, id })
  if (state?.status === "scheduled") await allow(event, tenant, "Cms::schedule", { collection, id })
  return state?.trashed ? answerMessage(409, `${collection}/${id} is in the trash; restore it first`) : undefined
}

/** How often the document of an entry that others save meanwhile is read before its 409 is answered. */
const OPEN_TRIES = 5

/**
 * `POST c/<collection>/<id>/document`: the shared document of the body, for a member who may save the entry: the rows its saves added, those
 * after the version `after` alone for a tab that has the document `doc`, and the site its changes are of.
 */
async function entryDocument(
  event: HamurEvent,
  open: OpenCollection,
  user: string,
  id: string,
  { tab, doc, after }: Body,
): Promise<Response> {
  const { deps, edited, writer } = open
  const own = tabOf(tab)
  if (doc !== undefined && typeof doc !== "string") throw bad(`doc must be a string (got ${shown(doc)})`)
  if (after !== undefined && !Number.isSafeInteger(after)) throw bad(`after must be an integer (got ${shown(after)})`)
  const refused = await typingRefused(event, open, id)
  if (refused) return refused
  const entry = { tenant: writer.tenant, collection: edited.name, id }
  const files = await filesOf(deps, edited.name)
  for (let tries = 1; ; tries++) {
    const found = await readEntry(writer.db, writer.tenant, edited.name, id, files)
    if (!found) return noEntry(edited.name, id)
    try {
      const { version } = found
      const typing = await openTyping(
        writer.db,
        entry,
        { version, body: found.entry.body },
        () => isAlone(deps, entry, user, own),
        doc,
      )
      return answer({
        form: TYPING_FORM,
        doc: typing.doc,
        site: freeSite(typing, await senderOf(user, own)),
        version,
        changes: rowsAfter(typing, doc, after as number | undefined),
      } satisfies TypingDocument)
    } catch (error) {
      if (!(isHamurError(error) && error.status === 409) || tries === OPEN_TRIES) throw error
    }
  }
}

/** `POST c/<collection>/<id>/typing`: a message to the others who type in the entry, from a member who may save it. */
async function entryTyping(
  event: HamurEvent,
  open: OpenCollection,
  user: string,
  id: string,
  { tab, message }: Body,
): Promise<Response> {
  const own = tabOf(tab)
  if (!isObject(message)) throw bad(`message must be a JSON object (got ${shown(message)})`)
  const sender = await senderOf(user, own)
  const entry = { tenant: open.writer.tenant, collection: open.edited.name, id }
  const checked = await checkedMessage(entry, sender, message)
  const refused = await typingRefused(event, open, id)
  if (refused) return refused
  await tellEntry(entry, user, sender, checked)
  return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } })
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

/** What an access token with the scope `IMPORT_SCOPE` asks of the admin's API, beside its writes in `/api/_cms`. */
const IMPORTS = [
  ["GET", /^collections$/],
  ["POST", /^collections$/],
  ["GET", /^media$/],
  ["POST", /^menus$/],
  ["POST", /^redirects$/],
  ["GET", /^c\/[^/]+\/[^/]+$/],
  ["GET", /^settings$/],
  ["PATCH", /^settings$/],
] as const
const IMPORT_SCOPE = "cms:import"
/** What an archive holds is more than a token made for something else may read. */
const EXPORT_SCOPE = "cms:export"

/** The scope an access token needs for a request of the admin's API; `undefined` for one that takes a session alone. */
export function tokenScope(event: HamurEvent, { admin }: AdminDeps): string | undefined {
  const path = appPathOf(admin.baseURL, new URL(event.request.url).pathname)
  const start = `${admin.path}/api/`
  if (!path.startsWith(start)) return undefined
  const asked = path.slice(start.length)
  if (asked === "exports") return EXPORT_SCOPE
  const { method } = event.request
  return IMPORTS.some(([verb, pattern]) => verb === method && pattern.test(asked)) ? IMPORT_SCOPE : undefined
}

/** Throws the 403 of an access token without the scope the request needs, so one made for something else does none of it. */
function refuseScope(event: HamurEvent, deps: AdminDeps): void {
  const { scopes } = scopesOf(event)
  const needed = scopes && tokenScope(event, deps)
  if (scopes && (needed === undefined || !scopes.includes(needed)))
    throw createError({
      status: 403,
      message:
        needed === EXPORT_SCOPE
          ? `An access token exports a site only with the scope ${shown(EXPORT_SCOPE)}`
          : `An access token asks this of the admin only with the scope ${shown(IMPORT_SCOPE)}`,
    })
}

/** `menus` and `menus/<name>`. */
async function menus(
  event: HamurEvent,
  site: MenuWriter,
  rules: { collections: readonly string[] },
  name: string | undefined,
  body: Body,
): Promise<Response> {
  const { method } = event.request
  if (name === undefined) {
    if (method === "GET")
      return answer({ items: await shownMenus(event, site.tenant, await listMenus(site.db, site.tenant)) })
    if (method !== "POST") return answerMessage(404, "Not Found")
    if (typeof body.name !== "string" || body.name.trim() === "" || body.name.length > 191)
      throw bad(`name must be a string of 1 to 191 characters (got ${shown(body.name)})`)
    return answer(await createMenu(site, body.name, menuItems(body.items, rules)), 201)
  }
  if (method === "PATCH") {
    const version = versionOf(body)
    const kept = await keptItems(site, name, version, body.items)
    return answer(await updateMenu(site, name, { version, items: menuItems(body.items, { ...rules, kept }) }))
  }
  if (method === "DELETE") {
    await deleteMenu(site, name, { version: versionOf(body) })
    return answer({ name })
  }
  return answerMessage(404, "Not Found")
}

/**
 * `collections` and `collections/<name>`: the app's, which nothing writes, and those the site made. A write is asked before anything is
 * said of the collection, such as how many entries it holds.
 */
async function collections(
  event: HamurEvent,
  deps: AdminDeps,
  db: Database,
  tenant: string,
  { user, made }: { user: string; made: readonly SiteCollection[] },
  name: string | undefined,
  body: Body,
): Promise<Response> {
  const { method } = event.request
  if (method === "GET" && name === undefined) {
    await allow(event, tenant, "Cms::read")
    return answer({
      items: [
        ...deps.admin.collections.map((collection) => ({
          read: "everyone" as const,
          ...collection,
          singleton: false,
          app: true,
          version: null,
        })),
        ...made.map((collection) => ({ ...collection, app: false })),
      ] satisfies ListedCollection[],
    })
  }
  if (!(name === undefined ? ["POST"] : ["PATCH", "DELETE"]).includes(method)) return answerMessage(404, "Not Found")
  await allow(event, tenant, "Cms::collections")
  const writer = { db, tenant, user, app: deps.appCollections }
  const types = fieldTypes(deps.admin)
  const inputOf = (given: Body, own: string, current?: SiteCollection) => {
    const input = collectionInput(given, own, current, types)
    if (deps.admin.separate && body.read !== undefined && input.read !== "everyone")
      throw createError({ status: 422, message: STATIC_READ })
    return input
  }
  if (name === undefined) return answer(await createCollection(writer, body.name, inputOf(body, "name")), 201)
  if (deps.appCollections.includes(name))
    return answerMessage(403, `${name} is a collection of the app; content.config.ts defines it`)
  const current = made.find((collection) => collection.name === name)
  if (!current) return answerMessage(404, `no collection ${shown(name)} on this site`)
  const version = versionOf(body)
  if (method === "DELETE") return answer(await deleteCollection(writer, name, version))
  const { name: sent = name, ...change } = body
  if (sent !== name)
    throw bad(`the name of the collection ${shown(name)} never changes; it cannot become ${shown(sent)}`)
  return answer(await updateCollection(writer, current, version, inputOf(change, "version", current)))
}

/** `redirects`. */
async function redirects(event: HamurEvent, site: RedirectSite, body: Body): Promise<Response> {
  const { method } = event.request
  if (method === "GET") {
    const cursor = new URL(event.request.url).searchParams.get("cursor")
    return answer(
      await listRedirects(site, (entries) => allowsEach(event, site.tenant, "Cms::readDrafts", entries), cursor ?? ""),
    )
  }
  if (method === "POST") {
    const { from, to, status } = body
    // What a token adds comes from a file nobody read, so it never takes the place of a redirect that is there.
    const keep = scopesOf(event).scopes !== undefined
    return answer(await saveRedirect(site, { from, to, status }, { keep }), 201)
  }
  if (method === "DELETE") return answer(await deleteRedirect(site, body.from))
  return answerMessage(404, "Not Found")
}

/** `PATCH settings`: the feeds, the time zone, the locale fallback, the address of the forms' mail, the comments, the theme, the extensions and the webhooks, each key sent checked whole before one write. */
async function settingsChange(
  body: Body,
  deps: AdminDeps,
  stored: StoredSettings,
  made: readonly SiteCollection[],
): Promise<SettingsChange> {
  const { feeds, timeZone, localeFallback, formsTo, comments, theme, extensions, webhooks } = body
  const pages = [...deps.admin.collections, ...made].filter(({ type }) => type === "page").map(({ name }) => name)
  const commented = [...deps.appCollections, ...made.filter(({ schema }) => !isForm(schema)).map(({ name }) => name)]
  return {
    ...(comments === undefined ? {} : { comments: checkComments(comments, commented) }),
    ...(localeFallback === undefined ? {} : { localeFallback: checkLocaleFallback(localeFallback) }),
    ...(timeZone === undefined ? {} : { timeZone: checkTimeZone(timeZone) }),
    ...(formsTo === undefined ? {} : { formsTo: checkFormsTo(formsTo) }),
    ...(theme === undefined ? {} : { theme: checkTheme(deps.admin, theme) }),
    ...(extensions === undefined ? {} : { extensions: checkExtensions(deps.admin, extensions) }),
    ...(feeds === undefined &&
    [webhooks, timeZone, localeFallback, formsTo, comments, theme, extensions].some((value) => value !== undefined)
      ? {}
      : { feeds: checkFeeds(feeds, pages, deps.admin.path, deps.answered) }),
    ...(webhooks === undefined ? {} : { webhooks: await checkWebhooks(webhooks, webhooksOf(stored.settings)) }),
  }
}

/** `invites` and `invites/<id>`. */
async function invites(
  event: HamurEvent,
  deps: AdminDeps,
  tenant: string,
  user: string,
  id: string | undefined,
  body: Body,
): Promise<Response> {
  const { method } = event.request
  if (id !== undefined) {
    if (method !== "DELETE") return answerMessage(404, "Not Found")
    const db = deps.db()
    const invite = await standingInvite(db, tenant, id)
    await allow(event, tenant, "Cms::users", invite ? { role: invite.role } : {})
    if (!invite || !(await cancelInvite(db, tenant, user, invite))) return answerMessage(404, GONE_INVITE)
    return answer({ id })
  }
  if (method === "GET") {
    await allow(event, tenant, "Cms::users")
    return answer({ items: await listInvites(event, deps) })
  }
  if (method !== "POST") return answerMessage(404, "Not Found")
  const invite = inviteOf(body)
  await allow(event, tenant, "Cms::users", { role: invite.role })
  return answer(await sendInvite(event, deps, user, invite), 201)
}

/** `trash`: the entries in the trash of every collection of the site. */
async function trash(event: HamurEvent, db: Database, tenant: string, collections: readonly string[]) {
  return answer(
    await listTrash(db, tenant, collections, cursorOf(event), await draftsReader(event, tenant), async (entries) => {
      const [restore, remove] = await Promise.all(
        (["Cms::restore", "Cms::delete"] as const).map((action) => allowsEach(event, tenant, action, entries)),
      )
      return entries.map((_, index) => ({ restore: restore![index]!, delete: remove![index]! }))
    }),
  )
}

const cursorOf = (event: HamurEvent) => new URL(event.request.url).searchParams.get("cursor") ?? ""

/** `members` and `members/<id>`. */
async function members(
  event: HamurEvent,
  deps: AdminDeps,
  tenant: string,
  user: string,
  id: string | undefined,
  body: Body,
): Promise<Response> {
  const { method } = event.request
  if (id === undefined) {
    if (method !== "GET") return answerMessage(404, "Not Found")
    await allow(event, tenant, "Cms::users")
    return answer(await listMembers(event, deps, cursorOf(event)))
  }
  if (method === "PATCH") return answer(await changeMember(event, deps, user, id, roleOf(body.role)))
  if (method === "DELETE") return answer(await removeMember(event, deps, user, id))
  return answerMessage(404, "Not Found")
}

/** `sites` and `sites/<id>/handoff` of the base host, for any signed-in user: they tell of the user's own sites alone. */
async function sites(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  [id, action]: readonly [id: string | undefined, action: string | undefined],
): Promise<Response> {
  const { method } = event.request
  if (id === undefined && method === "GET") {
    const deleted = await deletedSites(deps, user)
    return answer({ items: await listSites(event, deps, user), ...(deleted.length ? { deleted } : {}) })
  }
  if (id === undefined || action !== "handoff" || method !== "POST") return answerMessage(404, "Not Found")
  await bodyOf(event)
  return answer(await openSite(event, deps, user, id))
}

/** `platform` and `platform/<id>` of the base host, for the platform role, a member of the base site or not. */
async function platform(event: HamurEvent, deps: AdminDeps, user: string, id: string | undefined): Promise<Response> {
  const { method } = event.request
  const body = method === "PATCH" || method === "DELETE" ? await bodyOf(event) : {}
  await requirePlatform(deps, user)
  if (method === "GET" && id === undefined) return answer(await listTenants(deps, cursorOf(event)))
  if (method === "PATCH" && id !== undefined) return answer(await changeTenant(event, deps, user, id, body))
  if (method === "DELETE" && id !== undefined) return answer(await deleteTenant(event, deps, user, id, body))
  return answerMessage(404, "Not Found")
}

/** Throws the 403 of a member who may not see elsewhere in the admin all that an export holds. */
async function allowExport(event: HamurEvent, db: Database, tenant: string): Promise<void> {
  await allow(event, tenant, "Cms::settings")
  const refuse = (action: CmsAction, what: string) =>
    createError({ status: 403, message: `An export holds all of the site, and you may not do ${action} on ${what}` })
  const actions = ["Cms::read", ...SITE_ACTIONS] as const
  const allowed = await Promise.all(actions.map((action) => allows(event, tenant, action)))
  const missing = actions.find((_, index) => !allowed[index])
  if (missing) throw refuse(missing, "it")
  if (await hidesDrafts(event, db, tenant)) throw refuse("Cms::readDrafts", "each of its entries")
}

/** `exports`: the archives of the site, for a member who may see all they hold and change its settings. */
async function exportsOfSite(event: HamurEvent, deps: AdminDeps, tenant: string): Promise<Response> {
  const { method } = event.request
  if (!deps.exports || (method !== "GET" && method !== "POST")) return answerMessage(404, "Not Found")
  await allowExport(event, deps.db(), tenant)
  return method === "GET" ? answer(await listExports(event, deps)) : answer(await makeExport(event, deps), 202)
}

/** What `GET domains` answers; `noResolver` says why no domain can be added. */
export interface ListedDomains {
  items: AdminDomain[]
  noResolver?: string
}

/** `domains`, `domains/<host>` and `domains/<host>/check`. */
async function domains(
  event: HamurEvent,
  deps: AdminDeps,
  tenant: string,
  user: string,
  [host, action]: readonly [host: string | undefined, action: string | undefined],
  body: Body,
): Promise<Response> {
  const { method } = event.request
  await allow(event, tenant, "Cms::settings")
  if (!hasDomains(event, deps)) return answerMessage(404, "Not Found")
  const db = deps.db()
  const tenancy = deps.tenancy!
  if (host === undefined) {
    if (method === "GET")
      return answer({
        items: await listDomains(db, tenancy, tenant),
        ...(tenancy.dnsResolver === undefined ? { noResolver: NO_RESOLVER } : {}),
      } satisfies ListedDomains)
    if (method === "POST") return answer(await addDomain(event, deps, tenant, user, body.host), 201)
    return answerMessage(404, "Not Found")
  }
  if (action === "check" && method === "POST") return answer(await checkDomain(event, deps, tenant, user, host))
  if (action !== undefined) return answerMessage(404, "Not Found")
  if (method === "PATCH") {
    if (body.primary !== true) throw bad(`primary must be true (got ${shown(body.primary)})`)
    return answer(await makePrimary(event, db, tenancy, tenant, user, host))
  }
  if (method === "DELETE") return answer(await removeDomain(event, db, tenancy, tenant, user, host))
  return answerMessage(404, "Not Found")
}

/**
 * `allow` of a change of an entry, and the version the write is guarded by. A version the entry did not have before the check is
 * the 409, so what the write changes is what the check read: a write in between moves the version, and no version comes back. The check
 * reads the entry after that version, never as an earlier check of the request kept it.
 */
async function allowChange(
  event: HamurEvent,
  { db, tenant }: Writer,
  action: CmsAction,
  entry: { collection: string; id: string },
  body: Body,
): Promise<number> {
  const before = await entryVersion(db, tenant, entry.collection, entry.id)
  clearMemo(event)
  await allow(event, tenant, action, entry)
  const version = versionOf(body)
  if (version > before) throw changed(version, before)
  return version
}

/**
 * `allowChange` of a save. One of a scheduled entry changes what visitors will read without another look, so it asks `Cms::schedule`
 * too: what an editor approved is what is published.
 */
async function allowSave(
  event: HamurEvent,
  writer: Writer,
  entry: { collection: string; id: string },
  body: Body,
): Promise<number> {
  const version = await allowChange(event, writer, "Cms::update", entry, body)
  const state = await entryState(writer.db, writer.tenant, entry.collection, entry.id)
  if (state?.status === "scheduled") await allow(event, writer.tenant, "Cms::schedule", entry)
  return version
}

/** A collection of the request's site a member changes the entries of. */
export interface OpenCollection {
  event: HamurEvent
  deps: AdminDeps
  edited: Edited
  writer: Writer
}

/** The collection `name` as `user`, a member of the request's site, writes it; throws the refusal of `Cms::read`, then the 404 of a name the site does not have. */
export async function openCollection(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  name: string,
  made?: readonly SiteCollection[],
): Promise<OpenCollection> {
  const [db, tenant, { mixed }] = [deps.db(), deps.tenant(event), deps]
  await allow(event, tenant, "Cms::read")
  const edited = editedOf(deps, made ?? (await listCollections(db, tenant, deps.appCollections)), name)
  if (!edited) throw createError({ status: 404, message: `no collection ${JSON.stringify(name)} on this site` })
  if (edited.made && isForm(edited.form))
    throw createError({ status: 409, message: `${name} is a form; its messages are no entries` })
  const writer: Writer = {
    db,
    tenant,
    user,
    now: new Date(),
    app: deps.appCollections,
    ...(deps.blocks ? { blocks: deps.blocks } : {}),
    form: () => edited.form,
    ...(deps.announce ? { announce: deps.announce } : {}),
    ...(deps.limits ? { limits: deps.limits } : {}),
    ...(deps.locales ? { locales: deps.locales } : {}),
    pageIn: async (path, locale) => (await pagesFor(event, deps.locales, deps.admin.baseURL).at(path, locale))?.path,
    ...(mixed
      ? {
          mixed: {
            maxRows: mixed.maxRows,
            files: async (collection) => (mixed.collections.includes(collection) ? mixed.files(collection) : undefined),
          },
        }
      : {}),
  }
  return { event, deps, edited, writer }
}

/** The answer of a write once what this process keeps of the collection is expired; a tag that cannot be is left to the announce. */
async function written<T>({ tenant }: Writer, collection: string, write: Promise<T>): Promise<T> {
  const result = await write
  try {
    await revalidateTag(collectionTag(tenant, collection), { mode: "expire" })
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(error, `cms: ${collection} of ${tenant} was written but not revalidated; its announce tries again`)
  }
  return result
}

/**
 * The changes of an entry, the same for the admin, the write API and `cmsEntry`: each asks its action, checks the `body` sent against the
 * version and the schema, writes one batch and answers it, or throws the refusal. What this process reads after it sees the write.
 */
export const entryChanges = {
  async create({ event, deps, edited, writer }: OpenCollection, body: Body) {
    const collection = edited.name
    await allow(event, writer.tenant, "Cms::create", { collection })
    const entry = await newEntry(body, writer, collection)
    if (entry.translationOf !== undefined && writer.locales) {
      const { db, tenant } = writer
      const source = { collection, id: entry.translationOf }
      if (!(await readEntry(db, tenant, collection, source.id, await filesOf(deps, collection))))
        throw createError({ status: 404, message: noEntryText(collection, source.id) })
      await allow(event, tenant, "Cms::readDrafts", source)
    }
    await refuseData(edited, entry.id, entry.data)
    return written(writer, collection, createEntry(writer, collection, entry))
  },
  async update({ event, deps, edited, writer }: OpenCollection, id: string, body: Body, typing?: SentTyping) {
    const collection = edited.name
    await allowSave(event, writer, { collection, id }, body)
    const edit = { ...entryEdit(body), ...(typing ? { typing } : {}) }
    const read = async () => readEntry(writer.db, writer.tenant, collection, id, await filesOf(deps, collection))
    await refuseHeld({ tenant: writer.tenant, collection, id }, writer.user, edit, read)
    await refuseData(edited, id, await savedData(edited, edit.data, read))
    return written(writer, collection, updateEntry(writer, collection, id, edit))
  },
  async trash({ event, edited: { name: collection }, writer }: OpenCollection, id: string, body: Body) {
    const version = await allowChange(event, writer, "Cms::trash", { collection, id }, body)
    return written(writer, collection, trashEntry(writer, collection, id, { version }))
  },
  async restore({ event, edited: { name: collection }, writer }: OpenCollection, id: string, body: Body) {
    const version = await allowChange(event, writer, "Cms::restore", { collection, id }, body)
    return written(writer, collection, restoreEntry(writer, collection, id, { version }))
  },
  /** A save of the content a revision of the entry holds. */
  async restoreRevision({ event, deps, edited, writer }: OpenCollection, id: string, body: Body) {
    const entry = { tenant: writer.tenant, collection: edited.name, id }
    const version = await allowSave(event, writer, { collection: edited.name, id }, body)
    const files = await filesOf(deps, edited.name)
    const edit = await revisionEdit(writer.db, { ...entry, file: files?.find((file) => file.id === id) }, body.revision)
    const read = () => readEntry(writer.db, writer.tenant, edited.name, id, files)
    await refuseHeld(entry, writer.user, { ...edit, version }, read)
    await refuseData(edited, id, await savedData(edited, edit.data, read))
    return written(writer, edited.name, updateEntry(writer, edited.name, id, { ...edit, version }))
  },
  /** The edit of a file entry, so the file is read again. */
  async dropEdit({ event, edited: { name: collection }, writer }: OpenCollection, id: string, body: Body) {
    const version = await allowChange(event, writer, "Cms::trash", { collection, id }, body)
    await written(writer, collection, dropEdit(writer, collection, id, { version }))
    return { id }
  },
  /** An entry in the trash for good. */
  async purge({ event, edited: { name: collection }, writer }: OpenCollection, id: string, body: Body) {
    const version = await allowChange(event, writer, "Cms::delete", { collection, id }, body)
    await written(writer, collection, deleteEntry(writer, collection, id, { version }))
    return { id }
  },
  /** A publish or a schedule; of an entry that waits for a review it is the approval of the version it names. */
  async publish({ event, deps, edited: { name: collection }, writer }: OpenCollection, id: string, body: Body) {
    const at = dateOf(body, "at")
    const now = writer.now!
    const asked = at && at > now ? "Cms::schedule" : "Cms::publish"
    const version = await allowChange(event, writer, asked, { collection, id }, body)
    const until = dateOf(body, "until")
    if (until) refuseEnd(until, at ?? now, now)
    const approves = (await entryState(writer.db, writer.tenant, collection, id))?.review === "requested"
    const result = await written(
      writer,
      collection,
      publishEntry(writer, collection, id, {
        version,
        approves,
        ...(at ? { at } : {}),
        ...(until === undefined ? {} : { until }),
      }),
    )
    if (approves)
      await tellReview(
        event,
        deps,
        writer.user!,
        { tenant: writer.tenant, collection, id },
        { kind: "approved", version: result.version, publishAt: result.status === "scheduled" ? at! : undefined },
      )
    return result
  },
  /** New dates of a scheduled or published entry. */
  async schedule({ event, edited: { name: collection }, writer }: OpenCollection, id: string, body: Body) {
    const version = await allowChange(event, writer, "Cms::schedule", { collection, id }, body)
    const at = dateOf(body, "at")
    const until = dateOf(body, "until")
    if (!at && until === undefined) throw bad("at or until must be sent: the date to move")
    const may = (action: CmsAction) => allows(event, writer.tenant, action, { collection, id })
    const [publish, unpublish] =
      until === undefined ? [true, true] : await Promise.all([may("Cms::publish"), may("Cms::unpublish")])
    // the write is judged at its own time, not at that of the request: an end may have passed since
    const { now: _opened, ...current } = writer
    return written(
      writer,
      collection,
      rescheduleEntry(current, collection, id, {
        version,
        may: { publish, unpublish },
        ...(at ? { at } : {}),
        ...(until === undefined ? {} : { until }),
      }),
    )
  },
  /** A draft that waits for an editor, or one an editor sends back. */
  async review({ event, deps, edited: { name: collection }, writer }: OpenCollection, id: string, body: Body) {
    const asked = reviewOf(body)
    const action = asked.review === "requested" ? "Cms::update" : "Cms::publish"
    const version = await allowChange(event, writer, action, { collection, id }, body)
    const result = await reviewEntry(writer, collection, id, { version, ...asked })
    await tellReview(
      event,
      deps,
      writer.user!,
      { tenant: writer.tenant, collection, id },
      {
        kind: asked.review,
        version: result.version,
        ...(asked.review === "changes" ? { note: asked.note } : {}),
      },
    )
    return result
  },
  async unpublish({ event, edited: { name: collection }, writer }: OpenCollection, id: string, body: Body) {
    const version = await allowChange(event, writer, "Cms::unpublish", { collection, id }, body)
    return written(writer, collection, unpublishEntry(writer, collection, id, { version }))
  },
}

/** The `POST` actions on an entry the admin and the write API share. */
export const ENTRY_ACTIONS = ["publish", "unpublish", "schedule", "review", "restore"] as const

export type EntryAction = (typeof ENTRY_ACTIONS)[number]

/** The answer of a refusal thrown, with the issues of `data` a schema refuses; any other error is thrown on. */
export function answerRefusal(error: unknown): Response {
  if (!isHamurError(error)) throw error
  const { issues } = (error.data ?? {}) as { issues?: unknown }
  return answer({ message: error.message, ...(issues === undefined ? {} : { issues }) }, error.status)
}

async function route(event: HamurEvent, given: AdminDeps): Promise<Response> {
  const { method } = event.request
  const isRead = method === "GET" || method === "HEAD"
  const [first, collection, id, action, ...more] = segmentsOf(event, given)
  if (isRead && first === "exports" && collection !== undefined && id !== undefined && action === undefined)
    return answerExport(event, given, collection, id)
  const tenant = given.tenant(event)
  const access = await adminAccess(given.db(), tenant, await given.user(event))
  if (access.state === "signed-out") return answerMessage(401, "Unauthorized")
  if (!isRead) await refuseSuspended(event, given)
  const deps = isRead ? given : writeDeps(event, given)
  const db = deps.db()
  const common: AdminDeps = { ...deps, db: () => sharedOf(deps.db()) }
  if (method === "POST" && first === "invites" && collection === "accept" && id === undefined) {
    const { token } = await bodyOf(event)
    return answer(await acceptInvite(event, common, typeof token === "string" ? token : "", access.user))
  }
  if (method === "POST" && first === "signup" && collection === undefined && offersSignup(event, deps)) {
    const { made, site } = await signUp(event, deps, access.user, await bodyOf(event))
    return answer(site, made ? 201 : 200)
  }
  if (method === "POST" && first === "setup" && collection === undefined)
    return answer(await setUp(event, deps, access.user), 201)
  if (first === "sites" && action === undefined && onBaseHost(event, deps))
    return sites(event, deps, access.user, [collection, id])
  if (first === "platform" && id === undefined && onBaseHost(event, deps))
    return platform(event, deps, access.user, collection)
  if (access.state === "outsider") return answerMessage(403, NOT_A_MEMBER)
  refuseScope(event, given)
  const body: Body = isRead ? {} : await bodyOf(event)
  const announce = deps.announce ? { announce: deps.announce } : {}
  const made = await listCollections(db, tenant, deps.appCollections)
  const held = [...deps.admin.collections, ...made]
  const names = held.map(({ name }) => name)
  if (first === "dashboard" && collection === undefined && method === "GET")
    return answer(
      await dashboard(db, tenant, names, await draftsReader(event, tenant), await deps.searchIndex?.(tenant)),
    )
  if (first === "trash" && collection === undefined && method === "GET") return trash(event, db, tenant, names)
  if (first === "audit" && collection === undefined && method === "GET") {
    await Promise.all([allow(event, tenant, "Cms::settings"), allow(event, tenant, "Cms::users")])
    return answer(await listAudit(event, deps, access.user, auditQuery(new URL(event.request.url).searchParams)))
  }
  if (first === "preview" && collection === undefined) return livePreview(event, deps, db, tenant, body)
  if (first === "preview" && collection === "fields" && id === undefined)
    return previewedFields(event, deps, db, tenant, body)
  if (first === "markdown" && collection === undefined) return markdownNodes(event, deps, access.user, made, body)
  if (first === "menus" && id === undefined) {
    await allow(event, tenant, "Cms::menus")
    return menus(event, { db, tenant, user: access.user, ...announce }, { collections: names }, collection, body)
  }
  if (first === "redirects" && collection === undefined) {
    await allow(event, tenant, "Cms::redirects")
    const { mixed: files, outputAt } = deps
    const site: RedirectSite = {
      db,
      tenant,
      user: access.user,
      ...(files ? { files } : {}),
      pages: pagesFor(event, deps.locales, deps.admin.baseURL),
      ...(outputAt ? { outputAt: (path) => outputAt(event, path) } : {}),
    }
    return redirects(event, site, body)
  }
  if (first === "invites" && id === undefined) return invites(event, common, tenant, access.user, collection, body)
  if (first === "members" && id === undefined) return members(event, common, tenant, access.user, collection, body)
  if (first === "exports" && collection === undefined) return exportsOfSite(event, deps, tenant)
  if (first === "domains" && action === undefined)
    return domains(event, common, tenant, access.user, [collection, id], body)
  if (first === "collections" && id === undefined)
    return collections(event, deps, db, tenant, { user: access.user, made }, collection, body)
  if (first === "forms" && collection !== undefined && action === undefined)
    return submissions(event, { db, tenant, user: access.user }, made, [collection, id], body)
  if (first === "comments" && id === undefined)
    return comments(event, { db, tenant, user: access.user }, collection, body)
  if (first === "media")
    return media(event, deps, { db, tenant, user: access.user }, [collection, id, action, ...more], body)
  if (first === "settings" && collection === undefined) {
    if (method !== "GET" && method !== "PATCH") return answerMessage(404, "Not Found")
    await allow(event, tenant, method === "GET" ? "Cms::read" : "Cms::settings")
    // A webhook sends what the site publishes elsewhere, `formsTo` what its visitors write, and `comments` lets them write, which is more than the scope of an import says.
    const isToken = scopesOf(event).scopes !== undefined
    const refused = isToken && (["webhooks", "formsTo", "comments"] as const).find((key) => body[key] !== undefined)
    if (refused)
      throw createError({
        status: 403,
        message: `An access token does not change ${refused}; a member does in the admin`,
      })
    const mayChange = !isToken && (await allows(event, tenant, "Cms::settings"))
    const read = {
      formsTo: mayChange,
      webhooks: deps.webhooks === true && mayChange,
      locales: deps.locales !== undefined,
      admin: deps.admin,
    }
    if (method === "GET") {
      const stored = await storedSettings(db, tenant)
      const usage = (await shownUsage(db, [{ id: tenant, plan: stored.plan }], deps.limits)).get(tenant)!
      return answer({ ...shownSettings(stored, read), ...(Object.keys(usage).length ? { usage } : {}) })
    }
    const other = Object.keys(body).find(
      (key) =>
        ![
          "version",
          "feeds",
          "timeZone",
          "localeFallback",
          "formsTo",
          "comments",
          "theme",
          "extensions",
          "webhooks",
        ].includes(key),
    )
    if (other !== undefined) throw bad(`settings has no key ${shown(other)} this API saves`)
    const version = versionOf(body, "settings")
    if (body.webhooks !== undefined && !deps.webhooks) throw createError({ status: 409, message: WEBHOOKS_NEED })
    if (typeof body.formsTo === "string" && !deps.mail) throw createError({ status: 409, message: FORMS_MAIL_NEEDS })
    if (body.localeFallback !== undefined && !deps.locales)
      throw createError({ status: 409, message: TRANSLATIONS_NEED })
    const stored = await storedSettings(db, tenant)
    if (stored.version !== version) throw settingsChanged(version, stored.version)
    const change = await settingsChange(body, deps, stored, made)
    if (change.formsTo) await refuseFormsTo(event, deps, change.formsTo)
    const saved = await saveSettings(db, tenant, access.user, change, stored)
    if (change.feeds) deps.feedsSaved?.(tenant)
    if (deps.rebuild && change.theme !== undefined && change.theme !== (stored.settings.theme ?? "")) {
      await deps.rebuild.ask()
      event.waitUntil(deps.rebuild.post())
    }
    return answer(shownSettings(saved, read))
  }
  if (first !== "c" || collection === undefined || more.length) return answerMessage(404, "Not Found")
  const open = await openCollection(event, deps, access.user, collection, made)
  if (id === undefined) {
    if (method === "GET") {
      const query = listQuery(new URL(event.request.url).searchParams)
      const read = await readableDrafts(event, tenant, [collection])
      const files = await filesOf(deps, collection)
      return answer(
        files
          ? await listMixedEntries(db, tenant, collection, query, files, read, (ids) =>
              allowsEach(
                event,
                tenant,
                "Cms::readDrafts",
                ids.map((id) => ({ collection, id })),
              ),
            )
          : await listEntries(db, tenant, collection, query, read),
      )
    }
    if (method === "POST") return answer(await entryChanges.create(open, body), 201)
    return answerMessage(404, "Not Found")
  }
  if (action === undefined) {
    if (method === "GET") {
      const entry = await readableEntry(event, deps, db, tenant, collection, id)
      if (!entry) return noEntry(collection, id)
      const reviewed = { tenant, collection, id }
      const isOne = made.some(({ name, singleton }) => name === collection && singleton)
      const [page, review, publish, schedule, translations] = await Promise.all([
        pageOf(event, deps, entry.entry),
        readReview(deps, reviewed),
        allows(event, tenant, "Cms::publish", { collection, id }),
        allows(event, tenant, "Cms::schedule", { collection, id }),
        entry.trashed || isOne ? undefined : translationsOf(event, deps, { tenant, collection, id }),
      ])
      return answer({
        ...entry,
        page: page ? `${originOf(page)}${page.pathname}` : null,
        review,
        may: { publish, schedule },
        ...(translations ? { translations } : {}),
      } satisfies AdminEntry)
    }
    if (method === "PATCH") return answer(await entryChanges.update(open, id, body, typingOf(body)))
    if (method === "DELETE") return answer(await entryChanges.trash(open, id, body))
    return answerMessage(404, "Not Found")
  }
  if (method === "POST" && action === "preview") return sharePreview(event, deps, db, tenant, collection, id, body)
  if (method === "POST" && action === "presence") return entryPresence(event, open, access.user, id, body)
  if (method === "POST" && action === "document") return entryDocument(event, open, access.user, id, body)
  if (method === "POST" && action === "typing") return entryTyping(event, open, access.user, id, body)
  if (method === "GET" && (action === "revisions" || action === "differences")) {
    const entry = await readableEntry(event, deps, db, tenant, collection, id)
    if (!entry) return noEntry(collection, id)
    const file = (await filesOf(deps, collection))?.find((one) => one.id === id)
    const revised = { tenant, collection, id, file }
    return answer(
      action === "revisions"
        ? await entryRevisions(deps, revised, cursorOf(event))
        : await entryDifferences(deps, revised, entry, open.edited.form, new URL(event.request.url).searchParams),
    )
  }
  if (method === "POST" && action === "revisions") return answer(await entryChanges.restoreRevision(open, id, body))
  if (method === "DELETE" && action === "edit") return answer(await entryChanges.dropEdit(open, id, body))
  if (method === "POST" && action === "delete") return answer(await entryChanges.purge(open, id, body))
  if (method !== "POST" || !ENTRY_ACTIONS.includes(action as EntryAction)) return answerMessage(404, "Not Found")
  return answer(await entryChanges[action as EntryAction](open, id, body))
}

/**
 * `<admin.path>/api/**`: the dashboard, the lists, the entry writes, the revisions, the trash, the audit log, the collections, the menus, the media library, the redirects, the members, the invites,
 * the domains, the exports and the settings, for a member of the request's tenant whom the policies `allow` the route's action; and on the base host
 * alone the user's own sites and the signup, for any signed-in user, and the sites of the platform, for the platform role. The setup of a base
 * site without a row is open to whom `setupFor` lets in. A signed link
 * of an export needs no session. Every write passes `refuseWrite` first and is one write batch, whose 409 answers as it is thrown; a
 * suspended site takes none.
 */
export async function answerAdminApi(event: HamurEvent, deps: AdminDeps): Promise<Response> {
  const refusal = refuseWrite(event)
  if (refusal) return refusal
  try {
    return await route(event, deps)
  } catch (error) {
    return answerRefusal(error)
  }
}
