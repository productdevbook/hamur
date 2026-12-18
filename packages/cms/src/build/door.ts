import { join } from "node:path"
import { addServer, addTemplate, createResolver, importPath, type HamurContext } from "hamur/kit"

const FILE = "cms/server/door.ts"
const ADMIN_FILE = "cms/server/admin.ts"

/** The arguments of `installEntries`; `maxValues` is set for D1. */
export interface EntriesPlugin {
  connection: string
  maxValues?: number
}

/** A raw handler of the admin on `route`, which `call` answers. */
const adminHandler = (name: string, route: string, method: string, call: string) =>
  `export const ${name} = defineHandler({ route: ${JSON.stringify(route)}, method: ${JSON.stringify(method)}, raw: true, meta: { hidden: true }, handler: (_, { event }) => ${call}(event) });`

/**
 * `.hamur/cms/server/admin.ts`: the handlers of the admin mounted at `path`, its pages and its API, which the door re-exports,
 * and the plugin that adds its policy.
 */
export function cmsAdminHandlers(answers: string, path: string): string {
  return [
    `import { defineHandler } from "hamur/server";`,
    `import { adminApi, adminPage } from ${JSON.stringify(answers)};`,
    `export { adminFrames } from ${JSON.stringify(answers)};`,
    "",
    adminHandler("cmsAdmin", path, "GET", "adminPage"),
    adminHandler("cmsAdminPages", `${path}/**:page`, "GET", "adminPage"),
    adminHandler("cmsAdminApi", `${path}/api/**:path`, "*", "adminApi"),
    "",
  ].join("\n")
}

/**
 * `.hamur/cms/server/door.ts`: the tag index warning; with `entries`, the plugin that sets the store of the collections with
 * `store: "db"`; with `admin`, the admin's handlers and policy plugin of `.hamur/cms/server/admin.ts`.
 */
export function cmsDoor(paths: { tagIndex: string; install: string }, entries?: EntriesPlugin, admin = false): string {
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
  if (admin) {
    imports.push('import { adminFrames } from "./admin.ts";')
    plugins.push("adminFrames")
  }
  return [
    ...imports,
    "",
    ...(admin ? ['export { cmsAdmin, cmsAdminApi, cmsAdminPages } from "./admin.ts";', ""] : []),
    `export default defineServer({ plugins: [${plugins.join(", ")}] });`,
    "",
  ].join("\n")
}

/** Writes and registers the module's one door; `entries` is read when the door is written. `admin` is the path the admin is mounted at. */
export function setupDoor(
  hamur: HamurContext,
  entries: (() => EntriesPlugin | undefined) | undefined,
  admin?: string,
): void {
  const door = join(hamur.options.buildDir, FILE)
  const { resolve } = createResolver(import.meta.url)
  if (admin !== undefined) {
    const file = join(hamur.options.buildDir, ADMIN_FILE)
    addTemplate({
      filename: ADMIN_FILE,
      write: true,
      getContents: () => cmsAdminHandlers(importPath(file, resolve("../server/admin/handlers.ts")), admin),
    })
  }
  addTemplate({
    filename: FILE,
    write: true,
    getContents: () =>
      cmsDoor(
        {
          tagIndex: importPath(door, resolve("../server/tag-index.ts")),
          install: importPath(door, resolve("../server/install.ts")),
        },
        entries?.(),
        admin !== undefined,
      ),
  })
  addServer(door)
}
