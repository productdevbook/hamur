import { existsSync, readFileSync, realpathSync } from "node:fs"
import { dirname, isAbsolute, join, posix, relative, resolve, sep, win32 } from "node:path"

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

const DRIVE_SEGMENT = /(?:^|[\\/])([A-Za-z]:[\\/])/

/**
 * The absolute path of a path Bun reports in a metafile (an input, an output's `entryPoint`): from the working directory, but a
 * file on another Windows drive is written `../../C:/…` and is absolute from its drive.
 */
export function metafilePath(path: string, cwd = process.cwd()): string {
  const drive = DRIVE_SEGMENT.exec(path)
  return drive ? win32.resolve(path.slice(drive.index + drive[0].length - drive[1].length)) : resolve(cwd, path)
}

/** The real path of `path`, through its nearest existing ancestor when it does not exist yet. */
export function realPathOf(path: string): string {
  return realAncestor(path, WINDOWS.test(path) ? win32 : posix)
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
  const at = WINDOWS.test(from) ? win32 : posix
  const specifier = at
    .relative(at.dirname(realAncestor(from, at)), realAncestor(file, at))
    .split("\\")
    .join("/")
  return specifier.startsWith("../") || specifier.startsWith("./") || at.isAbsolute(specifier)
    ? specifier
    : `./${specifier}`
}

const packages = new Map<string, { dir: string; name: string } | null>()

function namedPackage(dir: string): { dir: string; name: string } | null {
  let found = packages.get(dir)
  if (found !== undefined) return found
  found = null
  try {
    const name = (JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { name?: unknown }).name
    if (typeof name === "string" && name !== "") found = { dir, name }
  } catch {}
  packages.set(dir, found)
  return found
}

const within = (dir: string, file: string) => file === dir || file.startsWith(dir.endsWith(sep) ? dir : dir + sep)

/**
 * A file as a message or a value of the output names it, the same in every checkout: its path from `rootDir` for an app file,
 * `<package name>/<path inside it>` for a file of a package (the nearest named `package.json` that is not the app's or one
 * enclosing it), else its path from `rootDir`.
 */
export function shownPath(rootDir: string, path: string): string {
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
