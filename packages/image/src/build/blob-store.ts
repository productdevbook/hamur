import { existsSync, readFileSync } from "node:fs"
import { dirname, isAbsolute, join } from "node:path"
import { DiagnosticError, useHamur, type HamurContext } from "hamur/kit"
import { HAMUR_E6045 } from "../diagnostics/HAMUR_E6045.ts"
import { HAMUR_E6046 } from "../diagnostics/HAMUR_E6046.ts"
import { HAMUR_E6047 } from "../diagnostics/HAMUR_E6047.ts"

export interface AddedBlobStore {
  prefix: string
  /** The file whose default export is the store. */
  file: string
}

const added = new WeakMap<HamurContext, AddedBlobStore[]>()

/** The name of the package `file` is in, else the file itself. */
function ownerOf(file: string): string {
  for (let dir = dirname(file); dirname(dir) !== dir; dir = dirname(dir)) {
    const manifest = join(dir, "package.json")
    if (!existsSync(manifest)) continue
    const { name } = JSON.parse(readFileSync(manifest, "utf8")) as { name?: unknown }
    return typeof name === "string" ? name : file
  }
  return file
}

const shown = (value: unknown): string => (typeof value === "string" ? JSON.stringify(value) : String(value))

/**
 * Gives the image endpoint a blob store for every `src` below `prefix`, beside `image.sources.blob.prefix`, which stays the app's.
 * `path` is a file whose default export is an `ImageBlobStore`. Call it in a module's setup.
 */
export function addImageBlobStore(path: string, prefix: string): void {
  if (typeof path !== "string" || !isAbsolute(path) || !/\.(?:ts|m?js)$/.test(path))
    throw new DiagnosticError(HAMUR_E6046, { shown: shown(path) })
  if (typeof prefix !== "string" || !/^\/(?!_https?\/)(?:.*\/)?$/.test(prefix))
    throw new DiagnosticError(HAMUR_E6047, { shown: shown(prefix) })
  const hamur = useHamur()
  added.set(hamur, [...blobStoresOf(hamur), { prefix, file: path }])
}

/** The stores of modules, in the order they were added. */
export const blobStoresOf = (hamur: HamurContext): readonly AddedBlobStore[] => added.get(hamur) ?? []

/** A `src` is the key of one store, so no prefix may be below another. */
export function checkBlobStores(prefix: string | undefined, hamur: HamurContext): void {
  const stores = blobStoresOf(hamur).map((store) => ({ prefix: store.prefix, by: ownerOf(store.file) }))
  if (prefix !== undefined) stores.push({ prefix, by: "image.sources.blob.prefix" })
  stores.forEach((first, index) => {
    for (const second of stores.slice(index + 1)) {
      if (!first.prefix.startsWith(second.prefix) && !second.prefix.startsWith(first.prefix)) continue
      throw new DiagnosticError(HAMUR_E6045, {
        first: JSON.stringify(first.prefix),
        by: first.by,
        second: JSON.stringify(second.prefix),
        other: second.by,
      })
    }
  })
}
