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

interface OldRow {
  tenant_id: string
  id: string
}

/**
 * Gives `remove` the rows of `table` with `status` made until `before`, of every site, a chunk at a time over its index of status and time, so
 * a run that is stopped or fails keeps what it removed. `remove` answers how many it changed.
 */
export async function removeOld<T extends OldRow = OldRow>(
  { db, signal }: OldRowsRun,
  { table, columns, chunk }: { table: "cms_submissions" | "cms_comments"; columns: string; chunk: number },
  status: string,
  before: Date,
  remove: (rows: T[]) => Promise<number>,
): Promise<void> {
  for (let left = chunk; left === chunk;) {
    if (signal?.aborted) return
    const rows = await db.sql<T>`${statement(
      (bind) =>
        `SELECT ${columns} FROM ${table} WHERE status = ${bind(status)} AND created_at <= ${bind(before)} ORDER BY created_at LIMIT ${chunk}`,
    )}`
    left = rows.length
    if (left === 0 || (await remove(rows)) === 0) return
  }
}
