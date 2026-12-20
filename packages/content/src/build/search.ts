import { dirname, resolve } from "node:path"
import {
  DiagnosticError,
  addImportHook,
  addTemplate,
  createResolver,
  useLogger,
  type HamurContext,
  type ImportHook,
} from "hamur/kit"
import { isOpen } from "../runtime/grant.ts"
import { searchIndexOf } from "../runtime/search-index.ts"
import type { ContentConfig, ContentEntry, ContentOptions } from "../types.ts"
import { chunkFile, publicIn } from "./access.ts"
import { dataModule } from "./data-module.ts"
import { DEV_ROUTE } from "./dev-route.ts"
import { leftOut } from "./left-out.ts"
import { HAMUR_E5323 } from "../diagnostics/HAMUR_E5323.ts"
import { HAMUR_E5324 } from "../diagnostics/HAMUR_E5324.ts"
import { HAMUR_E5325 } from "../diagnostics/HAMUR_E5325.ts"
import { HAMUR_E5326 } from "../diagnostics/HAMUR_E5326.ts"
import { HAMUR_E5394 } from "../diagnostics/HAMUR_E5394.ts"
import { HAMUR_E5400 } from "../diagnostics/HAMUR_E5400.ts"
import { buildsRows, dbCollections, rowsOnly } from "./db.ts"

/** `content.search.collections`, each an exposed page collection that everyone reads, of `content.config.ts`; with `atRunTime` none with `store: "db"`. */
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
    if (!isOpen(collection))
      throw new DiagnosticError(HAMUR_E5400, {
        what: at,
        read: collection.read!,
        why: "; a search index is one file for every visitor",
      })
  })
  return [...new Set(collections as string[])]
}

/**
 * `#hamur/content/search`: each listed collection's index as a lazily imported module of the server bundle; in `hamur dev` fetched from `devLoad`'s module.
 * With `client` it is `#hamur/content/search-client`: the index is a chunk the client bundler hashes, and Bun drops the import from the server build, so a page's server code holds no index.
 * A collection of `atRunTime`, whose rows are read at run time, is `false` here; in the client `@hamur/cms` has the loaders of those in `cms.search.collections`.
 */
export function searchModule(
  names: readonly string[],
  devLoad?: string,
  client = false,
  atRunTime: readonly string[] = [],
): string {
  const guard = client ? "import.meta.server ? undefined : " : ""
  const extension = client ? ".json" : ""
  const loaders = names.map(
    (name) =>
      `  ${JSON.stringify(name)}: ${devLoad ? `devLoad(${JSON.stringify(`${DEV_ROUTE}/search/${name}.json`)})` : `() => ${guard}import(${JSON.stringify(`#hamur/content/search-index/${name}${extension}`)})`},`,
  )
  const unbuilt = atRunTime.map((name) => `  ${JSON.stringify(name)}: false,`)
  const cms = client && atRunTime.length > 0
  const imports = [
    ...(devLoad && names.length ? [`import { devLoad } from ${JSON.stringify(devLoad)};`] : []),
    ...(cms ? ['import cms from "#hamur/cms/search-client";'] : []),
  ]
  return [
    ...imports,
    ...(imports.length ? [""] : []),
    "export default {",
    ...loaders,
    ...unbuilt,
    ...(cms ? ["  ...cms,"] : []),
    "};",
    "",
  ].join("\n")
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
  const atRunTime = buildsRows(hamur) ? [] : dbCollections(config).map(([name]) => name)
  const resolver = createResolver(import.meta.url)
  const devLoad = hamur.options.dev ? resolver.resolve("../runtime/dev-client.ts") : undefined
  for (const name of names) {
    const rows = hamur.options.dev && rowsOnly(config.collections[name]!)
    const index = async () => {
      const isPublic = publicIn(hamur)
      const held = rows ? [] : (await entries())[name]!
      const warn = (entry: ContentEntry, error: unknown) =>
        useLogger("content").warn(leftOut(entry, `the search index of ${JSON.stringify(name)}`, error))
      return searchIndexOf(
        held.filter((entry) => isPublic(entry, chunkFile(hamur))),
        config.collections[name]!.store === "db" ? warn : undefined,
      )
    }
    addTemplate({
      filename: `content/search-index/${name}.json`,
      getContents: async () => JSON.stringify(await index()),
    })
    addTemplate({ filename: `content/search-index/${name}`, getContents: async () => dataModule(await index()) })
  }
  addTemplate({ filename: "content/search", getContents: () => searchModule(names, devLoad, false, atRunTime) })
  addTemplate({ filename: "content/search-client", getContents: () => searchModule(names, devLoad, true, atRunTime) })
  if (names.length || atRunTime.length) addImportHook(searchLoadersHook())
  return names
}
