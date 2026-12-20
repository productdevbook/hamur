import type { Database } from "@hamur/db"
import { useStorage } from "hamur/server"
import { iso, statement, timeOf, type Bind, type Dialect } from "./publish.ts"

const DAY = 86_400_000
/** The rows of the audit log one read takes. */
const PAGE = 500
/** The deletes one read asks the revisions of: D1 binds at most 100 values, and each has an id and a site. */
const DELETES = 40
/** The revisions one read names and one batch deletes: each holds a whole document. */
const CHUNK = 100
/** Where a run that did not reach the end of the log stopped. */
const CURSOR_KEY = "cms:purge:revisions"
/** `CURSOR_KEY` of the database of one site. */
export const revisionsKey = (tenant: string): string => `${CURSOR_KEY}:${encodeURIComponent(tenant)}`
/** A time after every row of a site. */
const LAST = "9999-12-31T00:00:00.000Z"

export interface RetentionOptions {
  db: Database
  /** `cms.retentionDays`. */
  retentionDays: number
  log: { error(error: unknown, message: string): void }
  /** The `data` key of the place of a stopped run; that of the shared database by default. */
  cursorKey?: string
  now?: Date
  signal?: AbortSignal
}

/** A place in the audit log, in the order of site, time and id. */
interface Cursor {
  tenant: string
  at: string
  id: string
}

interface Logged {
  tenant_id: string
  id: string
  at: unknown
  action: string
  collection: string | null
  entry_id: string | null
}

interface Deleted {
  tenant_id: string
  collection: string
  entry_id: string
  version: number | string
}

/**
 * The revisions `r` of the entry the audit row `a` deleted. One made again under its id goes on from its versions, or from 1 once they
 * are gone, so a revision has to be both of a version up to the deleted one and from before the delete.
 */
const OF_DELETED =
  "r.tenant_id = a.tenant_id AND r.collection = a.collection AND r.entry_id = a.entry_id AND r.version <= a.version AND r.created_at <= a.at"

/** A delete that is not announced yet is told from its revisions, so they wait. */
const IS_ANNOUNCED =
  "NOT EXISTS (SELECT 1 FROM cms_deletes d WHERE d.tenant_id = a.tenant_id AND d.collection = a.collection AND d.entry_id = a.entry_id AND d.version <= a.version)"

function after(bind: Bind, dialect: Dialect, { tenant, at, id }: Cursor): string {
  const time = new Date(at)
  // MySQL takes no range of an index from a comparison of rows.
  return dialect === "mysql"
    ? `(tenant_id = ${bind(tenant)} AND at = ${bind(time)} AND id > ${bind(id)}) OR (tenant_id = ${bind(tenant)} AND at > ${bind(time)}) OR tenant_id > ${bind(tenant)}`
    : `(tenant_id, at, id) > (${bind(tenant)}, ${bind(time)}, ${bind(id)})`
}

/** One page of the log as it is stored: a condition on the action or the time would read on past the page for a match. */
const readLog = (db: Database, cursor: Cursor | undefined) =>
  db.sql<Logged>`${statement(
    (bind, dialect) =>
      `SELECT tenant_id, id, at, action, collection, entry_id FROM cms_audit${cursor ? ` WHERE ${after(bind, dialect, cursor)}` : ""} ORDER BY tenant_id, at, id LIMIT ${PAGE}`,
  )}`

/** Deletes the revisions `rows` of one site and resolves how many went. */
async function removeRevisions(db: Database, tenant: string, rows: readonly Deleted[], end: Date): Promise<number> {
  const entries = Map.groupBy(rows, ({ collection, entry_id }) => JSON.stringify([collection, entry_id]))
  const removed = await db.batch(
    [...entries.values()].map(
      (revisions) =>
        db.run`${statement(
          (bind) =>
            `DELETE FROM cms_revisions WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(revisions[0]!.collection)} AND entry_id = ${bind(revisions[0]!.entry_id)} AND version IN (${revisions.map(({ version }) => Number(version)).join(", ")}) AND created_at <= ${bind(end)}`,
        )}`,
    ),
  )
  return removed.reduce((sum, { changes }) => sum + changes, 0)
}

/** Removes the revisions of up to `DELETES` deletes, a chunk at a time, and resolves whether all went. A site that fails is logged and left out. */
async function removeOf(
  { db, log, signal }: RetentionOptions,
  deletes: readonly Logged[],
  end: Date,
): Promise<boolean> {
  let left = deletes
  while (left.length) {
    if (signal?.aborted) return false
    const listed = (bind: Bind, values: readonly string[]) => values.map((value) => bind(value)).join(", ")
    const rows = await db.sql<Deleted>`${statement(
      (bind) =>
        `SELECT r.tenant_id, r.collection, r.entry_id, r.version FROM cms_audit a JOIN cms_revisions r ON ${OF_DELETED} WHERE a.tenant_id IN (${listed(bind, [...new Set(left.map(({ tenant_id }) => tenant_id))])}) AND a.id IN (${listed(
          bind,
          left.map(({ id }) => id),
        )}) AND a.action = 'delete' AND a.at <= ${bind(end)} AND ${IS_ANNOUNCED} LIMIT ${CHUNK}`,
    )}`
    const failed = new Set<string>()
    let removed = 0
    for (const [tenant, revisions] of Map.groupBy(rows, ({ tenant_id }) => tenant_id)) {
      try {
        removed += await removeRevisions(db, tenant, revisions, end)
      } catch (error) {
        failed.add(tenant)
        log.error(
          error,
          `cms: the revisions of the deleted entries of site ${JSON.stringify(tenant)} could not be removed; a later cms:purge removes them`,
        )
      }
    }
    if (rows.length < CHUNK || (removed === 0 && !failed.size)) return left.length === deletes.length && !failed.size
    left = left.filter(({ tenant_id }) => !failed.has(tenant_id))
  }
  return false
}

/**
 * Removes the revisions of the entries deleted for good `retentionDays` ago or more, a dropped edit of a file entry among them, in every
 * site: a suspended one, and a deleted one that still has its rows. The audit row of the delete stays and is what names them, so a run
 * goes through the audit log, which is never trimmed, a page at a time in the order of its index. It keeps the place after each page:
 * a run that fails or is stopped is gone on with by the next, and one that reached the end starts over, so that what a run left out, or
 * a restored backup brought back, is found again.
 */
export async function purgeRevisions(options: RetentionOptions): Promise<void> {
  const { db, log, retentionDays, cursorKey = CURSOR_KEY, now = new Date(), signal } = options
  const end = new Date(Math.max(0, now.getTime() - retentionDays * DAY))
  const storage = useStorage("data")
  try {
    let cursor = await storage.getItem<Cursor>(cursorKey)
    for (;;) {
      if (signal?.aborted) return
      const rows = await readLog(db, cursor)
      const deletes = rows.filter(
        ({ action, collection, entry_id, at }) =>
          action === "delete" && collection !== null && entry_id !== null && timeOf(at) <= end.getTime(),
      )
      let isDone = true
      for (let from = 0; from < deletes.length; from += DELETES)
        isDone = (await removeOf(options, deletes.slice(from, from + DELETES), end)) && isDone
      if (signal?.aborted) return
      const last = rows.at(-1)
      if (!last || rows.length < PAGE) break
      cursor =
        timeOf(last.at) > end.getTime()
          ? { tenant: last.tenant_id, at: LAST, id: "" }
          : { tenant: last.tenant_id, at: iso(last.at)!, id: last.id }
      if (isDone) await storage.setItem(cursorKey, cursor)
    }
    await storage.removeItem(cursorKey)
  } catch (error) {
    log.error(
      error,
      "cms: the search for the revisions of deleted entries stopped; the next cms:purge goes on from there",
    )
  }
}
