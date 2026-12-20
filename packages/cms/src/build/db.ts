import { dirname } from "node:path"
import { DiagnosticError, tryUseHamur, useInstalledModules, type HamurContext } from "hamur/kit"
import type { RuntimeConnection } from "@hamur/db/server"
import { HAMUR_E7102 } from "../diagnostics/HAMUR_E7102.ts"

export type CmsDialect = "sqlite" | "postgres" | "mysql"

interface CmsConnection {
  dialect: CmsDialect
  connector: string
  url?: Extract<RuntimeConnection, { connector: "bun-sql" }>["url"]
}

type ConnectionsOf = (hamur: HamurContext) => Record<string, CmsConnection> | undefined

function resolveDb(hamur: HamurContext, specifier: string): string {
  const installed = tryUseHamur() ? useInstalledModules().find((module) => module.name === "db") : undefined
  return Bun.resolveSync(specifier, installed?.file === undefined ? hamur.options.rootDir : dirname(installed.file))
}

/** The `@hamur/db/cli` of the app's own `@hamur/db`, which a layer may install where the app's root does not reach. */
export const dbCli = (hamur: HamurContext): string => resolveDb(hamur, "@hamur/db/cli")

/** The driver a `dbStorage(...)` mount of the app's own `@hamur/db` names. */
export async function dbStorageDriver(hamur: HamurContext): Promise<string> {
  const { dbStorage } = (await import(resolveDb(hamur, "@hamur/db/storage"))) as {
    dbStorage: (options: object) => { driver: string }
  }
  return dbStorage({}).driver
}

/** The dialect and connector of `db.connections.<name>`, or the build error of a name `db()` does not set. */
export async function connectionOf(hamur: HamurContext, name: string): Promise<CmsConnection> {
  const { connectionsOf } = (await import(dbCli(hamur))) as { connectionsOf: ConnectionsOf }
  const connection = connectionsOf(hamur)?.[name]
  if (!connection) throw new DiagnosticError(HAMUR_E7102, { name })
  return connection
}
