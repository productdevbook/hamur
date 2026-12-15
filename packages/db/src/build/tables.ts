import { DiagnosticError, type HamurContext } from "hamur/kit"
import { resolvedOptions } from "../module.ts"
import { loadMigrations } from "./migrations.ts"
import { nameKey, readSchema } from "./schema.ts"
import { HAMUR_E5582 } from "../diagnostics/HAMUR_E5582.ts"
import { HAMUR_E5583 } from "../diagnostics/HAMUR_E5583.ts"
import { HAMUR_E5584 } from "../diagnostics/HAMUR_E5584.ts"

/** The error for why a module cannot keep `columns` in the app's `table`, as the migrations leave it; `undefined` when it can. */
export async function tableProblem(
  hamur: HamurContext,
  { connection = "default", table, columns }: { connection?: string; table: string; columns: readonly string[] },
): Promise<DiagnosticError | undefined> {
  const options = resolvedOptions.get(hamur)
  if (!options || !Object.hasOwn(options.connections, connection))
    return new DiagnosticError(HAMUR_E5582, { connection: JSON.stringify(connection) })
  const { dialect } = options.connections[connection]!
  const { tables } = readSchema(dialect, (await loadMigrations(hamur, options))[connection] ?? [])
  const found = tables.get(nameKey(dialect, table))
  if (!found)
    return new DiagnosticError(HAMUR_E5583, { connection: JSON.stringify(connection), table: JSON.stringify(table) })
  const missing = columns.find((column) => !found.columns.has(nameKey(dialect, column)))
  return missing === undefined
    ? undefined
    : new DiagnosticError(HAMUR_E5584, { table: JSON.stringify(table), column: JSON.stringify(missing) })
}
