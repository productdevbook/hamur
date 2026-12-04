import { DiagnosticError, addAppPlugin, addTemplate, createResolver, type HamurContext } from "hamur/kit"
import { buildSearchIndex, type SearchIndex } from "../runtime/search.ts"
import { resolveSectionOptions, sectionsOf, type SearchSection } from "../runtime/sections.ts"
import type { ContentConfig, ContentEntry, ContentOptions, PageEntry } from "../types.ts"
import { chunkFile, publicIn } from "./access.ts"
import { DEV_ROUTE } from "./dev-route.ts"

/** Code blocks are not indexed: they are a large share of a docs site and mostly noise as search text. */
const INDEXED = resolveSectionOptions({ ignoredTags: ["pre"] })

/** `content.search.collections`, each an exposed page collection of `content.config.ts`. */
export function resolveSearch(value: ContentOptions["search"] | undefined, config: ContentConfig): string[] {
  if (value === undefined || value === false) return []
  const { collections } = (value ?? {}) as { collections?: unknown }
  if (!Array.isArray(collections) || !collections.every((name) => typeof name === "string"))
    throw new DiagnosticError("HAMUR_E5323", "content.search must be false or { collections: string[] }")
  collections.forEach((name: string, index) => {
    const at = `content.search.collections[${index}] ${JSON.stringify(name)}`
    const collection = Object.hasOwn(config.collections, name) ? config.collections[name] : undefined
    if (!collection) throw new DiagnosticError("HAMUR_E5324", `${at} is not a collection of content.config.ts`)
    if (collection.expose === false)
      throw new DiagnosticError(
        "HAMUR_E5325",
        `${at} is not exposed to the client (expose: false); the search index is served to the browser`,
      )
    if (collection.type !== "page")
      throw new DiagnosticError("HAMUR_E5326", `${at} is not a page collection; only pages have sections`)
  })
  return [...new Set(collections as string[])]
}

export function searchIndexOf(entries: readonly ContentEntry[]): SearchIndex {
  const sections: SearchSection[] = (entries as PageEntry[]).flatMap((entry) => sectionsOf(entry, INDEXED))
  return buildSearchIndex(sections)
}

/** `#hamur/content/search`: each listed collection's index as a lazily imported chunk, which the client bundler hashes; in `hamur dev` fetched from `devLoad`'s module. */
export function searchModule(names: readonly string[], devLoad?: string): string {
  const loaders = names.map(
    (name) =>
      `  ${JSON.stringify(name)}: ${devLoad ? `devLoad(${JSON.stringify(`${DEV_ROUTE}/search/${name}.json`)})` : `() => import(${JSON.stringify(`#hamur/content/search-index/${name}.json`)})`},`,
  )
  const imports = devLoad && names.length ? [`import { devLoad } from ${JSON.stringify(devLoad)};`, ""] : []
  return [...imports, "export default {", ...loaders, "};", ""].join("\n")
}

/** Returns the collections that get a search index. */
export function setupSearch(
  options: ContentOptions,
  config: ContentConfig,
  entries: () => Promise<Record<string, ContentEntry[]>>,
  hamur: HamurContext,
): string[] {
  const names = resolveSearch(options.search, config)
  const resolver = createResolver(import.meta.url)
  const devLoad = hamur.options.dev ? resolver.resolve("../runtime/dev-client.ts") : undefined
  for (const name of names)
    addTemplate({
      filename: `content/search-index/${name}.json`,
      getContents: async () => {
        const isPublic = publicIn(hamur)
        const listed = (await entries())[name]!.filter((entry) => isPublic(entry, chunkFile(hamur)))
        return JSON.stringify(searchIndexOf(listed))
      },
    })
  addTemplate({ filename: "content/search", getContents: () => searchModule(names, devLoad) })
  if (names.length) addAppPlugin({ src: resolver.resolve("../runtime/search-plugin.ts"), mode: "client" })
  return names
}
