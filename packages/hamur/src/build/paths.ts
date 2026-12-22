import { existsSync, readFileSync, realpathSync } from "node:fs"
import { basename, dirname, isAbsolute, join, posix, relative, resolve, sep, win32 } from "node:path"
import { slashPath } from "../shared/slash-path.ts"
import { SOURCE_CONDITION } from "./source-condition.ts"

/** Where a server build puts each `.wasm` file, below its output directory. */
export const WASM_DIR = "wasm"

/** The path with every symlink resolved, as Bun's bundler reports it (`/private/var/…` for `/var/…` on macOS); the path itself when it does not exist. */
export function realPath(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

/** Maps a real path under one of `dirs` back under that dir as Hamur was given it, so paths from Bun match and read like the app's own. */
export function fromRealPath(dirs: Iterable<string>): (file: string) => string {
  const pairs = [...dirs]
    .map((dir) => [realPath(dir), dir] as const)
    .filter(([real, dir]) => real !== dir)
    .sort(([a], [b]) => b.length - a.length)
  return (file) => {
    for (const [real, dir] of pairs)
      if (file === real || file.startsWith(real + sep)) return dir + file.slice(real.length)
    return file
  }
}

const WINDOWS = /^[A-Za-z]:[\\/]/

/** `realPath` of the nearest existing ancestor with the rest appended, so a file not written yet maps like its directory. */
function realAncestor(path: string, at: typeof posix): string {
  for (let dir = path, rest = ""; ; dir = at.dirname(dir)) {
    const real = realPath(dir)
    if (real !== dir || existsSync(dir)) return rest ? at.join(real, rest) : real
    if (at.dirname(dir) === dir) return path
    rest = rest ? at.join(at.basename(dir), rest) : at.basename(dir)
  }
}

/** The absolute path of a path Bun reports in a metafile (an input, an output's `entryPoint`), which is relative to the working directory or absolute, on Windows from its drive. */
export const metafilePath = (path: string, cwd = process.cwd()): string =>
  WINDOWS.test(path) ? win32.resolve(path) : resolve(cwd, path)

/** The real path of `path`, through its nearest existing ancestor when it does not exist yet. */
export function realPathOf(path: string): string {
  return realAncestor(path, WINDOWS.test(path) ? win32 : posix)
}

const NAMESPACED = /^[a-z][a-z0-9+.-]+:/i

/**
 * The `sources` of a map in `dir`, named between real paths. Bun names them from `dir` as given to the real path of each file,
 * so with a symlink above `dir` (`/var` on macOS) they climb to the root of the disk and name no file from the real `dir`.
 */
export function realSources(sources: readonly string[], dir: string): string[] {
  const from = realPathOf(dir)
  return sources.map((source) =>
    NAMESPACED.test(source) ? source : slashPath(relative(from, realPathOf(resolve(dir, source)))),
  )
}

/**
 * The path of a module in one of Hamur's namespaces: `file` (and its `?query`) from the real `rootDir` with `/`. Bun names such
 * a module `<namespace>:<path>` in metafiles and maps and hashes chunks over it, so it holds no directory.
 */
export function namespacePath(rootDir: string, file: string): string {
  const at = file.indexOf("?")
  const path = at === -1 ? file : file.slice(0, at)
  const rest = relative(realPathOf(rootDir), realPathOf(path)).split(sep).join("/")
  return at === -1 ? rest : rest + file.slice(at)
}

/** The absolute file (and its `?query`) of a `namespacePath`. */
export function namespaceFile(rootDir: string, path: string): string {
  return resolve(realPathOf(rootDir), path)
}

/** The specifier that imports `file` from the module at `from`: relative to `from`'s directory, both read through their real paths, `/`-separated. */
export function importPath(from: string, file: string): string {
  return importsFrom(from)(file)
}

/** Resolve the importing file once while rewriting one module. A later load can see different symlinks. */
export function importsFrom(from: string): (file: string) => string {
  const at = WINDOWS.test(from) ? win32 : posix
  const dir = at.dirname(realAncestor(from, at))
  return (file) => {
    const specifier = at.relative(dir, realAncestor(file, at)).split("\\").join("/")
    return specifier.startsWith("../") || specifier.startsWith("./") || at.isAbsolute(specifier)
      ? specifier
      : `./${specifier}`
  }
}

interface NamedPackage {
  dir: string
  name: string
  /** The folder, relative to `dir` and ending in `/`, where its `types` condition puts the declaration of each source (`dist/types/` of a published package). */
  declarations?: string
}

const packages = new Map<string, NamedPackage | null>()

function namedPackage(dir: string): NamedPackage | null {
  let found = packages.get(dir)
  if (found !== undefined) return found
  found = null
  try {
    const { name, exports } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      name?: unknown
      exports?: unknown
    }
    if (typeof name === "string" && name !== "") {
      const declarations = declarationsFolder(exports)
      found = declarations === undefined ? { dir, name } : { dir, name, declarations }
    }
  } catch {}
  packages.set(dir, found)
  return found
}

const SCRIPT = /\.[jt]sx?$/
const SOURCE_KEYS = [SOURCE_CONDITION, "bun", "import", "default"]
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

/** The folder of an `exports` entry whose `types` names its source's declaration below it (`./dist/types/src/x.d.ts` for `./src/x.ts`). */
function declarationsFolder(exports: unknown): string | undefined {
  if (!isObject(exports)) return undefined
  const entries = Object.keys(exports).some((key) => key.startsWith(".")) ? Object.values(exports) : [exports]
  for (const entry of entries) {
    if (!isObject(entry) || typeof entry.types !== "string") continue
    const source = SOURCE_KEYS.map((key) => entry[key]).find((value) => typeof value === "string")
    if (typeof source !== "string") continue
    const declaration = posix.normalize(source).replace(SCRIPT, ".d.ts")
    const types = posix.normalize(entry.types)
    if (types.endsWith(`/${declaration}`)) return types.slice(0, -declaration.length)
  }
  return undefined
}

/**
 * The file that tsc types an import of `file` from. A package whose `types` condition names a declaration beside each source
 * is read there, whatever other condition a build resolves, so a type file that imported the source would hold the package
 * twice. `file` itself when it has no such declaration, as in a workspace whose packages export their sources alone.
 */
export function typedFile(file: string): string {
  for (let dir = dirname(file); dir !== dirname(dir); dir = dirname(dir)) {
    const found = namedPackage(dir)
    if (!found) continue
    if (found.declarations === undefined) return file
    const declaration = join(dir, found.declarations, relative(dir, file).replace(SCRIPT, ".d.ts"))
    return existsSync(declaration) ? declaration : file
  }
  return file
}

/** A path relative to `from` of the file tsc types `file` from, with `./` and without a script extension, for `import("...")` in a type file. */
export function typeImportPath(from: string, file: string): string {
  const path = relative(from, typedFile(file))
    .replace(/\\/g, "/")
    .replace(/(?:\.d)?\.[cm]?[jt]sx?$/, "")
  return path.startsWith(".") ? path : `./${path}`
}

/**
 * A file as build output and its messages name it, never by the build machine's absolute path: relative to the root, or, below
 * `node_modules` or outside the root (a linked or installed package), as `<package name>/<path inside the package>`.
 */
export function shownFile(rootDir: string, file: string): string {
  if (!isAbsolute(file)) return file
  const path = relative(rootDir, file)
  const inside = !path.startsWith("..") && !isAbsolute(path)
  if (inside && !path.split(sep).includes("node_modules")) return path.split(sep).join("/")
  for (let dir = dirname(file); ; dir = dirname(dir)) {
    const owner = namedPackage(dir)
    if (owner) return `${owner.name}/${relative(owner.dir, file).split(sep).join("/")}`
    if (dir === dirname(dir)) break
  }
  return isAbsolute(path) ? basename(file) : path.split(sep).join("/")
}

const within = (dir: string, file: string) => file === dir || file.startsWith(dir.endsWith(sep) ? dir : dir + sep)

const VIRTUAL = /^(?:hamur-virtual:)?#hamur\//

/**
 * A file as a message or a value of the output names it, the same in every checkout: its path from `rootDir` for an app file,
 * `<package name>/<path inside it>` for a file of a package (the nearest named `package.json` that is not the app's or one
 * enclosing it), else its path from `rootDir`; a `#hamur/` module keeps its name.
 */
export function shownPath(rootDir: string, path: string): string {
  if (VIRTUAL.test(path)) return path
  const file = fromRealPath([rootDir])(path)
  const fromRoot = relative(rootDir, file).split(sep).join("/")
  if (fromRoot === "") return "."
  const inApp = !fromRoot.startsWith("../") && fromRoot !== ".." && !isAbsolute(fromRoot)
  if (inApp && !fromRoot.split("/").includes("node_modules")) return fromRoot
  for (let dir = dirname(file); dir !== dirname(dir) && !within(dir, rootDir); dir = dirname(dir)) {
    const found = namedPackage(dir)
    if (found) return `${found.name}/${relative(found.dir, file).split(sep).join("/")}`
  }
  return fromRoot
}
