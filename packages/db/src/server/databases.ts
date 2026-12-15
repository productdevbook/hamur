/// <reference path="../env.d.ts" />
import { clients, connections, connectors } from "#hamur/db/connections"
import { envValue } from "hamur/server/internal"
import { createDatabases, type ClientLoaders, type ConnectorLoaders, type Databases } from "../runtime/registry.ts"
import type { ResolvedConnection } from "../types.ts"

interface Prerender {
  connections: Record<string, ResolvedConnection>
  loaders: ConnectorLoaders
  clients: ClientLoaders
  opened: Databases[]
}

/** While the build prerenders, the build hands over each connection's `dev`, the loaders of its connectors and its client files, and closes what `opened` holds. */
const handed = import.meta.prerender
  ? (globalThis as { __HAMUR_DB_PRERENDER__?: Prerender }).__HAMUR_DB_PRERENDER__
  : undefined

/** The connections this run uses: the bundled ones, each replaced by its `dev` while prerendering. */
export const active: Record<string, ResolvedConnection> = { ...connections, ...handed?.connections }

export const databases = createDatabases(active, { ...connectors, ...handed?.loaders }, envValue, {
  ...clients,
  ...handed?.clients,
})
handed?.opened.push(databases)
