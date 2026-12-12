import { addDevtoolsTab, createResolver, defineModule, type HamurContext } from "hamur/kit"
import { setupConnections } from "./build/connections.ts"
import { setupFactories } from "./build/factories.ts"
import { setupMigrations } from "./build/migrations.ts"
import { setupQueue } from "./build/queue.ts"
import { setupQueryCheck, setupTypes } from "./build/types.ts"
import { resolveOptions } from "./options.ts"
import type { DbConfig, ResolvedDbOptions } from "./types.ts"

const DATABASE_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6.5v11c0 1.9 3.4 3 7.5 3s7.5-1.1 7.5-3v-11c0 1.9-3.4 3-7.5 3s-7.5-1.1-7.5-3z" fill="currentColor" fill-opacity="0.16" stroke="none"></path><path d="M4.5 6.5c0-1.9 3.4-3 7.5-3s7.5 1.1 7.5 3-3.4 3-7.5 3-7.5-1.1-7.5-3zM4.5 6.5v11c0 1.9 3.4 3 7.5 3s7.5-1.1 7.5-3v-11"></path></svg>'

/** The options each context's setup resolved, for `runDbCommand`. */
export const resolvedOptions = new WeakMap<HamurContext, ResolvedDbOptions>()

export default defineModule<DbConfig>({
  meta: { name: "db", configKey: "db", hooks: ["db:migrations:dirs"] },
  async setup(input, hamur) {
    const options = resolveOptions(input)
    const dialects = Object.fromEntries(
      Object.entries(options.connections).map(([name, connection]) => [name, connection.dialect]),
    )
    await setupConnections(options, hamur)
    await setupMigrations(options, hamur)
    await setupQueue(options, hamur)
    setupTypes(options, hamur, dialects)
    setupQueryCheck(options, hamur, dialects)
    setupFactories(options, hamur, dialects)
    resolvedOptions.set(hamur, options)
    addDevtoolsTab({
      name: "database",
      title: "Database",
      icon: DATABASE_ICON,
      view: { type: "module", entry: createResolver(import.meta.url).resolve("./devtools.ts") },
    })
  },
})
