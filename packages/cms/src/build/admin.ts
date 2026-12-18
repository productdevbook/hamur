import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import {
  addPublicAssets,
  addRouteRules,
  addTemplate,
  diagnostic,
  runtimeName,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import type { StandardJSONSchemaV1 } from "hamur/server"
import { HAMUR_W7120 } from "../diagnostics/HAMUR_W7120.ts"
import type { AdminCollection, AdminConfig } from "../server/admin/types.ts"
import type { ResolvedCmsOptions } from "../types.ts"

/** The prebuilt admin `scripts/build-admin.ts` writes, which the release ships. */
export const ADMIN_DIST = fileURLToPath(new URL("../../admin-dist", import.meta.url))
/** Where the admin's chunks are served, below `app.baseURL`. */
export const ADMIN_ASSETS = "/_hamur/cms/admin/"
/** The policy of every admin answer: the admin is never framed. */
export const ADMIN_POLICY = "frame-ancestors 'none'"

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
 * The admin at `cms.admin.path`: its chunks from `admin-dist/`, the route rule that keeps it out of every frame, and what its
 * answers read. A static build serves no admin: its admin is a deployment of its own on a server preset. Returns the path the
 * door's handlers answer, or `undefined`.
 */
export function setupAdmin(
  { admin, connection }: ResolvedCmsOptions,
  hamur: HamurContext,
  manifest: AdminManifest | undefined = readAdminManifest(),
): string | undefined {
  if (runtimeName(hamur.options.preset) === "static" && !hamur.options.dev) return undefined
  const { baseURL } = hamur.options.app
  addRouteRules({ [`${admin.path}/**`]: { headers: { "content-security-policy": ADMIN_POLICY } } })
  if (manifest) addPublicAssets({ dir: ADMIN_DIST, baseURL: ADMIN_ASSETS, maxAge: 31536000 })
  else useLogger("cms").warn(diagnostic(HAMUR_W7120, {}))
  addTemplate({
    filename: "cms/admin",
    server: true,
    getContents: async () => {
      const config: AdminConfig = {
        path: admin.path,
        baseURL,
        assets: adminAssets(baseURL, manifest),
        collections: await adminCollections(hamur.options.rootDir),
      }
      return `export const admin = ${JSON.stringify(config)};\nexport const connection = ${JSON.stringify(connection)};\n`
    },
  })
  return admin.path
}
