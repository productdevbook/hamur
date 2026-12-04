import { readFileSync } from "node:fs"
import { isAbsolute, join, relative, resolve, sep } from "node:path"
import type { ResolvedConfig } from "../config/types.ts"
import { matchRules, parseRules, type IgnoreRule } from "../shared/glob.ts"

export const IGNORE_FILE = ".hamurignore"
const RESERVED_STEMS = new Set(["_error", "_not-found", "_pending", "_template", "_meta"])
const TEST_OR_TYPES = /\.(test|spec)\.[^/]+$|\.d\.ts$/

/** What the scans skip beyond their own rules: the `ignore` globs and `.hamurignore` files and the name prefix. */
export interface Ignore {
  /** Entries whose name starts with it are not scanned (`ignorePrefix`). */
  readonly prefix: string
  /** An absolute path that the globs or a `.hamurignore` drop; `directory` says a folder, which `dir/` rules need. */
  ignored(path: string, directory?: boolean): boolean
}

export const NO_IGNORE: Ignore = { prefix: "_", ignored: () => false }

interface Source {
  root: string
  rules: IgnoreRule[]
}

export function createIgnore(prefix: string, sources: Source[]): Ignore {
  return {
    prefix,
    ignored(path, directory = false) {
      return sources.some(({ root, rules }) => {
        const rel = relative(root, path)
        if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) return false
        return matchRules(rules, rel.split(sep).join("/"), directory)
      })
    },
  }
}

function readIgnoreFile(root: string): IgnoreRule[] {
  try {
    return parseRules(readFileSync(join(root, IGNORE_FILE), "utf8").split(/\r?\n/), "gitignore")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT" || (error as NodeJS.ErrnoException).code === "EISDIR")
      return []
    throw error
  }
}

const cache = new WeakMap<ResolvedConfig, Ignore>()

/** The rules of a config: `ignore` from `rootDir`, then the `.hamurignore` of `rootDir` and of each layer, each from its own folder. */
export function ignoreOf(options: ResolvedConfig): Ignore {
  let ignore = cache.get(options)
  if (!ignore) {
    const roots = [options.rootDir, ...(options.layers ?? []).map((layer) => layer.rootDir)]
    const sources: Source[] = roots.map((root) => ({ root, rules: readIgnoreFile(root) }))
    sources[0]!.rules.unshift(...parseRules(options.ignore ?? [], "glob"))
    cache.set(options, (ignore = createIgnore(options.ignorePrefix ?? "_", sources)))
  }
  return ignore
}

/** True for a Hamur file name that `ignorePrefix` never hides: `_error`, `_not-found`, `_pending`, `_template`, `_meta`. */
export const isReservedName = (name: string): boolean => RESERVED_STEMS.has(name.split(".")[0]!)

/** The scans' own rules for a path of the app or a layer: a name with the prefix or a `.`, a test or `.d.ts` file, or a match of `ignore` or `.hamurignore`. */
export function isIgnoredPath(options: ResolvedConfig, path: string): boolean {
  const file = isAbsolute(path) ? path : resolve(options.rootDir, path)
  const ignore = ignoreOf(options)
  const root = [options.rootDir, ...(options.layers ?? []).map((layer) => layer.rootDir)].find((dir) => {
    const rel = relative(dir, file)
    return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel)
  })
  if (root === undefined) return false
  const names = relative(root, file).split(sep)
  const hidden = names.some((name) => name.startsWith(".") || (name.startsWith(ignore.prefix) && !isReservedName(name)))
  return hidden || TEST_OR_TYPES.test(file) || ignore.ignored(file, path.endsWith("/"))
}
