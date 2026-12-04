/// <reference path="../env.d.ts" />
import { factories } from "#hamur/db/factories"
import type { DatabaseName, DefaultDatabase, TableName } from "../index.ts"
import { isFactory } from "./define-factory.ts"
import { createFactory, type TableFactory } from "./factory-core.ts"
import { databases } from "./databases.ts"

/** The factory of `server/db/factories/<table>.ts` (`<connection>/<table>.ts` for another connection). */
export function factory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase>(
  table: T,
  options?: { connection?: C },
): TableFactory<T, C> {
  const connection: string = options?.connection ?? "default"
  const file = `server/db/factories/${connection === "default" ? "" : `${connection}/`}${table}.ts`
  const definition = (factories as Record<string, Record<string, unknown> | undefined>)[connection]?.[table]
  if (definition === undefined) throw new Error(`No factory for "${table}" in db "${connection}"; write ${file}`)
  if (!isFactory(definition)) throw new TypeError(`${file} must export default defineFactory(...)`)
  return createFactory<T, C>(table, connection, definition as never, () => databases.use(connection))
}
