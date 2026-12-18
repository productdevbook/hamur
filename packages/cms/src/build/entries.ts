import { join } from "node:path"
import { setDbStore } from "@hamur/content/db"
import { addServer, addTemplate, createResolver, importPath, runtimeName, type HamurContext } from "hamur/kit"
import { createEntryStore } from "../server/entries.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { dbCli } from "./db.ts"

type Databases = { use(name: string): import("@hamur/db").Database; close(): Promise<void> }

const FOLDER = "cms/server"

/** `.hamur/cms/server/door.ts`: the server plugin that sets the store of the collections with `store: "db"`. */
export function entriesDoor(connection: string, install: string): string {
  return [
    `import { defineServer } from "hamur/server";`,
    `import { installEntries } from ${JSON.stringify(install)};`,
    "",
    `export default defineServer({ plugins: [installEntries(${JSON.stringify(connection)})] });`,
    "",
  ].join("\n")
}

/**
 * On a server preset the rows are read at run time, through the door's plugin. On the static preset the build reads the base
 * site's published rows through the connection as the prerender opens it, and `@hamur/content` writes them as files.
 */
export function setupEntries({ connection }: ResolvedCmsOptions, hamur: HamurContext): void {
  if (runtimeName(hamur.options.preset) === "static") {
    hamur.hooks.hook("modules:done", async () => {
      const { prerenderDatabases } = (await import(dbCli(hamur))) as {
        prerenderDatabases(hamur: HamurContext): Databases | undefined
      }
      const databases = prerenderDatabases(hamur)
      if (!databases) return
      setDbStore(
        createEntryStore({
          database: () => databases.use(connection),
          request: async () => ({ tenant: "base", drafts: false, now: new Date() }),
        }),
      )
      hamur.hooks.hook("build:done", () => databases.close())
    })
    return
  }
  const doorDir = join(hamur.options.buildDir, FOLDER)
  const install = createResolver(import.meta.url).resolve("../server/install.ts")
  addTemplate({
    filename: `${FOLDER}/door.ts`,
    write: true,
    getContents: () => entriesDoor(connection, importPath(join(doorDir, "door.ts"), install)),
  })
  addServer(join(doorDir, "door.ts"))
}
