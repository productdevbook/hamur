import type { Dialect, RunResult, Secret } from "../types.ts"

/** Another process may hold the write lock (the previous `hamur dev` generation, `hamur db migrate`); wait for it, not fail. */
export const BUSY_TIMEOUT = 5000

const isBusy = (error: unknown) => {
  const { code, errcode, message } = (error ?? {}) as { code?: unknown; errcode?: unknown; message?: unknown }
  return code === "SQLITE_BUSY" || errcode === 5 || (typeof message === "string" && /database is locked/.test(message))
}

/** SQLite answers BUSY at once, without the busy timeout, while another connection switches the journal mode; retried as the storage driver does. */
export function journalWal(run: (text: string) => void): void {
  const pause = new Int32Array(new SharedArrayBuffer(4))
  for (let attempt = 1; ; attempt++) {
    try {
      run("PRAGMA journal_mode = WAL")
      return
    } catch (error) {
      if (!isBusy(error) || attempt === 100) throw error
      Atomics.wait(pause, 0, 0, 10)
    }
  }
}

/** What one connection, or one transaction on it, runs: text with the dialect's placeholders and the bound values in order. */
export interface ConnectorSession {
  all(text: string, params: unknown[]): Promise<Record<string, unknown>[]>
  run(text: string, params: unknown[]): Promise<RunResult>
  exec(text: string): Promise<void>
}

/** A session inside a transaction. */
export interface TransactionSession extends ConnectorSession {
  /** Runs `fn` in a savepoint: released when it resolves, rolled back to and rethrown when it rejects. */
  savepoint<R>(fn: (session: ConnectorSession) => Promise<R>): Promise<R>
}

/** One connection held for a whole migration run. */
export interface ReservedSession extends ConnectorSession {
  /** A transaction on this same connection; `BEGIN IMMEDIATE` on sqlite. */
  transaction<R>(fn: (session: ConnectorSession) => Promise<R>): Promise<R>
}

/** One statement of a connector's own batch: `all` resolves to rows, `run` to the rows written. */
export interface BatchStatement {
  kind: "all" | "run"
  text: string
  params: unknown[]
}

/** The code that runs one connection's queries on one backend. */
export interface Connector extends ConnectorSession {
  /** Commits when `fn` resolves, rolls back and rethrows when it rejects. */
  transaction<R>(fn: (session: TransactionSession) => Promise<R>): Promise<R>
  /** Runs `fn` on one connection (a pool's reserved one, or SQLite's only one) and gives it back when `fn` settles. */
  reserve<R>(fn: (session: ReservedSession) => Promise<R>): Promise<R>
  /** The backend's own atomic batch in one round trip (D1's); without it `batch` runs in a transaction. */
  batch?(statements: BatchStatement[]): Promise<Array<Record<string, unknown>[] | RunResult>>
  /** The process shares no connection (D1: every statement is a request of its own), so statements take no process lock. */
  readonly concurrent?: boolean
  close(): Promise<void>
}

/** The options a connector opens with: `url` already read from the runtime config, `path` and `binding` as configured, `client` bundled. */
export interface ConnectorOptions {
  name: string
  dialect: Dialect
  url?: string
  path?: string
  binding?: string
  /** The Postgres `search_path` the connection sets when it opens. */
  searchPath?: string
  /** The most connections the pool holds; `Bun.SQL`'s own default without it. */
  max?: number
  /** Imports the connection's client file. */
  client?: ClientLoader
}

export type ClientLoader = () => Promise<unknown>

/** The dialect a literal url names by its scheme, else postgres. */
export function dialectOf(url: Secret | undefined): Dialect {
  if (typeof url !== "string") return "postgres"
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url)?.[1]?.toLowerCase()
  if (scheme === "mysql" || scheme === "mariadb") return "mysql"
  if (scheme === "sqlite" || scheme === "file") return "sqlite"
  return "postgres"
}

export type OpenConnector = (options: ConnectorOptions) => Connector | Promise<Connector>

/** `lastInsertRowid` of `bun:sqlite` and `Bun.SQL`: a number, a decimal string above `Number.MAX_SAFE_INTEGER`, none when null. */
export function insertId(value: number | bigint | string | null | undefined): number | string | undefined {
  if (value === null || value === undefined) return undefined
  if (typeof value === "bigint")
    return value <= BigInt(Number.MAX_SAFE_INTEGER) && value >= BigInt(Number.MIN_SAFE_INTEGER)
      ? Number(value)
      : String(value)
  return value
}
