import type { ContentEntry } from "@hamur/content"
import { answerExposed, appGrant, checkQuery, QueryError, toSql } from "@hamur/content/db"
import type { CollectionQuery } from "@hamur/content/query"
import type { Database } from "@hamur/db"
import { createError, type HamurEvent, type SqlFragment } from "hamur/server"
import { allow, allowsEach } from "./admin/access.ts"
import { sqlLimits } from "./d1.ts"
import { readableDrafts } from "./drafts.ts"
import { COLUMNS, entryGates, entryOf, refuseInternal } from "./entries.ts"
import { mergeRows, type MixedRow } from "./mixed.ts"
import { changed, entryVersion, iso, readJson, statement, type EntryStatus } from "./publish.ts"

/** The latest row of an entry: its fields as a query reads them, and the `version` a change of it takes. */
export interface DraftEntry {
  entry: ContentEntry
  status: EntryStatus
  version: number
  /** When it was published or is to be; kept by an unpublish, and unset for one that never was. */
  publishedAt?: string
}

type RowState = Omit<DraftEntry, "entry">

const stateOf = (row: Row): RowState => {
  const publishedAt = iso(row.published_at)
  return {
    status: row.status as EntryStatus,
    version: Number(row.version),
    ...(publishedAt === null ? {} : { publishedAt }),
  }
}

export interface DraftSource {
  db: Database
  tenant: string
  collection: string
  type: "page" | "data"
  /** The collection's own order. */
  order?: [field: string, direction: "ASC" | "DESC"]
  /** The file entries of a collection of files and rows. */
  files?: readonly ContentEntry[]
  /** `100` on a `d1` connection. */
  maxValues?: number
}

type Row = Record<string, unknown>

/** The latest rows, hidden and trashed ones left out, `query` and `readable` hold for. */
async function rowsOf(
  { db, tenant, collection, maxValues }: DraftSource,
  query: CollectionQuery,
  readable?: SqlFragment,
): Promise<DraftEntry[]> {
  const rows = await db.sql<Row>`${toSql(query, {
    name: "cms_entries",
    dialect: db.dialect,
    columns: { ...COLUMNS, status: "status", version: "version", published_at: "published_at" },
    data: "data",
    conditions: [
      entryGates(appGrant(collection), { tenant, drafts: true, now: new Date() }),
      ...(readable ? [readable] : []),
    ],
    ...sqlLimits(maxValues),
  })}`
  return rows.map((row) => ({
    entry: entryOf(db.dialect, collection, row),
    ...stateOf(row),
  }))
}

/**
 * The entries of a collection of files and rows with the latest rows over them, `edited` by id those that have a row. A file whose row is
 * hidden, in the trash or not `readable` is left out with it.
 */
async function merged(
  { db, tenant, collection, files = [] }: DraftSource,
  { id, readable }: { id?: string; readable?: SqlFragment },
): Promise<{ entries: ContentEntry[]; edited: Map<string, RowState> }> {
  const stored = await db.sql<Row>`${statement((bind, _dialect, splice) =>
    [
      `SELECT id, path, locale, data, body, status, version, published_at, hidden, trashed_at, CASE WHEN ${readable ? splice(readable) : "(1 = 1)"} THEN 1 ELSE 0 END AS readable`,
      `FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)}${id === undefined ? "" : ` AND id = ${bind(id)}`} ORDER BY id`,
    ].join(" "),
  )}`
  const edited = new Map<string, RowState>()
  const rows = stored.map((row): MixedRow => {
    const out =
      Number(row.hidden) === 1 ||
      (row.trashed_at !== null && row.trashed_at !== undefined) ||
      Number(row.readable) !== 1
    if (!out) edited.set(String(row.id), stateOf(row))
    return {
      id: String(row.id),
      ...(typeof row.path === "string" ? { path: row.path } : {}),
      ...(typeof row.locale === "string" && row.locale !== "" ? { locale: row.locale } : {}),
      data: (readJson(db.dialect, row.data) as Row | null) ?? {},
      ...(row.body === null || row.body === undefined ? {} : { body: readJson(db.dialect, row.body) }),
      hidden: out,
    }
  })
  return {
    entries: mergeRows(collection, id === undefined ? files : files.filter((file) => file.id === id), rows),
    edited,
  }
}

const UNCHANGED = { status: "published", version: 0 } as const

/** The entry `id` once `Cms::readDrafts` allows it, `undefined` when there is none; the 409 of one a write moved during the check. */
export async function readDraft(event: HamurEvent, source: DraftSource, id: string): Promise<DraftEntry | undefined> {
  const { db, tenant, collection, files } = source
  let found: DraftEntry | undefined
  if (files) {
    const { entries, edited } = await merged(source, { id })
    found = entries[0] && { entry: entries[0], ...(edited.get(id) ?? UNCHANGED) }
  } else [found] = await rowsOf(source, { where: [{ join: "AND", field: "id", operator: "=", value: id }], limit: 1 })
  if (!found) return undefined
  await allow(event, tenant, "Cms::readDrafts", { collection, id })
  const now = await entryVersion(db, tenant, collection, id)
  if (now !== found.version) throw changed(found.version, now)
  return found
}

/** The file entries one `Cms::readDrafts` question names. */
const ASKED = 100

/** The page `query` asks for of the entries `Cms::readDrafts` allows; the 400 of a query no visitor may ask either. */
export async function listDrafts(
  event: HamurEvent,
  source: DraftSource,
  query: () => CollectionQuery,
): Promise<DraftEntry[]> {
  const { tenant, collection, type, order, files } = source
  const readable = await readableDrafts(event, tenant, [collection])
  if (!files) {
    try {
      const asked = checkQuery(query(), undefined, collection)
      refuseInternal(collection, asked)
      return await rowsOf(source, asked.order || !order ? asked : { ...asked, order: [order] }, readable)
    } catch (error) {
      if (error instanceof QueryError) throw createError({ status: 400, message: error.message })
      throw error
    }
  }
  const { entries, edited } = await merged(source, { readable })
  let window = { skip: 0, limit: ASKED }
  const matching = (await answerExposed(
    {
      collections: { [collection]: { type, expose: true, ...(order ? { order } : {}) } },
      entries: async () => entries,
    },
    collection,
    () => {
      const { skip = 0, limit = ASKED, ...all } = query()
      window = { skip, limit }
      return { ...all, select: ["id"] }
    },
  )) as Array<{ id: string }>
  const byId = new Map(entries.map((entry) => [entry.id, entry]))
  const open: string[] = []
  const end = window.skip + window.limit
  for (let from = 0; from < matching.length && open.length < end; from += ASKED) {
    const ids = matching.slice(from, from + ASKED).map(({ id }) => id)
    const unchanged = ids.filter((id) => !edited.has(id))
    const allowed = await allowsEach(
      event,
      tenant,
      "Cms::readDrafts",
      unchanged.map((id) => ({ collection, id })),
    )
    const refused = new Set(unchanged.filter((_, index) => !allowed[index]))
    open.push(...ids.filter((id) => !refused.has(id)))
  }
  return open.slice(window.skip, end).map((id) => ({ entry: byId.get(id)!, ...(edited.get(id) ?? UNCHANGED) }))
}
