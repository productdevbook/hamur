import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { isOpen } from "@hamur/content/db"
import {
  DiagnosticError,
  accessFingerprint,
  addAppPlugin,
  addTask,
  addTemplate,
  createResolver,
  runtimeName,
  type HamurContext,
} from "hamur/kit"
import { HAMUR_E7110 } from "../diagnostics/HAMUR_E7110.ts"
import { HAMUR_E7121 } from "../diagnostics/HAMUR_E7121.ts"
import { HAMUR_E7122 } from "../diagnostics/HAMUR_E7122.ts"
import { HAMUR_E7144 } from "../diagnostics/HAMUR_E7144.ts"
import type { ResolvedCmsOptions } from "../types.ts"

type Collection = { store?: unknown; type?: unknown; expose?: unknown; read?: unknown }

/** The collections of the app's `content.config.ts`, by name, in its order. */
export async function contentCollections(rootDir: string): Promise<Record<string, Collection>> {
  const path = join(rootDir, "content.config.ts")
  if (!(await Bun.file(path).exists())) return {}
  const config = (await import(pathToFileURL(path).href)) as { default?: { collections?: Record<string, Collection> } }
  return config.default?.collections ?? {}
}

/** The collections of the app's `content.config.ts` that are read from rows, `store: "db"`, in its order. */
export async function dbCollectionsOf(rootDir: string): Promise<Array<[string, Collection]>> {
  return Object.entries(await contentCollections(rootDir)).filter(([, collection]) => collection.store === "db")
}

/** The names of the collections of the app's `content.config.ts` that are read from rows, `store: "db"`. */
export async function dbCollections(rootDir: string): Promise<Set<string>> {
  return new Set((await dbCollectionsOf(rootDir)).map(([name]) => name))
}

/** The build error of the first entry of `cms.search.collections` that is not an exposed page collection with `store: "db"` that everyone reads. */
export async function checkSearchCollections(rootDir: string, names: readonly string[]): Promise<void> {
  if (!names.length) return
  const known = new Map(await dbCollectionsOf(rootDir))
  names.forEach((name, index) => {
    const collection = known.get(name)
    const at = { index, name: JSON.stringify(name) }
    if (!collection) throw new DiagnosticError(HAMUR_E7110, at)
    if (collection.expose === false) throw new DiagnosticError(HAMUR_E7122, at)
    if (collection.type !== "page") throw new DiagnosticError(HAMUR_E7121, at)
    if (!isOpen(collection)) throw new DiagnosticError(HAMUR_E7144, { ...at, read: JSON.stringify(collection.read) })
  })
}

/**
 * The task `cms:search` and what it reads; with `cms.search.collections`, the plugin that names each index in the page's payload
 * and the loaders `useSearchCollection` reads in the browser. A static build writes `content.search`'s files instead.
 */
export function setupSearch({ search, tenancy }: ResolvedCmsOptions, hamur: HamurContext): void {
  const { resolve } = createResolver(import.meta.url)
  const collections = runtimeName(hamur.options.preset) === "static" ? [] : [...new Set(search.collections)]
  const client = resolve("../runtime/search-client.ts")
  addTask({ name: "cms:search", file: resolve("../server/tasks/search.ts") })
  addTemplate({
    filename: "cms/search",
    server: true,
    getContents: () =>
      [
        `export const collections = ${JSON.stringify(collections)};`,
        `export const maxBytes = ${search.maxBytes};`,
        `export const accessFingerprint = ${JSON.stringify(accessFingerprint(hamur))};`,
        `export const siteTenants = ${JSON.stringify((hamur.options.site.tenants ?? []).map(({ id }) => id))};`,
        `export const tenancy = ${tenancy !== false};`,
        "",
      ].join("\n"),
  })
  addTemplate({
    filename: "cms/search-client",
    getContents: (_hamur, module) =>
      collections.length
        ? `import { searchLoaders } from ${JSON.stringify(module.importPath(client))};\nexport default searchLoaders(${JSON.stringify(collections)});\n`
        : "export default {};\n",
  })
  if (!collections.length) return
  addAppPlugin({ src: resolve("../runtime/search-payload.ts"), mode: "server" })
  addAppPlugin({
    src: resolve("../runtime/search-plugin.ts"),
    mode: "client",
    payload: ["cms"],
    islands: { files: [client] },
  })
}
