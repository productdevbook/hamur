import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { DiagnosticError, runtimeName, useInstalledModules, type HamurContext } from "hamur/kit"
import type { Database } from "@hamur/db"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

/** The folder of the module's migrations, one folder per dialect. */
export const MIGRATIONS_DIR = fileURLToPath(new URL("../../migrations", import.meta.url))

export const CONNECTION = "default"

interface Connection {
  connector: string
  dialect: string
}

/** What is used of `@hamur/db/cli`. */
export interface DbCli {
  connectionsOf(hamur: HamurContext): Record<string, Connection> | undefined
  commandDatabases(hamur: HamurContext): { use(name: string): Database; close(): Promise<void> } | undefined
}

const loaded = new WeakMap<HamurContext, Promise<DbCli>>()

/** The app's own `@hamur/db`, which a layer may install where the app's root does not reach. The first call is of a hook, and a command has its answer. */
export function dbCli(hamur: HamurContext): Promise<DbCli> {
  let cli = loaded.get(hamur)
  if (!cli) {
    const file = useInstalledModules().find(({ name }) => name === "db")?.file
    cli = import(Bun.resolveSync("@hamur/db/cli", file === undefined ? hamur.options.rootDir : dirname(file)))
    loaded.set(hamur, cli)
  }
  return cli
}

/** The connection that holds the tables of the module. */
export async function connectionOf(hamur: HamurContext): Promise<Connection> {
  const connections = (await dbCli(hamur)).connectionsOf(hamur) ?? {}
  const connection = connections[CONNECTION]
  if (!connection)
    throw new DiagnosticError(HAMUR_E7201, {
      subject: "db.connections",
      expected: 'an object with "default", which holds the tables of @hamur/polar',
      shown: Object.keys(connections).join(", ") || "none",
    })
  return connection
}

const dialectOf = async (hamur: HamurContext): Promise<string> => (await connectionOf(hamur)).dialect

/** Adds the module's tables to the migrations of the `default` connection, in its dialect, and fails early when `db` does not set that connection. */
export function setupMigrations(hamur: HamurContext): void {
  if (runtimeName(hamur.options.preset) === "static") return
  hamur.hooks.hook("modules:done", async () => void (await dialectOf(hamur)))
  hamur.hooks.hook("db:migrations:dirs", async (dirs) => {
    dirs.push({ connection: CONNECTION, dir: join(MIGRATIONS_DIR, await dialectOf(hamur)), namespace: "polar" })
  })
}
