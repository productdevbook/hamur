import type { DatabaseName, Database } from "../index.ts"
import type { RuntimeConnection } from "../types.ts"
import { databases, opened } from "./databases.ts"

export type { DatabaseName, Insert, Row, TableName } from "../index.ts"
export type { RuntimeConnection } from "../types.ts"
export { defineDatabaseClient } from "./client.ts"

/** The connection `name` (default `"default"`) of `db.connections`, one per process, opened at its first query, or the database `openDatabase` opened as `name`. */
export function useDatabase(name?: DatabaseName | (string & {})): Database {
  return opened.find(name ?? "default") ?? databases.use(name)
}

/** The database `name` on `connection`, opened at its first query and closed after `idleTimeout` seconds (default 300) without one; the same `name` returns the same `Database` until its `close()`, and another `connection` for it throws. */
export function openDatabase(
  name: string,
  connection: RuntimeConnection,
  options?: { idleTimeout?: number },
): Database {
  return opened.open(name, connection, options)
}
export { migrate, migrationStatus } from "../runtime/migrate.ts"
export type { MigrateOptions, Migration, MigrationState } from "../runtime/migrate.ts"
export { cursorQuery, offsetQuery } from "./page.ts"
export { tableEntities } from "./table-entities.ts"
export { defineFactory } from "./define-factory.ts"
export type { Factory } from "./define-factory.ts"
export type { Fake } from "./fake.ts"
export { factory } from "./factory.ts"
export type { TableFactory } from "./factory-core.ts"
