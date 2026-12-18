import { setDbStore, type DbStore } from "@hamur/content/db"
import { runtimeName, type HamurContext } from "hamur/kit"
import { createEntryStore } from "../server/entries.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { connectionOf, dbCli } from "./db.ts"
import type { EntriesPlugin } from "./door.ts"

type Databases = { use(name: string): import("@hamur/db").Database; close(): Promise<void> }

const D1_MAX_VALUES = 100

/**
 * On a server preset and under `hamur dev` the rows are read at run time, through the door's plugin. A static build reads the
 * base site's published rows through the connection as the prerender opens it, at the first query `@hamur/content` runs for its
 * outputs, once the build's migrations ran; a context that only runs a command opens nothing. Returns what the door's plugin
 * reads, `undefined` for a static build.
 */
export function setupEntries(
  { connection }: ResolvedCmsOptions,
  hamur: HamurContext,
): (() => Promise<EntriesPlugin>) | undefined {
  if (runtimeName(hamur.options.preset) === "static" && !hamur.options.dev) {
    let rows: Promise<DbStore> | undefined
    const open = () =>
      (rows ??= (async () => {
        const { prerenderDatabases } = (await import(dbCli(hamur))) as {
          prerenderDatabases(hamur: HamurContext): Promise<Databases | undefined>
        }
        const databases = (await prerenderDatabases(hamur))!
        hamur.hooks.hook("build:done", () => databases.close())
        return createEntryStore({
          database: () => databases.use(connection),
          request: async () => ({ tenant: "base", drafts: false, now: new Date() }),
        })
      })())
    setDbStore({ query: async (name, query, event) => (await open()).query(name, query, event) })
    return undefined
  }
  return async () => ({
    connection,
    ...((await connectionOf(hamur, connection)).connector === "d1" ? { maxValues: D1_MAX_VALUES } : {}),
  })
}
