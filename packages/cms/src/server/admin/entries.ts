import type { Database } from "@hamur/db"
import { createError, type CursorPage, type SqlFragment } from "hamur/server"
import { fromBase64Url, sqlFragment, toBase64Url } from "hamur/server/internal"
import { D1_MAX_VALUES } from "../d1.ts"
import { iso, readJson, statement, type Dialect, type EntryStatus } from "../publish.ts"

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
  version: number
  updatedAt: string
  publishedAt: string | null
  trashed: boolean
  review: "requested" | "changes" | null
}

/** An entry as the editor opens it. */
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
  /** The address of the entry's own page, which a preview link opens by default; `null` without a `path`. */
  page: string | null
}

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
  trashed_at: unknown
  review: AdminRow["review"]
  created_at: unknown
}

const COLUMNS =
  "collection, id, locale, path, status, data, author, version, updated_at, published_at, trashed_at, review, created_at"

const bad = (message: string) => createError({ status: 400, message })

/** The `title` of a row's `data`, as text, in the dialect's JSON syntax. */
function titleOf(dialect: Dialect): string {
  if (dialect === "postgres") return "data->>'title'"
  if (dialect === "mysql") return "JSON_UNQUOTE(JSON_EXTRACT(data, '$.title'))"
  return "json_extract(data, '$.title')"
}

const sortOf = (sort: ListQuery["sort"]) => (sort === "published" ? "COALESCE(published_at, created_at)" : "updated_at")

/** `%`, `_` and `!` written literally, for `LIKE … ESCAPE '!'`. */
const literal = (text: string) => text.replace(/[!%_]/g, (char) => `!${char}`)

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
    trashed: row.trashed_at !== null && row.trashed_at !== undefined,
    review: row.review ?? null,
  }
}

const encodeCursor = (at: string, id: string) => toBase64Url(new TextEncoder().encode(JSON.stringify([at, id])))

function decodeCursor(cursor: string): { at: string; id: string } {
  const bytes = fromBase64Url(cursor)
  try {
    const value: unknown = bytes && JSON.parse(new TextDecoder().decode(bytes))
    if (
      Array.isArray(value) &&
      value.length === 2 &&
      typeof value[0] === "string" &&
      !Number.isNaN(Date.parse(value[0])) &&
      typeof value[1] === "string"
    )
      return { at: value[0], id: value[1] }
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

/** One page of a collection's entries of `tenant` that `readable` holds for, newest first, with the cursor of the next. */
export async function listEntries(
  db: Database,
  tenant: string,
  collection: string,
  query: ListQuery,
  readable: SqlFragment,
): Promise<CursorPage<AdminRow>> {
  const after = query.cursor === undefined ? undefined : decodeCursor(query.cursor)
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
    if (query.text !== undefined)
      where.push(`LOWER(${titleOf(dialect)}) LIKE ${bind(`%${literal(query.text.toLowerCase())}%`)} ESCAPE '!'`)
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

/** Newest first by `updated_at`, then `id`, as the statement of the dashboard orders them. */
const byUpdate = (one: AdminRow, two: AdminRow) =>
  one.updatedAt === two.updatedAt ? (one.id < two.id ? 1 : -1) : one.updatedAt < two.updatedAt ? 1 : -1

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
  const others = page([""], "", "id")[sqlFragment](db.dialect, 1).values.length - 1
  const size = Math.max(D1_MAX_VALUES - others, 1)
  const parts = Array.from({ length: Math.ceil(collections.length / size) }, (_, index) =>
    collections.slice(index * size, (index + 1) * size),
  )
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

/** The latest row of an entry of `tenant`, drafts and the trash included, or `undefined`. */
export async function readEntry(
  db: Database,
  tenant: string,
  collection: string,
  id: string,
): Promise<Omit<AdminEntry, "page"> | undefined> {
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
  }>`SELECT id, collection, locale, path, status, data, body, version, published_at, unpublish_at, trashed_at FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id} AND hidden = 0`
  if (!row) return undefined
  return {
    entry: {
      id: row.id,
      collection: row.collection,
      locale: row.locale,
      path: row.path,
      data: (readJson(db.dialect, row.data) as Record<string, unknown> | null) ?? {},
      body: readJson(db.dialect, row.body) ?? null,
    },
    status: row.status,
    version: Number(row.version),
    publishedAt: iso(row.published_at),
    unpublishAt: iso(row.unpublish_at),
    trashed: row.trashed_at !== null && row.trashed_at !== undefined,
  }
}
