import { existsSync, statSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { componentPathOf, loadPropsSchema } from "./component.ts"
import type {
  CollectionDefinition,
  ContentLoader,
  LiveCollectionDefinition,
  LiveLoader,
  LoadedContentConfig,
  Transformer,
} from "./types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5301 } from "./diagnostics/HAMUR_E5301.ts"
import { HAMUR_E5302 } from "./diagnostics/HAMUR_E5302.ts"
import { HAMUR_E5303 } from "./diagnostics/HAMUR_E5303.ts"
import { HAMUR_E5304 } from "./diagnostics/HAMUR_E5304.ts"
import { HAMUR_E5305 } from "./diagnostics/HAMUR_E5305.ts"
import { HAMUR_E5306 } from "./diagnostics/HAMUR_E5306.ts"
import { HAMUR_E5307 } from "./diagnostics/HAMUR_E5307.ts"
import { HAMUR_E5308 } from "./diagnostics/HAMUR_E5308.ts"
import { HAMUR_E5309 } from "./diagnostics/HAMUR_E5309.ts"
import { HAMUR_E5310 } from "./diagnostics/HAMUR_E5310.ts"
import { HAMUR_E5311 } from "./diagnostics/HAMUR_E5311.ts"
import { HAMUR_E5312 } from "./diagnostics/HAMUR_E5312.ts"
import { HAMUR_E5313 } from "./diagnostics/HAMUR_E5313.ts"
import { HAMUR_E5314 } from "./diagnostics/HAMUR_E5314.ts"
import { HAMUR_E5315 } from "./diagnostics/HAMUR_E5315.ts"
import { HAMUR_E5316 } from "./diagnostics/HAMUR_E5316.ts"
import { HAMUR_E5317 } from "./diagnostics/HAMUR_E5317.ts"
import { HAMUR_E5391 } from "./diagnostics/HAMUR_E5391.ts"
import { HAMUR_E5398 } from "./diagnostics/HAMUR_E5398.ts"
import { HAMUR_E5399 } from "./diagnostics/HAMUR_E5399.ts"
import { isOpen, READS } from "./runtime/grant.ts"

export { defineCollection, defineContentConfig, defineLiveCollection, defineTransformer } from "./define.ts"

const NAME = /^[a-z][A-Za-z0-9]*$/

/** Imports `<rootDir>/content.config.ts` and checks its collections. */
export async function setupConfig(rootDir: string): Promise<LoadedContentConfig> {
  const file = join(rootDir, "content.config.ts")
  if (!existsSync(file)) throw new DiagnosticError(HAMUR_E5301, { rootDir })
  const loaded = (await import(`${pathToFileURL(file).href}?t=${statSync(file).mtimeMs}`)) as { default?: unknown }
  const config = checkConfig(loaded.default)
  for (const collection of Object.values(config.collections as Record<string, CollectionDefinition>)) {
    const component = componentPathOf(collection.schema)
    if (component !== undefined) collection.schema = await loadPropsSchema(component, rootDir)
  }
  return config
}

/** Checks the config and returns it with its live collections moved from `collections` to `live`. */
export function checkConfig(value: unknown): LoadedContentConfig {
  const collections = (value as { collections?: unknown } | null | undefined)?.collections
  if (collections === null || typeof collections !== "object" || Array.isArray(collections)) {
    throw new DiagnosticError(HAMUR_E5302, {})
  }
  const built: Record<string, CollectionDefinition> = {}
  const live: Record<string, LiveCollectionDefinition> = {}
  for (const [name, raw] of Object.entries(collections as Record<string, unknown>)) {
    if (!NAME.test(name)) throw new DiagnosticError(HAMUR_E5303, { name })
    if ((raw as Partial<LiveCollectionDefinition> | null)?.live === true) {
      live[name] = checkLive(name, raw as LiveCollectionDefinition)
      continue
    }
    const collection = (raw ?? {}) as Partial<CollectionDefinition>
    const source = collection.source !== undefined
    const loader = collection.loader !== undefined
    const { store } = collection as { store?: unknown }
    if (store !== undefined && store !== "db")
      throw new DiagnosticError(HAMUR_E5391, { name, shown: JSON.stringify(store) ?? String(store) })
    if (source && loader) throw new DiagnosticError(HAMUR_E5304, { name })
    if (store !== undefined && loader) throw new DiagnosticError(HAMUR_E5398, { name })
    if (!source && !loader && store === undefined) throw new DiagnosticError(HAMUR_E5305, { name })
    if (loader) {
      const { name: loaderName, load } = collection.loader as Partial<ContentLoader>
      if (typeof loaderName !== "string" || loaderName === "" || typeof load !== "function") {
        throw new DiagnosticError(HAMUR_E5306, { name })
      }
    }
    if (collection.type !== "page" && collection.type !== "data") {
      throw new DiagnosticError(HAMUR_E5307, { name, type: JSON.stringify(collection.type) })
    }
    checkRead(name, collection)
    built[name] = collection as CollectionDefinition
  }
  checkTransformers((value as { transformers?: unknown }).transformers)
  return { ...(value as object), collections: built, live }
}

function checkRead(name: string, collection: { read?: unknown; store?: unknown }): void {
  const { read, store } = collection
  const refused = (problem: string) => new DiagnosticError(HAMUR_E5399, { name, problem })
  const shown =
    typeof read === "string" ? JSON.stringify(read) : typeof read === "object" && read ? "an object" : String(read)
  if (read !== undefined && !READS.includes(read as never))
    throw refused(`: read must be "everyone", "signedIn" or "policy" (got ${shown})`)
  if (store === "db" && !isOpen(collection))
    throw refused(
      `: read ${shown} is for a collection of files or of a loader; one with store: "db" is open to everyone`,
    )
}

function checkLive(name: string, collection: LiveCollectionDefinition): LiveCollectionDefinition {
  if ((collection as { read?: unknown }).read !== undefined)
    throw new DiagnosticError(HAMUR_E5399, {
      name,
      problem: " is live and takes no read; its loader decides who reads it",
    })
  const loader = (collection.loader ?? {}) as Partial<LiveLoader>
  if (
    typeof loader.loadCollection !== "function" ||
    typeof loader.loadEntry !== "function" ||
    (loader.name !== undefined && typeof loader.name !== "string")
  ) {
    throw new DiagnosticError(HAMUR_E5308, { name })
  }
  if (componentPathOf(collection.schema) !== undefined) throw new DiagnosticError(HAMUR_E5309, { name })
  const schema = collection.schema as { "~standard"?: { validate?: unknown } } | undefined
  if (schema !== undefined && typeof schema?.["~standard"]?.validate !== "function")
    throw new DiagnosticError(HAMUR_E5310, { name })
  return collection
}

const BUILT_IN = new Set(["md", "yml", "yaml", "json", "json5", "toml", "csv"])

function checkTransformers(value: unknown): void {
  if (value === undefined) return
  if (!Array.isArray(value)) throw new DiagnosticError(HAMUR_E5311, {})
  const names = new Set<string>()
  const extensions = new Map<string, string>()
  for (const [index, raw] of value.entries()) {
    const item = (raw ?? {}) as Partial<Transformer>
    const at = `content.config.ts: transformers[${index}]`
    if (typeof item.name !== "string" || item.name === "") throw new DiagnosticError(HAMUR_E5312, { at })
    if (names.has(item.name)) throw new DiagnosticError(HAMUR_E5313, { at, name: item.name })
    names.add(item.name)
    if (
      !Array.isArray(item.extensions) ||
      item.extensions.some((extension) => typeof extension !== "string" || !/^\.[A-Za-z0-9]+$/.test(extension))
    ) {
      throw new DiagnosticError(HAMUR_E5314, { at, name: item.name })
    }
    for (const key of ["parse", "transform"] as const) {
      if (item[key] !== undefined && typeof item[key] !== "function")
        throw new DiagnosticError(HAMUR_E5315, { at, name: item.name, key })
    }
    if (item.parse === undefined) continue
    for (const extension of item.extensions) {
      const bare = extension.slice(1)
      if (BUILT_IN.has(bare)) throw new DiagnosticError(HAMUR_E5316, { at, name: item.name, extension })
      const other = extensions.get(bare)
      if (other !== undefined) throw new DiagnosticError(HAMUR_E5317, { at, name: item.name, extension, other })
      extensions.set(bare, item.name)
    }
  }
}
