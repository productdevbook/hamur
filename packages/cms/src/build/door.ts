import { join } from "node:path"
import { addServer, addTemplate, createResolver, importPath, type HamurContext } from "hamur/kit"

const FILE = "cms/server/door.ts"

/** The arguments of `installEntries`; `maxValues` is set for D1. */
export interface EntriesPlugin {
  connection: string
  maxValues?: number
}

/** `.hamur/cms/server/door.ts`: the tag index warning and, with `entries`, the plugin that sets the store of the collections with `store: "db"`. */
export function cmsDoor(paths: { tagIndex: string; install: string }, entries?: EntriesPlugin): string {
  const imports = [
    `import { defineServer } from "hamur/server";`,
    `import { warnTagIndex } from ${JSON.stringify(paths.tagIndex)};`,
  ]
  const plugins = ["warnTagIndex"]
  if (entries) {
    const args = [
      JSON.stringify(entries.connection),
      ...(entries.maxValues === undefined ? [] : [String(entries.maxValues)]),
    ]
    imports.push(`import { installEntries } from ${JSON.stringify(paths.install)};`)
    plugins.push(`installEntries(${args.join(", ")})`)
  }
  return [...imports, "", `export default defineServer({ plugins: [${plugins.join(", ")}] });`, ""].join("\n")
}

/** Writes and registers the module's one door; `entries` is read when the door is written. */
export function setupDoor(hamur: HamurContext, entries: (() => Promise<EntriesPlugin>) | undefined): void {
  const door = join(hamur.options.buildDir, FILE)
  const { resolve } = createResolver(import.meta.url)
  addTemplate({
    filename: FILE,
    write: true,
    getContents: async () =>
      cmsDoor(
        {
          tagIndex: importPath(door, resolve("../server/tag-index.ts")),
          install: importPath(door, resolve("../server/install.ts")),
        },
        await entries?.(),
      ),
  })
  addServer(door)
}
