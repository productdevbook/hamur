import type { Database } from "@hamur/db"
import { createError, type CursorPage } from "hamur/server"
import { fromBase64Url, toBase64Url } from "hamur/server/internal"
import type { ContentEntry } from "@hamur/content"
import { mergeRows, mixedState, type MixedRow, type MixedState } from "../mixed.ts"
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

/** One row of a list, without the entry's data. In a collection of files and rows it has the state of `MixedState`. */
export interface AdminRow extends Partial<StateOf> {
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
  trashed: boolean
  review: "requested" | "changes" | null
}

interface StateOf {
  state: MixedState["state"]
  /** Shown on an edited file entry whose file changed since. */
  note: string
}

/** An entry as the editor opens it; one of a collection of files and rows is the whole merged entry, with its state. */
export interface AdminEntry extends Partial<StateOf> {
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
  /** The collections whose search index the last run could not store; none until the index is built at run time. */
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

const encodeCursor = (at: string | null, id: string) => toBase64Url(new TextEncoder().encode(JSON.stringify([at, id])))

function decodeCursor(cursor: string): { at: string | null; id: string } {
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

type MixedStored = StoredRow & { hidden: number | string }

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
 * entries no row changed, by id, which have no date. The rows of one site are bounded by `cms.mixed.maxRows`.
 */
export async function listMixedEntries(
  db: Database,
  tenant: string,
  collection: string,
  query: ListQuery,
  files: readonly ContentEntry[],
): Promise<CursorPage<AdminRow>> {
  const after = query.cursor === undefined ? undefined : decodeCursor(query.cursor)
  const stored = await db.sql<MixedStored>`${statement(
    (bind) =>
      `SELECT ${COLUMNS}, hidden FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)}`,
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
      if (Number(row.hidden) === 1) return false
      const trashed = row.trashed_at !== null && row.trashed_at !== undefined
      if (trashed !== (query.status === "trash")) return false
      if (query.status !== undefined && query.status !== "trash" && row.status !== query.status) return false
      return query.author === undefined || row.author === query.author
    })
    .map((row) => {
      const file = byId.get(row.id)
      const mixed = mixedRowOf(db.dialect, row)
      const at = iso(query.sort === "published" ? (row.published_at ?? row.created_at) : row.updated_at)!
      return { at, row, file, mixed, entry: mergeRows(file ? [file] : [], [mixed])[0]! }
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
    rest.slice(0, PAGE_SIZE).map(
      async ({ row, file, mixed, entry }): Promise<AdminRow> => ({
        ...rowOf(db.dialect, row),
        ...listed(entry),
        ...(await mixedState(file, mixed)),
      }),
    ),
  )
  for (const file of tail.slice(0, PAGE_SIZE - items.length))
    items.push({
      collection,
      ...listed(file),
      status: "published",
      author: null,
      version: 0,
      updatedAt: null,
      publishedAt: null,
      trashed: false,
      review: null,
      state: "file",
    })
  const last = items.at(-1)
  const more = rest.length + tail.length > items.length && last
  return {
    items,
    nextCursor: more ? encodeCursor(last.state === "file" ? null : rest[items.length - 1]!.at, last.id) : null,
  }
}

/** One page of a collection's entries of `tenant`, newest first, with the cursor of the next. */
export async function listEntries(
  db: Database,
  tenant: string,
  collection: string,
  query: ListQuery,
): Promise<CursorPage<AdminRow>> {
  const decoded = query.cursor === undefined ? undefined : decodeCursor(query.cursor)
  if (decoded?.at === null) throw bad("cursor must be a cursor this API returned")
  const after = decoded as { at: string; id: string } | undefined
  const sort = sortOf(query.sort)
  const rows = await db.sql<StoredRow>`${statement((bind, dialect) => {
    const where = [
      `tenant_id = ${bind(tenant)}`,
      `collection = ${bind(collection)}`,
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

/** The dashboard of `tenant` over `collections`: the entries edited last, those scheduled, soonest first, and those waiting for review. */
export async function dashboard(db: Database, tenant: string, collections: readonly string[]): Promise<Dashboard> {
  if (!collections.length) return { recent: [], scheduled: [], review: [], searchIndex: [] }
  const rows = (condition: string, order: string) =>
    db.sql<StoredRow>`${statement(
      (bind) =>
        `SELECT ${COLUMNS} FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection IN (${collections.map((name) => bind(name)).join(", ")}) AND hidden = 0 AND trashed_at IS NULL${condition} ORDER BY ${order} LIMIT ${DASHBOARD_SIZE}`,
    )}`
  const [recent, scheduled, review] = await Promise.all([
    rows("", "updated_at DESC, id DESC"),
    rows(" AND status = 'scheduled'", "published_at ASC, id ASC"),
    rows(" AND review = 'requested'", "updated_at DESC, id DESC"),
  ])
  const rowsOf = (list: StoredRow[]) => list.map((row) => rowOf(db.dialect, row))
  return { recent: rowsOf(recent), scheduled: rowsOf(scheduled), review: rowsOf(review), searchIndex: [] }
}

/** What the build derives from a file or an entry keeps beside its data: no field of the form. */
const DERIVED = new Set([
  "id",
  "collection",
  "path",
  "locale",
  "body",
  "stem",
  "extension",
  "navigationDirs",
  "excerpt",
  "headings",
  "toc",
  "readingTime",
])

/** `entry`, a whole entry of a collection of files and rows, as the editor opens it. */
function mergedEntry(entry: ContentEntry, collection: string): AdminEntry["entry"] {
  const { id, locale, path } = listed(entry)
  const data = Object.fromEntries(Object.entries(entry).filter(([field]) => !DERIVED.has(field)))
  return { id, collection, locale, path, data, body: (entry as { body?: unknown }).body ?? null }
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
): Promise<Omit<AdminEntry, "page"> | undefined> {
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
        state: "file",
      }
    )
  const mixed = files && mixedRowOf(db.dialect, row)
  return {
    entry: mixed
      ? mergedEntry(mergeRows(file ? [file] : [], [mixed])[0]!, collection)
      : {
          id: row.id,
          collection: row.collection,
          locale: row.locale,
          path: row.path,
          data: (readJson(db.dialect, row.data) as Record<string, unknown> | null) ?? {},
          body: readJson(db.dialect, row.body) ?? null,
        },
    ...(mixed ? await mixedState(file, mixed) : {}),
    status: row.status,
    version: Number(row.version),
    publishedAt: iso(row.published_at),
    unpublishAt: iso(row.unpublish_at),
    trashed: row.trashed_at !== null && row.trashed_at !== undefined,
  }
}
