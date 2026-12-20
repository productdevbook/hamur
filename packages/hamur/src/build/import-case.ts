import { readdirSync } from "node:fs"
import { basename, dirname, isAbsolute, join, resolve } from "node:path"
import { mapImport, type ScopeCache } from "./imports.ts"
import { importPath } from "./paths.ts"
import type { ChainStep } from "./transform-chain.ts"
import { rewriteSpecifiers } from "./vfs.ts"

/** What Bun adds to an import without an extension, in its order. */
const EXTENSIONS = [".tsx", ".jsx", ".mts", ".ts", ".mjs", ".js", ".cts", ".cjs", ".json"]
const COMPILED = /\.(?:[cm]?[jt]sx?|vue|svelte|mdx)$/
const FROM_DISK = /\.(?:[cm]?[jt]sx?|mdx)$/
const SCRIPT_LOADERS = new Set<Bun.Loader>(["js", "jsx", "ts", "tsx"])
const SPECIFIER =
  /(?<![\w$.])(?:from|import)(?:[\s(]|\/\*[^]*?\*\/|\/\/[^\n]*\n)*(["'])((?:\.{1,2}\/|#)[^"'\n\\?]*[^"'\n\\?/])\1/g

/** The names in a folder by their lower-case form; empty for a folder that cannot be read. */
type Listing = (dir: string) => ReadonlyMap<string, readonly string[]>

function listing(): Listing {
  const read = new Map<string, Map<string, string[]>>()
  return (dir) => {
    let names = read.get(dir)
    if (names) return names
    read.set(dir, (names = new Map()))
    let entries: string[] = []
    try {
      entries = readdirSync(dir)
    } catch {}
    for (const entry of entries) {
      const folded = entry.toLowerCase()
      const same = names.get(folded)
      if (same) same.push(entry)
      else names.set(folded, [entry])
    }
    return names
  }
}

/** The file that `target`, a path without an extension, names by its exact case, when a file beside it has the same name in another case. */
function exactFile(target: string, list: Listing): string | undefined {
  const name = basename(target)
  const beside = list(dirname(target))
  const spelled = (file: string) => beside.get(file.toLowerCase()) ?? []
  if (!EXTENSIONS.some((extension) => spelled(name + extension).some((file) => !file.startsWith(name))))
    return undefined
  const extension = EXTENSIONS.find((candidate) => spelled(name + candidate).includes(name + candidate))
  if (extension !== undefined) return target + extension
  if (!spelled(name).includes(name)) return undefined
  const inside = list(target)
  const index = EXTENSIONS.map((candidate) => `index${candidate}`).find((file) => inside.get(file)?.includes(file))
  return index === undefined ? undefined : join(target, index)
}

/**
 * Bun compares file names without their case, so with `Mapping.tsx` and `mapping.ts` in one folder it reads `./mapping` as `Mapping.tsx`
 * (oven-sh/bun#44659). Such an import is written with the path of the file of its exact name, extension included.
 */
export function importCaseStep(dev: boolean): ChainStep {
  const scopes: ScopeCache | undefined = dev ? undefined : new Map()
  const built = dev ? undefined : listing()
  /** The file of each specifier Bun would read wrong. A build lists a folder once; `hamur dev`, whose folders change, once per module. */
  const exactFiles = (code: string, path: string): Map<string, string> => {
    const found = new Map<string, string>()
    const list = built ?? listing()
    const dir = dirname(path)
    for (const [, , specifier] of code.matchAll(SPECIFIER)) {
      const target = specifier!.startsWith("#") ? mapImport(specifier!, dir, scopes) : resolve(dir, specifier!)
      const file = isAbsolute(target) ? exactFile(target, list) : undefined
      if (file !== undefined) found.set(specifier!, importPath(path, file))
    }
    return found
  }
  return {
    name: "hamur:import-case",
    files: FROM_DISK,
    sees: (path, namespace, loaded) =>
      namespace === "file" && (loaded ? COMPILED : FROM_DISK).test(path) && !/[\\/]node_modules[\\/]/.test(path),
    version: (id, code) => JSON.stringify([...exactFiles(code, id)]),
    transform(code, { path, loader }) {
      if (!SCRIPT_LOADERS.has(loader)) return undefined
      const files = exactFiles(code, path)
      return files.size ? rewriteSpecifiers(code, loader !== "ts", (specifier) => files.get(specifier)) : undefined
    },
  }
}
