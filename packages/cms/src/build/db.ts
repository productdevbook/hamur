import { dirname } from "node:path"
import { DiagnosticError, tryUseHamur, useInstalledModules, type HamurContext } from "hamur/kit"
import { HAMUR_E7102 } from "../diagnostics/HAMUR_E7102.ts"

export type CmsDialect = "sqlite" | "postgres" | "mysql"

type ConnectionsOf = (hamur: HamurContext) => Record<string, { dialect: CmsDialect }> | undefined

/** The `@hamur/db/cli` of the app's own `@hamur/db`, which a layer may install where the app's root does not reach. */
export function dbCli(hamur: HamurContext): string {
  const installed = tryUseHamur() ? useInstalledModules().find((module) => module.name === "db") : undefined
  return Bun.resolveSync(
    "@hamur/db/cli",
    installed?.file === undefined ? hamur.options.rootDir : dirname(installed.file),
  )
}

/** The dialect of `db.connections.<name>`, or the build error of a name `db()` does not set. */
export async function connectionDialect(hamur: HamurContext, name: string): Promise<CmsDialect> {
  const { connectionsOf } = (await import(dbCli(hamur))) as { connectionsOf: ConnectionsOf }
  const connection = connectionsOf(hamur)?.[name]
  if (!connection) throw new DiagnosticError(HAMUR_E7102, { name })
  return connection.dialect
}
