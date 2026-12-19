import type { Database } from "@hamur/db"
import { statement, timeOf, type Bind } from "./publish.ts"
import { pagesOf } from "./recount.ts"

const DAY = 86_400_000
/** The revisions one read names and one batch deletes: each holds a whole document. */
const CHUNK = 100

export interface RetentionOptions {
  db: Database
  /** `cms.retentionDays`. */
  retentionDays: number
  /** The ids of `site.tenants`. */
  listed: readonly string[]
  log: { error(error: unknown, message: string): void }
  now?: Date
  signal?: AbortSignal
}

interface Deleted {
  collection: string
  entry_id: string
  version: number | string
  at: unknown
}

/**
 * The revisions `r` of the entry the audit row `a` deleted. One made again under its id goes on from its versions, or from 1 once they
 * are gone, so a revision has to be both of a version up to the deleted one and from before the delete.
 */
const OF_DELETED =
  "r.tenant_id = a.tenant_id AND r.collection = a.collection AND r.entry_id = a.entry_id AND r.version <= a.version AND r.created_at <= a.at"

/** The deletes of `tenants` up to `end`, from `since` on; one that is not announced yet is told from its revisions, so it waits. */
const deletes = (bind: Bind, tenants: readonly string[], end: Date, since?: Date) =>
  `a.tenant_id IN (${tenants.map((id) => bind(id)).join(", ")}) AND a.action = 'delete' AND a.at <= ${bind(end)}${since ? ` AND a.at >= ${bind(since)}` : ""} AND NOT EXISTS (SELECT 1 FROM cms_deletes d WHERE d.tenant_id = a.tenant_id AND d.collection = a.collection AND d.entry_id = a.entry_id AND d.version <= a.version)`

/** Removes what is over in one site, a chunk at a time from the oldest delete on, so a run that stops has removed what it read. */
async function purgeSite({ db, signal }: RetentionOptions, tenant: string, end: Date): Promise<void> {
  let since: Date | undefined
  for (;;) {
    if (signal?.aborted) return
    const rows = await db.sql<Deleted>`${statement(
      (bind) =>
        `SELECT r.collection, r.entry_id, r.version, a.at FROM cms_audit a JOIN cms_revisions r ON ${OF_DELETED} WHERE ${deletes(bind, [tenant], end, since)} ORDER BY a.at LIMIT ${CHUNK}`,
    )}`
    if (!rows.length) return
    const entries = Map.groupBy(rows, ({ collection, entry_id }) => JSON.stringify([collection, entry_id]))
    // The versions are written out: D1 binds at most 100 values. MySQL deletes from no table its own subquery reads, so they are read before.
    const removed = await db.batch(
      [...entries.values()].map(
        (revisions) =>
          db.run`${statement(
            (bind) =>
              `DELETE FROM cms_revisions WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(revisions[0]!.collection)} AND entry_id = ${bind(revisions[0]!.entry_id)} AND version IN (${revisions.map(({ version }) => Number(version)).join(", ")}) AND created_at <= ${bind(end)}`,
          )}`,
      ),
    )
    if (rows.length < CHUNK || removed.every(({ changes }) => changes === 0)) return
    since = new Date(timeOf(rows.at(-1)!.at))
  }
}

/**
 * Removes the revisions of the entries deleted for good `retentionDays` ago or more, a dropped edit of a file entry among them, in every
 * site: a suspended one, and a deleted one that still has its rows. The audit row of the delete stays and is what names them. A page of
 * sites is asked in one read, and one that has any is worked on alone. A page or a site that fails is logged and left to the next run.
 */
export async function purgeRevisions(options: RetentionOptions): Promise<void> {
  const { db, listed, log, retentionDays, now = new Date(), signal } = options
  const end = new Date(Math.max(0, now.getTime() - retentionDays * DAY))
  for await (const page of pagesOf(db, listed, { deleting: true })) {
    if (signal?.aborted) return
    const ids = page.map(({ id }) => id)
    try {
      const due = await db.sql<{ tenant_id: string }>`${statement(
        (bind) =>
          `SELECT DISTINCT a.tenant_id FROM cms_audit a WHERE ${deletes(bind, ids, end)} AND EXISTS (SELECT 1 FROM cms_revisions r WHERE ${OF_DELETED})`,
      )}`
      for (const { tenant_id: tenant } of due) {
        try {
          await purgeSite(options, tenant, end)
        } catch (error) {
          log.error(
            error,
            `cms: the revisions of the deleted entries of site ${JSON.stringify(tenant)} could not be removed; the next cms:purge goes on with them`,
          )
        }
      }
    } catch (error) {
      log.error(
        error,
        `cms: the deleted entries of the sites from ${JSON.stringify(ids[0])} to ${JSON.stringify(ids.at(-1))} could not be read; the next cms:purge removes their revisions`,
      )
    }
  }
}
