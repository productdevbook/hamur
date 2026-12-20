import type { Database } from "@hamur/db"
import { createError, type CursorPage, type SqlFragment } from "hamur/server"
import { fromBase64Url, sqlFragment, toBase64Url } from "hamur/server/internal"
import type { ContentEntry } from "@hamur/content"
import { ownFields } from "../../body.ts"
import { D1_MAX_VALUES } from "../d1.ts"
import { formFields, mergeRows, mixedState, type MixedRow, type MixedState } from "../mixed.ts"
import { iso, readJson, statement, type Dialect, type EntryReview, type EntryStatus } from "../publish.ts"
import { contains } from "../text-match.ts"
import type { AdminReview } from "./review.ts"
import { OUTDATED, type AdminTranslation } from "./translations.ts"
import type { AdminDeps } from "./types.ts"

/** The file entries of a collection of files and rows, `undefined` for any other. */
export const filesOf = async ({ mixed }: AdminDeps, collection: string) =>
  mixed?.collections.includes(collection) ? mixed.files(collection) : undefined

/** The rows one page of a list holds. */
export const PAGE_SIZE = 50
/** The rows each list of the dashboard holds. */
export const DASHBOARD_SIZE = 10

export const STATUSES: readonly EntryStatus[] = ["draft", "scheduled", "published", "archived"]

/** A status of the list's filter: one of the entry's, or the trash. */
export type ListStatus = EntryStatus | "trash"

export interface ListQuery {
  status?: ListStatus
  author?: string
  locale?: string
  /** Matched against the entry's `title`, in any case. */
  text?: string
  /** `updated` by `updated_at`; `published` by `published_at`, or `created_at` for an entry never published. Newest first. */
  sort: "updated" | "published"
  cursor?: string
}

/** One row of a list, without the entry's data. */
export interface AdminRow {
  collection: string
  id: string
  locale: string
  path: string | null
  /** The entry's `title`, else its id. */
  title: string
  status: EntryStatus
  author: string | null
  /** 0 for a file entry no row changed. */
  version: number
  updatedAt: string | null
  publishedAt: string | null
  unpublishAt: string | null
  trashed: boolean
  review: EntryReview | null
  /** The entry it is a translation of. */
  translationOf?: string
  /** Set for a translation whose source says something new since it was last saved. */
  outdated?: true
  /** Set in a collection of files and rows. */
  state?: MixedState
}

/** An entry as the editor opens it; one of a collection of files and rows is the whole merged entry. */
export interface AdminEntry {
  entry: {
    id: string
    collection: string
    locale: string
    path: string | null
    data: Record<string, unknown>
    body: unknown
  }
  status: EntryStatus
  version: number
  publishedAt: string | null
  unpublishAt: string | null
  trashed: boolean
  /** Set in a collection of files and rows. */
  state?: MixedState
  /** The address of the entry's own page, which a preview link opens by default; `null` without a `path`. */
  page: string | null
  review: AdminReview | null
  /** What the policies let the member do with the entry beside a save; the API asks them again. */
  may: { publish: boolean; schedule: boolean }
  /** The entry in each locale; left out without `@hamur/i18n`, for an entry in the trash and for a singleton. */
  translations?: AdminTranslation[]
}

/** An entry as it is stored. */
export type StoredEntry = Omit<AdminEntry, "page" | "review" | "may" | "translations">

export interface Dashboard {
  recent: AdminRow[]
  scheduled: AdminRow[]
  review: AdminRow[]
  /** The collections whose search index the last run of `cms:search` could not store. */
  searchIndex: Array<{ collection: string; message: string }>
}

type StoredRow = {
  collection: string
  id: string
  locale: string
  path: string | null
  status: EntryStatus
  data: unknown
  author: string | null
  version: number | string
  updated_at: unknown
  published_at: unknown
  unpublish_at: unknown
  trashed_at: unknown
  review: AdminRow["review"]
  translation_of: string | null
  outdated: number | string
  created_at: unknown
}

const COLUMNS = `collection, id, locale, path, status, data, author, version, updated_at, published_at, unpublish_at, trashed_at, review, translation_of, ${OUTDATED} AS outdated, created_at`

const bad = (message: string) => createError({ status: 400, message })

/** The `title` of a row's `data`, as text, in the dialect's JSON syntax. */
function titleOf(dialect: Dialect): string {
  if (dialect === "postgres") return "data->>'title'"
  if (dialect === "mysql") return "JSON_UNQUOTE(JSON_EXTRACT(data, '$.title'))"
  return "json_extract(data, '$.title')"
}

const sortOf = (sort: ListQuery["sort"]) => (sort === "published" ? "COALESCE(published_at, created_at)" : "updated_at")

function rowOf(dialect: Dialect, row: StoredRow): AdminRow {
  const data = readJson(dialect, row.data) as Record<string, unknown> | null
  return {
    collection: row.collection,
    id: row.id,
    locale: row.locale,
    path: row.path,
    title: typeof data?.title === "string" && data.title !== "" ? data.title : row.id,
    status: row.status,
    author: row.author,
    version: Number(row.version),
    updatedAt: iso(row.updated_at)!,
    publishedAt: iso(row.published_at),
    unpublishAt: iso(row.unpublish_at),
    trashed: row.trashed_at !== null && row.trashed_at !== undefined,
    review: row.review ?? null,
    ...(row.translation_of ? { translationOf: row.translation_of } : {}),
    ...(Number(row.outdated) === 1 ? { outdated: true as const } : {}),
  }
}

export const encodeCursor = (at: string | null, id: string) =>
  toBase64Url(new TextEncoder().encode(JSON.stringify([at, id])))

export function decodeCursor(cursor: string): { at: string | null; id: string } {
  const bytes = fromBase64Url(cursor)
  try {
    const value: unknown = bytes && JSON.parse(new TextDecoder().decode(bytes))
    if (
      Array.isArray(value) &&
      value.length === 2 &&
      (value[0] === null || (typeof value[0] === "string" && !Number.isNaN(Date.parse(value[0])))) &&
      typeof value[1] === "string"
    )
      return { at: value[0] as string | null, id: value[1] }
  } catch {}
  throw bad("cursor must be a cursor this API returned")
}

/** The list's query string, or a 400 that names the parameter it refuses. */
export function listQuery(params: URLSearchParams): ListQuery {
  const query: ListQuery = { sort: "updated" }
  const status = params.get("status")
  if (status !== null && status !== "") {
    if (status !== "trash" && !STATUSES.includes(status as EntryStatus))
      throw bad(`status must be one of ${STATUSES.join(", ")} or trash (got ${JSON.stringify(status)})`)
    query.status = status as ListStatus
  }
  const sort = params.get("sort")
  if (sort !== null && sort !== "") {
    if (sort !== "updated" && sort !== "published")
      throw bad(`sort must be updated or published (got ${JSON.stringify(sort)})`)
    query.sort = sort
  }
  for (const key of ["author", "locale", "text", "cursor"] as const) {
    const value = params.get(key)
    if (value !== null && value !== "") query[key] = value
  }
  if (query.cursor !== undefined) decodeCursor(query.cursor)
  return query
}

type MixedStored = StoredRow & { hidden: number | string; readable: number | string }

const mixedRowOf = (
  dialect: Dialect,
  row: { id: string; path: string | null; locale: string; data: unknown; body?: unknown; hidden: number | string },
): MixedRow => ({
  id: row.id,
  ...(row.path === null ? {} : { path: row.path }),
  ...(row.locale ? { locale: row.locale } : {}),
  data: (readJson(dialect, row.data) as Record<string, unknown> | null) ?? {},
  ...(row.body === null || row.body === undefined ? {} : { body: readJson(dialect, row.body) }),
  hidden: Number(row.hidden) === 1,
})

/** The fields of an entry a list shows or filters by. */
function listed(entry: ContentEntry): Pick<AdminRow, "id" | "locale" | "path" | "title"> {
  const { id, locale, path, title } = entry as unknown as Record<string, unknown>
  return {
    id: String(id),
    locale: typeof locale === "string" ? locale : "",
    path: typeof path === "string" ? path : null,
    title: typeof title === "string" && title !== "" ? title : String(id),
  }
}

/**
 * One page of a collection of files and rows, merged as a query reads it: the rows in the order of `listEntries`, then the file
 * entries no row changed, by id, which have no date: the rows `readable` holds for and the files `readableFiles` answers `true` for. A
 * row it leaves out takes its file with it. The rows of one site are bounded by `cms.mixed.maxRows`.
 */
export async function listMixedEntries(
  db: Database,
  tenant: string,
  collection: string,
  query: ListQuery,
  files: readonly ContentEntry[],
  readable: SqlFragment,
  readableFiles: (ids: readonly string[]) => Promise<boolean[]>,
): Promise<CursorPage<AdminRow>> {
  const after = query.cursor === undefined ? undefined : decodeCursor(query.cursor)
  const stored = await db.sql<MixedStored>`${statement(
    (bind, _dialect, splice) =>
      `SELECT CASE WHEN ${splice(readable)} THEN 1 ELSE 0 END AS readable, ${COLUMNS}, hidden FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)}`,
  )}`
  const byId = new Map(files.map((file) => [file.id, file]))
  const text = query.text?.toLowerCase()
  const matches = (entry: ContentEntry) => {
    const { title } = entry as { title?: unknown }
    return (
      (query.locale === undefined || listed(entry).locale === query.locale) &&
      (text === undefined || (typeof title === "string" && title.toLowerCase().includes(text)))
    )
  }
  const rows = stored
    .filter((row) => {
      if (Number(row.hidden) === 1 || Number(row.readable) !== 1) return false
      const trashed = row.trashed_at !== null && row.trashed_at !== undefined
      if (trashed !== (query.status === "trash")) return false
      if (query.status !== undefined && query.status !== "trash" && row.status !== query.status) return false
      return query.author === undefined || row.author === query.author
    })
    .map((row) => {
      const file = byId.get(row.id)
      const mixed = mixedRowOf(db.dialect, row)
      const at = iso(query.sort === "published" ? (row.published_at ?? row.created_at) : row.updated_at)!
      return { at, row, file, mixed, entry: mergeRows(collection, file ? [file] : [], [mixed])[0]! }
    })
    .filter(({ entry }) => matches(entry))
    .toSorted((a, b) => (a.at === b.at ? (a.row.id < b.row.id ? 1 : -1) : a.at < b.at ? 1 : -1))
  const changed = new Set(stored.filter((row) => (row.trashed_at ?? null) === null).map(({ id }) => id))
  const unchanged =
    query.author !== undefined || (query.status !== undefined && query.status !== "published")
      ? []
      : files
          .filter((file) => !changed.has(file.id) && matches(file))
          .toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const at = after?.at === undefined || after.at === null ? null : new Date(after.at).toISOString()
  const rest = !after
    ? rows
    : at === null
      ? []
      : rows.filter((one) => one.at < at || (one.at === at && one.row.id < after.id))
  const tail = after && at === null ? unchanged.filter(({ id }) => id > after.id) : unchanged
  const items = await Promise.all(
    rest.slice(0, PAGE_SIZE).map(async ({ row, file, mixed, entry }): Promise<AdminRow> => ({
      ...rowOf(db.dialect, row),
      ...listed(entry),
      state: (await mixedState(file, mixed))!,
    })),
  )
  const left = PAGE_SIZE - items.length
  const open: ContentEntry[] = []
  for (let from = 0; rest.length <= PAGE_SIZE && from < tail.length && open.length <= left; from += PAGE_SIZE) {
    const batch = tail.slice(from, from + PAGE_SIZE)
    const allowed = await readableFiles(batch.map(({ id }) => id))
    open.push(...batch.filter((_, index) => allowed[index]))
  }
  for (const file of open.slice(0, left))
    items.push({
      collection,
      ...listed(file),
      status: "published",
      author: null,
      version: 0,
      updatedAt: null,
      publishedAt: null,
      unpublishAt: null,
      trashed: false,
      review: null,
      state: { state: "file" },
    })
  const last = items.at(-1)
  const more = (rest.length > PAGE_SIZE || open.length > left) && last
  return {
    items,
    nextCursor: more ? encodeCursor(last.state?.state === "file" ? null : rest[items.length - 1]!.at, last.id) : null,
  }
}

/** One page of a collection's entries of `tenant` that `readable` holds for, newest first, with the cursor of the next. */
export async function listEntries(
  db: Database,
  tenant: string,
  collection: string,
  query: ListQuery,
  readable: SqlFragment,
): Promise<CursorPage<AdminRow>> {
  const decoded = query.cursor === undefined ? undefined : decodeCursor(query.cursor)
  if (decoded?.at === null) throw bad("cursor must be a cursor this API returned")
  const after = decoded as { at: string; id: string } | undefined
  const sort = sortOf(query.sort)
  const rows = await db.sql<StoredRow>`${statement((bind, dialect, splice) => {
    const where = [
      `tenant_id = ${bind(tenant)}`,
      `collection = ${bind(collection)}`,
      splice(readable),
      "hidden = 0",
      query.status === "trash" ? "trashed_at IS NOT NULL" : "trashed_at IS NULL",
    ]
    if (query.status !== undefined && query.status !== "trash") where.push(`status = ${bind(query.status)}`)
    if (query.author !== undefined) where.push(`author = ${bind(query.author)}`)
    if (query.locale !== undefined) where.push(`locale = ${bind(query.locale)}`)
    if (query.text !== undefined) where.push(contains(bind, dialect, titleOf(dialect), query.text))
    if (after) {
      const at = new Date(after.at)
      where.push(`(${sort} < ${bind(at)} OR (${sort} = ${bind(at)} AND id < ${bind(after.id)}))`)
    }
    return `SELECT ${COLUMNS} FROM cms_entries WHERE ${where.join(" AND ")} ORDER BY ${sort} DESC, id DESC LIMIT ${PAGE_SIZE + 1}`
  })}`
  const page = rows.slice(0, PAGE_SIZE)
  const last = page.at(-1)
  const nextCursor =
    rows.length > PAGE_SIZE && last
      ? encodeCursor(
          iso(query.sort === "published" ? (last.published_at ?? last.created_at) : last.updated_at)!,
          last.id,
        )
      : null
  return { items: page.map((row) => rowOf(db.dialect, row)), nextCursor }
}

/** `collections` in parts, each as many as the statement of `page` names within the values D1 binds. */
function partsOf(
  dialect: Dialect,
  collections: readonly string[],
  page: (names: readonly string[]) => SqlFragment,
): string[][] {
  const others = page([""])[sqlFragment](dialect, 1).values.length - 1
  const size = Math.max(D1_MAX_VALUES - others, 1)
  return Array.from({ length: Math.ceil(collections.length / size) }, (_, index) =>
    collections.slice(index * size, (index + 1) * size),
  )
}

/** An entry in the trash, and what the user may do with it there. */
export interface TrashedRow extends AdminRow {
  trashedAt: string
  may: { restore: boolean; delete: boolean }
}

/**
 * One page of the trash of `tenant` over `collections`, the last trashed first, of the entries `readable` holds for; `may` answers what the
 * user may do with each.
 */
export async function listTrash(
  db: Database,
  tenant: string,
  collections: readonly string[],
  cursor: string,
  readable: (collections: readonly string[]) => SqlFragment,
  may: (entries: ReadonlyArray<{ collection: string; id: string }>) => Promise<ReadonlyArray<TrashedRow["may"]>>,
): Promise<CursorPage<TrashedRow>> {
  const decoded = cursor === "" ? undefined : decodeCursor(cursor)
  const slash = decoded?.id.indexOf("/") ?? 0
  if (decoded && (decoded.at === null || slash < 1)) throw bad("cursor must be a cursor this API returned")
  const after = decoded && {
    at: new Date(decoded.at!),
    collection: decoded.id.slice(0, slash),
    id: decoded.id.slice(slash + 1),
  }
  const page = (names: readonly string[]) =>
    statement((bind, _dialect, splice) => {
      const next = after
        ? ` AND (trashed_at < ${bind(after.at)} OR (trashed_at = ${bind(after.at)} AND (collection > ${bind(after.collection)} OR (collection = ${bind(after.collection)} AND id > ${bind(after.id)}))))`
        : ""
      return `SELECT ${COLUMNS} FROM cms_entries WHERE trashed_at IS NOT NULL AND hidden = 0${next} AND tenant_id = ${bind(tenant)} AND ${splice(readable(names))} ORDER BY trashed_at DESC, collection, id LIMIT ${PAGE_SIZE + 1}`
    })
  const parts = partsOf(db.dialect, collections, page)
  const found = (await Promise.all(parts.map((names) => db.sql<StoredRow>`${page(names)}`))).flat()
  const rows = found.map((row) => ({ ...rowOf(db.dialect, row), trashedAt: iso(row.trashed_at)! }))
  if (parts.length > 1)
    rows.sort(
      (one, two) =>
        (one.trashedAt === two.trashedAt ? 0 : one.trashedAt < two.trashedAt ? 1 : -1) ||
        (one.collection === two.collection ? (one.id < two.id ? -1 : 1) : one.collection < two.collection ? -1 : 1),
    )
  const shown = rows.slice(0, PAGE_SIZE)
  const allowed = await may(shown)
  const last = shown.at(-1)
  return {
    items: shown.map((row, index) => ({ ...row, may: allowed[index]! })),
    nextCursor: rows.length > PAGE_SIZE && last ? encodeCursor(last.trashedAt, `${last.collection}/${last.id}`) : null,
  }
}

/** Newest first by `updated_at`, then `id`, as the statement of the dashboard orders them. */
const byUpdate = (one: AdminRow, two: AdminRow) => {
  const [first, second] = [one.updatedAt ?? "", two.updatedAt ?? ""]
  return first === second ? (one.id < two.id ? 1 : -1) : first < second ? 1 : -1
}

/** Soonest first by `published_at`, then `id`. */
const byPublish = (one: AdminRow, two: AdminRow) => {
  const [first, second] = [one.publishedAt ?? "", two.publishedAt ?? ""]
  return first === second ? (one.id < two.id ? -1 : 1) : first < second ? -1 : 1
}

/**
 * The dashboard of `tenant` over `collections`, of the entries `readable` holds for: the entries edited last, those scheduled, soonest
 * first, those waiting for review, and `searchIndex` as it is given. Each statement names as many collections as D1 has values for.
 */
export async function dashboard(
  db: Database,
  tenant: string,
  collections: readonly string[],
  readable: (collections: readonly string[]) => SqlFragment,
  searchIndex: Dashboard["searchIndex"] = [],
): Promise<Dashboard> {
  const page = (names: readonly string[], condition: string, order: string) =>
    statement(
      (bind, _dialect, splice) =>
        `SELECT ${COLUMNS} FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND ${splice(readable(names))} AND hidden = 0 AND trashed_at IS NULL${condition} ORDER BY ${order} LIMIT ${DASHBOARD_SIZE}`,
    )
  const parts = partsOf(db.dialect, collections, (names) => page(names, "", "id"))
  const rows = async (condition: string, order: string, compare: (one: AdminRow, two: AdminRow) => number) => {
    const found = await Promise.all(parts.map((names) => db.sql<StoredRow>`${page(names, condition, order)}`))
    const all = found.flat().map((row) => rowOf(db.dialect, row))
    return parts.length > 1 ? all.sort(compare).slice(0, DASHBOARD_SIZE) : all
  }
  const [recent, scheduled, review] = await Promise.all([
    rows("", "updated_at DESC, id DESC", byUpdate),
    rows(" AND status = 'scheduled'", "published_at ASC, id ASC", byPublish),
    rows(" AND review = 'requested'", "updated_at DESC, id DESC", byUpdate),
  ])
  return { recent, scheduled, review, searchIndex }
}

/** `entry`, a whole entry of a collection of files and rows, as the editor opens it. */
function mergedEntry(entry: ContentEntry, collection: string, row?: MixedRow): AdminEntry["entry"] {
  const { id, locale, path } = listed(entry)
  return {
    id,
    collection,
    locale,
    path,
    data: formFields(entry, row),
    body: (entry as { body?: unknown }).body ?? null,
  }
}

/**
 * The latest row of an entry of `tenant`, drafts and the trash included, or `undefined`. With `files`, those of a collection of files
 * and rows, it is merged over the file entry of its id, and a file entry no row changed is `published` at version 0; a hidden one is
 * `undefined`.
 */
export async function readEntry(
  db: Database,
  tenant: string,
  collection: string,
  id: string,
  files?: readonly ContentEntry[],
): Promise<StoredEntry | undefined> {
  const file = files?.find((entry) => entry.id === id)
  const row = await db.first<{
    id: string
    collection: string
    locale: string
    path: string | null
    status: EntryStatus
    data: unknown
    body: unknown
    version: number | string
    published_at: unknown
    unpublish_at: unknown
    trashed_at: unknown
    hidden: number | string
  }>`SELECT id, collection, locale, path, status, data, body, version, published_at, unpublish_at, trashed_at, hidden FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
  if (Number(row?.hidden ?? 0) === 1) return undefined
  if (!row)
    return (
      file && {
        entry: mergedEntry(file, collection),
        status: "published",
        version: 0,
        publishedAt: null,
        unpublishAt: null,
        trashed: false,
        state: { state: "file" },
      }
    )
  const mixed = files && mixedRowOf(db.dialect, row)
  return {
    entry: mixed
      ? mergedEntry(mergeRows(collection, file ? [file] : [], [mixed])[0]!, collection, file && mixed)
      : {
          id: row.id,
          collection: row.collection,
          locale: row.locale,
          path: row.path,
          data: ownFields((readJson(db.dialect, row.data) as Record<string, unknown> | null) ?? {}),
          body: readJson(db.dialect, row.body) ?? null,
        },
    ...(mixed ? { state: (await mixedState(file, mixed))! } : {}),
    status: row.status,
    version: Number(row.version),
    publishedAt: iso(row.published_at),
    unpublishAt: iso(row.unpublish_at),
    trashed: row.trashed_at !== null && row.trashed_at !== undefined,
  }
}
