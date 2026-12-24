import { DiagnosticError } from "hamur/server/internal"
import type { Database, Dialect, Transaction } from "../types.ts"
import { HAMUR_E5558 } from "../diagnostics/HAMUR_E5558.ts"

/** `tasks.queue: { driver: "db" }` with its defaults filled. */
export interface QueueOptions {
  connection: string
  table: string
  concurrency: number
  maxAttempts: number
}

export const QUEUE_DEFAULTS: QueueOptions = {
  connection: "default",
  table: "_hamur_queue",
  concurrency: 4,
  maxAttempts: 3,
}

/** A claimed row stays locked this long; the worker renews the lock while its run goes on. */
export const LOCK_MS = 5 * 60_000
const RENEW_MS = LOCK_MS / 5
const BACKOFF_MS = 10_000
const BACKOFF_MAX_MS = 60 * 60_000
const POLL_MS = 1000
const ERROR_LENGTH = 4000
const LOST = "the run did not end before its lock expired: the process running it stopped"

/** A row of the queue table; times are ms since the epoch. */
export interface QueueRow {
  id: string
  task: string
  payload: string
  runAt: number
  attempts: number
  lastError: string | null
  lockedUntil: number | null
  createdAt: number
  failedAt: number | null
}

/** A row this worker holds; `attempts` counts this run, and `claim` is the row's claim count, which only grows: the row is written only while it still has that count. */
export interface ClaimedRow {
  id: string
  task: string
  payload: string
  attempts: number
  claim: number
}

/** What `retry` did: `due`, no failed row of that id (`missing`), or a row still locked by a run until `until`. */
export type RetryResult = { state: "due" } | { state: "missing" } | { state: "locked"; until: number }

export interface QueueTable {
  readonly maxAttempts: number
  /** `CREATE TABLE IF NOT EXISTS` and its index, once per table object. */
  ensure(): Promise<void>
  insert(task: string, payload: string, delaySeconds: number): Promise<string>
  /** Up to `limit` due rows, locked for `LOCK_MS` and their `attempts` and `claims` raised, in one transaction. */
  claim(limit: number): Promise<ClaimedRow[]>
  /** Extends the lock; `false` when another claim took the row, or its run has ended. */
  renew(row: ClaimedRow): Promise<boolean>
  /** Deletes the row of a run that resolved; after a throw, sets it due after the backoff, or keeps it failed after `maxAttempts`. */
  finish(row: ClaimedRow, failure?: { error: unknown }): Promise<void>
  failed(): Promise<QueueRow[]>
  /** Sets a failed row due now with its attempts at 0, unless a run still holds its lock. */
  retry(id: string): Promise<RetryResult>
}

/** The wait before the next run of a row whose `attempts`-th run threw: 10 s, doubled each time, at most 1 h. */
export function backoff(attempts: number): number {
  return Math.min(BACKOFF_MS * 2 ** Math.max(attempts - 1, 0), BACKOFF_MAX_MS)
}

type Runner = Pick<Database, "sql" | "run">

/** A statement written with `?` for every value; `Database` turns them into the dialect's placeholders. */
function template(sql: string): TemplateStringsArray {
  const parts = sql.split("?")
  return Object.assign(parts, { raw: parts })
}

const all = (db: Runner, sql: string, params: unknown[] = []) =>
  db.sql<Record<string, unknown>>(template(sql), ...(params as never[]))
const write = (db: Runner, sql: string, params: unknown[] = []) => db.run(template(sql), ...(params as never[]))

const COLUMNS: Record<Dialect, { id: string; task: string; text: string; time: string; count: string }> = {
  sqlite: { id: "TEXT", task: "TEXT", text: "TEXT", time: "INTEGER", count: "INTEGER" },
  postgres: { id: "TEXT", task: "TEXT", text: "TEXT", time: "BIGINT", count: "INTEGER" },
  mysql: { id: "VARCHAR(36)", task: "VARCHAR(255)", text: "LONGTEXT", time: "BIGINT", count: "INT" },
}

const nullable = (value: unknown): number | null => (value === null || value === undefined ? null : Number(value))

function message(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error)
  return text.length > ERROR_LENGTH ? `${text.slice(0, ERROR_LENGTH)}…` : text
}

/**
 * The queue table `(id, task, payload, run_at, attempts, last_error, locked_until, created_at, failed_at)` on one
 * connection, in its dialect's SQL. A claim selects due rows with `FOR UPDATE SKIP LOCKED` on postgres and mysql, and inside
 * sqlite's `BEGIN IMMEDIATE`, so one row goes to one worker across processes.
 */
export function createQueueTable(
  database: () => Database,
  options: Pick<QueueOptions, "table" | "maxAttempts">,
  now: () => number = Date.now,
): QueueTable {
  const { table, maxAttempts } = options
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)) throw new DiagnosticError(HAMUR_E5558, { table: JSON.stringify(table) })
  let ready: Promise<Database> | undefined

  const quote = (dialect: Dialect, name: string) => (dialect === "mysql" ? `\`${name}\`` : `"${name}"`)
  const indexName = `${table}_due`.slice(0, 63)

  const open = (): Promise<Database> =>
    (ready ??= (async () => {
      const db = database()
      const t = quote(db.dialect, table)
      const type = COLUMNS[db.dialect]
      const inline = db.dialect === "mysql" ? `, INDEX ${quote("mysql", indexName)} (failed_at, run_at)` : ""
      try {
        await db.exec(
          `CREATE TABLE IF NOT EXISTS ${t} (id ${type.id} NOT NULL PRIMARY KEY, task ${type.task} NOT NULL, payload ${type.text} NOT NULL, run_at ${type.time} NOT NULL, attempts ${type.count} NOT NULL DEFAULT 0, claims ${type.count} NOT NULL DEFAULT 0, last_error ${type.text}, locked_until ${type.time}, created_at ${type.time} NOT NULL, failed_at ${type.time}${inline})`,
        )
      } catch (error) {
        // two processes creating the table at once: the loser fails on the catalog, and the table is there
        try {
          await db.exec(`SELECT 1 FROM ${t} WHERE 1 = 0`)
        } catch {
          throw error
        }
      }
      if (db.dialect !== "mysql") {
        try {
          await db.exec(`CREATE INDEX IF NOT EXISTS ${quote(db.dialect, indexName)} ON ${t} (failed_at, run_at)`)
        } catch (error) {
          const found =
            db.dialect === "postgres"
              ? await all(db, "SELECT 1 AS found FROM pg_indexes WHERE tablename = ? AND indexname = ?", [
                  table,
                  indexName,
                ])
              : []
          if (!found.length) throw error
        }
      }
      return db
    })().catch((error: unknown) => {
      ready = undefined
      throw error
    }))

  const named = async () => {
    const db = await open()
    return { db, t: quote(db.dialect, table) }
  }

  const row = (raw: Record<string, unknown>): QueueRow => ({
    id: String(raw.id),
    task: String(raw.task),
    payload: String(raw.payload),
    runAt: Number(raw.run_at),
    attempts: Number(raw.attempts),
    lastError: raw.last_error === null || raw.last_error === undefined ? null : String(raw.last_error),
    lockedUntil: nullable(raw.locked_until),
    createdAt: Number(raw.created_at),
    failedAt: nullable(raw.failed_at),
  })

  return {
    maxAttempts,
    async ensure() {
      await open()
    },
    async insert(task, payload, delaySeconds) {
      const { db, t } = await named()
      const id = crypto.randomUUID()
      const at = now()
      await write(db, `INSERT INTO ${t} (id, task, payload, run_at, attempts, created_at) VALUES (?, ?, ?, ?, 0, ?)`, [
        id,
        task,
        payload,
        at + delaySeconds * 1000,
        at,
      ])
      return id
    },
    async claim(limit) {
      const { db, t } = await named()
      const at = now()
      const lock = db.dialect === "sqlite" ? "" : " FOR UPDATE SKIP LOCKED"
      const count = Math.max(1, Math.floor(limit))
      return db.transaction(async (tx: Transaction) => {
        const due = await all(
          tx,
          `SELECT id, task, payload, attempts, claims FROM ${t} WHERE failed_at IS NULL AND run_at <= ? AND (locked_until IS NULL OR locked_until <= ?) ORDER BY run_at, created_at LIMIT ${count}${lock}`,
          [at, at],
        )
        const claimed: ClaimedRow[] = []
        for (const found of due) {
          const id = String(found.id)
          await write(
            tx,
            `UPDATE ${t} SET locked_until = ?, attempts = attempts + 1, claims = claims + 1 WHERE id = ?`,
            [at + LOCK_MS, id],
          )
          claimed.push({
            id,
            task: String(found.task),
            payload: String(found.payload),
            attempts: Number(found.attempts) + 1,
            claim: Number(found.claims) + 1,
          })
        }
        return claimed
      })
    },
    async renew(claimed) {
      const { db, t } = await named()
      const result = await write(
        db,
        `UPDATE ${t} SET locked_until = ? WHERE id = ? AND claims = ? AND locked_until IS NOT NULL`,
        [now() + LOCK_MS, claimed.id, claimed.claim],
      )
      return result.changes > 0
    },
    async finish(claimed, failure) {
      const { db, t } = await named()
      if (!failure) {
        await write(db, `DELETE FROM ${t} WHERE id = ? AND claims = ?`, [claimed.id, claimed.claim])
        return
      }
      const at = now()
      if (claimed.attempts >= maxAttempts) {
        await write(
          db,
          `UPDATE ${t} SET failed_at = ?, last_error = ?, locked_until = NULL WHERE id = ? AND claims = ?`,
          [at, message(failure.error), claimed.id, claimed.claim],
        )
        return
      }
      await write(db, `UPDATE ${t} SET run_at = ?, last_error = ?, locked_until = NULL WHERE id = ? AND claims = ?`, [
        at + backoff(claimed.attempts),
        message(failure.error),
        claimed.id,
        claimed.claim,
      ])
    },
    async failed() {
      const { db, t } = await named()
      const rows = await all(
        db,
        `SELECT id, task, payload, run_at, attempts, last_error, locked_until, created_at, failed_at FROM ${t} WHERE failed_at IS NOT NULL ORDER BY failed_at, id`,
      )
      return rows.map(row)
    },
    async retry(id) {
      const { db, t } = await named()
      const at = now()
      const result = await write(
        db,
        `UPDATE ${t} SET failed_at = NULL, attempts = 0, run_at = ?, locked_until = NULL WHERE id = ? AND failed_at IS NOT NULL AND (locked_until IS NULL OR locked_until <= ?)`,
        [at, id, at],
      )
      if (result.changes > 0) return { state: "due" }
      const [found] = await all(db, `SELECT failed_at, locked_until FROM ${t} WHERE id = ?`, [id])
      const until = nullable(found?.locked_until)
      if (found && nullable(found.failed_at) !== null && until !== null && until > at) return { state: "locked", until }
      return { state: "missing" }
    },
  }
}

export interface QueueWorkerOptions {
  concurrency: number
  /** One run of a claimed row: what it threw, else `undefined`; it never rejects. */
  run(row: ClaimedRow): Promise<{ error: unknown } | undefined>
  /** Where a failed claim or write goes; the worker claims again at its next poll. */
  error(error: unknown): void
  pollMs?: number
  /** How often the lock of each held run is renewed (default 1 min). */
  renewMs?: number
}

export interface QueueWorker {
  /** Claims now instead of at the next poll (after a local insert). */
  wake(): void
  /** Stops claiming and resolves once the runs it holds ended; a run cut short is claimed again once its lock expired. */
  stop(): Promise<void>
}

/** Claims due rows up to `concurrency` runs at once, every `pollMs` (1 s) and as soon as a run ends, and renews the lock of each run it holds. */
export function startQueueWorker(queue: QueueTable, options: QueueWorkerOptions): QueueWorker {
  const { concurrency, run, error } = options
  const pollMs = options.pollMs ?? POLL_MS
  /** Keyed by claim, not by row: the same row claimed again after its lock expired is another entry. */
  const running = new Map<string, { row: ClaimedRow; lost: boolean; ended: boolean; done: Promise<void> }>()
  let stopped = false
  let claiming: Promise<void> | undefined
  let again = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const renewal = setInterval(() => {
    for (const held of running.values()) {
      if (held.lost || held.ended) continue
      void queue.renew(held.row).then((kept) => {
        if (kept || held.lost || held.ended) return
        held.lost = true
        error(
          new Error(
            `Task run ${held.row.id} (${held.row.task}) lost its lock to another claim; its result will not be written`,
          ),
        )
      }, error)
    }
  }, options.renewMs ?? RENEW_MS)

  const schedule = (ms: number): void => {
    if (stopped) return
    if (claiming) {
      again = true
      return
    }
    if (timer !== undefined) {
      if (ms > 0) return
      clearTimeout(timer)
    }
    timer = setTimeout(() => {
      timer = undefined
      const polling = poll()
      claiming = polling.then(() => {})
      void polling.then((next) => {
        claiming = undefined
        if (next !== undefined) schedule(again ? 0 : next)
      })
    }, ms)
  }

  const start = (row: ClaimedRow): void => {
    const key = `${row.id}\0${row.claim}`
    const held = { row, lost: false, ended: false, done: Promise.resolve() }
    running.set(key, held)
    held.done = (async () => {
      const failure = row.attempts > queue.maxAttempts ? { error: new Error(LOST) } : await run(row)
      held.ended = true
      await queue.finish(row, failure)
    })()
      .catch(error)
      .finally(() => {
        running.delete(key)
        schedule(0)
      })
  }

  /** Claims what fits; resolves to the wait before the next claim, `undefined` when every slot is taken (a run's end claims again). */
  const poll = async (): Promise<number | undefined> => {
    const free = concurrency - running.size
    if (stopped || free <= 0) return undefined
    again = false
    let rows: ClaimedRow[] = []
    try {
      rows = await queue.claim(free)
    } catch (failure) {
      error(failure)
    }
    for (const row of rows) start(row)
    return rows.length > 0 && rows.length === free ? 0 : pollMs
  }

  schedule(0)
  return {
    wake: () => schedule(0),
    async stop() {
      stopped = true
      clearTimeout(timer)
      timer = undefined
      await claiming
      clearInterval(renewal)
      await Promise.all([...running.values()].map((held) => held.done))
    },
  }
}
