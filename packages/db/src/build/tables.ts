import type { HamurContext } from "hamur/kit"
import { resolvedOptions } from "../module.ts"
import { loadMigrations } from "./migrations.ts"
import { nameKey, readSchema } from "./schema.ts"

/** Why a module cannot keep `columns` in the app's `table`, as the migrations leave it; `undefined` when it can. */
export async function tableProblem(
  hamur: HamurContext,
  { connection = "default", table, columns }: { connection?: string; table: string; columns: readonly string[] },
): Promise<string | undefined> {
  const options = resolvedOptions.get(hamur)
  if (!options || !Object.hasOwn(options.connections, connection))
    return `db.connections has no ${JSON.stringify(connection)}`
  const { dialect } = options.connections[connection]!
  const { tables } = readSchema(dialect, (await loadMigrations(hamur, options))[connection] ?? [])
  const found = tables.get(nameKey(dialect, table))
  if (!found) return `no migration of ${JSON.stringify(connection)} creates table ${JSON.stringify(table)}`
  const missing = columns.find((column) => !found.columns.has(nameKey(dialect, column)))
  return missing === undefined ? undefined : `table ${JSON.stringify(table)} has no column ${JSON.stringify(missing)}`
}
