/// <reference path="../env.d.ts" />
import { cacheTag, can, createError, useDraftMode, useEvent, useSiteConfig, type HamurEvent } from "hamur/server"
import { createSqlFragment, DiagnosticError, isCacheFork, isPrerender } from "hamur/server/internal"
import { QueryError, toSql, type DbStore, type SqlTable } from "@hamur/content/db"
import type { ContentEntry } from "@hamur/content"
import type { CollectionQuery, QueryClause } from "@hamur/content/query"
import type { Database } from "@hamur/db"

/** The columns of `cms_entries` a query reads as entry fields; every other field is read from `data`. */
const COLUMNS = { id: "id", path: "path", locale: "locale", body: "body" } as const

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
])

/** An app without policies (`HAMUR_E2296`), or whose schema does not declare `cms:readDrafts` (`HAMUR_E2299`), allows no one drafts. */
const NO_DRAFT_ACTION = new Set(["HAMUR_E2296", "HAMUR_E2299"])

/** What a query of a db collection reads from its request. */
export interface EntryRequest {
  tenant: string
  /** The draft rows too: draft mode and a principal allowed `cms:readDrafts` on the tenant. */
  drafts: boolean
  now: Date
  /** The request the answer is for: tagged when it fills a cache. */
  event?: HamurEvent
  /** The query of `event` runs in a prerender, whose file would never show a publish: it is refused. */
  prerender?: boolean
}

export interface EntryStoreOptions {
  database(): Database
  /** The tenant, the drafts and the clock of a query; default the request's, `useEvent()` when the query names none. */
  request?(event: HamurEvent | undefined): Promise<EntryRequest>
  /** The most values one statement binds: `100` on a `d1` connection, none on the others. */
  maxValues?: number
}

async function readsDrafts(event: HamurEvent, tenant: string): Promise<boolean> {
  if (!useDraftMode(event).enabled) return false
  try {
    return await can(event, "cms:readDrafts", { type: "Tenant", id: tenant })
  } catch (error) {
    if (error instanceof DiagnosticError && NO_DRAFT_ACTION.has(error.code)) return false
    throw error
  }
}

async function fromRequest(given: HamurEvent | undefined): Promise<EntryRequest> {
  const event = given ?? useEvent()
  const { tenant } = useSiteConfig(event)
  const prerender = import.meta.prerender === true || isPrerender(event.request)
  return { tenant, drafts: await readsDrafts(event, tenant), now: new Date(), event, prerender }
}

const fieldsOf = (where: readonly QueryClause[] = []): string[] =>
  where.flatMap((clause) => ("where" in clause ? fieldsOf(clause.where) : [clause.field]))

/** Refuses a query that names a column of publishing as a field, in `where`, `order` or `select`. */
function refuseInternal(name: string, query: CollectionQuery): void {
  const named = [...fieldsOf(query.where), ...(query.order ?? []).map(([field]) => field), ...(query.select ?? [])]
  const internal = named.map((field) => field.split(".")[0]!).find((head) => INTERNAL.has(head))
  if (internal !== undefined)
    throw new QueryError(
      `queryCollection(${JSON.stringify(name)}): ${JSON.stringify(internal)} is not a field of the collection`,
    )
}

/** The three gates of the request: its tenant, the published rows at its clock unless it reads drafts, no hidden or trashed row. */
export function entryGates(collection: string, { tenant, drafts, now }: EntryRequest) {
  return createSqlFragment((dialect, first) => {
    const values: Array<string | Date> = []
    const bound = (value: string | Date) => {
      values.push(value)
      const index = first + values.length - 1
      return dialect === "postgres" ? `$${index}` : dialect === "sqlite" ? `?${index}` : "?"
    }
    const column = (name: string) => (dialect === "mysql" ? `\`${name}\`` : `"${name}"`)
    const terms = [`${column("tenant_id")} = ${bound(tenant)}`, `${column("collection")} = ${bound(collection)}`]
    if (!drafts)
      terms.push(
        `${column("status")} = 'published'`,
        `${column("published_at")} <= ${bound(now)}`,
        `(${column("unpublish_at")} IS NULL OR ${column("unpublish_at")} > ${bound(now)})`,
      )
    terms.push(`${column("hidden")} = 0`, `${column("trashed_at")} IS NULL`)
    return { text: terms.join(" AND "), values }
  })
}

const json = (value: unknown): unknown => (typeof value === "string" ? JSON.parse(value) : value)

function entryOf(row: Record<string, unknown>): ContentEntry {
  const entry = { ...(json(row.data) as Record<string, unknown>), id: row.id } as Record<string, unknown>
  for (const field of ["path", "locale"] as const)
    if (row[field] !== null && row[field] !== undefined) entry[field] = row[field]
  if (row.body !== null && row.body !== undefined) entry.body = json(row.body)
  return entry as unknown as ContentEntry
}

/** A lookup of one entry: `first()`, or a query pinned to one `id` or `path`. */
const isLookup = (query: CollectionQuery): boolean =>
  query.limit === 1 ||
  (query.where ?? []).some(
    (clause) => !("where" in clause) && (clause.field === "id" || clause.field === "path") && clause.operator === "=",
  )

/**
 * The store of the collections with `store: "db"`: each query is `toSql` over `cms_entries` with the request's gates, tagged
 * `cms:<tenant>:<collection>` before it runs and `cms:<tenant>:<collection>:<id>` for the entry a lookup finds.
 */
export function createEntryStore({ database, request = fromRequest, maxValues }: EntryStoreOptions): DbStore {
  return {
    async query(name, query, given) {
      refuseInternal(name, query)
      const asked = await request(given)
      const { tenant, event } = asked
      if (event && asked.prerender)
        throw createError({
          status: 500,
          message: `${event.url.pathname} was prerendered and read collection ${JSON.stringify(name)}, which has store: "db"; a prerendered file never shows a publish; remove prerender from its route rule or use swr`,
        })
      const db = database()
      const table: SqlTable = {
        name: "cms_entries",
        dialect: db.dialect,
        columns: COLUMNS,
        data: "data",
        conditions: [entryGates(name, asked)],
        ...(maxValues === undefined ? {} : { maxValues }),
      }
      const fragment = toSql(query, table)
      const tagged = event !== undefined && isCacheFork(event)
      const tag = `cms:${tenant}:${name}`
      if (tagged) await cacheTag(event, tag)
      const rows = await db.sql<Record<string, unknown>>`${fragment}`
      if (query.count) return Number(rows[0]?.count ?? 0)
      const entries = rows.map(entryOf)
      if (tagged && isLookup(query) && entries.length)
        await cacheTag(event, ...entries.map((entry) => `${tag}:${entry.id}`))
      return entries
    },
  }
}
