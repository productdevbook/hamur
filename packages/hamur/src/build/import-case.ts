import { existsSync, readdirSync, statSync, type Dirent, type Stats } from "node:fs"
import { dirname, isAbsolute, join, resolve, sep } from "node:path"
import { slashPath } from "../shared/slash-path.ts"
import type { HamurContext } from "./context.ts"
import { matches, scanImports } from "./import-guard.ts"
import { mapImportFor } from "./imports.ts"
import { publicDirs, sourceDirs } from "./layers.ts"
import { fromRealPath, importPath } from "./paths.ts"
import type { ChainStep } from "./transform-chain.ts"
import { rewriteSpecifiers, type BuildTarget } from "./vfs.ts"

/** What Bun adds to an import without an extension, in its order. */
const EXTENSIONS = [".tsx", ".jsx", ".mts", ".ts", ".mjs", ".js", ".cts", ".cjs", ".json"]
const COMPILED = /\.(?:[cm]?[jt]sx?|vue|svelte|mdx)$/
const FROM_DISK = /\.(?:[cm]?[jt]sx?|mdx)$/
const extensionOf = (name: string) => EXTENSIONS.find((extension) => name.endsWith(extension))
/** A folder that holds no source of the app; `.server` is a folder of server-only files. */
const skipped = (name: string) => name === "node_modules" || (name.startsWith(".") && name !== ".server")

/** The folders and the importable files of the app's own sources, and the names among them that Bun reads wrong. */
interface Names {
  known: Set<string>
  /** The file of each path without an extension that Bun may take for a file beside it whose name differs only in case. */
  files: Map<string, string>
}

interface State extends Names {
  /** Whether `file` is one the names are learned from. */
  own(file: string): boolean
  appPath(file: string): string
  learn(): Names
  stale: boolean
  /** Part of `hamur dev`'s cache key; another one when `files` differs. */
  version: number
}

const states = new WeakMap<HamurContext, State>()

function learnNames(roots: readonly string[], excluded: ReadonlySet<string>): Names {
  const known = new Set<string>()
  const files = new Map<string, string>()
  const visit = (dir: string): void => {
    if (known.has(dir) || excluded.has(dir)) return
    let entries: Dirent[]
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    known.add(dir)
    const named = new Map<string, string>()
    const folded = new Map<string, Set<string>>()
    const dirs: string[] = []
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!skipped(entry.name)) dirs.push(entry.name)
        continue
      }
      const extension = extensionOf(entry.name)
      if (extension === undefined) continue
      known.add(join(dir, entry.name))
      const name = entry.name.slice(0, -extension.length)
      const kept = named.get(name)
      if (kept === undefined || EXTENSIONS.indexOf(extension) < EXTENSIONS.indexOf(extensionOf(kept)!))
        named.set(name, entry.name)
      const same = folded.get(name.toLowerCase())
      if (same) same.add(name)
      else folded.set(name.toLowerCase(), new Set([name]))
    }
    const clashes = (name: string) => [...(folded.get(name.toLowerCase()) ?? [])].some((other) => other !== name)
    for (const [name, file] of named) if (clashes(name)) files.set(join(dir, name), join(dir, file))
    for (const name of dirs) {
      if (named.has(name) || !clashes(name)) continue
      const index = EXTENSIONS.map((extension) => join(dir, name, `index${extension}`)).find((file) => existsSync(file))
      if (index !== undefined) files.set(join(dir, name), index)
    }
    for (const name of dirs) visit(join(dir, name))
  }
  for (const root of roots) visit(root)
  return { known, files }
}

function stateOf(hamur: HamurContext): State {
  let state = states.get(hamur)
  if (!state) {
    const { options } = hamur
    const roots = [
      ...new Set([
        options.rootDir,
        ...options.layers.map((layer) => layer.rootDir),
        ...sourceDirs(options).flatMap(({ srcDir, serverDir }) => [srcDir, serverDir]),
      ]),
    ]
    const excluded = new Set([options.buildDir, options.outputDir, ...publicDirs(options)])
    const below = (file: string, dir: string) => file.startsWith(dir + sep)
    const learn = () => learnNames(roots, excluded)
    state = {
      ...learn(),
      own: (file) =>
        ![...excluded].some((dir) => file === dir || below(file, dir)) &&
        roots.some(
          (root) =>
            below(file, root) &&
            !dirname(file.slice(root.length + 1))
              .split(sep)
              .some((name) => name !== "." && skipped(name)),
        ),
      appPath: fromRealPath(roots),
      learn,
      stale: false,
      version: 0,
    }
    states.set(hamur, state)
  }
  if (state.stale) {
    const { known, files } = state.learn()
    const same = files.size === state.files.size && [...files].every(([path, file]) => state.files.get(path) === file)
    Object.assign(state, { known, files, stale: false, version: state.version + (same ? 0 : 1) })
  }
  return state
}

/** `hamur dev`: `path` changed on disk. The names are learned again, at the next load, only when it was added, renamed or removed. */
export function importCaseChanged(hamur: HamurContext, path: string): void {
  const state = states.get(hamur)
  if (!state || state.stale) return
  const file = state.appPath(path)
  if (!state.own(file)) return
  let info: Stats | undefined
  try {
    info = statSync(file)
  } catch {}
  const listed = info
    ? info.isDirectory()
      ? !skipped(file.slice(file.lastIndexOf(sep) + 1))
      : extensionOf(file) !== undefined
    : false
  if (listed !== state.known.has(file)) state.stale = true
}

/**
 * Bun compares file names without their case, so with `Mapping.tsx` and `mapping.ts` in one folder it reads `./mapping` as `Mapping.tsx`
 * (oven-sh/bun#44659). Such an import is written with the rest of the path of the file of its exact name. The step sees no
 * module of an app without two such names. A specifier `build.importProtection` denies stays as written, for the guard to refuse.
 */
export function importCaseStep(hamur: HamurContext, target: BuildTarget): ChainStep {
  const deny = hamur.options.build.importProtection?.[target]?.deny ?? []
  return {
    name: "hamur:import-case",
    files: FROM_DISK,
    sees(path, namespace, loaded) {
      if (namespace !== "file") return false
      const { files, own, appPath } = stateOf(hamur)
      return files.size > 0 && (loaded ? COMPILED : FROM_DISK).test(path) && own(appPath(path))
    },
    version: () => stateOf(hamur).version,
    transform(code, { path, loader, conditions }) {
      const { files, appPath } = stateOf(hamur)
      const dir = dirname(path)
      const written = new Map<string, string>()
      for (const { path: specifier } of scanImports(code, loader)) {
        const mapped = specifier.startsWith("#")
        if (!(mapped || /^\.\.?\//.test(specifier)) || specifier.endsWith("/") || matches(deny, specifier)) continue
        const pathOf = (text: string) => (mapped ? mapImportFor(text, dir, conditions) : resolve(dir, text))
        const place = pathOf(specifier)
        const found = isAbsolute(place) ? files.get(appPath(place)) : undefined
        if (found === undefined) continue
        const rest = found.slice(appPath(place).length)
        const longer = specifier + slashPath(rest)
        written.set(specifier, pathOf(longer) === place + rest ? longer : importPath(path, found))
      }
      return written.size ? rewriteSpecifiers(code, loader !== "ts", (specifier) => written.get(specifier)) : undefined
    },
  }
}
