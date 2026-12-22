// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/db
declare module "@hamur/db" {
  export type Connection = (
    | {
        connector: "bun-sql"
        url?: Secret
        dialect?: Dialect
      }
    | {
        connector: "bun-sqlite"
        path: string
      }
    | {
        connector: "node-sqlite"
        path: string
      }
    | {
        connector: "d1"
        binding: string
      }
    | {
        connector: "client"
        dialect: Dialect
        client: string
      }
  ) & {
    dev?: Connection
  }
  export interface Database {
    readonly name: string
    readonly dialect: Dialect
    sql<T = Record<string, unknown>>(
      strings: TemplateStringsArray,
      ...values: Array<SqlValue | SqlFragment>
    ): Query<T[]>
    first<T = Record<string, unknown>>(
      strings: TemplateStringsArray,
      ...values: Array<SqlValue | SqlFragment>
    ): Query<T | undefined>
    run(strings: TemplateStringsArray, ...values: Array<SqlValue | SqlFragment>): Query<RunResult>
    exec(text: string): Promise<void>
    batch<const Q extends readonly Query<unknown>[]>(
      queries: Q,
    ): Promise<{
      [K in keyof Q]: Awaited<Q[K]>
    }>
    transaction<R>(fn: (tx: Transaction) => Promise<R>): Promise<R>
    close(): Promise<void>
  }
  export interface DatabaseClient {
    query(
      text: string,
      params: unknown[],
    ): Promise<{
      rows: Record<string, unknown>[]
      changes?: number
      lastInsertId?: number | string
    }>
    reserve?(): Promise<{
      query: DatabaseClient["query"]
      release(error?: Error): void | Promise<void>
    }>
    end?(): Promise<void>
  }
  export type DatabaseName = keyof HamurDatabases extends never ? string : keyof HamurDatabases & string
  export interface DbConfig {
    migrate?: "dev" | "start" | "build" | false
    connections?: Record<string, Connection>
  }
  export type DefaultDatabase = "default" extends DatabaseName ? "default" : DatabaseName
  type Dialect = "sqlite" | "postgres" | "mysql"
  export interface HamurDatabases {}
  export type Insert<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> = [InsertOf<T, C>] extends [
    never,
  ]
    ? Record<string, unknown>
    : InsertOf<T, C>
  type InsertOf<T, C> = C extends keyof HamurDatabases
    ? HamurDatabases[C] extends {
        inserts: infer Inserts
      }
      ? T extends keyof Inserts
        ? Inserts[T]
        : never
      : never
    : never
  export interface Query<R> extends PromiseLike<R> {
    readonly text: string
    readonly values: readonly SqlValue[]
  }
  export type Row<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> = [TableOf<T, C>] extends [never]
    ? Record<string, unknown>
    : TableOf<T, C>
  interface RunResult {
    changes: number
    lastInsertId?: number | string
  }
  export type SqlFragment = ReturnType<typeof createSqlFragment>
  type SqlValue = string | number | bigint | boolean | null | Date | Uint8Array | readonly SqlValue[]
  export type TableName<C extends DatabaseName = DefaultDatabase> = C extends keyof HamurDatabases
    ? HamurDatabases[C] extends {
        tables: infer T
      }
      ? keyof T & string
      : string
    : string
  type TableOf<T, C> = C extends keyof HamurDatabases
    ? HamurDatabases[C] extends {
        tables: infer Tables
      }
      ? T extends keyof Tables
        ? Tables[T]
        : never
      : never
    : never
  export type Transaction = Omit<Database, "transaction" | "close">
  const _default: import("hamur/kit").HamurModule<DbConfig, DbConfig>
  export { _default as default }
}
declare module "hamur" {
  interface HamurHooks {
    "db:migrations:dirs": (
      dirs: Array<{
        connection: string
        dir: string
        namespace?: string
      }>,
    ) => void | Promise<void>
  }
}

// @hamur/db/server
declare module "@hamur/db/server" {
  type ColumnOf<C extends DatabaseName, Tbl extends TableName<C>> = keyof Row<Tbl, C> & string
  interface Database {
    readonly name: string
    readonly dialect: Dialect
    sql<T = Record<string, unknown>>(
      strings: TemplateStringsArray,
      ...values: Array<SqlValue | SqlFragment>
    ): Query<T[]>
    first<T = Record<string, unknown>>(
      strings: TemplateStringsArray,
      ...values: Array<SqlValue | SqlFragment>
    ): Query<T | undefined>
    run(strings: TemplateStringsArray, ...values: Array<SqlValue | SqlFragment>): Query<RunResult>
    exec(text: string): Promise<void>
    batch<const Q extends readonly Query<unknown>[]>(
      queries: Q,
    ): Promise<{
      [K in keyof Q]: Awaited<Q[K]>
    }>
    transaction<R>(fn: (tx: Transaction) => Promise<R>): Promise<R>
    close(): Promise<void>
  }
  interface DatabaseClient {
    query(
      text: string,
      params: unknown[],
    ): Promise<{
      rows: Record<string, unknown>[]
      changes?: number
      lastInsertId?: number | string
    }>
    reserve?(): Promise<{
      query: DatabaseClient["query"]
      release(error?: Error): void | Promise<void>
    }>
    end?(): Promise<void>
  }
  export type DatabaseName = keyof HamurDatabases extends never ? string : keyof HamurDatabases & string
  type DefaultDatabase = "default" extends DatabaseName ? "default" : DatabaseName
  type Dialect = "sqlite" | "postgres" | "mysql"
  type Direction = "asc" | "desc"
  export interface Factory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> {
    readonly make: (n: number, fake: Fake) => Insert<T, C>
  }
  export interface Fake {
    name(): string
    firstName(): string
    lastName(): string
    email(n?: number): string
    word(): string
    words(k: number): string
    sentence(): string
    paragraph(): string
    int(min: number, max: number): number
    float(min: number, max: number): number
    bool(p?: number): boolean
    pick<T>(list: readonly T[]): T
    date(range: { from: Instant; to: Instant }): Date
    uuid(): string
    slug(): string
    url(): string
  }
  interface HamurDatabases {}
  export type Insert<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> = [InsertOf<T, C>] extends [
    never,
  ]
    ? Record<string, unknown>
    : InsertOf<T, C>
  type InsertOf<T, C> = C extends keyof HamurDatabases
    ? HamurDatabases[C] extends {
        inserts: infer Inserts
      }
      ? T extends keyof Inserts
        ? Inserts[T]
        : never
      : never
    : never
  type Instant = Date | string | number
  export interface MigrateOptions {
    warn?: (message: string) => void
    applied?: (migration: Migration, ms: number) => void
    lockTimeout?: number
  }
  export interface Migration {
    id: string
    namespace?: string
    name: string
    file: string
    sql: string
    checksum: string
  }
  export type MigrationState =
    | {
        id: string
        namespace?: string
        name: string
        state: "applied"
        appliedAt: string
      }
    | {
        id: string
        namespace?: string
        name: string
        state: "pending" | "changed" | "missing file"
      }
  type Overrides<T extends TableName<C>, C extends DatabaseName> =
    Partial<Insert<T, C>> | ((n: number) => Partial<Insert<T, C>>)
  interface Query<R> extends PromiseLike<R> {
    readonly text: string
    readonly values: readonly SqlValue[]
  }
  export type Row<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> = [TableOf<T, C>] extends [never]
    ? Record<string, unknown>
    : TableOf<T, C>
  interface RunResult {
    changes: number
    lastInsertId?: number | string
  }
  export type RuntimeConnection =
    | {
        connector: "bun-sqlite"
        path: string
      }
    | {
        connector: "node-sqlite"
        path: string
      }
    | {
        connector: "bun-sql"
        url: Secret
        searchPath?: string
        max?: number
      }
  type SqlFragment = ReturnType<typeof createSqlFragment>
  type SqlValue = string | number | bigint | boolean | null | Date | Uint8Array | readonly SqlValue[]
  export interface TableFactory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> {
    make(count?: number, overrides?: Overrides<T, C>): Insert<T, C>[]
    create(count?: number, overrides?: Overrides<T, C>): Promise<Row<T, C>[]>
  }
  export type TableName<C extends DatabaseName = DefaultDatabase> = C extends keyof HamurDatabases
    ? HamurDatabases[C] extends {
        tables: infer T
      }
      ? keyof T & string
      : string
    : string
  type TableOf<T, C> = C extends keyof HamurDatabases
    ? HamurDatabases[C] extends {
        tables: infer Tables
      }
      ? T extends keyof Tables
        ? Tables[T]
        : never
      : never
    : never
  type Transaction = Omit<Database, "transaction" | "close">
  export function cursorQuery<R extends Record<string, unknown>>(
    input: {
      cursor?: string
      limit: number
    },
    options: {
      orderBy: ReadonlyArray<readonly [column: string, direction: Direction]>
    },
  ): {
    where: SqlFragment
    orderBy: SqlFragment
    limit: number
    page(rows: R[]): CursorPage<R>
  }
  export function defineDatabaseClient(factory: () => DatabaseClient | Promise<DatabaseClient>): typeof factory
  export function defineFactory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase>(
    make: (n: number, fake: Fake) => Insert<T, C>,
  ): Factory<T, C>
  export function factory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase>(
    table: T,
    options?: {
      connection?: C
    },
  ): TableFactory<T, C>
  export function migrate(
    db: Database,
    migrations: readonly Migration[],
    options?: MigrateOptions,
  ): Promise<Migration[]>
  export function migrationStatus(db: Database, migrations: readonly Migration[]): Promise<MigrationState[]>
  export function offsetQuery<R>(input: { page: number; perPage: number }): {
    limit: number
    offset: number
    page(rows: R[], total: number): OffsetPage<R>
  }
  export function openDatabase(
    name: string,
    connection: RuntimeConnection,
    options?: {
      idleTimeout?: number
    },
  ): Database
  export function tableEntities<
    T extends EntityTypeName,
    Tbl extends TableName<C>,
    C extends DatabaseName = DefaultDatabase,
  >(options: {
    table: Tbl
    connection?: C
    id?: ColumnOf<C, Tbl>
    attributes: {
      [K in keyof EntityData<T>["attrs"]]:
        | ColumnOf<C, Tbl>
        | {
            column: ColumnOf<C, Tbl>
            entity?: EntityTypeName
            boolean?: true
          }
        | {
            join: {
              table: string
              key: string
              value: string
            }
            entity?: EntityTypeName
          }
    }
    parents?: {
      [K in ColumnOf<C, Tbl>]?: EntityTypeName
    }
    ancestors?: {
      table: string
      id: string
      type: string
      ancestor: string
    }
  }): EntitySource<T>
  export function useDatabase(name?: DatabaseName | (string & {})): Database
}

// @hamur/db/storage
declare module "@hamur/db/storage" {
  export const dbStorage: (
    options?:
      | ({
          connection?: string | import("hamur").EnvRef<string> | undefined
          table?: string | import("hamur").EnvRef<string> | undefined
        } & {
          encrypt?: import("hamur").EnvRef<string | readonly string[]>
        })
      | undefined,
  ) => import("hamur").StorageMount<
    {
      connection?: string | import("hamur").EnvRef<string> | undefined
      table?: string | import("hamur").EnvRef<string> | undefined
    } & {
      encrypt?: import("hamur").EnvRef<string | readonly string[]>
    }
  >
}
