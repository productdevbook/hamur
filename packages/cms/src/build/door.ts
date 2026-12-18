import { join } from "node:path"
import { addServer, addTemplate, createResolver, importPath, type HamurContext } from "hamur/kit"

const FILE = "cms/server/door.ts"

/** The arguments of `installEntries`; `maxValues` is set for D1. */
export interface EntriesPlugin {
  connection: string
  maxValues?: number
}

/** What the door's request list holds: the CMS's step and, with `cms.tenancy`, the handoff at `<handoff>`, a path below `app.baseURL`. */
export interface DoorSteps {
  handoff?: string
  /** Without `cms.tenancy`, the plugin that reads a preview link in the `request` hook, since there is no gate. */
  previewHook?: boolean
}

/**
 * `.hamur/cms/server/door.ts`: the tag index warning, with `entries` the plugin that sets the store of the collections with
 * `store: "db"`, the preview link's `request` hook without tenancy, and the request list: the CMS's request step and the handoff.
 */
export function cmsDoor(
  paths: { tagIndex: string; install: string; steps: string },
  entries?: EntriesPlugin,
  steps: DoorSteps = {},
): string {
  const imports = [
    `import { defineServer } from "hamur/server";`,
    `import { warnTagIndex } from ${JSON.stringify(paths.tagIndex)};`,
    `import { ${["cmsStep", ...(steps.handoff === undefined ? [] : ["handoffStep"]), ...(steps.previewHook ? ["previewHook"] : [])].join(", ")} } from ${JSON.stringify(paths.steps)};`,
  ]
  const plugins = ["warnTagIndex", ...(steps.previewHook ? ["previewHook"] : [])]
  if (entries) {
    const args = [
      JSON.stringify(entries.connection),
      ...(entries.maxValues === undefined ? [] : [String(entries.maxValues)]),
    ]
    imports.push(`import { installEntries } from ${JSON.stringify(paths.install)};`)
    plugins.push(`installEntries(${args.join(", ")})`)
  }
  const middleware = [
    "cmsStep",
    ...(steps.handoff === undefined ? [] : [`{ route: ${JSON.stringify(steps.handoff)}, handler: handoffStep }`]),
  ]
  return [
    ...imports,
    "",
    `export default defineServer({ plugins: [${plugins.join(", ")}], middleware: [${middleware.join(", ")}] });`,
    "",
  ].join("\n")
}

/** Writes and registers the module's one door; `entries` is read when the door is written. */
export function setupDoor(
  hamur: HamurContext,
  entries: (() => EntriesPlugin | undefined) | undefined,
  steps: DoorSteps = {},
): void {
  const door = join(hamur.options.buildDir, FILE)
  const { resolve } = createResolver(import.meta.url)
  addTemplate({
    filename: FILE,
    write: true,
    getContents: () =>
      cmsDoor(
        {
          tagIndex: importPath(door, resolve("../server/tag-index.ts")),
          install: importPath(door, resolve("../server/install.ts")),
          steps: importPath(door, resolve("../server/steps.ts")),
        },
        entries?.(),
        steps,
      ),
  })
  addServer(door)
}
