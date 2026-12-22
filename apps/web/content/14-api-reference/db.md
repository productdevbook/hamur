# `@hamur/db`

The first-party db module. Add it to `use` and pass its options to its call, `db({ … })`. SQL through one small API: every `${value}` of a tagged query is a bound parameter, never text. No query builder.

```ts
// hamur.config.ts
import db from "@hamur/db"
import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  use: [
    db({
      connections: {
        default: { connector: "bun-sql", url: env("DATABASE_URL") },
        cache: { connector: "bun-sqlite", path: ".data/cache.sqlite" },
      },
    }),
  ],
}))
```

### `default`

The module, as `defineModule({ meta: { name: "db" } })`. Its setup checks the options (a wrong value is a build error naming the key), gives `default` the preset's own database when none is configured (`bun-sqlite` at `.data/db.sqlite` on bun, static and under `hamur dev`, `node-sqlite` at the same path on node, `d1` with binding `DB` on cloudflare), refuses `@hamur/db/server` in client code, closes every open connection when the server drains, and fails the build when a connection's connector cannot run on the preset (`bun-sql` and `bun-sqlite` run on bun and static, `node-sqlite` on node, `d1` on cloudflare, `client` on every preset) or when a `d1` binding has no `d1_databases` entry in the app's wrangler config: `db.connections.default uses the d1 binding "DB", which the app's wrangler config does not declare; add a d1_databases entry with binding "DB"`.

### `DbConfig`, `Connection`

| Key           | Type                                   | Default                                                            |
| ------------- | -------------------------------------- | ------------------------------------------------------------------ |
| `migrate`     | `"dev" \| "start" \| "build" \| false` | `"dev"`: when Hamur applies the migrations itself (see Migrations) |
| `connections` | `Record<string, Connection>`           | `{}`; `default` is the connection `useDatabase()` returns          |

```ts
type Connection = (
  | { connector: "bun-sql"; url?: string | EnvRef<string>; dialect?: "postgres" | "mysql" | "sqlite" }
  | { connector: "bun-sqlite"; path: string }
  | { connector: "node-sqlite"; path: string }
  | { connector: "d1"; binding: string }
  | { connector: "client"; dialect: "postgres" | "mysql" | "sqlite"; client: string }
) & { dev?: Connection }
```

`dev` replaces the connection under `hamur dev` and in the prerender of every preset, so a Postgres app develops on a SQLite file and a D1 app prerenders without Cloudflare; the build still bundles the connection's own connector. `dev` has no `dev` of its own (`db.connections.default.dev.dev is not allowed; a dev connection has no dev of its own`). Migrations, `hamur db` and `useDatabase()` under `hamur dev` all run on the `dev` connection; a `node-sqlite` `dev` runs as `bun-sqlite`. `dev` must be `bun-sql`, `bun-sqlite`, `node-sqlite` or `client`, since it runs on Bun. Before a build's prerender the migration files are applied to each `dev` connection, whatever `db.migrate` says; `db.migrate: "build"` still applies them to the connection itself. The production server bundle holds no `dev` connection.

`bun-sql` is `new Bun.SQL(url)`: Postgres, MySQL, MariaDB or SQLite. Without `url` it reads `Bun.SQL`'s own env default (`DATABASE_URL`); `env("DATABASE_URL")` reads the `app/env.ts` entry the server read at start when the connection opens (`db.connections.default.url reads env "DATABASE_URL", which is not set` when it is empty), and a literal URL with a password logs a build warning. `dialect` comes from a literal URL's scheme, else `"postgres"`. `bun-sqlite` is `bun:sqlite` on `path` (against the working directory, its directory created, WAL); `":memory:"` is allowed. `node-sqlite` is `DatabaseSync` of `node:sqlite` (Node ≥ 24) on `path`, the same way; under `hamur dev` it runs as `bun-sqlite` on the same file. `d1` is the D1 binding `env[binding]` of `cloudflare:workers`; under `hamur dev` its first query fails `db.connections.default uses d1, which hamur dev reaches only through the app's wrangler; set db.connections.default.dev to a bun-sqlite connection`. `client` runs the app's own driver from the file `client` names (see `DatabaseClient`).

### `DatabaseClient`

```ts
interface DatabaseClient {
  query(
    text: string,
    params: unknown[],
  ): Promise<{ rows: Record<string, unknown>[]; changes?: number; lastInsertId?: number | string }>
  reserve?(): Promise<{ query: DatabaseClient["query"]; release(error?: Error): void | Promise<void> }>
  end?(): Promise<void>
}
```

The shape a `client` connection's file adapts its driver (`pg`, `mysql2` or any other) to, so Hamur depends on none of them. `client` is a path relative to the root, its default export `defineDatabaseClient(() => client)`; the build bundles it into a chunk imported at the connection's first query and fails when it does not resolve: `Cannot find database client "./server/db/x.ts" for db.connections.analytics`. The factory runs once per process, at the first query; `close()` (and the server's drain) calls `end()`. `query` gets the text with the dialect's placeholders (`$1 … $n` on postgres, `?` on mysql and sqlite) and the values in order, and returns the rows, the rows written (`changes`, `0` when left out) and the inserted id (read on mysql and sqlite). `exec` sends mysql and sqlite text one statement at a time, split at `;` outside quotes and comments, and postgres text whole. `transaction`, `batch` and migrations run on a `reserve()`d connection (`BEGIN`, `START TRANSACTION` on mysql, `BEGIN IMMEDIATE` on sqlite), since a `BEGIN` sent to a pool lands on any connection; without `reserve` they throw `transaction needs a client with reserve(); the client of db.connections.analytics has none` (`migrations need …` for a migration run). `release(error)` gets the error that left the connection in an unknown state (a failed `ROLLBACK`, a failed migration run), so the pool drops it: `pg`'s `release(error)`, `mysql2`'s `destroy()`. With `mysql2`, bind values through `execute`, a prepared statement, and pass a `Uint8Array` as a `Buffer`: its `query` escapes values into the text, where a `?` inside quotes takes one. A factory whose client has no `query` fails once and is not called again.

### `Database`, `Query`, `Transaction`

```ts
interface Database {
  readonly name: string
  readonly dialect: "sqlite" | "postgres" | "mysql"
  sql<T = Record<string, unknown>>(strings: TemplateStringsArray, ...values: Array<SqlValue | SqlFragment>): Query<T[]>
  first<T = Record<string, unknown>>(
    strings: TemplateStringsArray,
    ...values: Array<SqlValue | SqlFragment>
  ): Query<T | undefined>
  run(
    strings: TemplateStringsArray,
    ...values: Array<SqlValue | SqlFragment>
  ): Query<{ changes: number; lastInsertId?: number | string }>
  exec(text: string): Promise<void>
  batch(queries: Query<unknown>[]): Promise<unknown[]>
  transaction<R>(fn: (tx: Transaction) => Promise<R>): Promise<R>
  close(): Promise<void>
}
type Transaction = Omit<Database, "transaction" | "close">
interface Query<R> extends PromiseLike<R> {
  readonly text: string
  readonly values: readonly SqlValue[]
}
type SqlValue = string | number | bigint | boolean | null | Date | Uint8Array | readonly SqlValue[]
```

A `Query` runs when it is first awaited, once; `text` holds the dialect's placeholders (`$1` on postgres, `?` on sqlite and mysql). `first` adds no `LIMIT`. `run` gives the rows written and the last inserted id (none on postgres; use `returning`). `exec` runs text with no parameters, the one place SQL is built from strings. `batch` runs its queries in order as one atomic unit and resolves to their results in order: D1's `batch` (one round trip) on `d1`, a transaction on the others. `transaction` commits when `fn` resolves and rolls back and rethrows when it throws; on SQLite it holds the process's one connection, so other statements wait. Calling `db.sql` (not `tx.sql`) inside it throws `db.sql was called inside db.transaction; use the tx argument`, and `db.transaction` throws `transaction cannot be nested; use the tx argument`. On postgres a failed statement aborts the transaction: when `fn` catches it, `transaction` rejects `transaction was rolled back: a statement in it failed, which aborts a postgres transaction; let the error end the transaction function, or run the statement in tx.batch`. D1 has no interactive transactions: on `d1`, `transaction` rejects `transaction is not available on the d1 connector: D1 has no interactive transactions; use batch([...])`.

Values: a boolean binds as `1`/`0` on sqlite and mysql, a `Date` as ISO text on sqlite, an array only on postgres (`= any(${ids})`). `undefined`, `NaN` and plain objects are refused before the query is sent: `db.sql value 2 is undefined; pass null`.

### `SqlFragment`

A piece of SQL with its own bound values that only Hamur makes, the type `hamur/server` exports. A tagged query splices it at the value's place: its text goes in, its values are bound there in order after the earlier ones, and on postgres its placeholders are numbered from that position, so `Query.text` and `Query.values` show the whole statement. Every other value stays a bound parameter: an object of the app's own, even one with a function under a symbol named `sqlFragment`, is refused as an object. A fragment made for one dialect refuses another: `db.sql value 2 is a SqlFragment made for postgres; this connection "default" is sqlite`.

### Migrations

`server/db/migrations/<number>_<name>.sql` (`0001_init.sql`) belongs to `default`, `server/db/migrations/<connection>/` to another connection; each layer's folder joins the app's, and a module adds a folder in the build hook `db:migrations:dirs(dirs: Array<{ connection: string; dir: string; namespace?: string }>)`. Files apply once each, in number order, each in its own transaction (on MySQL statement by statement, as MySQL commits DDL), and are recorded in `_hamur_migrations(id, name, checksum, applied_at)` with the SHA-256 of the file (CRLF read as LF). A module gives its folder a `namespace` (its own name): its numbers are its own, so its `0001_tenants.sql` and the app's `0001_init.sql` both apply, the module's files first, and its rows have the id `<namespace>:<number>` (`cms:0001`). Numbering is checked per namespace: two files of one number in one namespace fail as before, and `hamur db new` numbers after the app's files only. `hamur db status` and the logs name a module's file `cms:0001_tenants`, the task result `0000_cms_0001_tenants.sql`, and a cloudflare build writes it to `.output/migrations/<connection>/` under that name, which sorts before the app's files. A run holds one connection and a lock (each file's `BEGIN IMMEDIATE` on SQLite, an advisory lock on Postgres, `GET_LOCK` on MySQL), so two instances starting at once apply each file once; a lock not obtained in 60 s fails `Migrations of "default" waited 60 s for another instance's lock`.

A failing file stops the run and keeps the earlier ones: `Migration 0002_add_tags.sql failed: <driver message>`. An applied file whose content changed fails before anything runs: `Migration 0001_init.sql changed after it was applied`. An applied file that is gone is a warning. `0002` and `00002` are one number; a pending file with the content of an applied one whose file is gone fails `Migration 0003_add.sql was applied as 0002_add.sql; give it its old name back`, and a pending file numbered below the highest applied one fails `Migration 0002_mid.sql is numbered below 0003_add.sql, which is already applied; renumber it after 0003`. A UTF-8 BOM is dropped. On MySQL a file runs one statement at a time, split at `;` outside quotes and comments. A file name outside `<number>_<name>.sql`, two files with one number, or one file name in two folders fail the build.

| `migrate` | Applied                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `"dev"`   | when `hamur dev` starts, and when a file is added while it runs                                                                                  |
| `"start"` | as `"dev"`, and when a built bun or node server starts, before it listens; a failure stops the start with exit 1. Another preset fails the build |
| `"build"` | as `"dev"`, and during `hamur build`, after bundling and before the prerender                                                                    |
| `false`   | only by `hamur db migrate` or the task                                                                                                           |

Wrangler applies a `d1` connection's migrations: a cloudflare build copies its files to `.output/migrations/<connection>/` and sets `migrations_dir` on its `d1_databases` entry of `.output/wrangler.json` when the app's entry has none (a relative one the entry has is rewritten to resolve from `.output/`), for `wrangler d1 migrations apply <database> --remote --config .output/wrangler.json`. `migrate: "build"` or `"start"` with a d1 connection fails the build: `db.connections.default uses d1, whose migrations wrangler applies; build writes them to .output/migrations/default`.

The module adds the task `db:migrate`, payload `{ connection?: string }`: `await runTask("db:migrate")` applies the pending files of every connection (or of one) on the server's connections, under the same locks, whatever `migrate` says, and resolves to the files it applied, `{ default: ["0002_add_tags.sql"] }`; it skips d1 connections, and `{ connection }` naming one rejects `db.connections.default uses d1; run wrangler d1 migrations apply or list`. A call while a run is pending joins it.

## `@hamur/db/server`

### `useDatabase`

```ts
function useDatabase(name?: DatabaseName | (string & {})): Database
```

The connection `name` (default `"default"`), one per process, opened at its first query, or the database `openDatabase` opened as `name`. A name neither has throws `No database "analytics": set db.connections.analytics in hamur.config.ts`; a query after `close()` rejects with `Database "default" is closed`.

### `openDatabase`, `RuntimeConnection`

```ts
function openDatabase(name: string, connection: RuntimeConnection, options?: { idleTimeout?: number }): Database
type RuntimeConnection =
  | { connector: "bun-sqlite"; path: string }
  | { connector: "node-sqlite"; path: string }
  | { connector: "bun-sql"; url: string | EnvRef<string>; searchPath?: string; max?: number }
```

A database whose connection is known only at run time, such as one per tenant made at signup:

```ts
const db = openDatabase(`tenant_${tenant.id}`, { connector: "bun-sqlite", path: `.data/tenants/${tenant.id}.sqlite` })
```

The connection opens at the first query and closes `idleTimeout` seconds (default `300`) after the last query, transaction or migration run on it settles; the next query opens it again. The same `name` returns the same `Database` for the life of the process, across idle closes, and `useDatabase(name)` finds it; the name with another connection throws `openDatabase("t1") was called before with another connection; one name opens one connection`. The `Database`'s own `close()` frees its name. The server's drain closes every one, and `openDatabase` after it throws `Database "t1" is closed`. `bun-sql` reads an `env("NAME")` url when the connection opens (`openDatabase("t1").url reads env "TENANT_URL", which is not set` when it is empty), takes its `dialect` from the url's scheme (an `env("NAME")` url's value read at the call; `"postgres"` when the scheme names none or the variable is not set), and sets Postgres's `search_path` to `searchPath`, for a schema per tenant on one server. It asks Postgres for the `search_path` before the first statement and again after a connection closed: when a pooler dropped it, every call throws `The connection of "t1" has the search_path "$user", public, not tenant_t1, so nothing was run on it; …`, which names the settings of PgBouncer. `max` caps the pool `bun-sql` opens for this name (`Bun.SQL`'s own default is 10): with a pool per tenant, the server holds up to `max` connections for each name used within its `idleTimeout`. `bun-sql` and `bun-sqlite` run on bun, `node-sqlite` on node, all three under `hamur dev` and in the prerender, where `node-sqlite` runs as `bun-sqlite`; on another preset the call throws `Database "t1" uses the "bun-sqlite" connector, which the "cloudflare" preset cannot run (it runs on: bun, static)`. A name of `db.connections` throws `Database "default" is set in db.connections; openDatabase opens a name the config does not use`, and a wrong value names it, never a url's text: `openDatabase("t1").idleTimeout must be a number of seconds from 0 to 2147483 (got -1)`. A url Bun.SQL opens as another database than its scheme names, such as `:memory:`, rejects the first query with `openDatabase("t1").url does not start with the scheme of its database; start it with postgres://, mysql://, mariadb:// or sqlite://`.

### `migrate`, `migrationStatus`

```ts
function migrate(db: Database, migrations: readonly Migration[], options?: MigrateOptions): Promise<Migration[]>
function migrationStatus(db: Database, migrations: readonly Migration[]): Promise<MigrationState[]>
interface Migration {
  id: string // the number, as written: "0001"
  namespace?: string // the module that owns the file
  name: string // "init"
  file: string // "0001_init.sql"
  sql: string
  checksum: string // SHA-256 hex of `sql` with CRLF turned into LF
}
interface MigrateOptions {
  warn?: (message: string) => void // an applied migration whose file is gone
  applied?: (migration: Migration, ms: number) => void
  lockTimeout?: number // ms to wait for another instance's lock, 60000 by default
}
type MigrationState =
  | { id: string; namespace?: string; name: string; state: "applied"; appliedAt: string }
  | { id: string; namespace?: string; name: string; state: "pending" | "changed" | "missing file" }
```

For a module that gives a database `openDatabase` opened its tables. `migrate` applies each pending migration once, in the order given, under the database's lock, and resolves to those it applied; the same checks as `hamur db migrate` run first. `migrationStatus` reads and never writes. On Postgres a `searchPath`'s schema must exist before either call.

### `defineDatabaseClient`

```ts
function defineDatabaseClient(factory: () => DatabaseClient | Promise<DatabaseClient>): typeof factory
```

The default export of a `client` connection's file:

```ts
// server/db/analytics-client.ts
import { Pool } from "pg"
import { defineDatabaseClient } from "@hamur/db/server"
import { ANALYTICS_URL } from "#hamur/env/private"

export default defineDatabaseClient(() => {
  const pool = new Pool({ connectionString: ANALYTICS_URL })
  const on = (q: Pick<Pool, "query">) => async (text: string, params: unknown[]) => {
    const result = await q.query(text, params)
    const last = Array.isArray(result) ? result.at(-1) : result // several statements: one result each
    return { rows: last?.rows ?? [], changes: last?.rowCount ?? 0 }
  }
  return {
    query: on(pool),
    async reserve() {
      const connection = await pool.connect()
      return { query: on(connection), release: (error?: Error) => connection.release(error) }
    },
    end: () => pool.end(),
  }
})
```

A file that does not export it fails at the first query: `The database client of db.connections.analytics must export default defineDatabaseClient(() => client)`; a client without `query`, or a `query` that resolves to no `rows` array, fails naming the connection too.

### `cursorQuery`, `offsetQuery`

The query parts of a paginated list, for the input of `cursorInput` and `offsetInput` (`hamur/server`).

```ts
function cursorQuery<R extends Record<string, unknown>>(
  input: { cursor?: string; limit: number },
  options: { orderBy: ReadonlyArray<readonly [column: string, direction: "asc" | "desc"]> },
): { where: SqlFragment; orderBy: SqlFragment; limit: number; page(rows: R[]): CursorPage<R> }
function offsetQuery<R>(input: { page: number; perPage: number }): {
  limit: number
  offset: number
  page(rows: R[], total: number): OffsetPage<R>
}
```

```ts
const { cursor, limit } = await getValidatedQuery(event, cursorInput())
const q = cursorQuery<Todo>(
  { cursor, limit },
  {
    orderBy: [
      ["created_at", "desc"],
      ["id", "asc"],
    ],
  },
)
const rows = await db.sql<Todo>`select * from todos where ${q.where} order by ${q.orderBy} limit ${q.limit}`
return q.page(rows) // { items, nextCursor }
```

`limit` is `input.limit + 1`; `page(rows)` keeps `input.limit` rows and sets `nextCursor` when one more came back. The cursor is base64url of the JSON array of the last kept row's `orderBy` values, read from the row by the column's last segment (`d.id` reads `id`); a row without it throws `cursorQuery: the row has no "created_at"; select every orderBy column`. A `Date` key throws `cursorQuery: "created_at" is a Date, which keeps milliseconds only; end orderBy with a unique column and select the timestamp as text, or order by a column that is not a timestamp`: select the timestamp as text in the database's own precision (`created_at::text` on postgres, `date_format(created_at, '%Y-%m-%d %H:%i:%s.%f')` on mysql) and order by the qualified column, `t.created_at`, so the cursor holds every digit. A `bigint` goes into the cursor tagged and is bound as a `bigint`; a string stays a string. The connectors read an integer above 2^53 as text on postgres and mysql, and mysql compares text with an integer column as doubles, so convert such a key with `BigInt(row.id)` before `page(rows)`.

`where` is the keyset condition for mixed directions, `(a < $1) OR (a = $1 AND b > $2)`, with every value bound, and `(1 = 1)` without a cursor. A `NULL` sorts as the dialect's `ORDER BY` puts it (first ascending on sqlite and mysql, last on postgres), and the condition follows that order. A cursor of the wrong length or with a value that is not a string, finite number, boolean or `null` throws `createError({ status: 400, message: "Validation failed", data: { issues: [{ in: "query", path: ["cursor"], message: "cursor must be a cursor this API returned" }] } })`. A value the database refuses for its column, such as text for an integer on postgres, rejects the query with the same error, the database's own as its `cause`. `cursorQuery` throws `cursorQuery limit must be an integer from 1` for a `limit` below 1 and `offsetQuery` throws `offsetQuery page must be an integer from 1` and `offsetQuery perPage must be an integer from 1`. The last `orderBy` column must be unique (an id); in dev a page holding two rows with equal keys warns `cursorQuery: two rows share the key [3, 3]; end orderBy with a unique column`. A column is `name` or `table.name`, quoted per dialect; any other text throws `TypeError: cursorQuery orderBy column "a b" is not an identifier`, a direction other than `"asc"` or `"desc"` throws `cursorQuery orderBy direction of "id" must be "asc" or "desc"`, and an empty `orderBy` throws `cursorQuery orderBy needs at least one column`.

`offsetQuery` gives `limit` (`perPage`) and `offset` (`(page - 1) * perPage`); `page(rows, total)` answers `{ items, page, perPage, total, pages }` with `pages = ceil(total / perPage)`.

### `tableEntities`

An entity source (`defineEntities` of `hamur/server`) that loads from a table, and that `authorizedWhere` turns into SQL.

```ts
function tableEntities<T extends EntityTypeName, Tbl extends TableName<C>, C extends DatabaseName>(options: {
  table: Tbl
  connection?: C
  id?: Column // default "id"
  attributes: {
    [attribute]:
      | Column
      | { column: Column; entity?: EntityTypeName; boolean?: true }
      | { join: { table: string; key: string; value: string }; entity?: EntityTypeName }
  }
  parents?: { [column]: EntityTypeName }
  ancestors?: { table: string; id: string; type: string; ancestor: string }
}): EntitySource<T>
```

```ts
Document: tableEntities({
  table: "documents",
  attributes: {
    owner: "owner_id",
    title: "title",
    public: { column: "is_public", boolean: true },
    editors: { join: { table: "document_editors", key: "document_id", value: "user_id" } },
  },
  parents: { folder_id: "Folder" },
}),
```

Every attribute of the schema's entity type has a column, checked against `Row`. A set attribute is the `value` column of the rows of a join table whose `key` is the entity's id. `boolean: true` reads `0` and `1` as a `Bool`, for sqlite and mysql. A `Long` column holds integers: a value such as `5.0` or `1e2` fails the load. `NULL` is a missing attribute. `ancestors` names a closure table that holds every ancestor of every row: its entity type (`type`) and id (`ancestor`).

Ids are read in batches of 500, with one statement more for each join table and for `ancestors`. A table or column that is not an identifier throws `TypeError: tableEntities table "a b" is not an identifier`.

### `defineFactory`, `factory`, `fake`

Typed, repeatable rows for tests and a dev database.

```ts
// server/db/factories/users.ts
import { defineFactory } from "@hamur/db/server"

export default defineFactory((n, fake) => ({ email: fake.email(n), name: fake.name(), role: "member" }))
```

```ts
function defineFactory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase>(
  make: (n: number, fake: Fake) => Insert<T, C>,
): Factory<T, C>
function factory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase>(
  table: T,
  options?: { connection?: C },
): {
  make(count?: number, overrides?: Partial<Insert<T, C>> | ((n: number) => Partial<Insert<T, C>>)): Insert<T, C>[]
  create(
    count?: number,
    overrides?: Partial<Insert<T, C>> | ((n: number) => Partial<Insert<T, C>>),
  ): Promise<Row<T, C>[]>
}
```

The build scans `server/db/factories/<table>.ts` of the app and each layer for `default`, and `server/db/factories/<connection>/<table>.ts` for another connection; the app's file wins over a layer's. `*.{ts,mts,js,mjs}` are read, except `*.d.ts`, `*.test.*`, `*.spec.*` and names that start with `_` or `.`. `factory("users")` with no file throws `No factory for "users" in db "default"; write server/db/factories/users.ts`. A file for a table the connection's migrations do not create fails the build, `server/db/factories/user.ts: db "default" has no table "user" (did you mean "users"?)` ([HAMUR_E5525](/errors/HAMUR_E5525)); so does a folder that is not a connection, and two files for one table.

`n` counts from 1 per `factory` value, across `make` and `create`. `make` returns the rows without touching the database. `create` inserts them in one `batch` and returns them as the database stores them: `returning *` on postgres and sqlite, and on mysql a `select` by id, the row's own `id` or the `lastInsertId` of its insert. A key that is `undefined` is left out, so the column's default applies. `count` defaults to 1; a count that is not an integer from 0 throws `factory("users") count must be an integer from 0`.

`fake` is written by Hamur: a seeded xoshiro128** generator and English word lists, with `name()`, `firstName()`, `lastName()`, `email(n?)`, `word()`, `words(k)`, `sentence()`, `paragraph()`, `int(min, max)`, `float(min, max)`, `bool(p?)`, `pick(list)`, `date({ from, to })`, `uuid()`, `slug()` and `url()`. `int` includes both ends, `float` excludes `max`, `bool` is `true` with probability `p` (default 0.5), and `date` takes a `Date`, a string or a time in milliseconds. `email(n)` is `<word><n>@example.com`, so it is unique per `n`. The seed is the env variable `HAMUR_FAKE_SEED` (an integer, default `1`) mixed with the connection and table of each `factory` value, so two runs give the same rows and one table's rows do not depend on another factory having run. Its lists reach only a server bundle whose code imports `factory`.

A seeder is a task: `server/tasks/db/seed.ts` calls `factory(...).create(...)`, and `hamur task run db:seed` runs it; `tasks.runOnStart: ["db:seed"]` where the config function's `dev` is true seeds a dev database.

### `Row`, `Insert`, `DatabaseName`, `TableName`, `DefaultDatabase`, `HamurDatabases`

```ts
import type { Insert, Row } from "@hamur/db" // also exported by "@hamur/db/server"

interface HamurDatabases {} // typegen fills it: HamurDatabases[<connection>] = { dialect, tables, inserts }
type DatabaseName = keyof HamurDatabases // string while typegen has written none
type DefaultDatabase = "default" // any DatabaseName when the app has no "default" connection
type TableName<C extends DatabaseName = DefaultDatabase> = keyof HamurDatabases[C]["tables"]
type Row<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> = HamurDatabases[C]["tables"][T]
type Insert<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> = HamurDatabases[C]["inserts"][T]
```

`Insert<"todos">` is the row as an `insert` takes it: a column is optional (`?`) when it is nullable, has a `DEFAULT`, is `GENERATED`, an identity or `serial` column, `AUTO_INCREMENT` or `AUTOINCREMENT`, or is SQLite's `INTEGER PRIMARY KEY`; every other column is required.

`hamur typegen` and `hamur build` read each connection's migrations in order and write `.hamur/types/db.d.ts`: `CREATE TABLE`, `ALTER TABLE … ADD [COLUMN]`, `DROP COLUMN`, `RENAME TO` and `RENAME [COLUMN] … TO`, and `DROP TABLE` are read; any other statement is ignored. `db.sql<Row<"todos">>`select * from todos``types the rows, and `useDatabase` autocompletes the configured connection names while accepting any `string`. A column without `NOT NULL` or `PRIMARY KEY` adds `| null`;``serial`and identity columns are not null. On SQLite a`PRIMARY KEY`column is not null only as`INTEGER PRIMARY KEY`or in a`STRICT`or`WITHOUT ROWID` table.

| Dialect    | `number`                                                                | `string`                                                                       | `boolean` | `Date`                             | `Uint8Array`                  | `unknown`                      |
| ---------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------- | ---------------------------------- | ----------------------------- | ------------------------------ |
| sqlite, d1 | a declared type containing `INT`, `REAL`, `FLOA`, `DOUB`, or `NUMERIC`  | containing `CHAR`, `CLOB`, `TEXT`                                              | –         | –                                  | containing `BLOB`             | anything else                  |
| postgres   | `integer`, `int`, `smallint`, `real`, `double precision`, `serial`      | `bigint`, `bigserial`, `numeric`, `decimal`, `text`, `varchar`, `char`, `uuid` | `boolean` | `timestamp`, `timestamptz`, `date` | `bytea`                       | `json`, `jsonb`, anything else |
| mysql      | `int`, `integer`, `tinyint`, `smallint`, `mediumint`, `float`, `double` | `decimal`, `varchar`, `char`, `text`                                           | –         | `datetime`, `timestamp`, `date`    | `blob`, `binary`, `varbinary` | `json`, anything else          |

A mysql `bigint` is `number | string`. An unknown type is `unknown` and logs one warning naming the connection, file, table and column: `db "analytics": 0002_odd.sql: column "events"."mood" has type "citext", which typegen does not read; Row types it unknown`. A `CREATE TABLE … AS`, a `LIKE` and an `ALTER TABLE … MODIFY | CHANGE | ALTER COLUMN … TYPE | … NULL` are not read and warn. The types are a reading of the migrations, not of the database; a table created another way has no type. No query builder and no inferred query result: the caller names the row type.

## `@hamur/db/storage`

### `dbStorage`

The storage mount that keeps its items in a table of a connection ([Storage on a connection](/database#storage-on-a-connection)). It runs on bun, node, static, vercel, netlify and cloudflare, and the build fails when `connection` is not in `db.connections`: `Storage mount "sessions" uses the db driver with connection "analytics", which db.connections does not have`. Its options take `env("NAME")` and `encrypt` as every mount does.

```ts
function dbStorage(options: { connection?: string; table?: string }): StorageMount
```

@include samples/data/database-storage.ts

## `@hamur/db/devtools`

Internal: an app never imports it, and any release may change it. The view of the `database` tab of `@hamur/devtools`, which the module registers with `addDevtoolsTab` in `hamur dev`. It lists the tables of a connection, shows their rows 50 per page, runs one SQL statement typed in the tab (at most 500 rows shown) and shows each migration's state as `hamur db status` does. In `hamur dev` only, the module's door adds the routes it reads, behind the devtools' dev data route rule:

| Route                                                           | Answer                                                                                                                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET <app.baseURL>_hamur/devtools/api/db/tables?connection=<c>` | `{ connection, connections, dialect, tables }`                                                                                                               |
| `GET …/api/db/rows?connection=<c>&table=<t>&page=<n>`           | `{ table, page, pageSize: 50, total, columns, rows }`; a table the connection does not list is 404 `No table "<t>" in database "<c>"`                        |
| `POST …/api/db/query` `{ sql, connection? }`                    | `{ columns, rows, truncated, ms }`; more than one statement is 400 `The SQL box runs one statement at a time (got 2)`, a database error 400 with its message |
| `GET …/api/db/migrations?connection=<c>`                        | `[{ id, name, state, appliedAt? }]`                                                                                                                          |

`connection` defaults to `default`; an unknown one is 404 `No database "<c>": set db.connections.<c> in hamur.config.ts`. A build has none of these routes.

## `@hamur/db/cli`

Internal: an app never imports it, and any release may change it.

### `connectionsOf`

```ts
function connectionsOf(
  hamur: HamurContext,
): Record<string, { connector: string; dialect: "sqlite" | "postgres" | "mysql" }> | undefined
```

For a module that needs a connection's dialect or connector in the build (`@hamur/cms` picks its migrations by the dialect, and its query limit by the connector): the connections `db()` resolved, each with its `connector` and `dialect`, or `undefined` when `db()` is not in use.

### `prerenderDatabases`

```ts
function prerenderDatabases(
  hamur: HamurContext,
): Promise<{ use(name?: string): Database; close(): Promise<void> } | undefined>
```

For a module that reads a connection in the build as the prerender does (`@hamur/cms` reads the rows of its collections on the static preset): each connection's `dev` when it has one, else the connection, on Bun, opened at its first query. It resolves once the migrations the build applies before its prerender ran (every connection's with `migrate: "build"`, then each `dev` connection's), so a module reads them first; `undefined` when `db()` is not in use. Close it when the build is done.

### `commandDatabases`

```ts
function commandDatabases(hamur: HamurContext): { use(name?: string): Database; close(): Promise<void> } | undefined
```

For a module's command that only reads (`hamur cms pull`): the connections as `hamur db` opens them for the same context, each opened at its first query, with no migration applied; `undefined` when `db()` is not in use. Close it when the command is done.

### `openedDatabases`, `readMigrations`

```ts
function openedDatabases(hamur: HamurContext): {
  open(name: string, connection: RuntimeConnection, options?: { idleTimeout?: number }): Database
  find(name: string): Database | undefined
  close(): Promise<void>
}
function readMigrations(dir: string, namespace?: string): Promise<Migration[]>
```

For a module's command that goes over databases the server opens at run time: `openedDatabases` opens them as `openDatabase` does, on Bun, with an `env("NAME")` url read from the command's environment, and `readMigrations` reads the `.sql` files of one directory in number order, for `migrate` and `migrationStatus`, which this entry exports too. Close the databases when the command is done.

### `readAppSqlTables`

```ts
function readAppSqlTables(hamur: HamurContext): Promise<AppSqlTable[]>
interface AppSqlTable {
  path: string // absolute
  file: string // from the app's root, with `/`
  line: number
  table: string // as written
}
```

For a module that guards the tables it owns: the tables that the tagged templates `.sql`, `.first` and `.run` name, in the `.ts` files under `serverDir` and the server folder of each layer. A table is read after `from`, `join`, `into`, `update`, `table`, `using` or `truncate`, or in the comma list after `from`, whatever the dialect. A `${value}` is a bound parameter and names nothing, and a template the build cannot read is skipped. `@hamur/cms` refuses a `cms_` table with it.

### `tableProblem`

```ts
function tableProblem(
  hamur: HamurContext,
  options: { connection?: string; table: string; columns: readonly string[] },
): Promise<DiagnosticError | undefined>
```

For a module that keeps rows in a table the app owns, in `build:before`: the error for what is missing for `columns` as the migrations leave the table (`table "access_tokens" has no column "user_id"`), or `undefined`. `connection` is `"default"` without it.

### `runDbCommand`

```ts
function runDbCommand(args: DbCommand, hamur: HamurContext): Promise<number>
interface DbCommand {
  command: "migrate" | "status" | "new"
  name?: string // the migration name of `new`
  connection?: string // one connection instead of every one
  out(line: string): void
}
```

The body of `hamur db`: the core CLI makes the context (the dev config, or the production one with `--prod`) and calls it, so the core holds no `@hamur/db` code.

| Command                                                                  | Prints                                                                                                                     |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `hamur db migrate [--connection <name>] [--prod] [--mode <name>] [root]` | `Applied 0002_add_tags (12 ms)` per file, then `2 migrations applied to "default"` or `No pending migrations on "default"` |
| `hamur db status [--connection <name>] [--prod] [--mode <name>] [root]`  | `0001_init  applied  2026-11-02T10:00:00.000Z`, `0002_add_tags  pending`, `0001_init  changed`, `0003_x  missing file`     |
| `hamur db new <name> [--connection <name>] [root]`                       | `Created server/db/migrations/0003_add_index.sql`, a file holding `-- add_index`                                           |

A failure exits 1 with its message. `migrate` and `status` on a d1 connection print `db.connections.default uses d1; run wrangler d1 migrations apply or list` and go on. `new` takes a-z, 0-9 and `_` only: `Migration name "Add users!" may hold only a-z, 0-9 and _`. Without the module: `hamur db needs @hamur/db: bun add @hamur/db, then add db() to use`.

## `@hamur/db/diagnostics`

Internal: an app never imports it, and any release may change it. The rows of the package's diagnostic codes, `DIAGNOSTICS`, each a `DiagnosticRow` of `hamur/kit`. `hamur`'s CLI and the error pages read them.
