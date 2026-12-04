import type { DatabaseName, Database } from "../index.ts"
import { databases } from "./databases.ts"

export type { DatabaseName, Insert, Row, TableName } from "../index.ts"
export { defineDatabaseClient } from "./client.ts"

/** The connection `name` (default `"default"`) of `db.connections`, one per process, opened at its first query. */
export function useDatabase(name?: DatabaseName | (string & {})): Database {
  return databases.use(name)
}
export { cursorQuery, offsetQuery } from "./page.ts"
export { tableEntities } from "./table-entities.ts"
export { defineFactory } from "./define-factory.ts"
export type { Factory } from "./define-factory.ts"
export type { Fake } from "./fake.ts"
export { factory } from "./factory.ts"
export type { TableFactory } from "./factory-core.ts"
