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

export { defineCollection, defineContentConfig, defineLiveCollection, defineTransformer } from "./define.ts"

const NAME = /^[a-z][A-Za-z0-9]*$/

/** Imports `<rootDir>/content.config.ts` and checks its collections. */
export async function setupConfig(rootDir: string): Promise<LoadedContentConfig> {
  const file = join(rootDir, "content.config.ts")
  if (!existsSync(file))
    throw new DiagnosticError("HAMUR_E5301", `@hamur/content needs content.config.ts in ${rootDir}`)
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
    throw new DiagnosticError(
      "HAMUR_E5302",
      "content.config.ts must default-export defineContentConfig({ collections: { … } })",
    )
  }
  const built: Record<string, CollectionDefinition> = {}
  const live: Record<string, LiveCollectionDefinition> = {}
  for (const [name, raw] of Object.entries(collections as Record<string, unknown>)) {
    if (!NAME.test(name))
      throw new DiagnosticError(
        "HAMUR_E5303",
        `content.config.ts: collection name "${name}" must match [a-z][A-Za-z0-9]*`,
      )
    if ((raw as Partial<LiveCollectionDefinition> | null)?.live === true) {
      live[name] = checkLive(name, raw as LiveCollectionDefinition)
      continue
    }
    const collection = (raw ?? {}) as Partial<CollectionDefinition>
    const source = collection.source !== undefined
    const loader = collection.loader !== undefined
    if (source && loader)
      throw new DiagnosticError(
        "HAMUR_E5304",
        `content.config.ts: collection "${name}" sets source and loader; set one`,
      )
    if (!source && !loader)
      throw new DiagnosticError("HAMUR_E5305", `content.config.ts: collection "${name}" sets neither source nor loader`)
    if (loader) {
      const { name: loaderName, load } = collection.loader as Partial<ContentLoader>
      if (typeof loaderName !== "string" || loaderName === "" || typeof load !== "function") {
        throw new DiagnosticError(
          "HAMUR_E5306",
          `content.config.ts: collection "${name}": loader must be { name: string, load(ctx) }`,
        )
      }
    }
    if (collection.type !== "page" && collection.type !== "data") {
      throw new DiagnosticError(
        "HAMUR_E5307",
        `content.config.ts: collection "${name}": type must be "page" or "data" (got ${JSON.stringify(collection.type)})`,
      )
    }
    built[name] = collection as CollectionDefinition
  }
  checkTransformers((value as { transformers?: unknown }).transformers)
  return { ...(value as object), collections: built, live }
}

function checkLive(name: string, collection: LiveCollectionDefinition): LiveCollectionDefinition {
  const loader = (collection.loader ?? {}) as Partial<LiveLoader>
  if (
    typeof loader.loadCollection !== "function" ||
    typeof loader.loadEntry !== "function" ||
    (loader.name !== undefined && typeof loader.name !== "string")
  ) {
    throw new DiagnosticError(
      "HAMUR_E5308",
      `content.config.ts: live collection "${name}": loader must be { name?: string, loadCollection(filter), loadEntry(filter) }`,
    )
  }
  if (componentPathOf(collection.schema) !== undefined)
    throw new DiagnosticError(
      "HAMUR_E5309",
      `content.config.ts: live collection "${name}": fromComponent is build-time only; pass the component's propsSchema itself`,
    )
  const schema = collection.schema as { "~standard"?: { validate?: unknown } } | undefined
  if (schema !== undefined && typeof schema?.["~standard"]?.validate !== "function")
    throw new DiagnosticError(
      "HAMUR_E5310",
      `content.config.ts: live collection "${name}": schema must be a Standard Schema`,
    )
  return collection
}

const BUILT_IN = new Set(["md", "yml", "yaml", "json", "json5", "toml", "csv"])

function checkTransformers(value: unknown): void {
  if (value === undefined) return
  if (!Array.isArray(value))
    throw new DiagnosticError(
      "HAMUR_E5311",
      "content.config.ts: transformers must be an array of defineTransformer({ … })",
    )
  const names = new Set<string>()
  const extensions = new Map<string, string>()
  for (const [index, raw] of value.entries()) {
    const item = (raw ?? {}) as Partial<Transformer>
    const at = `content.config.ts: transformers[${index}]`
    if (typeof item.name !== "string" || item.name === "")
      throw new DiagnosticError("HAMUR_E5312", `${at}: name must be a non-empty string`)
    if (names.has(item.name)) throw new DiagnosticError("HAMUR_E5313", `${at}: name "${item.name}" is listed twice`)
    names.add(item.name)
    if (
      !Array.isArray(item.extensions) ||
      item.extensions.some((extension) => typeof extension !== "string" || !/^\.[A-Za-z0-9]+$/.test(extension))
    ) {
      throw new DiagnosticError(
        "HAMUR_E5314",
        `${at} "${item.name}": extensions must be an array of extensions with a dot, like [".adoc"]`,
      )
    }
    for (const key of ["parse", "transform"] as const) {
      if (item[key] !== undefined && typeof item[key] !== "function")
        throw new DiagnosticError("HAMUR_E5315", `${at} "${item.name}": ${key} must be a function`)
    }
    if (item.parse === undefined) continue
    for (const extension of item.extensions) {
      const bare = extension.slice(1)
      if (BUILT_IN.has(bare))
        throw new DiagnosticError("HAMUR_E5316", `${at} "${item.name}": ${extension} is a built-in content format`)
      const other = extensions.get(bare)
      if (other !== undefined)
        throw new DiagnosticError(
          "HAMUR_E5317",
          `${at} "${item.name}": ${extension} is already parsed by transformer "${other}"`,
        )
      extensions.set(bare, item.name)
    }
  }
}
