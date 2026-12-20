import { join } from "node:path"
import { addServer, addTemplate, createResolver, importPath, type HamurContext } from "hamur/kit"

/** The app path of the files of the media library and of the uploads to it. */
const MEDIA = "/_hamur/cms/media/:file"
/** The handlers of `/api/_cms/**`, which `server/content-routes.ts` exports. */
const CONTENT_HANDLERS = [
  "cmsEntries",
  "cmsEntryRead",
  "cmsEntryCreate",
  "cmsEntryUpdate",
  "cmsEntryDelete",
  "cmsEntryPublish",
  "cmsEntryUnpublish",
  "cmsEntrySchedule",
  "cmsEntryReview",
  "cmsEntryRestore",
  "cmsMediaRead",
  "cmsMediaCreate",
  "cmsMediaComplete",
  "cmsMediaCancel",
  "cmsForm",
  "cmsFormThanks",
  "cmsComment",
  "cmsCommentThanks",
  "cmsEntryOther",
]
const FILE = "cms/server/door.ts"
const ADMIN_FILE = "cms/server/admin.ts"
const MEDIA_FILE = "cms/server/media.ts"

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
  /** On the admin deployment of a static site, the plugin that answers every path but the admin's with a 404. */
  separate?: boolean
}

/** A raw handler on `route`, which `call` answers. */
const adminHandler = (name: string, route: string, method: string, call: string) =>
  `export const ${name} = defineHandler({ route: ${JSON.stringify(route)}, method: ${JSON.stringify(method)}, raw: true, meta: { hidden: true }, handler: (_, { event }) => ${call}(event) });`

/**
 * `.hamur/cms/server/admin.ts`: the handlers of the admin mounted at `path`, its pages and its API, of `/api/_cms/**` and of the media library's files, which the
 * door re-exports, and the plugin that adds the admin's policy.
 */
export function cmsAdminHandlers(answers: string, path: string, content: string): string {
  return [
    `import { defineHandler } from "hamur/server";`,
    `import { adminApi, adminPage, mediaFile, mediaUpload } from ${JSON.stringify(answers)};`,
    `export { adminFrames } from ${JSON.stringify(answers)};`,
    `export { ${CONTENT_HANDLERS.join(", ")} } from ${JSON.stringify(content)};`,
    "",
    adminHandler("cmsAdmin", path, "GET", "adminPage"),
    adminHandler("cmsAdminPages", `${path}/**:page`, "GET", "adminPage"),
    adminHandler("cmsAdminApi", `${path}/api/**:path`, "*", "adminApi"),
    adminHandler("cmsMedia", MEDIA, "GET", "mediaFile"),
    adminHandler("cmsMediaUpload", MEDIA, "PUT", "mediaUpload"),
    "",
  ].join("\n")
}

/** `.hamur/cms/server/media.ts`: the files of the media library alone, for a build without the admin, whose prerender writes those its pages show. */
export function cmsMediaHandler(media: string): string {
  return [
    `import { defineHandler } from "hamur/server";`,
    `import { mediaFiles } from ${JSON.stringify(media)};`,
    "",
    adminHandler("cmsMedia", MEDIA, "GET", "mediaFiles.answer"),
    "",
  ].join("\n")
}

/**
 * `.hamur/cms/server/door.ts`: the tag index warning, with `entries` the plugin that sets the store of the collections with
 * `store: "db"`, the preview link's `request` hook without tenancy, the request list: the CMS's request step and the handoff, and
 * with `admin` the admin's handlers and policy plugin of `.hamur/cms/server/admin.ts`, without it the media files of `.hamur/cms/server/media.ts`.
 */
export function cmsDoor(
  paths: { tagIndex: string; install: string; steps: string; separate: string },
  entries?: EntriesPlugin,
  steps: DoorSteps = {},
  admin = false,
): string {
  const imports = [
    // A cloudflare build reads in a module's door whether it needs the object that keeps the member lists.
    `import { defineServer${admin ? ", presence" : ""} } from "hamur/server";`,
    `import { warnTagIndex } from ${JSON.stringify(paths.tagIndex)};`,
    `import { ${["cmsStep", ...(steps.handoff === undefined ? [] : ["handoffStep"]), ...(steps.previewHook ? ["previewHook"] : [])].join(", ")} } from ${JSON.stringify(paths.steps)};`,
  ]
  if (steps.separate) imports.push(`import { deploymentGate } from ${JSON.stringify(paths.separate)};`)
  const plugins = [
    ...(steps.separate ? ["deploymentGate"] : []),
    "warnTagIndex",
    ...(steps.previewHook ? ["previewHook"] : []),
  ]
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
  const middleware = [
    "cmsStep",
    ...(steps.handoff === undefined ? [] : [`{ route: ${JSON.stringify(steps.handoff)}, handler: handoffStep }`]),
  ]
  return [
    ...imports,
    "",
    admin
      ? `export { cmsAdmin, cmsAdminApi, cmsAdminPages, cmsMedia, cmsMediaUpload, ${CONTENT_HANDLERS.join(", ")} } from "./admin.ts";`
      : 'export { cmsMedia } from "./media.ts";',
    "",
    `export default defineServer({ plugins: [${plugins.join(", ")}], middleware: [${middleware.join(", ")}] });`,
    "",
  ].join("\n")
}

/**
 * Writes and registers the module's one door; `entries` is read when the door is written. `admin` is the path the admin is
 * mounted at.
 */
export function setupDoor(
  hamur: HamurContext,
  entries: (() => EntriesPlugin | undefined) | undefined,
  steps: DoorSteps = {},
  admin?: string,
): void {
  const door = join(hamur.options.buildDir, FILE)
  const { resolve } = createResolver(import.meta.url)
  if (admin !== undefined) {
    const file = join(hamur.options.buildDir, ADMIN_FILE)
    addTemplate({
      filename: ADMIN_FILE,
      write: true,
      getContents: () =>
        cmsAdminHandlers(
          importPath(file, resolve("../server/admin/handlers.ts")),
          admin,
          importPath(file, resolve("../server/content-routes.ts")),
        ),
    })
  } else {
    const file = join(hamur.options.buildDir, MEDIA_FILE)
    addTemplate({
      filename: MEDIA_FILE,
      write: true,
      getContents: () => cmsMediaHandler(importPath(file, resolve("../server/media-app.ts"))),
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
          steps: importPath(door, resolve("../server/steps.ts")),
          separate: importPath(door, resolve("../server/separate.ts")),
        },
        entries?.(),
        steps,
        admin !== undefined,
      ),
  })
  addServer(door)
}
