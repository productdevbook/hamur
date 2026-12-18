import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import {
  addPublicAssets,
  addTemplate,
  diagnostic,
  DiagnosticError,
  hasModule,
  runtimeName,
  useInstalledModules,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import type { StandardJSONSchemaV1 } from "hamur/server"
import { HAMUR_E7125 } from "../diagnostics/HAMUR_E7125.ts"
import { HAMUR_W7120 } from "../diagnostics/HAMUR_W7120.ts"
import type { AdminCollection, AdminConfig } from "../server/admin/types.ts"
import type { ResolvedCmsOptions } from "../types.ts"

const isStaticBuild = ({ options }: HamurContext) => runtimeName(options.preset) === "static" && !options.dev

/** Whether this build is the admin deployment of a static site; `hamur dev` serves the site and its admin together. */
export const isSeparate = ({ admin }: ResolvedCmsOptions, hamur: HamurContext): boolean =>
  admin.deployment === "separate" && !hamur.options.dev && !isStaticBuild(hamur)

/** The prebuilt admin `scripts/build-admin.ts` writes, which the release ships. */
export const ADMIN_DIST = fileURLToPath(new URL("../../admin-dist", import.meta.url))
/** Where the admin's chunks are served, below `app.baseURL`. */
export const ADMIN_ASSETS = "/_hamur/cms/admin/"

/** `admin-dist/manifest.json`: the entry and its styles, file names in `admin-dist/`. */
export interface AdminManifest {
  script: string
  styles: string[]
}

export function readAdminManifest(dir: string = ADMIN_DIST): AdminManifest | undefined {
  const path = join(dir, "manifest.json")
  if (!existsSync(path)) return undefined
  return JSON.parse(readFileSync(path, "utf8")) as AdminManifest
}

type Collection = { type?: unknown; store?: unknown; schema?: unknown }

/** The JSON Schema the editor validates against, as content's typegen writes it: the schema's input, or `{}` without one. */
function inputSchema(schema: unknown): Record<string, unknown> {
  const converter = (schema as Partial<StandardJSONSchemaV1> | undefined)?.["~standard"]?.jsonSchema
  if (typeof converter?.input !== "function") return {}
  try {
    const value = converter.input({ target: "draft-2020-12" })
    return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

/** The collections of the app's `content.config.ts` with `store: "db"`, each with its form's JSON Schema. */
export async function adminCollections(rootDir: string): Promise<AdminCollection[]> {
  const path = join(rootDir, "content.config.ts")
  if (!existsSync(path)) return []
  const config = (await import(pathToFileURL(path).href)) as { default?: { collections?: Record<string, Collection> } }
  return Object.entries(config.default?.collections ?? {})
    .filter(([, collection]) => collection.store === "db")
    .map(([name, collection]) => ({
      name,
      type: collection.type === "data" ? "data" : "page",
      schema: inputSchema(collection.schema),
    }))
}

/** The URLs of the prebuilt files below `app.baseURL`; without `admin-dist/`, no script. */
export function adminAssets(baseURL: string, manifest: AdminManifest | undefined): AdminConfig["assets"] {
  if (!manifest) return { styles: [] }
  const url = (file: string) => `${baseURL.replace(/\/+$/, "")}${ADMIN_ASSETS}${file}`
  return { script: url(manifest.script), styles: manifest.styles.map(url) }
}

/**
 * `#hamur/cms/admin`: `config`, the connection, `cms.mixed.maxRows`, `auth.redirect.login` and the Standard Schema of each collection
 * that has one, read from `content.config.ts` itself; `localePath` through `i18n`, the `@hamur/i18n/server` of an app that has the
 * module.
 */
export function adminModule(
  config: AdminConfig,
  { connection, mixed }: Pick<ResolvedCmsOptions, "connection" | "mixed">,
  contentConfig: string,
  i18n?: string,
): string {
  const names = JSON.stringify(config.collections.map(({ name }) => name))
  return [
    ...(config.collections.length ? [`import contentConfig from ${JSON.stringify(contentConfig)};`] : []),
    `import { redirect } from "#hamur/auth/guards";`,
    ...(i18n === undefined
      ? []
      : [
          `import { locales } from "#hamur/i18n/options";`,
          `import { localePath as pathIn } from ${JSON.stringify(i18n)};`,
        ]),
    "",
    `export const admin = ${JSON.stringify(config)};`,
    `export const connection = ${JSON.stringify(connection)};`,
    `export const maxRows = ${mixed.maxRows};`,
    "export const login = redirect.login;",
    i18n === undefined
      ? "export const localePath = undefined;"
      : "export const localePath = (event, path, code) => locales.some((locale) => locale.code === code) ? pathIn(event, path, code) : undefined;",
    config.collections.length
      ? `export const schemas = Object.fromEntries(${names}.map((name) => [name, contentConfig.collections[name].schema]).filter(([, schema]) => schema));`
      : "export const schemas = {};",
    "",
  ].join("\n")
}

/**
 * The admin at `cms.admin.path`: its chunks from `admin-dist/` and what its answers read; the door's plugin keeps its answers out
 * of every frame. A static build serves no admin: its admin is a deployment of its own on a server preset. Returns the path the
 * door's handlers answer, or `undefined`.
 */
export function setupAdmin(
  options: ResolvedCmsOptions,
  hamur: HamurContext,
  manifest: AdminManifest | undefined = readAdminManifest(),
): string | undefined {
  const { admin, connection, mixed } = options
  if (isStaticBuild(hamur)) {
    if (admin.deployment === "same")
      hamur.hooks.hook("build:before", () => {
        throw new DiagnosticError(HAMUR_E7125, {})
      })
    return undefined
  }
  const { baseURL, trailingSlash } = hamur.options.app
  if (manifest) addPublicAssets({ dir: ADMIN_DIST, baseURL: ADMIN_ASSETS, maxAge: 31536000 })
  else {
    const warn = () => useLogger("cms").warn(diagnostic(HAMUR_W7120, {}))
    hamur.hooks.hook("build:before", warn)
    hamur.hooks.hook("dev:ready", warn)
  }
  const { rootDir } = hamur.options
  let i18n: string | undefined
  hamur.hooks.hook("modules:done", () => {
    if (!hasModule("@hamur/i18n")) return
    const file = useInstalledModules().find(({ name }) => name === "i18n")?.file
    i18n = Bun.resolveSync("@hamur/i18n/server", file ? dirname(file) : rootDir)
  })
  addTemplate({
    filename: "cms/admin",
    server: true,
    getContents: async (_hamur, module) => {
      const config: AdminConfig = {
        path: admin.path,
        baseURL,
        trailingSlash,
        assets: adminAssets(baseURL, manifest),
        collections: await adminCollections(rootDir),
        ...(isSeparate(options, hamur) ? { separate: true } : {}),
      }
      return adminModule(
        config,
        { connection, mixed },
        module.importPath(join(rootDir, "content.config.ts")),
        i18n && module.importPath(i18n),
      )
    },
  })
  return admin.path
}
