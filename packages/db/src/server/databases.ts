/// <reference path="../env.d.ts" />
import { clients, connections, connectors, openable } from "#hamur/db/connections"
import { envValue } from "hamur/server/internal"
import { createOpenedDatabases, RUNTIME_CONNECTORS } from "../runtime/opened.ts"
import { createDatabases, type ClientLoaders, type ConnectorLoaders, type Databases } from "../runtime/registry.ts"
import type { ResolvedConnection } from "../types.ts"

interface Prerender {
  connections: Record<string, ResolvedConnection>
  loaders: ConnectorLoaders
  clients: ClientLoaders
  opened: Pick<Databases, "close">[]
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

/** The databases `openDatabase` opened; the prerender runs on Bun with the build's loaders. */
export const opened = createOpenedDatabases(
  handed
    ? {
        ...openable,
        connectors: Object.fromEntries(RUNTIME_CONNECTORS.map((connector) => [connector, handed.loaders[connector]!])),
      }
    : openable,
  envValue,
  (name) => Object.hasOwn(active, name),
)
handed?.opened.push(databases, opened)
