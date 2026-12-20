import type { Database } from "@hamur/db"
import { statement } from "./publish.ts"

/** The rows one statement deletes: D1 binds at most 100 values. */
export const DELETE_CHUNK = 90

export interface OldRowsRun {
  db: Database
  log: { error(error: unknown, message: string): void }
  now?: Date
  signal?: AbortSignal
}

/**
 * Removes the rows of `table` with `status` made until `before` from every site, a chunk at a time over its index of status and time, so a run
 * that is stopped or fails keeps what it removed.
 */
export async function removeOld(
  { db, signal }: OldRowsRun,
  table: "cms_submissions" | "cms_comments",
  status: string,
  before: Date,
): Promise<void> {
  for (let left = DELETE_CHUNK; left === DELETE_CHUNK;) {
    if (signal?.aborted) return
    const rows = await db.sql<{ tenant_id: string; id: string }>`${statement(
      (bind) =>
        `SELECT tenant_id, id FROM ${table} WHERE status = ${bind(status)} AND created_at <= ${bind(before)} ORDER BY created_at LIMIT ${DELETE_CHUNK}`,
    )}`
    left = rows.length
    if (left === 0) return
    const removed = await db.batch(
      [...Map.groupBy(rows, ({ tenant_id }) => tenant_id)].map(
        ([tenant, old]) =>
          db.run`${statement(
            (bind) =>
              `DELETE FROM ${table} WHERE tenant_id = ${bind(tenant)} AND id IN (${old.map(({ id }) => bind(id)).join(", ")}) AND status = ${bind(status)}`,
          )}`,
      ),
    )
    if (removed.every(({ changes }) => changes === 0)) return
  }
}
