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

// @hamur/db/cli
declare module "@hamur/db/cli" {
  export interface AppSqlTable {
    path: string
    file: string
    line: number
    table: string
  }
  type Connection = (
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
  interface Databases {
    use(name?: string): Database
    close(): Promise<void>
  }
  export interface DbCommand {
    command: "migrate" | "status" | "new"
    name?: string
    connection?: string
    out(line: string): void
  }
  type Dialect = "sqlite" | "postgres" | "mysql"
  interface MigrateOptions {
    warn?: (message: string) => void
    applied?: (migration: Migration, ms: number) => void
    lockTimeout?: number
  }
  interface Migration {
    id: string
    namespace?: string
    name: string
    file: string
    sql: string
    checksum: string
  }
  type MigrationState =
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
  interface OpenedDatabases {
    open(
      name: string,
      connection: RuntimeConnection,
      options?: {
        idleTimeout?: number
      },
    ): Database
    find(name: string): Database | undefined
    close(): Promise<void>
  }
  interface Query<R> extends PromiseLike<R> {
    readonly text: string
    readonly values: readonly SqlValue[]
  }
  export interface QueueCommand {
    command: "failed" | "retry"
    id?: string
    out(line: string): void
  }
  interface ResolvedConnection {
    connector: Connection["connector"]
    dialect: Dialect
    url?: Secret
    path?: string
    binding?: string
    client?: string
    dev?: ResolvedConnection
  }
  interface ResolvedDbOptions {
    migrate: "dev" | "start" | "build" | false
    connections: Record<string, ResolvedConnection>
  }
  interface RunResult {
    changes: number
    lastInsertId?: number | string
  }
  type RuntimeConnection =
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
  type Transaction = Omit<Database, "transaction" | "close">
  export function commandDatabases(hamur: HamurContext): ReturnType<typeof openDatabases> | undefined
  export const connectionsOf: (
    hamur: HamurContext,
  ) => Record<string, import("./src/types.ts").ResolvedConnection> | undefined
  export function migrate(
    db: Database,
    migrations: readonly Migration[],
    options?: MigrateOptions,
  ): Promise<Migration[]>
  export function migrationStatus(db: Database, migrations: readonly Migration[]): Promise<MigrationState[]>
  function openDatabases(hamur: HamurContext, options: ResolvedDbOptions): Databases
  export function openedDatabases(hamur: HamurContext): OpenedDatabases
  export function prerenderDatabases(hamur: HamurContext): Promise<ReturnType<typeof openDatabases> | undefined>
  export function readAppSqlTables(hamur: HamurContext): Promise<AppSqlTable[]>
  export function readMigrations(dir: string, namespace?: string): Promise<Migration[]>
  export function runDbCommand(args: DbCommand, hamur: HamurContext): Promise<number>
  export function runQueueCommand(args: QueueCommand, hamur: HamurContext): Promise<number>
  export function tableProblem(
    hamur: HamurContext,
    {
      connection,
      table,
      columns,
    }: {
      connection?: string
      table: string
      columns: readonly string[]
    },
  ): Promise<DiagnosticError | undefined>
}

// @hamur/db/devtools
declare module "@hamur/db/devtools" {
  export function cellText(value: unknown): string
  const _default: import("hamur/app").DevtoolsApp
  export { _default as default }
  export const pageCount: (total: number, pageSize: number) => number
}

// @hamur/db/diagnostics
declare module "@hamur/db/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E5501: {
      readonly title: "hamur db runs in an app without db() in use"
      readonly message: "hamur db needs @hamur/db: bun add @hamur/db, then add db() to use"
      readonly cause: "`hamur db` is run, and `@hamur/db` is not in the app's `use`."
      readonly fix: "Install `@hamur/db` and add `db()` to `use`."
    }
    readonly HAMUR_E5502: {
      readonly title: "hamur db names a connection the config does not set"
      readonly message: 'No database "{name}": set db.connections.{name} in hamur.config.ts'
      readonly cause: "A `hamur db` command names a connection that is not in `db.connections`."
      readonly fix: "Set `db.connections.<name>` in `hamur.config.ts`, or use a name that is."
    }
    readonly HAMUR_E5503: {
      readonly title: "hamur db new has no migration name"
      readonly message: "hamur db new needs a migration name (hamur db new add_users)"
      readonly cause: "`hamur db new` is run without a name."
      readonly fix: "Pass a name, for example `hamur db new add_users`."
    }
    readonly HAMUR_E5504: {
      readonly title: "A migration name holds characters other than a-z, 0-9 and _"
      readonly message: "Migration name {name} may hold only a-z, 0-9 and _"
      readonly cause: "A migration name has a character other than `a-z`, `0-9` and `_`."
      readonly fix: "Use only those."
    }
    readonly HAMUR_E5505: {
      readonly title: "A db option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `db` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5506: {
      readonly title: "A migration file is not named <number>_<name>.sql"
      readonly message: "{shown}: a migration is named <number>_<name>.sql (0001_init.sql)"
      readonly cause: "A file in a migration folder is not named `<number>_<name>.sql`."
      readonly fix: "Rename it, for example `0001_init.sql`."
    }
    readonly HAMUR_E5507: {
      readonly title: "A migration is in two migration directories"
      readonly message: "Migration {file} is in both {first} and {second}"
      readonly cause: "One migration file name is in two migration folders."
      readonly fix: "Keep it in one."
    }
    readonly HAMUR_E5508: {
      readonly title: "Two migrations share a number"
      readonly message: "Migrations {a} and {b} share the number {number}"
      readonly cause: "Two migrations have the same number."
      readonly fix: "Give one a new number."
    }
    readonly HAMUR_E5509: {
      readonly title: "A db connection binding is already a binding of the wrangler config"
      readonly message: "db.connections.{name}.binding {binding} is already the {taken} binding of the app's wrangler config; set db.connections.{name}.binding to another name"
      readonly cause: "A `db.connections.<name>.binding` is the name of a binding the wrangler config already has."
      readonly fix: "Set it to another name."
    }
    readonly HAMUR_E5510: {
      readonly title: "A d1 connection is set with db.migrate build or start"
      readonly message: "db.connections.{d1} uses d1, whose migrations wrangler applies; build writes them to .output/migrations/{d1}"
      readonly cause: 'A connection uses `d1`, whose migrations are applied by wrangler, and `db.migrate` is `"build"` or `"start"`.'
      readonly fix: "Apply the migrations from `.output/migrations/<name>` with wrangler, as the message says."
    }
    readonly HAMUR_E5511: {
      readonly title: "db.migrate start is set on a preset without a server start"
      readonly message: 'db.migrate "start" needs a server start, which the "{preset}" preset has not; use "build" or run hamur db migrate --prod in the deploy step'
      readonly cause: '`db.migrate: "start"` is set and the preset has no server start.'
      readonly fix: 'Use `"build"`, or run `hamur db migrate --prod` in the deploy step.'
    }
    readonly HAMUR_E5512: {
      readonly title: "The wrangler config cannot be parsed"
      readonly message: "@hamur/db cannot parse {name}: {error}"
      readonly cause: "`@hamur/db` reads the D1 bindings from `wrangler.json` or `wrangler.jsonc`, and the file has a syntax error."
      readonly fix: "Fix the file."
    }
    readonly HAMUR_E5513: {
      readonly title: "The wrangler config is not a JSON object"
      readonly message: "{name} must contain a JSON object"
      readonly cause: "`@hamur/db` reads the D1 bindings from the top level of the wrangler file, and its top level is an array, a string or another value."
      readonly fix: "Make the file one object."
    }
    readonly HAMUR_E5514: {
      readonly title: "cloudflare.env is not an environment of wrangler.json"
      readonly message: "@hamur/db: cloudflare.env {env} is not in wrangler.json (envs: {envs})"
      readonly cause: "`cloudflare.env` names an environment that the wrangler config does not have."
      readonly fix: "Fix the name, or add the environment."
    }
    readonly HAMUR_E5515: {
      readonly title: "A db connection names a client file that cannot be found"
      readonly message: "Cannot find database client {client} for {at}"
      readonly cause: "A `client` of a db connection does not name a file that exists."
      readonly fix: "Fix the path."
    }
    readonly HAMUR_E5516: {
      readonly title: "A db storage mount names a connection that db.connections does not have"
      readonly message: 'Storage mount "{mount}" uses the db driver with connection {connection}, which db.connections does not have'
      readonly cause: "A storage mount uses the `db` driver with a connection that `db.connections` does not have."
      readonly fix: "Fix the `connection` of the mount, or add the connection."
    }
    readonly HAMUR_E5517: {
      readonly title: "A db connection does not fit the preset"
      readonly message: 'Database "{name}" uses the "{connector}" connector, which the "{preset}" preset cannot run (it runs on: {presets})'
      readonly cause: "A connection uses a connector the preset cannot run, or a D1 binding that the wrangler config does not declare. Each line is one problem."
      readonly fix: "Use another connector or preset, or add a `d1_databases` entry with the binding."
    }
    readonly HAMUR_E5518: {
      readonly title: "A database client cannot be built"
      readonly message: "Cannot build database client {relative}:\n{result}"
      readonly cause: "A database client file cannot be built. The message holds the bundler's errors."
      readonly fix: "Fix the errors."
    }
    readonly HAMUR_W5519: {
      readonly title: "A schema statement is not read for the Row types"
      readonly message: 'db "{name}": {warning}'
      readonly cause: "A statement of the migrations is not read for the `Row` types, so its tables may be typed wrongly."
      readonly fix: "Use statements the reader knows, or write the type by hand."
    }
    readonly HAMUR_W5520: {
      readonly title: "A db connection URL holds a password"
      readonly message: 'db.connections.{name}.url holds a password; read it from the env with env("NAME")'
      readonly cause: "A `db.connections.<name>.url` holds a password."
      readonly fix: 'Declare the variable in `app/env.ts` and write `env("NAME")`.'
    }
    readonly HAMUR_E5521: {
      readonly title: "The db queue names a connection that db.connections does not have"
      readonly message: "tasks.queue.connection {connection} is not in db.connections; set db.connections.{name} in hamur.config.ts"
      readonly cause: '`tasks.queue: { driver: "db" }` names a `connection` (default `"default"`) that `db.connections` does not have.'
      readonly fix: "Fix `tasks.queue.connection`, or add the connection to `db.connections`."
    }
    readonly HAMUR_E5522: {
      readonly title: "The db queue is set without @hamur/db"
      readonly message: 'tasks.queue.driver "db" is set, and db() is not in use'
      readonly cause: '`tasks.queue: { driver: "db" }` keeps its rows through `@hamur/db`, which is not in the app\'s `use`.'
      readonly fix: "Add `db()` to `use`."
    }
    readonly HAMUR_E5523: {
      readonly title: "hamur task retry names no failed run"
      readonly message: "No failed task run {id} in {table}"
      readonly cause: "`hamur task retry` got an id that no failed row of the queue table has."
      readonly fix: "Pass an id that `hamur task failed` prints."
    }
    readonly HAMUR_E5524: {
      readonly title: "hamur task retry names a run that still holds its lock"
      readonly message: "Task run {id} is still locked by a run until {until}; retry it after that"
      readonly cause: "`hamur task retry` got a failed row whose lock a worker still holds, so a run of it may still write the row."
      readonly fix: "Run `hamur task retry` again after the time the message gives."
    }
    readonly HAMUR_E5525: {
      readonly title: "A db factory file does not fit the migrations"
      readonly message: "The db factories do not fit the migrations:\n{problems}"
      readonly cause: "A file of `server/db/factories` is named for a table that the connection's migrations do not create, sits in a folder that is not a connection, or has the same name as another file of its folder. Each line is one problem."
      readonly fix: "Rename the file to the table, move it to the folder of its connection, or add the migration that creates the table."
    }
    readonly HAMUR_E5526: {
      readonly title: "A db function got an invalid argument"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5527: {
      readonly title: "A db connector needs an option that is not set"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "A connector needs a `path`, a `binding` or a client file, and `db.connections.<name>` gives none."
      readonly fix: "Set the option the message names under the connection."
    }
    readonly HAMUR_E5528: {
      readonly title: "A db connection url reads an env variable that is not set"
      readonly message: "{at}.url reads env {variable}, which is not set"
      readonly cause: 'The `url` of `db.connections.<name>` or of an `openDatabase` connection is `env("NAME")`, and the run has no `NAME`.'
      readonly fix: "Set the variable in the environment."
    }
    readonly HAMUR_E5529: {
      readonly title: "The app names a database that db.connections does not have"
      readonly message: 'No database "{name}": set db.connections.{name} in hamur.config.ts'
      readonly cause: "A call asks for a database by a name that is not a key of `db.connections`."
      readonly fix: "Set `db.connections.<name>` in `hamur.config.ts`, or use a name it has."
    }
    readonly HAMUR_E5530: {
      readonly title: "A database client file does not fit the connector"
      readonly message: "The database client of {at} must export default defineDatabaseClient(() => client)"
      readonly cause: "The file of a `client` connection does not default-export `defineDatabaseClient(...)`, its `query()` returns no `rows` array, or it has no `reserve()` where the call needs one."
      readonly fix: "Fix the client as the message says."
    }
    readonly HAMUR_E5531: {
      readonly title: "A db connection's dialect and url differ"
      readonly message: "db.connections.{name} is dialect {dialect} but its url is {adapter}:; set db.connections.{name2}.dialect"
      readonly cause: "`db.connections.<name>.dialect` names one dialect and the url's scheme belongs to another."
      readonly fix: "Set `dialect` to the one the url's scheme means, or fix the url."
    }
    readonly HAMUR_E5532: {
      readonly title: "A d1 connection is opened under hamur dev"
      readonly message: "db.connections.{name} uses d1, which hamur dev reaches only through the app's wrangler; set db.connections.{name2}.dev to a bun-sqlite connection"
      readonly cause: "`hamur dev` reaches D1 only through the app's wrangler, which it does not run."
      readonly fix: "Set `db.connections.<name>.dev` to a `bun-sqlite` connection."
    }
    readonly HAMUR_E5533: {
      readonly title: "The D1 binding of a connection is not in env"
      readonly message: 'The d1 connector found no D1 binding "{binding}" in env (db.connections.{name}.binding; declare it in d1_databases of the wrangler config)'
      readonly cause: "The `d1` connector found no value for its binding in the Worker's `env`."
      readonly fix: "Declare the binding in `d1_databases` of the wrangler config, and set `db.connections.<name>.binding` to its name."
    }
    readonly HAMUR_E5534: {
      readonly title: "Migrations of a d1 connection are run by the app"
      readonly message: "db.connections.{name} uses d1; run wrangler d1 migrations apply or list"
      readonly cause: "D1 migrations are applied by wrangler, so the app does not run them."
      readonly fix: "Run `wrangler d1 migrations apply`."
    }
    readonly HAMUR_E5535: {
      readonly title: "db.transaction is used on d1"
      readonly message: "transaction is not available on the d1 connector: D1 has no interactive transactions; use batch([...])"
      readonly cause: "D1 has no interactive transactions."
      readonly fix: "Use `batch([...])`."
    }
    readonly HAMUR_E5536: {
      readonly title: "A db call is made where its transaction does not allow it"
      readonly message: "db.{method} was called inside db.transaction; use the tx argument"
      readonly cause: "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction."
      readonly fix: "Use the `tx` argument inside the transaction function, and await every query in it."
    }
    readonly HAMUR_E5537: {
      readonly title: "A database is used after it was closed"
      readonly message: 'Database "{name}" is closed'
      readonly cause: "A call reached a `Database` whose `close()` already ran."
      readonly fix: "Do not use the database after `close()`."
    }
    readonly HAMUR_E5538: {
      readonly title: "An applied migration was renamed or a new one is numbered below it"
      readonly message: "Migration {file} was applied as {renamed}; give it its old name back"
      readonly cause: "The migrations table holds a file under another name, or a new file is numbered below one that was applied."
      readonly fix: "Give the file its old name back, or renumber the new file above the applied ones."
    }
    readonly HAMUR_E5539: {
      readonly title: "A migration failed"
      readonly message: "Migration {file} failed: {error}{tail}"
      readonly cause: "A statement of a migration was refused by the database, and the migration was rolled back."
      readonly fix: "Fix the statement the message shows, then run the migrations again."
    }
    readonly HAMUR_E5540: {
      readonly title: "A db table has no factory"
      readonly message: 'No factory for "{table}" in db "{connection}"; write {file}'
      readonly cause: '`factory("<table>")` was called and its file in `server/db/factories` does not exist.'
      readonly fix: "Write the file the message names, `server/db/factories/<table>.ts` or `<connection>/<table>.ts`."
    }
    readonly HAMUR_E5541: {
      readonly title: "A db factory file does not export defineFactory"
      readonly message: "{file} must export default defineFactory(...)"
      readonly cause: "The factory file has no default export made by `defineFactory(...)`."
      readonly fix: "Export `defineFactory(...)` as the default."
    }
    readonly HAMUR_E5542: {
      readonly title: "A database client file does not fit the connector (The database client of … has no query(text, params); return { query, reserve?, end? } from defineDatabaseClient)"
      readonly message: "The database client of {at} has no query(text, params); return {{ query, reserve?, end? }} from defineDatabaseClient"
      readonly cause: "The file of a `client` connection does not default-export `defineDatabaseClient(...)`, its `query()` returns no `rows` array, or it has no `reserve()` where the call needs one."
      readonly fix: "Fix the client as the message says."
    }
    readonly HAMUR_E5543: {
      readonly title: "A database client file does not fit the connector (The database client of … returned no rows array from query(); return { rows, changes?, lastInsertId? })"
      readonly message: "The database client of {at} returned no rows array from query(); return {{ rows, changes?, lastInsertId? }}"
      readonly cause: "The file of a `client` connection does not default-export `defineDatabaseClient(...)`, its `query()` returns no `rows` array, or it has no `reserve()` where the call needs one."
      readonly fix: "Fix the client as the message says."
    }
    readonly HAMUR_E5544: {
      readonly title: "A database client file does not fit the connector (… a client with reserve(); the client of … has none)"
      readonly message: "{needs} a client with reserve(); the client of {at} has none"
      readonly cause: "The file of a `client` connection does not default-export `defineDatabaseClient(...)`, its `query()` returns no `rows` array, or it has no `reserve()` where the call needs one."
      readonly fix: "Fix the client as the message says."
    }
    readonly HAMUR_E5545: {
      readonly title: "A db option has an invalid value (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A `db` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5546: {
      readonly title: "A db option has an invalid value (….dev is not allowed; a dev connection has no dev of its own)"
      readonly message: "{at}.dev is not allowed; a dev connection has no dev of its own"
      readonly cause: "A `db` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5547: {
      readonly title: "A db option has an invalid value (….path is required for the … connector)"
      readonly message: "{at}.path is required for the {connector} connector"
      readonly cause: "A `db` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5548: {
      readonly title: "A db option has an invalid value (….dialect is required for the client connector)"
      readonly message: "{at}.dialect is required for the client connector"
      readonly cause: "A `db` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5549: {
      readonly title: "A db option has an invalid value (db has no …; connections go under db.connections)"
      readonly message: "db has no {key}; connections go under db.connections"
      readonly cause: "A `db` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5550: {
      readonly title: "A db option has an invalid value (db.connections[…]: a connection name holds A-Z, a-z, 0-9 and _)"
      readonly message: "db.connections[{key}]: a connection name holds A-Z, a-z, 0-9 and _"
      readonly cause: "A `db` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5551: {
      readonly title: "A db function got an invalid argument (value not accepted)"
      readonly message: "{subject} {value} is not {expected}"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5552: {
      readonly title: "A db function got an invalid argument (missing requirement)"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5553: {
      readonly title: "A db function got an invalid argument (outsideTransaction takes a Database of @hamur/db)"
      readonly message: "outsideTransaction takes a Database of @hamur/db"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5554: {
      readonly title: "A db function got an invalid argument (reserveConnection takes a Database of @hamur/db)"
      readonly message: "reserveConnection takes a Database of @hamur/db"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5555: {
      readonly title: 'A db function got an invalid argument (batch takes queries of this database ("…"), got a value that is not a query)'
      readonly message: 'batch takes queries of this database ("{name}"), got a value that is not a query'
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5556: {
      readonly title: 'A db function got an invalid argument (batch takes queries of this database ("…"), got one of "…")'
      readonly message: 'batch takes queries of this database ("{name}"), got one of "{coreName}"'
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5557: {
      readonly title: 'A db function got an invalid argument (db.… value … is a SqlFragment made for …; this connection "…" is …)'
      readonly message: 'db.{method} value {index} is a SqlFragment made for {dialect}; this connection "{name}" is {dialect2}'
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5558: {
      readonly title: "A db function got an invalid argument (Invalid queue table name …)"
      readonly message: "Invalid queue table name {table}"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5559: {
      readonly title: "A db function got an invalid argument (defineFactory takes a function (n, fake) => row)"
      readonly message: "defineFactory takes a function (n, fake) => row"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5560: {
      readonly title: 'A db function got an invalid argument (factory("…"): "…" is not a column name)'
      readonly message: 'factory("{table}"): "{column}" is not a column name'
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5561: {
      readonly title: 'A db function got an invalid argument (factory("…").create: row … has no id to select it by; give it an id)'
      readonly message: 'factory("{table}").create: row {index} has no id to select it by; give it an id'
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5562: {
      readonly title: "A db function got an invalid argument (fake.int takes integers)"
      readonly message: "fake.int takes integers"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5563: {
      readonly title: "A db function got an invalid argument (fake.int min must not exceed max)"
      readonly message: "fake.int min must not exceed max"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5564: {
      readonly title: "A db function got an invalid argument (fake.float takes finite numbers)"
      readonly message: "fake.float takes finite numbers"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5565: {
      readonly title: "A db function got an invalid argument (fake.float min must not exceed max)"
      readonly message: "fake.float min must not exceed max"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5566: {
      readonly title: "A db function got an invalid argument (fake.date from must not be after to)"
      readonly message: "fake.date from must not be after to"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5567: {
      readonly title: "A db function got an invalid argument (wrong value)"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5568: {
      readonly title: 'A db function got an invalid argument (cursorQuery: "…" is a Date, which keeps milliseconds only; end orderBy with a unique column and select the timestamp as text, or order by a column that is not a '
      readonly message: 'cursorQuery: "{column}" is a Date, which keeps milliseconds only; end orderBy with a unique column and select the timestamp as text, or order by a column that is not a timestamp'
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5569: {
      readonly title: 'A db function got an invalid argument (cursorQuery: the value of "…" cannot be put in a cursor)'
      readonly message: 'cursorQuery: the value of "{column}" cannot be put in a cursor'
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5570: {
      readonly title: 'A db function got an invalid argument (cursorQuery: the row has no "…"; select every orderBy column)'
      readonly message: 'cursorQuery: the row has no "{name}"; select every orderBy column'
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5571: {
      readonly title: "A db function got an invalid argument (db:migrate takes { connection?: string } (got …))"
      readonly message: "db:migrate takes {{ connection?: string }} (got {payload})"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5572: {
      readonly title: "A db function got an invalid argument (Invalid db storage table name …)"
      readonly message: "Invalid db storage table name {table}"
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5573: {
      readonly title: 'A db function got an invalid argument (db storage key … is too long: … bytes with its mount and a trailing "$", the limit is …)'
      readonly message: 'db storage key {value} is too long: {size} bytes with its mount and a trailing "$", the limit is {MAX_KEY_BYTES}'
      readonly cause: "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5574: {
      readonly title: "A db call is made where its transaction does not allow it (tx.… was called after its transaction ended; run it inside the transaction function)"
      readonly message: "tx.{method} was called after its transaction ended; run it inside the transaction function"
      readonly cause: "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction."
      readonly fix: "Use the `tx` argument inside the transaction function, and await every query in it."
    }
    readonly HAMUR_E5575: {
      readonly title: 'A db call is made where its transaction does not allow it (Database "…" has one connection, which db.transaction holds; a storage call on it inside the transaction would wait for the transaction. Use '
      readonly message: 'Database "{name}" has one connection, which db.transaction holds; a storage call on it inside the transaction would wait for the transaction. Use storage before or after the transaction, or mount it on another connection (storage.<mount>.connection)'
      readonly cause: "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction."
      readonly fix: "Use the `tx` argument inside the transaction function, and await every query in it."
    }
    readonly HAMUR_E5576: {
      readonly title: "A db call is made where its transaction does not allow it (transaction cannot be nested; use the tx argument)"
      readonly message: "transaction cannot be nested; use the tx argument"
      readonly cause: "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction."
      readonly fix: "Use the `tx` argument inside the transaction function, and await every query in it."
    }
    readonly HAMUR_E5577: {
      readonly title: "A db call is made where its transaction does not allow it (transaction returned a query it did not await; await it inside the transaction function)"
      readonly message: "transaction returned a query it did not await; await it inside the transaction function"
      readonly cause: "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction."
      readonly fix: "Use the `tx` argument inside the transaction function, and await every query in it."
    }
    readonly HAMUR_E5578: {
      readonly title: "A db call is made where its transaction does not allow it (transaction was rolled back: a statement in it failed, which aborts a postgres transaction; let the error end the transaction function, or ru"
      readonly message: "transaction was rolled back: a statement in it failed, which aborts a postgres transaction; let the error end the transaction function, or run the statement in tx.batch"
      readonly cause: "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction."
      readonly fix: "Use the `tx` argument inside the transaction function, and await every query in it."
    }
    readonly HAMUR_E5579: {
      readonly title: "An applied migration was renamed or a new one is numbered below it (Migration … is numbered below …, which is already applied; renumber it after …)"
      readonly message: "Migration {file} is numbered below {highest}, which is already applied; renumber it after {id}"
      readonly cause: "The migrations table holds a file under another name, or a new file is numbered below one that was applied."
      readonly fix: "Give the file its old name back, or renumber the new file above the applied ones."
    }
    readonly HAMUR_E5580: {
      readonly title: "A db connection is missing on a preset that keeps no files"
      readonly message: "@hamur/db needs db.connections.default on the {preset} preset: its file system does not keep files"
      readonly cause: "The preset's file system does not keep files, so the default sqlite file would be lost, and `db.connections.default` is not set."
      readonly fix: "Set `db.connections.default` to a connector the preset runs."
    }
    readonly HAMUR_E5581: {
      readonly title: "A d1 binding is not in the wrangler config"
      readonly message: 'db.connections.{name} uses the d1 binding "{binding}", which the app\'s wrangler config does not declare; add a d1_databases entry with binding "{binding}"'
      readonly cause: "A d1 connection names a binding that the wrangler config does not declare."
      readonly fix: "Add a `d1_databases` entry with the binding, or change `binding`."
    }
    readonly HAMUR_E5582: {
      readonly title: "A module's table needs a db connection that db.connections does not have"
      readonly message: "db.connections has no {connection}"
      readonly cause: "A module keeps rows in a table of a db connection, and `db.connections` does not have that connection."
      readonly fix: "Add the connection to `db.connections`."
    }
    readonly HAMUR_E5583: {
      readonly title: "A module's table is not created by the migrations"
      readonly message: "no migration of {connection} creates table {table}"
      readonly cause: "A module keeps rows in a table of the app, and no migration of its connection creates that table."
      readonly fix: "Add a migration that creates the table with the columns the module's reference lists."
    }
    readonly HAMUR_E5584: {
      readonly title: "A module's table lacks a column"
      readonly message: "table {table} has no column {column}"
      readonly cause: "A module keeps rows in a table of the app, and the migrations create it without a column the module needs."
      readonly fix: "Add a migration that gives the table the column, as the module's reference lists it."
    }
    readonly HAMUR_E5585: {
      readonly title: "The db setup found several problems"
      readonly message: "{count} database problems:\n{lines}"
      readonly cause: "Several db connections, storage mounts or clients are invalid in one build. Each line is one problem."
      readonly fix: "Fix the problems the lines name."
    }
    readonly HAMUR_E5586: {
      readonly title: "openDatabase names a connection of db.connections"
      readonly message: 'Database "{name}" is set in db.connections; openDatabase opens a name the config does not use'
      readonly cause: "`openDatabase(name, …)` is called with a name that `db.connections` has, the name `useDatabase(name)` returns that connection for."
      readonly fix: "Give the database opened at run time a name of its own, such as the tenant's id."
    }
    readonly HAMUR_E5587: {
      readonly title: "openDatabase names an opened database with another connection"
      readonly message: "{at} was called before with another connection; one name opens one connection"
      readonly cause: "`openDatabase(name, connection)` is called with a name it opened before and another `connector`, `path`, `url`, `searchPath` or `max`."
      readonly fix: "Give each connection a name of its own, or pass the name's connection again."
    }
    readonly HAMUR_E5588: {
      readonly title: "An openDatabase url does not name its database by its scheme"
      readonly message: "{at}.url does not start with the scheme of its database; start it with postgres://, mysql://, mariadb:// or sqlite://"
      readonly cause: "The `bun-sql` url of `openDatabase` has no scheme that names its database (`:memory:`, say), so Bun.SQL opens another database than the dialect read from the url."
      readonly fix: "Write the url with the scheme of its database."
    }
    readonly HAMUR_E5589: {
      readonly title: "A Postgres connection does not have its searchPath"
      readonly message: 'The connection of "{name}" has the search_path {found}, not {expected}, so nothing was run on it; a pooler in front of Postgres must pass search_path on (PgBouncer: pool_mode = session, and search_path in track_extra_parameters, not in ignore_startup_parameters)'
      readonly cause: "The `searchPath` of `openDatabase` is sent when the connection opens, and a pooler dropped it, so each query would read and write the tables of another schema."
      readonly fix: "Let the pooler pass `search_path` on for each client session, or connect to Postgres without it."
    }
  }
}
