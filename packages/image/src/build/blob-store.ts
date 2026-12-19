import { existsSync, readFileSync } from "node:fs"
import { dirname, isAbsolute, join } from "node:path"
import { DiagnosticError, useHamur, type HamurContext } from "hamur/kit"
import { HAMUR_E6045 } from "../diagnostics/HAMUR_E6045.ts"
import { HAMUR_E6046 } from "../diagnostics/HAMUR_E6046.ts"
import { HAMUR_E6047 } from "../diagnostics/HAMUR_E6047.ts"

const added = new WeakMap<HamurContext, string>()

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

/** `path` is a file whose default export, an `ImageBlobStore`, the image endpoint reads in place of `useBlob()`. An app has one. Call it in a module's setup. */
export function addImageBlobStore(path: string): void {
  if (typeof path !== "string" || !isAbsolute(path) || !/\.(?:ts|m?js)$/.test(path))
    throw new DiagnosticError(HAMUR_E6046, { shown: typeof path === "string" ? JSON.stringify(path) : String(path) })
  const hamur = useHamur()
  const first = added.get(hamur)
  if (first !== undefined) throw new DiagnosticError(HAMUR_E6045, { by: ownerOf(first) })
  added.set(hamur, path)
}

/** The file a module added. */
export const blobStoreOf = (hamur: HamurContext): string | undefined => added.get(hamur)

/** A store a module added reads nothing without `image.sources.blob.prefix`, which says which `src` is a key. */
export function checkBlobStore(prefix: string | undefined, hamur: HamurContext): void {
  const file = blobStoreOf(hamur)
  if (file !== undefined && prefix === undefined) throw new DiagnosticError(HAMUR_E6047, { by: ownerOf(file) })
}
