import type { DatabaseClient } from "../types.ts"

/** The default export of a `client` connection's file; Hamur calls `factory` once per process, at the first query. */
export function defineDatabaseClient(factory: () => DatabaseClient | Promise<DatabaseClient>): typeof factory {
  return factory
}
