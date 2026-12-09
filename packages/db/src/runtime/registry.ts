import { DiagnosticError } from "hamur/server/internal"
import type { Database, ResolvedConnection, Secret } from "../types.ts"
import type { ClientLoader, OpenConnector } from "./connector.ts"
import { createDatabase } from "./database.ts"

export type ConnectorLoaders = Record<string, () => Promise<{ default: OpenConnector }>>

/** The client file of each `client` connection, by connection name. */
export type ClientLoaders = Record<string, ClientLoader>

export interface Databases {
  use(name?: string): Database
  /** Closes every connection that was opened. */
  close(): Promise<void>
}

/** The value of an `app/env.ts` entry: the server's, read at start, or one the build process reads itself. */
export type EnvReader = (name: string) => unknown

async function secret(name: string, value: Secret | undefined, env: EnvReader): Promise<string | undefined> {
  if (value === undefined || typeof value === "string") return value
  const read = await env(value["~env"])
  if (typeof read !== "string" || read === "")
    throw new DiagnosticError(
      "HAMUR_E5528",
      `db.connections.${name}.url reads env ${JSON.stringify(value["~env"])}, which is not set`,
    )
  return read
}

/** One `Database` per connection name for the process, its connector imported and opened at the first query. */
export function createDatabases(
  connections: Record<string, ResolvedConnection>,
  loaders: ConnectorLoaders,
  env: EnvReader,
  clients: ClientLoaders = {},
): Databases {
  const made = new Map<string, Database>()
  return {
    use(name = "default") {
      const existing = made.get(name)
      if (existing) return existing
      const connection = Object.hasOwn(connections, name) ? connections[name] : undefined
      if (!connection)
        throw new DiagnosticError("HAMUR_E5529", `No database "${name}": set db.connections.${name} in hamur.config.ts`)
      const database = createDatabase(name, connection.dialect, async () => {
        const url = await secret(name, connection.url, env)
        const client = connection.connector === "client" && Object.hasOwn(clients, name) ? clients[name] : undefined
        const { default: open } = await loaders[connection.connector]!()
        return open({
          name,
          dialect: connection.dialect,
          ...(url === undefined ? {} : { url }),
          ...(connection.path === undefined ? {} : { path: connection.path }),
          ...(connection.binding === undefined ? {} : { binding: connection.binding }),
          ...(client === undefined ? {} : { client }),
        })
      })
      made.set(name, database)
      return database
    },
    async close() {
      await Promise.all([...made.values()].map((database) => database.close()))
    },
  }
}
