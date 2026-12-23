import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { DiagnosticError, runtimeName, useInstalledModules, type HamurContext } from "hamur/kit"
import type {} from "@hamur/db"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

/** The folder of the module's migrations, one folder per dialect. */
export const MIGRATIONS_DIR = fileURLToPath(new URL("../../migrations", import.meta.url))

const CONNECTION = "default"

type ConnectionsOf = (hamur: HamurContext) => Record<string, { dialect: string }> | undefined

/** The connections of the app's own `@hamur/db`, which a layer may install where the app's root does not reach. */
async function connectionsOf(hamur: HamurContext): Promise<Record<string, { dialect: string }>> {
  const file = useInstalledModules().find(({ name }) => name === "db")?.file
  const cli = Bun.resolveSync("@hamur/db/cli", file === undefined ? hamur.options.rootDir : dirname(file))
  return ((await import(cli)) as { connectionsOf: ConnectionsOf }).connectionsOf(hamur) ?? {}
}

/** Adds the module's tables to the migrations of the `default` connection, in its dialect. */
export function setupMigrations(hamur: HamurContext): void {
  hamur.hooks.hook("db:migrations:dirs", async (dirs) => {
    if (runtimeName(hamur.options.preset) === "static") return
    const connections = await connectionsOf(hamur)
    const connection = connections[CONNECTION]
    if (!connection)
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "db.connections",
        expected: 'an object with "default", which holds the tables of @hamur/polar',
        shown: Object.keys(connections).join(", ") || "none",
      })
    dirs.push({ connection: CONNECTION, dir: join(MIGRATIONS_DIR, connection.dialect), namespace: "polar" })
  })
}
