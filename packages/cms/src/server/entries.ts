/// <reference path="../env.d.ts" />
import {
  cacheTag,
  createError,
  defineCachedFunction,
  useDraftMode,
  useEvent,
  useSiteConfig,
  type HamurEvent,
  type SqlFragment,
} from "hamur/server"
import { createSqlFragment, declaresAction, isCacheFork, isPrerender, sqlFragment } from "hamur/server/internal"
import {
  appGrant,
  QueryError,
  rowPage,
  toSql,
  type DbStore,
  type QueriedCollection,
  type ReadGrant,
  type SqlTable,
} from "@hamur/content/db"
import type { ContentEntry } from "@hamur/content"
import type { CollectionQuery, QueryClause } from "@hamur/content/query"
import type { ParseMarkdownOptions } from "hamur/markdown"
import type { Database } from "@hamur/db"
import { ownFields } from "../body.ts"
import { collectionTag, entryTag, settingsTag } from "./cache-tags.ts"
import { sqlLimits } from "./d1.ts"
import { readableDrafts } from "./drafts.ts"
import { withForms } from "./entry-forms.ts"
import { withMedia, type EntryMedia } from "./entry-media.ts"
import { liveTerms } from "./live.ts"
import { localeOf, spellingsOf } from "./locales.ts"
import { mergeRows, type MixedRow } from "./mixed.ts"
import { previewOf } from "./preview.ts"
import { createCollectionReader } from "./collections.ts"
import { createBlockCheck, type AppBlocks } from "./props.ts"
import { statement } from "./publish.ts"
import { sharedOf } from "./shared.ts"
import { settingsOf } from "./tenants.ts"

/** The columns of `cms_entries` a query reads as entry fields; every other field is read from `data`. */
export const COLUMNS = { id: "id", collection: "collection", path: "path", locale: "locale", body: "body" } as const

/** Columns of publishing and of the row itself, never fields of an entry: the request's gates read them. */
const INTERNAL = new Set([
  "status",
  "published_at",
  "unpublish_at",
  "hidden",
  "version",
  "write_id",
  "tenant_id",
  "trashed_at",
  "announced_version",
  "review",
  "translation_of",
  "content_at",
])

/** What a query of a db collection reads from its request. */
export interface EntryRequest {
  tenant: string
  /** The draft rows too: all of them, or those the condition holds for, the other rows as a visitor reads them. */
  drafts: boolean | SqlFragment
  /** The entry a preview link opens: its latest row whatever its status, the other entries as a visitor reads them. */
  preview?: { collection: string; id: string }
  now: Date
  /** The request the answer is for: tagged when it fills a cache. */
  event?: HamurEvent
  /** The query of `event` runs in a prerender, whose file would never show a publish: it is refused. */
  prerender?: boolean
}

/** Checks the blocks of the rows of a collection as they are read. */
export type EntryCheck = <T extends { id: string; body?: unknown }>(
  tenant: string,
  collection: string,
  rows: readonly T[],
) => Promise<T[]>

/** The ids one lookup of versions names: D1 binds at most 100 values. Of more entries it reads the versions of the whole collection. */
const NAMED_MAX = 50

/** The versions of the entries `ids`, as one statement however many they are. */
const versionsOf = (tenant: string, collection: string, ids: readonly string[]) =>
  createSqlFragment((dialect, first) => {
    const values: string[] = []
    const bound = (value: string) => {
      values.push(value)
      const index = first + values.length - 1
      return dialect === "postgres" ? `$${index}` : dialect === "sqlite" ? `?${index}` : "?"
    }
    const terms = [`tenant_id = ${bound(tenant)}`, `collection = ${bound(collection)}`]
    if (ids.length <= NAMED_MAX) terms.push(`id IN (${ids.map(bound).join(", ")})`)
    return { text: `SELECT id, version FROM cms_entries WHERE ${terms.join(" AND ")}`, values }
  })

/**
 * The check every answer made from rows reads them through: pages, the search index, the raw Markdown, `/llms.txt` and feeds. A block its
 * `propsSchema` refuses, and a prop it does not declare, gives none of them anything; one check for all of them logs it once.
 */
export function createEntryCheck(database: (tenant: string) => Database, blocks: AppBlocks): EntryCheck {
  const checkBlocks = createBlockCheck(blocks)
  return (tenant, collection, rows) =>
    checkBlocks(tenant, collection, rows, async (ids) => {
      const found = await database(tenant).sql<{
        id: string
        version: number | string
      }>`${versionsOf(tenant, collection, ids)}`
      return new Map(found.map(({ id, version }) => [String(id), Number(version)]))
    })
}

export interface EntryStoreOptions {
  database(tenant: string): Database
  /** The tenant, the drafts and the clock of a query of `collection`; default the request's, `useEvent()` when the query names none. */
  request?(event: HamurEvent | undefined, collection: string): Promise<EntryRequest>
  /** The most values one statement binds: `100` on a `d1` connection, none on the others. */
  maxValues?: number
  /** Every collection of `content.config.ts`, by name: a collection a site made in the admin never takes the name of one. */
  app?: Readonly<Record<string, Pick<QueriedCollection, "type">>>
  /** The `markdown` options and `site.url` of the app, which the fields made from a row's body follow as a file's do. */
  markdown?: ParseMarkdownOptions
  /** The check the rows are read through, `createEntryCheck`; none by default. */
  check?: EntryCheck
  /** `blocksFingerprint` of the build: the checked rows of a mixed collection are stored for the blocks they were checked with. */
  blocksFingerprint?: string
  /** How a query of a request reads the files its entries name; left out, the entries are as they are stored. */
  media?(event: HamurEvent | undefined): EntryMedia
  /** `app.baseURL` of a build that answers the posts of forms: the blocks `CmsForm` of an entry get their fields. */
  forms?: { baseURL: string }
  /** `i18n.defaultLocale` of an app with `@hamur/i18n`, the locale of an entry without one and the one `settings.localeFallback` reads. */
  defaultLocale?: string
}

/** The locale a query names: `fallback` is the default one while the site reads it in place of a translation that is missing. */
interface AskedLocale {
  locale: string
  defaultLocale: string | undefined
  fallback: string | undefined
}

/** The condition on `cms_entries` of `AskedLocale`: a translation counts as missing while the request does not read it. */
const inLocale = (grant: ReadGrant, asked: EntryRequest, { locale, defaultLocale, fallback }: AskedLocale) =>
  statement((bind, _dialect, splice) => {
    const among = (column: string, code: string) =>
      `${column} IN (${spellingsOf(code, defaultLocale)
        .map((value) => bind(value))
        .join(", ")})`
    const own = among("cms_entries.locale", locale)
    if (fallback === undefined) return own
    const root = "COALESCE(cms_entries.translation_of, cms_entries.id)"
    return `(${own} OR (${among("cms_entries.locale", fallback)} AND NOT EXISTS (SELECT 1 FROM cms_entries t WHERE ${splice(entryGates(grant, asked))} AND ${among("t.locale", locale)} AND (t.id = ${root} OR t.translation_of = ${root}))))`
  })

/** The merged entries of a mixed collection in `AskedLocale`; `rows` say which entry each is a translation of. */
function entriesIn(
  entries: readonly ContentEntry[],
  rows: readonly MixedRow[],
  { locale, defaultLocale, fallback }: AskedLocale,
): ContentEntry[] {
  const sources = new Map(rows.map(({ id, translationOf }) => [id, translationOf]))
  const rootOf = ({ id }: ContentEntry) => sources.get(id) ?? id
  const isIn = (entry: ContentEntry, code: string) =>
    spellingsOf(code, defaultLocale).includes((entry as unknown as { locale?: string }).locale ?? "")
  const translated = new Set(entries.filter((entry) => isIn(entry, locale)).map(rootOf))
  return entries.filter(
    (entry) =>
      isIn(entry, locale) || (fallback !== undefined && isIn(entry, fallback) && !translated.has(rootOf(entry))),
  )
}

/** An app without policies, or whose set does not declare `Cms::readDrafts`, allows no one drafts, and what a fork of a request reads is for every visitor. */
async function readsDrafts(event: HamurEvent, tenant: string, collection: string): Promise<false | SqlFragment> {
  if (isCacheFork(event) || !useDraftMode(event).enabled || !(await declaresAction("Cms::readDrafts"))) return false
  return readableDrafts(event, tenant, [collection])
}

const visitorReads = new WeakSet<HamurEvent>()

/** From now on a query of `event` reads what every visitor does, in draft mode and with a preview link too, and asks no policy. */
export const readAsVisitor = (event: HamurEvent): void => void visitorReads.add(event)

async function fromRequest(given: HamurEvent | undefined, collection: string): Promise<EntryRequest> {
  const event = given ?? useEvent()
  const { tenant } = useSiteConfig(event)
  const prerender = import.meta.prerender === true || isPrerender(event.request)
  if (visitorReads.has(event)) return { tenant, drafts: false, now: new Date(), event, prerender }
  const opened = previewOf(event)
  const preview = opened?.tenant === tenant ? { collection: opened.collection, id: opened.id } : undefined
  return {
    tenant,
    drafts: await readsDrafts(event, tenant, collection),
    now: new Date(),
    event,
    prerender,
    ...(preview ? { preview } : {}),
  }
}

const fieldsOf = (where: readonly QueryClause[] = []): string[] =>
  where.flatMap((clause) => ("where" in clause ? fieldsOf(clause.where) : [clause.field]))

/** Refuses a query that names a column of publishing as a field, in `where`, `order` or `select`. */
export function refuseInternal(name: string, query: CollectionQuery): void {
  const named = [...fieldsOf(query.where), ...(query.order ?? []).map(([field]) => field), ...(query.select ?? [])]
  const internal = named.map((field) => field.split(".")[0]!).find((head) => INTERNAL.has(head))
  if (internal !== undefined)
    throw new QueryError(
      `queryCollection(${JSON.stringify(name)}): ${JSON.stringify(internal)} is not a field of the collection`,
    )
}

/**
 * The gates of the request: the collection of its `grant`, its tenant, the published and scheduled rows read at its clock unless it reads drafts (the
 * entry of its preview link in any status), no hidden or trashed row. With `hidden` the hidden rows pass too: in a mixed
 * collection they hide file entries.
 */
export function entryGates(
  grant: ReadGrant,
  { tenant, drafts, now, preview }: EntryRequest,
  hidden = false,
): SqlFragment {
  return createSqlFragment((dialect, first) => {
    const values: ReturnType<SqlFragment[typeof sqlFragment]>["values"] = []
    const bound = (value: string | Date) => {
      values.push(value)
      const index = first + values.length - 1
      return dialect === "postgres" ? `$${index}` : dialect === "sqlite" ? `?${index}` : "?"
    }
    const column = (name: string) => (dialect === "mysql" ? `\`${name}\`` : `"${name}"`)
    const terms = [`${column("tenant_id")} = ${bound(tenant)}`]
    const opened = () => {
      const found: string[] = []
      if (preview?.collection === grant.collection) found.push(`${column("id")} = ${bound(preview.id)}`)
      if (typeof drafts === "object") {
        const allowed = drafts[sqlFragment](dialect, first + values.length)
        values.push(...allowed.values)
        found.push(allowed.text)
      }
      return found.join(" OR ")
    }
    terms.push(...liveTerms([grant], column, bound, now, { drafts: drafts === true, hidden, opened }))
    return { text: terms.join(" AND "), values }
  })
}

/** A JSON column as read back: its text on SQLite, the value itself elsewhere, a string among them. */
const json = (dialect: Database["dialect"], value: unknown): unknown =>
  dialect === "sqlite" && typeof value === "string" ? JSON.parse(value) : value

export function entryOf(dialect: Database["dialect"], collection: string, row: Record<string, unknown>): ContentEntry {
  const entry: Record<string, unknown> = {
    ...ownFields(json(dialect, row.data) as Record<string, unknown>),
    id: row.id,
    collection,
  }
  for (const field of ["path", "locale"] as const)
    if (row[field] !== null && row[field] !== undefined) entry[field] = row[field]
  if (row.body !== null && row.body !== undefined) entry.body = json(dialect, row.body)
  return entry as unknown as ContentEntry
}

/** The rows of a mixed collection the request reads, hidden ones too, in `id` order. */
async function mixedRows(db: Database, grant: ReadGrant, asked: EntryRequest): Promise<MixedRow[]> {
  const rows = await db.sql<
    Record<string, unknown>
  >`select id, path, locale, data, body, translation_of, hidden from cms_entries where ${entryGates(grant, asked, true)} order by id`
  return rows.map((row) => ({
    id: String(row.id),
    ...(typeof row.path === "string" ? { path: row.path } : {}),
    ...(typeof row.locale === "string" && row.locale !== "" ? { locale: row.locale } : {}),
    data: ownFields(json(db.dialect, row.data) as Record<string, unknown>),
    ...(row.body === null || row.body === undefined ? {} : { body: json(db.dialect, row.body) }),
    ...(typeof row.translation_of === "string" ? { translationOf: row.translation_of } : {}),
    hidden: Number(row.hidden) === 1,
  }))
}

/** `rows` read through `check`, which takes an entry with its fields beside its `body`. */
async function checkedRows(
  check: EntryCheck,
  tenant: string,
  collection: string,
  rows: readonly MixedRow[],
): Promise<MixedRow[]> {
  const entries = await check(
    tenant,
    collection,
    rows.map(({ id, data, body }) => ({ ...data, id, ...(body === undefined ? {} : { body }) })),
  )
  return rows.map((row, index) => {
    const { id: _, body, ...data } = entries[index]!
    return { ...row, data, ...(body === undefined ? {} : { body }) }
  })
}

/** `mergeRows` with the page fields, when `pages` are the options they are read with, in each entry a row changed or added; a file entry alone has them. */
function mergedEntries(
  collection: string,
  files: readonly ContentEntry[],
  rows: readonly MixedRow[],
  pages: ParseMarkdownOptions | undefined,
): ContentEntry[] {
  const merged = mergeRows(collection, files, rows)
  if (!pages) return merged
  const byId = new Map(rows.map((row) => [row.id, row]))
  const fileOf = new Map(files.map((file) => [file.id, file]))
  return merged.map((entry) => {
    const row = byId.get(entry.id)
    const file = fileOf.get(entry.id)
    return row ? rowPage(entry, pages, file && { file, row }) : entry
  })
}

/** The entries of the collection of `grant` a visitor of `tenant` reads at `now`, in `id` order, those of a page collection with the page fields `pages` gives; with `files`, those of a mixed collection, its rows merged over them. */
export async function publishedEntries(
  db: Database,
  {
    tenant,
    grant,
    now,
    check,
    pages,
  }: { tenant: string; grant: ReadGrant; now: Date; check: EntryCheck; pages?: ParseMarkdownOptions },
  files?: readonly ContentEntry[],
): Promise<ContentEntry[]> {
  const { collection } = grant
  const asked: EntryRequest = { tenant, drafts: false, now }
  if (files)
    return mergedEntries(
      collection,
      files,
      await checkedRows(check, tenant, collection, await mixedRows(db, grant, asked)),
      pages,
    )
  const rows = await db.sql<
    Record<string, unknown>
  >`select id, path, locale, data, body from cms_entries where ${entryGates(grant, asked)} order by id`
  const entries = await check(
    tenant,
    collection,
    rows.map((row) => entryOf(db.dialect, collection, row)),
  )
  return pages ? entries.map((entry) => rowPage(entry, pages)) : entries
}

const epoch = (value: unknown): number | undefined =>
  value instanceof Date ? value.getTime() : typeof value === "string" ? Date.parse(value) : undefined

/** When the next published row of the collection is published or unpublished, in ms since the epoch. */
async function nextDue(db: Database, collection: string, tenant: string, now: Date): Promise<number | undefined> {
  const rows = await db.sql<{
    published_at: unknown
    unpublish_at: unknown
  }>`select published_at, unpublish_at from cms_entries where tenant_id = ${tenant} and collection = ${collection} and status = 'published' and trashed_at is null and (published_at > ${now} or unpublish_at > ${now})`
  const times = rows
    .flatMap((row) => [epoch(row.published_at), epoch(row.unpublish_at)])
    .filter((at): at is number => at !== undefined && at > now.getTime())
  return times.length ? Math.min(...times) : undefined
}

/** The published rows of a mixed collection, and when the next of them comes due, which ends the cached read. */
interface PublishedRows {
  rows: MixedRow[]
  due?: number
}

/** A query of `event` run in a prerender, whose file would never show a publish, is refused. */
export function refusePrerender(name: string, { event, prerender }: Pick<EntryRequest, "event" | "prerender">): void {
  if (event && prerender)
    throw createError({
      status: 500,
      message: `${event.url.pathname} was prerendered and read collection ${JSON.stringify(name)}, which has store: "db"; a prerendered file never shows a publish; remove prerender from its route rule or use swr`,
    })
}

/** A lookup of one entry: `first()`, or a query pinned to one `id` or `path`. */
const isLookup = (query: CollectionQuery): boolean =>
  query.limit === 1 ||
  (query.where ?? []).some(
    (clause) => !("where" in clause) && (clause.field === "id" || clause.field === "path") && clause.operator === "=",
  )

/**
 * The store of the collections with `store: "db"`: each query is `toSql` over `cms_entries` with the request's gates, tagged
 * `cms:<tenant>:<collection>` before it runs, a singleton's `cms:<tenant>:settings` too, and `cms:<tenant>:<collection>:<id>` for the entry a lookup finds. A mixed collection's
 * published rows are read through a cached function keyed `["<tenant>","<collection>","<blocksFingerprint>"]`, tagged `cms:<tenant>:<collection>` and
 * fresh until the next of its rows is published or unpublished; the rows a request that reads drafts sees, and those read at build,
 * are read each time. The files of the media library an entry names are read last, for the entries themselves and never for stored rows, whose
 * tags do not change with a file. `collection` is the one the site of the request made in the admin.
 */
export function createEntryStore({
  database,
  request = fromRequest,
  maxValues,
  app = {},
  markdown = {},
  check = async (_tenant, _collection, rows) => [...rows],
  blocksFingerprint = "",
  media,
  forms,
  defaultLocale,
}: EntryStoreOptions): DbStore {
  const mixedOf = async (db: Database, grant: ReadGrant, asked: EntryRequest) =>
    checkedRows(check, asked.tenant, grant.collection, await mixedRows(db, grant, asked))
  const [plain, formless] = [new WeakSet<object>(), new WeakSet<object>()]
  /** After `check`, whose `propsSchema` is of a file's id, not of its URL. */
  const shown = async <T extends object>(entries: T[], tenant: string, event: HamurEvent | undefined): Promise<T[]> => {
    const read = media ? await withMedia(entries, media(event), plain) : entries
    if (!forms) return read
    return withForms(
      read,
      {
        ...forms,
        read: async () => {
          if (event && isCacheFork(event)) await cacheTag(event, settingsTag(tenant))
          return collections(tenant)
        },
      },
      formless,
    )
  }
  const collections = createCollectionReader(database, Object.keys(app))
  const appCollection = (name: string) => (Object.hasOwn(app, name) ? app[name] : undefined)
  const pagesOf = (collection: Pick<QueriedCollection, "type"> | undefined) =>
    collection?.type === "page" ? markdown : undefined
  const made = async (tenant: string, name: string) =>
    Object.hasOwn(app, name) ? undefined : (await collections(tenant)).find((collection) => collection.name === name)
  /** `locale` as the site of the request reads it, its settings asked only where another locale may stand in. */
  const asIn = async (locale: string, tenant: string, event: HamurEvent | undefined): Promise<AskedLocale> => {
    if (defaultLocale === undefined || localeOf(locale, defaultLocale) === defaultLocale)
      return { locale, defaultLocale, fallback: undefined }
    if (event && isCacheFork(event)) await cacheTag(event, settingsTag(tenant))
    const row = await sharedOf(database(tenant)).first<{
      settings: unknown
    }>`select settings from cms_tenants where id = ${tenant}`
    const isOn = settingsOf(row?.settings).localeFallback === true
    return { locale, defaultLocale, fallback: isOn ? defaultLocale : undefined }
  }
  const published = defineCachedFunction(
    async function cmsMixedRows(tenant: string, collection: string): Promise<PublishedRows> {
      const db = database(tenant)
      const now = new Date()
      const [rows, due] = await Promise.all([
        mixedOf(db, appGrant(collection), { tenant, drafts: false, now }),
        nextDue(db, collection, tenant, now),
      ])
      return due === undefined ? { rows } : { rows, due }
    },
    {
      profile: "max",
      swr: false,
      getKey: (tenant, collection) => JSON.stringify([tenant, collection, blocksFingerprint]),
      tags: (tenant, collection) => [collectionTag(tenant, collection)],
      getMaxAge: ({ value }) => (value.due === undefined ? 0 : Math.max((value.due - Date.now()) / 1000, 0.001)),
    },
  )
  return {
    async collection(name, event) {
      const found = await made(useSiteConfig(event).tenant, name)
      return found && { type: found.type, read: found.read }
    },
    previewed(event, name) {
      const opened = visitorReads.has(event) ? undefined : previewOf(event)
      return opened?.collection === name && opened.tenant === useSiteConfig(event).tenant ? opened.id : undefined
    },
    async merge(grant, files, given, locale) {
      const { collection: name } = grant
      const asked = await request(given, name)
      const { tenant, event } = asked
      refusePrerender(name, asked)
      if (event && isCacheFork(event)) await cacheTag(event, collectionTag(tenant, name))
      const rows =
        event && !asked.drafts && asked.preview?.collection !== name && grant.only === undefined
          ? (await published(tenant, name)).rows
          : await mixedOf(database(tenant), grant, asked)
      const merged = mergedEntries(name, files, rows, pagesOf(appCollection(name)))
      const read = locale === undefined ? merged : entriesIn(merged, rows, await asIn(locale, tenant, event))
      return shown(read, tenant, event)
    },
    async query(grant, query, given) {
      const { collection: name } = grant
      refuseInternal(name, query)
      const asked = await request(given, name)
      const { tenant, event } = asked
      refusePrerender(name, asked)
      const db = database(tenant)
      const own = await made(tenant, name)
      const pages = pagesOf(appCollection(name) ?? own)
      const table: SqlTable = {
        name: "cms_entries",
        dialect: db.dialect,
        columns: pages ? { ...COLUMNS, stem: "id" } : COLUMNS,
        data: "data",
        pages: pages !== undefined,
        conditions: [
          entryGates(grant, asked),
          ...(query.locale === undefined ? [] : [inLocale(grant, asked, await asIn(query.locale, tenant, event))]),
        ],
        ...sqlLimits(maxValues),
      }
      const fragment = toSql(query, table)
      const tagged = event !== undefined && isCacheFork(event)
      if (tagged) await cacheTag(event, collectionTag(tenant, name), ...(own?.singleton ? [settingsTag(tenant)] : []))
      const rows = await db.sql<Record<string, unknown>>`${fragment}`
      if (query.count) return Number(rows[0]?.count ?? 0)
      const checked = await check(
        tenant,
        name,
        rows.map((row) => entryOf(db.dialect, name, row)),
      )
      const entries = await shown(checked, tenant, event)
      if (tagged && isLookup(query) && entries.length)
        await cacheTag(event, ...entries.flatMap((entry) => entryTag(tenant, name, entry.id) ?? []))
      return pages ? entries.map((entry) => rowPage(entry, pages)) : entries
    },
  }
}
