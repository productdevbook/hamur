import { dirname, resolve } from "node:path"
import {
  DiagnosticError,
  addImportHook,
  addTemplate,
  createResolver,
  type HamurContext,
  type ImportHook,
} from "hamur/kit"
import { buildSearchIndex, type SearchIndex } from "../runtime/search.ts"
import { resolveSectionOptions, sectionsOf, type SearchSection } from "../runtime/sections.ts"
import type { ContentConfig, ContentEntry, ContentOptions, PageEntry } from "../types.ts"
import { chunkFile, publicIn } from "./access.ts"
import { dataModule } from "./data-module.ts"
import { DEV_ROUTE } from "./dev-route.ts"
import { HAMUR_E5323 } from "../diagnostics/HAMUR_E5323.ts"
import { HAMUR_E5324 } from "../diagnostics/HAMUR_E5324.ts"
import { HAMUR_E5325 } from "../diagnostics/HAMUR_E5325.ts"
import { HAMUR_E5326 } from "../diagnostics/HAMUR_E5326.ts"
import { HAMUR_E5394 } from "../diagnostics/HAMUR_E5394.ts"
import { buildsRows, rowsOnly } from "./db.ts"

/** Code blocks are not indexed: they are a large share of a docs site and mostly noise as search text. */
const INDEXED = resolveSectionOptions({ ignoredTags: ["pre"] })

/** `content.search.collections`, each an exposed page collection of `content.config.ts`; with `atRunTime` none with `store: "db"`. */
export function resolveSearch(
  value: ContentOptions["search"] | undefined,
  config: ContentConfig,
  atRunTime = false,
): string[] {
  if (value === undefined || value === false) return []
  const { collections } = (value ?? {}) as { collections?: unknown }
  if (!Array.isArray(collections) || !collections.every((name) => typeof name === "string"))
    throw new DiagnosticError(HAMUR_E5323, {})
  collections.forEach((name: string, index) => {
    const at = `content.search.collections[${index}] ${JSON.stringify(name)}`
    const collection = Object.hasOwn(config.collections, name) ? config.collections[name] : undefined
    if (!collection) throw new DiagnosticError(HAMUR_E5324, { at })
    if (atRunTime && collection.store === "db") throw new DiagnosticError(HAMUR_E5394, { index, name })
    if (collection.expose === false) throw new DiagnosticError(HAMUR_E5325, { at })
    if (collection.type !== "page") throw new DiagnosticError(HAMUR_E5326, { at })
  })
  return [...new Set(collections as string[])]
}

export function searchIndexOf(entries: readonly ContentEntry[]): SearchIndex {
  const sections: SearchSection[] = (entries as PageEntry[]).flatMap((entry) => sectionsOf(entry, INDEXED))
  return buildSearchIndex(sections)
}

/**
 * `#hamur/content/search`: each listed collection's index as a lazily imported module of the server bundle; in `hamur dev` fetched from `devLoad`'s module.
 * With `client` it is `#hamur/content/search-client`: the index is a chunk the client bundler hashes, and Bun drops the import from the server build, so a page's server code holds no index.
 */
export function searchModule(names: readonly string[], devLoad?: string, client = false): string {
  const guard = client ? "import.meta.server ? undefined : " : ""
  const extension = client ? ".json" : ""
  const loaders = names.map(
    (name) =>
      `  ${JSON.stringify(name)}: ${devLoad ? `devLoad(${JSON.stringify(`${DEV_ROUTE}/search/${name}.json`)})` : `() => ${guard}import(${JSON.stringify(`#hamur/content/search-index/${name}${extension}`)})`},`,
  )
  const imports = devLoad && names.length ? [`import { devLoad } from ${JSON.stringify(devLoad)};`, ""] : []
  return [...imports, "export default {", ...loaders, "};", ""].join("\n")
}

/** Answers the adapters' import of `runtime/search-loaders.ts` with `runtime/built-search-loaders.ts`, which reads `#hamur/content/search-client`. */
export function searchLoadersHook(): ImportHook {
  const resolver = createResolver(import.meta.url)
  const empty = resolver.resolve("../runtime/search-loaders.ts")
  const built = resolver.resolve("../runtime/built-search-loaders.ts")
  return {
    name: "@hamur/content:search-loaders",
    filter: { id: { files: [empty] } },
    resolve: ({ path, importer }) => (resolve(dirname(importer), path) === empty ? { path: built } : undefined),
  }
}

/** Returns the collections that get a search index; under `hamur dev` the index of a collection of rows only is empty. */
export function setupSearch(
  options: ContentOptions,
  config: ContentConfig,
  entries: () => Promise<Record<string, ContentEntry[]>>,
  hamur: HamurContext,
): string[] {
  const names = resolveSearch(options.search, config, !buildsRows(hamur))
  const resolver = createResolver(import.meta.url)
  const devLoad = hamur.options.dev ? resolver.resolve("../runtime/dev-client.ts") : undefined
  for (const name of names) {
    const rows = hamur.options.dev && rowsOnly(config.collections[name]!)
    const index = async () => {
      const isPublic = publicIn(hamur)
      const held = rows ? [] : (await entries())[name]!
      return searchIndexOf(held.filter((entry) => isPublic(entry, chunkFile(hamur))))
    }
    addTemplate({
      filename: `content/search-index/${name}.json`,
      getContents: async () => JSON.stringify(await index()),
    })
    addTemplate({ filename: `content/search-index/${name}`, getContents: async () => dataModule(await index()) })
  }
  addTemplate({ filename: "content/search", getContents: () => searchModule(names, devLoad) })
  addTemplate({ filename: "content/search-client", getContents: () => searchModule(names, devLoad, true) })
  if (names.length) addImportHook(searchLoadersHook())
  return names
}
