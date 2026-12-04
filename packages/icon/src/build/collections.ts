import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { addServerAssets, useLogger, type HamurContext } from "hamur/kit"
import { callCollectionsHook } from "../kit.ts"
import { isCustomFile, readCustomCollection } from "./custom.ts"
import { NAME_PATTERN } from "../name.ts"
import type { ResolvedIconOptions } from "../options.ts"
import type { IconifyJSON } from "../types.ts"

const ICONIFY_JSON = "@iconify-json/"

/** The prefixes of the `@iconify-json/<prefix>` packages in the app's `dependencies` and `devDependencies`. */
export function listedCollections(rootDir: string): string[] {
  const file = join(rootDir, "package.json")
  if (!existsSync(file)) return []
  const manifest = JSON.parse(readFileSync(file, "utf8")) as {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  const names = [...Object.keys(manifest.dependencies ?? {}), ...Object.keys(manifest.devDependencies ?? {})]
  return [
    ...new Set(names.filter((name) => name.startsWith(ICONIFY_JSON)).map((name) => name.slice(ICONIFY_JSON.length))),
  ]
    .filter((prefix) => NAME_PATTERN.test(prefix))
    .sort()
}

/** `[icon] server bundle: mdi 4.1 MB, lucide 0.9 MB`; undefined when no collection is bundled. */
export function bundleLine(sizes: Record<string, number>): string | undefined {
  const parts = Object.entries(sizes)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([prefix, bytes]) => `${prefix} ${(bytes / 1024 / 1024).toFixed(1)} MB`)
  return parts.length === 0 ? undefined : `[icon] server bundle: ${parts.join(", ")}`
}

/**
 * The installed collections and those of `icon:collections` are written as
 * `<buildDir>/icons/<prefix>.json` and mounted as `assets:icons`, data in the server bundle on every preset. `prefixes` is filled
 * once the hook ran, before any template is read; `known` gets the collections themselves, for the client bundle.
 */
export function setupCollections(
  options: ResolvedIconOptions,
  hamur: HamurContext,
  prefixes: string[],
  known: Record<string, IconifyJSON> = {},
): void {
  const dir = join(hamur.options.buildDir, "icons")
  mkdirSync(dir, { recursive: true })
  addServerAssets({ name: "icons", dir })
  hamur.hooks.hook("modules:done", async () => {
    const collections: Record<string, IconifyJSON> = {}
    for (const [prefix, file] of Object.entries(options.installed))
      collections[prefix] = JSON.parse(readFileSync(file, "utf8")) as IconifyJSON
    for (const entry of options.customCollections)
      collections[entry.prefix] = readCustomCollection(hamur.options.rootDir, entry)
    await callCollectionsHook(hamur, collections)
    for (const name of readdirSync(dir)) if (name.endsWith(".json")) rmSync(join(dir, name))
    const sizes: Record<string, number> = {}
    for (const [prefix, collection] of Object.entries(collections)) {
      const text = JSON.stringify(collection)
      sizes[prefix] = Buffer.byteLength(text)
      writeFileSync(join(dir, `${prefix}.json`), text)
    }
    const line = bundleLine(sizes)
    if (line) useLogger("icon").info(line)
    prefixes.splice(0, prefixes.length, ...Object.keys(collections).sort())
    Object.assign(known, collections)
  })
  if (!hamur.options.dev || options.customCollections.length === 0) return
  hamur.hooks.hook("dev:change", (change) => {
    const touched = isCustomFile(options.customCollections, change.file)
    if (touched.length === 0) return
    try {
      for (const entry of touched) {
        const collection = readCustomCollection(hamur.options.rootDir, entry)
        writeFileSync(join(dir, `${entry.prefix}.json`), JSON.stringify(collection))
        known[entry.prefix] = collection
      }
    } catch (error) {
      useLogger("icon").error(error instanceof Error ? error.message : String(error))
      return
    }
    change.rebuildServer = true
    change.reload = true
  })
}
