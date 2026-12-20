// The augmentation alone does not load "hamur" under TS 7.
import type {} from "hamur"
import type { HamurContext } from "hamur/kit"
import type { Secret } from "hamur/server"
import type { createSqlFragment } from "hamur/server/internal"

export type Dialect = "sqlite" | "postgres" | "mysql"

export type { Secret }

/** `hamur/server`'s `SqlFragment`, named through the entry that holds its symbol so both resolve to one declaration. */
export type SqlFragment = ReturnType<typeof createSqlFragment>

export type Connection = (
  | { connector: "bun-sql"; url?: Secret; dialect?: Dialect }
  | { connector: "bun-sqlite"; path: string }
  | { connector: "node-sqlite"; path: string }
  | { connector: "d1"; binding: string }
  | { connector: "client"; dialect: Dialect; client: string }
) & { dev?: Connection }

/** A connection `openDatabase` opens at run time. */
export type RuntimeConnection =
  | { connector: "bun-sqlite"; path: string }
  | { connector: "node-sqlite"; path: string }
  | { connector: "bun-sql"; url: Secret; searchPath?: string; max?: number }

export interface DbConfig {
  migrate?: "dev" | "start" | "build" | false
  connections?: Record<string, Connection>
}

/** One connection as the build resolved it: the connector, its dialect and the options the connector opens with. */
export interface ResolvedConnection {
  connector: Connection["connector"]
  dialect: Dialect
  url?: Secret
  path?: string
  binding?: string
  /** The client file as configured, relative to `rootDir`. */
  client?: string
  /** Replaces this connection under `hamur dev` and in the prerender; the build reads it and does not pass it on. */
  dev?: ResolvedConnection
}

export interface ResolvedDbOptions {
  migrate: "dev" | "start" | "build" | false
  /** The configured connections; `default` is added by `setupConnections` when the preset has a database of its own. */
  connections: Record<string, ResolvedConnection>
}

export type DbSetup = (options: ResolvedDbOptions, hamur: HamurContext) => void | Promise<void>

export type SqlValue = string | number | bigint | boolean | null | Date | Uint8Array | readonly SqlValue[]

export interface RunResult {
  changes: number
  lastInsertId?: number | string
}

export interface Query<R> extends PromiseLike<R> {
  /** The statement with the dialect's placeholders: `$1 … $n` on postgres, `?` on sqlite and mysql. */
  readonly text: string
  readonly values: readonly SqlValue[]
}

export interface Database {
  readonly name: string
  readonly dialect: Dialect
  sql<T = Record<string, unknown>>(strings: TemplateStringsArray, ...values: Array<SqlValue | SqlFragment>): Query<T[]>
  first<T = Record<string, unknown>>(
    strings: TemplateStringsArray,
    ...values: Array<SqlValue | SqlFragment>
  ): Query<T | undefined>
  run(strings: TemplateStringsArray, ...values: Array<SqlValue | SqlFragment>): Query<RunResult>
  exec(text: string): Promise<void>
  batch<const Q extends readonly Query<unknown>[]>(queries: Q): Promise<{ [K in keyof Q]: Awaited<Q[K]> }>
  transaction<R>(fn: (tx: Transaction) => Promise<R>): Promise<R>
  close(): Promise<void>
}

export type Transaction = Omit<Database, "transaction" | "close">

/** The app's own driver adapted to one shape; `text` holds the dialect's placeholders and `params` the values in order. */
export interface DatabaseClient {
  query(
    text: string,
    params: unknown[],
  ): Promise<{ rows: Record<string, unknown>[]; changes?: number; lastInsertId?: number | string }>
  /**
   * One connection held until `release`; `transaction` and `batch` run on it, since a `BEGIN` sent to a pool lands on any connection.
   * `release(error)` gets the error that left the connection in an unknown state (a failed `ROLLBACK`, a failed migration run):
   * the pool should drop it, not hand it out again.
   */
  reserve?(): Promise<{ query: DatabaseClient["query"]; release(error?: Error): void | Promise<void> }>
  end?(): Promise<void>
}

declare module "hamur" {
  interface HamurHooks {
    /** A module adds a directory of `<number>_<name>.sql` files for a connection, under its own `namespace` so its numbers never meet the app's. */
    "db:migrations:dirs": (dirs: Array<{ connection: string; dir: string; namespace?: string }>) => void | Promise<void>
  }
}
