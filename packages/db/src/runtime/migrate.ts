import { DiagnosticError } from "hamur/server/internal"
import type { Database, Dialect } from "../types.ts"
import type { ConnectorSession, ReservedSession } from "./connector.ts"
import { reserveConnection } from "./database.ts"
import { HAMUR_E5538 } from "../diagnostics/HAMUR_E5538.ts"
import { HAMUR_E5539 } from "../diagnostics/HAMUR_E5539.ts"
import { HAMUR_E5579 } from "../diagnostics/HAMUR_E5579.ts"

/** One SQL file of a connection, read and hashed by the build. */
export interface Migration {
  /** The number, as written: `0001`. */
  id: string
  /** The module that owns the file; its numbers are its own, recorded as `<namespace>:<number>`. The app's files have none. */
  namespace?: string
  /** The rest of the name: `init`. */
  name: string
  /** `0001_init.sql`. */
  file: string
  sql: string
  /** SHA-256 hex of `sql` with CRLF turned into LF. */
  checksum: string
}

export interface MigrationRow {
  namespace?: string
  /** The number, without the namespace. */
  id: string
  name: string
  checksum: string
  applied_at: string
}

export interface MigrateOptions {
  /** An applied migration whose file is gone; a rollback deploy has fewer files, so it is not an error. */
  warn?: (message: string) => void
  applied?: (migration: Migration, ms: number) => void
  /** How long a run waits for another instance's lock, in ms. */
  lockTimeout?: number
}

export type MigrationState =
  | { id: string; namespace?: string; name: string; state: "applied"; appliedAt: string }
  | { id: string; namespace?: string; name: string; state: "pending" | "changed" | "missing file" }

const TABLE = "_hamur_migrations"
const LOCK_TIMEOUT = 60_000
/** A fixed `pg_advisory_lock` key: the bytes of "hamurmig" as a signed 64-bit integer. */
const PG_LOCK_KEY = "8316297378322540903"

const CREATE: Record<Dialect, string> = {
  sqlite: `create table if not exists ${TABLE} (id text primary key, name text not null, checksum text not null, applied_at text not null)`,
  postgres: `create table if not exists ${TABLE} (id text primary key, name text not null, checksum text not null, applied_at text not null)`,
  // MySQL cannot index a TEXT column without a prefix length.
  mysql: `create table if not exists ${TABLE} (id varchar(64) primary key, name varchar(255) not null, checksum char(64) not null, applied_at varchar(32) not null)`,
}

const EXISTS: Record<Dialect, string> = {
  sqlite: `select count(*) as n from sqlite_master where type = 'table' and name = '${TABLE}'`,
  postgres: `select count(*)::int as n from information_schema.tables where table_schema = current_schema() and table_name = '${TABLE}'`,
  mysql: `select count(*) as n from information_schema.tables where table_schema = database() and table_name = '${TABLE}'`,
}

/** A migration file's text without the UTF-8 BOM an editor may add, which SQLite and Postgres would read as part of a name. */
export const withoutBom = (text: string) => (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)

/** SHA-256 hex of the file without a BOM and with CRLF turned into LF, so neither an editor nor a Windows checkout changes it. */
export async function checksumOf(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(withoutBom(text).replace(/\r\n/g, "\n")),
  )
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
}

/**
 * MySQL: the statements of a file, split at `;` outside quotes, backticks and comments, comments dropped. Bun's docs do not say
 * that a multi-statement `.simple()` on MySQL rejects for a later statement's error, so each statement runs on its own. A routine
 * body holding `;` is split too and fails as a syntax error.
 */
export function mysqlStatements(sql: string): string[] {
  const statements: string[] = []
  let current = ""
  for (let i = 0; i < sql.length; i++) {
    const char = sql[i]!
    const next = sql[i + 1]
    if (char === "'" || char === '"' || char === "`") {
      let end = i + 1
      while (end < sql.length) {
        if (sql[end] === "\\" && char !== "`") end += 2
        else if (sql[end] === char && sql[end + 1] === char) end += 2
        else if (sql[end] === char) break
        else end++
      }
      current += sql.slice(i, end + 1)
      i = end
    } else if ((char === "-" && next === "-" && (sql[i + 2] === undefined || /\s/.test(sql[i + 2]!))) || char === "#") {
      while (i < sql.length && sql[i] !== "\n") i++
      current += "\n"
    } else if (char === "/" && next === "*") {
      const end = sql.indexOf("*/", i + 2)
      const stop = end < 0 ? sql.length : end + 2
      // MySQL runs a versioned comment (`/*!40101 SET … */`) and reads an optimizer hint (`/*+ … */`); they stay.
      current += sql[i + 2] === "!" || sql[i + 2] === "+" ? sql.slice(i, stop) : " "
      i = stop - 1
    } else if (char === ";") {
      if (current.trim()) statements.push(current.trim())
      current = ""
    } else current += char
  }
  if (current.trim()) statements.push(current.trim())
  return statements
}

const placeholder = (dialect: Dialect, n: number) => (dialect === "postgres" ? `$${n}` : "?")

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

const isBusy = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "SQLITE_BUSY" || /database is locked/.test(messageOf(error))

/** SQLite refuses text with no statement; a file of comments (as `hamur db new` writes it) is recorded without running. */
function hasStatement(sql: string): boolean {
  return (
    sql
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/--[^\n]*/g, "")
      .trim() !== ""
  )
}

const changed = (migration: Migration) => new Error(`Migration ${migration.file} changed after it was applied`)

/** `0002` and `00002` are one number; the same number of two namespaces is two migrations. */
const numberOf = ({ namespace, id }: { namespace?: string; id: string }) =>
  `${namespace === undefined ? "" : `${namespace}:`}${BigInt(id)}`

/** What the table's `id` column holds: the number, or `<namespace>:<number>`. */
const rowId = ({ namespace, id }: { namespace?: string; id: string }) =>
  namespace === undefined ? id : `${namespace}:${id}`

const fileOf = (row: MigrationRow) => `${row.id}_${row.name}.sql`

/** A migration as a log or a status line names it: `0002_add_tags`, `cms:0001_tenants` for a module's. */
export const labelOf = ({ namespace, id, name }: { namespace?: string; id: string; name: string }) =>
  `${namespace === undefined ? "" : `${namespace}:`}${id}_${name}`

/** A migration's file as the task and the d1 output name it; a module's files sort before the app's, as they apply first. */
export const outputFileOf = ({ namespace, file }: Pick<Migration, "namespace" | "file">) =>
  namespace === undefined ? file : `0000_${namespace}_${file}`

/** The modules' migrations first, by namespace, then the app's; each in number order. */
export function compareMigrations(
  a: { namespace?: string; id: string; file?: string },
  b: { namespace?: string; id: string; file?: string },
): number {
  if (a.namespace !== b.namespace) {
    if (a.namespace === undefined) return 1
    if (b.namespace === undefined) return -1
    return a.namespace < b.namespace ? -1 : 1
  }
  return compareIds(a.id, b.id) || (a.file ?? "").localeCompare(b.file ?? "")
}

async function readRows(session: ConnectorSession, dialect: Dialect): Promise<MigrationRow[]> {
  const [exists] = await session.all(EXISTS[dialect], [])
  if (!Number(exists?.n)) return []
  const rows = await session.all(`select id, name, checksum, applied_at from ${TABLE}`, [])
  return rows.map((row) => ({
    ...splitRowId(String(row.id)),
    name: String(row.name),
    checksum: String(row.checksum),
    applied_at: String(row.applied_at),
  }))
}

function splitRowId(id: string): { namespace?: string; id: string } {
  const colon = id.indexOf(":")
  return colon < 0 ? { id } : { namespace: id.slice(0, colon), id: id.slice(colon + 1) }
}

const sameFile = (row: MigrationRow, migration: Migration) =>
  row.checksum === migration.checksum && row.name === migration.name

/** Takes the run's lock on `session` and returns its release. */
async function lock(
  db: Database,
  session: ReservedSession,
  timeout: number,
  failed: () => Error,
): Promise<() => Promise<void>> {
  if (db.dialect === "sqlite") {
    const [row] = await session.all("PRAGMA busy_timeout", [])
    const previous = Number(row?.timeout ?? 0)
    await session.exec(`PRAGMA busy_timeout = ${Math.round(timeout)}`)
    return () => session.exec(`PRAGMA busy_timeout = ${previous}`)
  }
  if (db.dialect === "mysql") {
    // A lock name is server-wide and at most 64 characters: one per database, its name cut to fit.
    const name = `concat('${TABLE}.', left(database(), 45))`
    const [row] = await session.all(`select GET_LOCK(${name}, ${Math.ceil(timeout / 1000)}) as locked`, [])
    if (Number(row?.locked) !== 1) throw failed()
    return async () => void (await session.all(`select RELEASE_LOCK(${name}) as released`, []))
  }
  // pg_advisory_lock waits without a bound unless the session's lock_timeout changes; polling the try form keeps the session as it is.
  const deadline = Date.now() + timeout
  for (;;) {
    const [row] = await session.all(`select pg_try_advisory_lock(${PG_LOCK_KEY}) as locked`, [])
    if (row?.locked === true) break
    if (Date.now() >= deadline) throw failed()
    await new Promise((done) => setTimeout(done, Math.min(200, Math.max(0, deadline - Date.now()))))
  }
  return async () => void (await session.all(`select pg_advisory_unlock(${PG_LOCK_KEY}) as released`, []))
}

/**
 * The checks before anything runs: an applied file that changed, a pending file that is an applied one renamed, a
 * pending file numbered below the highest applied one. Warns for each applied file that is gone.
 */
function checkFiles(
  name: string,
  rows: Map<string, MigrationRow>,
  migrations: readonly Migration[],
  warn: MigrateOptions["warn"],
): void {
  const files = new Set(migrations.map(numberOf))
  const missing = [...rows.entries()].filter(([number]) => !files.has(number)).map(([, row]) => row)
  for (const migration of migrations) {
    const row = rows.get(numberOf(migration))
    if (row && !sameFile(row, migration)) throw changed(migration)
  }
  const pending = migrations.filter((migration) => !rows.has(numberOf(migration)))
  for (const migration of pending) {
    const renamed = missing.find((row) => row.namespace === migration.namespace && row.checksum === migration.checksum)
    if (renamed) throw new DiagnosticError(HAMUR_E5538, { file: migration.file, renamed: fileOf(renamed) })
  }
  for (const migration of pending) {
    const highest = [...rows.values()]
      .filter((row) => row.namespace === migration.namespace)
      .sort((a, b) => compareIds(a.id, b.id))
      .at(-1)
    if (highest && compareIds(migration.id, highest.id) < 0) {
      throw new DiagnosticError(HAMUR_E5579, { file: migration.file, highest: fileOf(highest), id: highest.id })
    }
  }
  for (const row of missing) warn?.(`Migration ${fileOf(row)} is applied on "${name}" but its file is missing`)
}

/**
 * Applies each pending migration of `db` once, in the order given, on one connection under the dialect's lock; returns
 * those this run applied. The checks of `checkFiles` fail before anything runs; a failed file stops the run, its own transaction
 * rolled back (except on mysql) and the earlier ones kept.
 */
export function migrate(
  db: Database,
  migrations: readonly Migration[],
  options: MigrateOptions = {},
): Promise<Migration[]> {
  const { dialect } = db
  const timeout = options.lockTimeout ?? LOCK_TIMEOUT
  const waited = () =>
    new Error(`Migrations of "${db.name}" waited ${Math.round(timeout / 1000)} s for another instance's lock`)
  const sqliteLocked = <T>(work: () => Promise<T>): Promise<T> =>
    work().catch((error: unknown) => {
      throw dialect === "sqlite" && isBusy(error) ? waited() : error
    })
  const insert = `insert into ${TABLE} (id, name, checksum, applied_at) values (${[1, 2, 3, 4].map((n) => placeholder(dialect, n)).join(", ")})`

  const apply = async (session: ConnectorSession, migration: Migration) => {
    try {
      if (dialect === "mysql") for (const statement of mysqlStatements(migration.sql)) await session.exec(statement)
      else if (hasStatement(migration.sql)) await session.exec(migration.sql)
      await session.run(insert, [rowId(migration), migration.name, migration.checksum, new Date().toISOString()])
    } catch (error) {
      const tail = dialect === "mysql" ? " (mysql commits DDL one statement at a time; check the database)" : ""
      throw new DiagnosticError(
        HAMUR_E5539,
        { file: migration.file, error: messageOf(error), tail },
        {
          cause: error,
        },
      )
    }
  }

  return reserveConnection(db, async (session) => {
    const release = await lock(db, session, timeout, waited)
    let failed = false
    try {
      await sqliteLocked(() => session.exec(CREATE[dialect]))
      const rows = new Map((await readRows(session, dialect)).map((row) => [numberOf(row), row]))
      checkFiles(db.name, rows, migrations, options.warn)
      const applied: Migration[] = []
      for (const migration of migrations) {
        if (rows.has(numberOf(migration))) continue
        const started = performance.now()
        const ran =
          dialect === "mysql"
            ? (await apply(session, migration), true)
            : await sqliteLocked(() =>
                session.transaction(async (tx) => {
                  if (dialect === "sqlite") {
                    const [again] = await tx.all(`select name, checksum from ${TABLE} where id = ?`, [rowId(migration)])
                    if (again) {
                      if (again.checksum !== migration.checksum || again.name !== migration.name)
                        throw changed(migration)
                      return false
                    }
                  }
                  await apply(tx, migration)
                  return true
                }),
              )
        if (!ran) continue
        applied.push(migration)
        options.applied?.(migration, performance.now() - started)
      }
      return applied
    } catch (error) {
      failed = true
      throw error
    } finally {
      // After a failure the run's own error is the one to report; the lock goes with the connection anyway.
      await release().catch((error: unknown) => {
        if (!failed) throw error
        options.warn?.(`Releasing the migration lock of "${db.name}" failed: ${messageOf(error)}`)
      })
    }
  })
}

/** Every migration of `db` and its state, in id order; reads, never writes. */
export function migrationStatus(db: Database, migrations: readonly Migration[]): Promise<MigrationState[]> {
  return reserveConnection(db, async (session) => {
    const rows = new Map((await readRows(session, db.dialect)).map((row) => [numberOf(row), row]))
    const states: MigrationState[] = migrations.map((migration) => {
      const { id, namespace, name } = migration
      const row = rows.get(numberOf(migration))
      if (!row) return { id, namespace, name, state: "pending" }
      if (!sameFile(row, migration)) return { id, namespace, name, state: "changed" }
      return { id, namespace, name, state: "applied", appliedAt: row.applied_at }
    })
    const files = new Set(migrations.map(numberOf))
    for (const [number, row] of rows)
      if (!files.has(number))
        states.push({ id: row.id, namespace: row.namespace, name: row.name, state: "missing file" })
    return states.sort(compareMigrations)
  })
}

/** Migration numbers in numeric order: `0009` before `0010`, `9999` before `10000`. */
export function compareIds(a: string, b: string): number {
  const x = BigInt(a)
  const y = BigInt(b)
  return x < y ? -1 : x > y ? 1 : 0
}
