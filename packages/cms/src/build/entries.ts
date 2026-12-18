import { join } from "node:path"
import { setDbStore, type DbStore } from "@hamur/content/db"
import { addServer, addTemplate, createResolver, importPath, runtimeName, type HamurContext } from "hamur/kit"
import { createEntryStore } from "../server/entries.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { connectionOf, dbCli } from "./db.ts"

type Databases = { use(name: string): import("@hamur/db").Database; close(): Promise<void> }

const FOLDER = "cms/server"
const D1_MAX_VALUES = 100

/** `.hamur/cms/server/door.ts`: the server plugin that sets the store of the collections with `store: "db"`. */
export function entriesDoor(connection: string, install: string, maxValues?: number): string {
  const args = [JSON.stringify(connection), ...(maxValues === undefined ? [] : [String(maxValues)])]
  return [
    `import { defineServer } from "hamur/server";`,
    `import { installEntries } from ${JSON.stringify(install)};`,
    "",
    `export default defineServer({ plugins: [installEntries(${args.join(", ")})] });`,
    "",
  ].join("\n")
}

/**
 * On a server preset and under `hamur dev` the rows are read at run time, through the door's plugin. A static build reads the
 * base site's published rows through the connection as the prerender opens it, at the first query `@hamur/content` runs for its
 * outputs, once the build's migrations ran; a context that only runs a command opens nothing.
 */
export function setupEntries({ connection }: ResolvedCmsOptions, hamur: HamurContext): void {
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
    return
  }
  const doorDir = join(hamur.options.buildDir, FOLDER)
  const install = createResolver(import.meta.url).resolve("../server/install.ts")
  addTemplate({
    filename: `${FOLDER}/door.ts`,
    write: true,
    getContents: async () =>
      entriesDoor(
        connection,
        importPath(join(doorDir, "door.ts"), install),
        (await connectionOf(hamur, connection)).connector === "d1" ? D1_MAX_VALUES : undefined,
      ),
  })
  addServer(join(doorDir, "door.ts"))
}
