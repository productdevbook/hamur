import { existsSync, readFileSync, statSync } from "node:fs"
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path"
import type { HamurContext } from "./context.ts"
import { shownPath } from "../config/errors.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { PlacedError, placeOf } from "./error-place.ts"
import { mapImport, type ScopeCache } from "./imports.ts"
import { packageNames } from "./call-sites.ts"
import { sourceDirs, type SourceRoots } from "./layers.ts"
import { DEFINE } from "./door.ts"
import {
  clientStubModule,
  doorModule,
  doorOf,
  doorRoots,
  doorTable,
  isFile,
  entriesHandlers,
  middlewareFileCheck,
  serverNaming,
  serverRootOrder,
  withoutAddress,
  type DoorTable,
} from "./functions.ts"
import { jsxOf } from "./source-scan.ts"
import { fromRealPath, namespaceFile, namespacePath, realPath, realPathOf } from "./paths.ts"
import { ENV_PRIVATE, ENV_PUBLIC } from "./env.ts"
import { AUTHZ_POLICIES_MODULE } from "./authz.ts"
import type { ChainStep } from "./transform-chain.ts"
import { importHook, importTargets, withImportHooks, type ImportHook } from "./import-hooks.ts"
import { VIRTUAL_NAMESPACE, type BuildTarget } from "./vfs.ts"
import type { ComponentEntry } from "../scan/components.ts"
import { serverComponentFile, writeGenerated } from "./server-only-pages.ts"
import { islandReferenceFile, islandServerDir, islandServerFile } from "./islands.ts"
import { fileLibraries } from "./island-plugins.ts"
import type { IslandEntry } from "../scan/islands.ts"
import { noteServerIsland } from "./island-only.ts"
import { isServiceWorkerFile, SERVICE_WORKER_MODULE } from "../scan/service-worker.ts"

/** Bun's own browser polyfills (`node:timers` imports `node:timers/promises`) load from this tree; it is not app code. */
export const BUN_POLYFILLS = "/bun-vfs$$/"
const SERVER_ONLY = /\.server(\.[^./\\]+)?$/i
const RESOLVED_KINDS = new Set<string>(["import-statement", "require-call", "dynamic-import", "require-resolve"])
const SERVER_MARKERS = ["hamur/server-only", "server-only"]
const CLIENT_MARKERS = ["hamur/client-only", "client-only"]
const SERVER_MARKER_FILE = join(import.meta.dir, "../shared/server-only.ts")
const CLIENT_MARKER_FILE = join(import.meta.dir, "../shared/client-only.ts")
const CLIENT_NAMESPACE = "hamur-client-stub"
const INTERNAL_ENTRY = "hamur/server/internal"
const INTERNAL_RULE = "internal entry"
const HAMUR_PACKAGE = /^(?:hamur|@hamur\/[^/]+)$/
const SERVER_ROOT = /^#hamur\/server-root-(\d+)$/
/** The endpoint table, which imports each server-only component file itself. */
export const SERVER_COMPONENTS_MODULE = "#hamur/server-components"
const FROM_SERVER_COMPONENT = "a server-only component"
let internalFileSet: Set<string> | undefined

/** The files `hamur/server/internal` resolves to in this copy of hamur: the export's target and `src/server/internal.ts`. */
function internalFiles(): Set<string> {
  if (internalFileSet) return internalFileSet
  internalFileSet = new Set([realPath(join(import.meta.dir, "../server/internal.ts"))])
  try {
    const resolved = Bun.resolveSync(INTERNAL_ENTRY, import.meta.dir)
    internalFileSet.add(realPath(resolved))
    for (let dir = dirname(resolved); dirname(dir) !== dir; dir = dirname(dir)) {
      if (!existsSync(join(dir, "package.json"))) continue
      const source = join(dir, "src/server/internal.ts")
      if (existsSync(source)) internalFileSet.add(realPath(source))
      break
    }
  } catch {}
  return internalFileSet
}
const SCANNABLE = /\.([cm]?[jt]sx?)$/
const LOADERS: Record<string, "js" | "jsx" | "ts" | "tsx"> = {
  js: "js",
  mjs: "js",
  cjs: "js",
  jsx: "jsx",
  ts: "ts",
  mts: "ts",
  cts: "ts",
  tsx: "tsx",
}
const CLIENT_EXTENSIONS = ["ts", "tsx", "js", "jsx", "mts", "cts", "mjs", "cjs", "vue", "svelte"]
const scanner = new Bun.Transpiler({ loader: "tsx" })
const LOAD_FILE = /\.load\.[cm]?[jt]s$/
const withoutHeaders = new Bun.Transpiler({
  loader: "ts",
  exports: { eliminate: ["headers"] },
  trimUnusedImports: true,
})
const SCANNED = /\.(?:[cm]?[jt]sx?|vue|svelte|mdx)$/
const SCRIPT_LOADERS = new Set<Bun.Loader>(["js", "jsx", "ts", "tsx"])
const importScanners = new Map<Bun.Loader, Bun.Transpiler>()
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const stem = (file: string) => basename(file).replace(/\.[^.]*$/, "")

/** The last segments, without the extension, an import of one of `files` can end in: an `index` file also by its folder. */
function stemsOf(files: Iterable<string>): string[] {
  const stems = new Set<string>()
  for (const file of files) {
    if (!isAbsolute(file)) continue
    stems.add(stem(file))
    if (stem(file) === "index") stems.add(basename(dirname(file)))
  }
  return [...stems]
}

/** A `*.client.<ext>` module on the server: the same names, each `undefined`. */
function clientOnlyStub(code: string, script: boolean): string {
  const exported = [...new Set(script ? scanner.scan(code).exports : ["default"])].filter((name) => name !== "default")
  return [...exported.map((name) => `export const ${name} = undefined;`), "export default undefined;"].join("\n")
}

/** The imports of a module's final code, as the chain hands it to Bun. */
export function scanImports(code: string, loader: Bun.Loader): Bun.Import[] {
  if (!SCRIPT_LOADERS.has(loader)) return []
  let transpiler = importScanners.get(loader)
  if (!transpiler)
    importScanners.set(loader, (transpiler = new Bun.Transpiler({ loader: loader as Bun.JavaScriptLoader })))
  try {
    return transpiler.scanImports(code)
  } catch {
    return []
  }
}

interface ServerScan {
  loader: Bun.Loader
  length: number
  digest: string
  imports: readonly string[]
}

// One server version per module for the lifetime of a dev context. Client transforms must not evict it.
const serverScans = new WeakMap<HamurContext, Map<string, ServerScan>>()

/** Share only the specifiers. Resolution, graph updates and refusals run on every load. */
function moduleImports(hamur: HamurContext, target: BuildTarget, path: string, code: string, loader: Bun.Loader) {
  const scans = hamur.options.dev ? serverScans.get(hamur) : undefined
  const previous = scans?.get(path)
  const comparable = previous?.loader === loader && previous.length === code.length
  const remember = hamur.options.dev && target === "server"
  // Hash the final code including any inline map, without keeping the compiled module alive.
  const digest = remember || comparable ? Bun.SHA256.hash(Buffer.from(code, "utf16le"), "hex") : undefined
  if (comparable && previous.digest === digest) return previous.imports
  const imports: string[] = []
  for (const entry of scanImports(code, loader)) if (RESOLVED_KINDS.has(entry.kind)) imports.push(entry.path)
  if (remember && digest !== undefined) {
    const files = scans ?? new Map<string, ServerScan>()
    if (!scans) serverScans.set(hamur, files)
    files.set(path, { loader, length: code.length, digest, imports })
  }
  return imports
}

/** The first import, dynamic import or `export … from` of `specifier` in `source`, with its 1-based line and column and its line's text. */
function importPosition(
  source: string,
  specifier: string,
): { line: number; column: number; lineText: string } | undefined {
  const escaped = specifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const found = new RegExp(`(?:\\bfrom\\s*|\\bimport\\s*\\(?\\s*)(["'\`])${escaped}\\1`).exec(source)
  if (!found) return undefined
  const at = found.index + found[0].length - specifier.length - 2
  const before = source.slice(0, at)
  const lineStart = before.lastIndexOf("\n") + 1
  const lineEnd = source.indexOf("\n", at)
  return {
    line: before.split("\n").length,
    column: at - lineStart + 1,
    lineText: source.slice(lineStart, lineEnd === -1 ? undefined : lineEnd).replace(/\r$/, ""),
  }
}

/** Bun 1.4.4 refuses a plugin's `path` that holds ".." (a file named `[...rest].ts`) with "must be absolute"; a path it resolves itself is left to it. */
function bunResolves(specifier: string, result: Bun.OnResolveResult | undefined): Bun.OnResolveResult | undefined {
  if (result?.path === undefined || result.namespace !== undefined || !result.path.includes("..")) return result
  return specifier.startsWith(".") || isAbsolute(specifier) ? undefined : result
}

/** The `node:` built-ins whose browser module works under Bun's `target: "browser"`. */
export const CLIENT_NODE_BUILTINS: ReadonlySet<string> = new Set([
  "node:assert",
  "node:buffer",
  "node:events",
  "node:os",
  "node:path",
  "node:process",
  "node:querystring",
  "node:sys",
  "node:timers",
  "node:url",
  "node:util",
])

/** The specifiers client code may not import whatever they resolve to; `client` lets the working `node:` built-ins through. */
function clientSpecifierReason(path: string, client = false): string | undefined {
  if (path === "bun:bundle") return undefined
  if (path === "hamur/server" || path.startsWith("hamur/server/")) return "hamur/server"
  if (path.startsWith("node:")) return client && CLIENT_NODE_BUILTINS.has(path) ? undefined : "node built-in"
  if (path.startsWith("bun:")) return "bun built-in"
  return undefined
}

/** Whether a `build.importProtection` list names `specifier`: a string entry also names the package's subpaths. */
export function matches(deny: ReadonlyArray<string | RegExp>, specifier: string): boolean {
  return deny.some((entry) => {
    if (typeof entry === "string") return specifier === entry || specifier.startsWith(`${entry}/`)
    entry.lastIndex = 0
    return entry.test(specifier)
  })
}

function inside(file: string, dir: string): string | undefined {
  const path = relative(dir, file)
  return path !== "" && !path.startsWith("..") && !isAbsolute(path) ? path : undefined
}

/** `inside` without case, lower-cased: a case-insensitive disk (macOS, Windows) reaches `Server/` through `server/`. */
function insideFolded(file: string, dir: string): string | undefined {
  return inside(file.toLowerCase(), dir.toLowerCase())
}

function serverOnlyReason(
  file: string,
  path: string,
  serverDirs: readonly string[],
  baseDirs: readonly string[],
): string | undefined {
  if (SERVER_ONLY.test(file) || SERVER_ONLY.test(path)) return ".server file"
  return folderReason(file, serverDirs, baseDirs)
}

/** The part of `serverOnlyReason` that the folders holding `file` decide. */
function folderReason(file: string, serverDirs: readonly string[], baseDirs: readonly string[]): string | undefined {
  for (const serverDir of serverDirs) if (insideFolded(file, serverDir) !== undefined) return "server/"
  for (const base of baseDirs) {
    const rel = insideFolded(file, base)
    if (
      rel !== undefined &&
      rel
        .split(sep)
        .slice(0, -1)
        .some((segment) => segment === "server" || segment === ".server")
    )
      return "server folder"
  }
  return undefined
}

/**
 * Whether `file` belongs to a dependency, whose `.server` name is its own business (its `exports` conditions pick the side): under
 * `node_modules`, or in a package with a `package.json` of its own, whether the install links it or the app's workspace holds it. The app's
 * and the layers' directories are not, a layer shipped as a package included.
 */
function packageFiles(
  roots: readonly string[],
  appDirs: readonly string[],
  byDir?: Map<string, boolean>,
): (file: string) => boolean {
  const nameOf = packageNames([...roots, ...appDirs].map((dir) => `${dir}${sep}`))
  const decide = (file: string) => {
    if (appDirs.some((dir) => inside(file, dir) !== undefined)) return false
    const own = roots.some((root) => {
      const rel = inside(file, root)
      return rel !== undefined && !rel.split(sep).includes("node_modules")
    })
    return (!own && file.split(sep).includes("node_modules")) || nameOf(file) !== undefined
  }
  if (!byDir) return decide
  return (file) => {
    const name = basename(file)
    if (name === "node_modules" || name.startsWith("..")) return decide(file)
    const dir = dirname(file)
    let known = byDir.get(dir)
    if (known === undefined) {
      known = decide(file)
      byDir.set(dir, known)
    }
    return known
  }
}

/** Whether the import guard treats `file` as server-only: a `.server` file, a file under `serverDir`, or one in a `server` folder of `srcDir` or `shared`. */
export function serverOnlyFile(hamur: { options: SourceRoots }): (file: string) => boolean {
  const dirs = sourceDirs(hamur.options)
  const serverDirs = [...new Set([hamur.options.serverDir, ...dirs.map(({ serverDir }) => serverDir)])]
  const roots = [hamur.options.rootDir, ...hamur.options.layers.map((layer) => layer.rootDir)]
  const baseDirs = [...dirs.map(({ srcDir }) => srcDir), ...roots.map((root) => join(root, "shared"))]
  const appPath = fromRealPath([...roots, ...baseDirs, ...serverDirs])
  const packageFile = packageFiles(roots, [...baseDirs, ...serverDirs])
  return (file) => {
    const app = appPath(file)
    return !packageFile(app) && serverOnlyReason(app, file, serverDirs, baseDirs) !== undefined
  }
}

/** A file imports a module the build refuses from this side, or breaks a rule of the import guard. */
export class ImportGuardError extends PlacedError {}

/** What an import is refused for: the reason in the message, and where the refusal reads the module from. */
interface Refusal {
  reason: string
  /** The file or specifier the message names. */
  label: string
  /** The file whose import line the message points at. */
  importer: string | undefined
  /** The import the position is looked up for. */
  specifier: string
  /** Whose code the module is, when that is not the build's opposite (a `.server` file in the server build). */
  only?: "server" | "client"
  /** The `importProtection` list that refused it: the message names the rule instead of a side. */
  rule?: string
  /** The virtual module that imports it, when no file does: the chain ends with it. */
  virtual?: string
  /** What imports it, when that is not the build's code: a server-only component's import graph. */
  from?: string
  /** The import names a file the build replaces, but not by its last segment. */
  replaced?: true
}

/** The guard's plugin and its chain steps: `functions` in group (0), `loadHeaders` in group (4), `importScan` a check. */
export interface ImportGuard {
  plugin: Bun.BunPlugin
  functions: ChainStep
  /** The client build only. */
  loadHeaders?: ChainStep
  importScan: ChainStep
  /** The dev client's guard: a file under the watched roots changed, which may be one the door table was read from. */
  changed(file: string): void
  /** The island an import of `specifier` in the file `importer` reaches from outside the island's own library folder, which the build replaces; `undefined` for any other import. */
  islandImport(specifier: string, importer: string): IslandEntry | undefined
}

/** One scan of a module. Only a guard that needs the graph expands it into individual edges. */
type Batch = { importer: string; resolveDir: string; imports: readonly string[] }
type Edge = { importer: string } & ({ file: string } | Written)
/** An import as its importer wrote it. */
type Written = { specifier: string; resolveDir: string }
type Incoming = Map<string, Written & { importer: string }>

const SCAN = Symbol("hamur:import-scan")

/** The import scan of the guard `plugins` hold, which a build puts on plugins it adds after the chain (a worker's, a hook's). */
export function importScanOf(plugins: readonly Bun.BunPlugin[]): ChainStep | undefined {
  for (const plugin of plugins) {
    const scan = (plugin as Bun.BunPlugin & { [SCAN]?: ChainStep })[SCAN]
    if (scan) return scan
  }
  return undefined
}

/** What an import's text may name that `check` refuses, read once per load (per build when the doors do not change). */
interface Lexical {
  names: Set<string>
  packages: string[]
}

const STAMP_MARGIN_MS = 100

/**
 * The import guard. The client build refuses server-only modules (`.server` files, `serverDir`, `server`
 * folders, `hamur/server`, `node:*`, `bun:*`, `server-only` markers, `build.importProtection.client.deny`); the server
 * build refuses `client-only` markers and `build.importProtection.server.deny`, and a `.server` file imported from a
 * file of `srcDir` that is not server-only, and `hamur/server/internal` outside the `hamur` and `@hamur/*` packages;
 * a `*.client.<ext>` module is an empty module there. A definition a door
 * reaches is its client stub in the client build and gets its ids appended in the server build. A server-only component
 * resolves to the adapter's wrapper in both builds, and the app files it reaches keep the client rules in the server build.
 * The plugin's `onResolve` sees only what the specifier alone refuses or redirects; the rest is refused where the importer loads,
 * by the check `hamur:import-scan`, which also records the import graph the messages print.
 */
export function serverOnlyGuard(hamur: HamurContext, target: BuildTarget): ImportGuard {
  const { rootDir, buildDir, serverDir: appServerDir, dev, build: buildOptions } = hamur.options
  const dirs = sourceDirs(hamur.options)
  const srcDirs = dirs.map(({ srcDir }) => srcDir)
  const serverDirs = [...new Set([appServerDir, ...dirs.map(({ serverDir }) => serverDir)])]
  const roots = [rootDir, ...hamur.options.layers.map((layer) => layer.rootDir)]
  const sharedDirs = roots.map((root) => join(root, "shared"))
  const doorDirs = doorRoots(hamur)
  const appPath = fromRealPath([
    ...roots,
    ...srcDirs,
    ...serverDirs,
    ...doorDirs.flatMap(({ root, base }) => [root, base]),
  ])
  const deny = buildOptions.importProtection?.[target]?.deny ?? []
  // Only the dev client's plugin outlives a build, and sees files change between loads; every other one, a dev server generation's included, lives for one build.
  const lasting = dev && target === "client"
  const refusedMarkers = target === "client" ? SERVER_MARKERS : CLIENT_MARKERS
  const allowedMarkers = target === "client" ? CLIENT_MARKERS : SERVER_MARKERS
  const markerFile = target === "client" ? CLIENT_MARKER_FILE : SERVER_MARKER_FILE
  const side = target === "client" ? "server" : "client"
  const clientFile = new RegExp(`\\.client\\.(?:${CLIENT_EXTENSIONS.join("|")})$`)
  const importers = new Map<string, string>()
  const pending = new Map<string | number, Batch | { importer: string; file: string }>()
  let nextBatch = 0
  const into = new Map<string, Incoming>()
  /** hamur dev's index of the written imports by importer, so a reloaded module drops its own without a walk over all. */
  const intoOf = new Map<string, Array<{ edges: Incoming; key: string }>>()
  const scanned = new Set<string>()
  const packageOf = packageNames()
  const resolutions = new Map<string, string | undefined>()
  const scopes: ScopeCache = new Map()
  const mapped = (specifier: string, from: string) => mapImport(specifier, from, scopes)
  const handlerDirs = doorDirs.flatMap(({ root, base }) => [root, base])
  const doorBases = doorDirs.map(({ base }) => base)
  const appDirs = [...srcDirs, ...sharedDirs, ...serverDirs, ...doorBases]
  const functionFilter = new RegExp(
    `^(?:${[...new Set(handlerDirs.flatMap((dir) => [dir, realPath(dir)]))].map((dir) => `${dir}${sep}`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")}).*\\.(?:ts|m?js)$`,
  )
  let builtTable: DoorTable | undefined
  let builtStamps: Array<[string, string]> = []
  let inputChanged = false
  // A file saved while the table is read gets a stamp no file has, so the next check reads the doors again; a file system stamps a write up to a few ms before the clock read ahead of it, so the margin covers those too.
  const stampOf = (file: string, since = Infinity) => {
    const info = statSync(file, { throwIfNoEntry: false })
    return !info ? "" : info.mtimeMs >= since ? "?" : `${info.ino}:${info.mtimeMs}:${info.size}`
  }
  // A build's plugin lives for one build; the dev client's keeps the table while the files it was read from stay as they were.
  const doors = () => {
    if (builtTable && !inputChanged) return builtTable
    const started = Date.now() - STAMP_MARGIN_MS
    const table = doorTable(hamur)
    if (lasting) builtStamps = [...table.inputs].map((file) => [file, stampOf(file, started)])
    inputChanged = false
    return (builtTable = table)
  }
  /**
   * Bun's dev bundler loads a changed door or definition file again, and that load reads the doors again when one changed.
   * Only the output and the import checks of a door, a definition or another file the table was read from depend on it, so
   * only their loads stat its inputs; any load reads it again once the runner reported an input (`changed`).
   */
  const refreshDoors = (file: string, full: boolean) => {
    if (!lasting || !builtTable) return
    if (
      inputChanged ||
      ((full || builtTable.inputs.has(file)) && builtStamps.some(([input, stamp]) => stampOf(input) !== stamp))
    )
      builtTable = undefined
  }
  /** What the caches below hold follows from the files on disk, so the dev client's guard drops them when one changes. */
  const changed = (file: string) => {
    if (builtTable?.inputs.has(file)) inputChanged = true
    for (const cache of [scopes, packageDirs, resolutions, verdicts, places, reals, builtinsScanned]) cache.clear()
  }
  const virtual = (name: string) => name.startsWith("#hamur/") || inside(name, buildDir) !== undefined

  /** What `check` refuses or redirects by the specifier alone. The `RegExp` deny entries have an `onResolve` each. */
  function resolveFilter(): RegExp {
    const named = [
      ...SERVER_MARKERS,
      ...CLIENT_MARKERS,
      "hamur/server",
      ENV_PRIVATE,
      ...(target === "client" ? [...serverTemplates(), AUTHZ_POLICIES_MODULE] : []),
      ...deny.filter((entry) => typeof entry === "string"),
    ].map((name) => `${escape(name)}(?:/|$)`)
    const files = [
      ...(hamur.adapter?.serverComponent ? componentFiles().keys() : []),
      ...(target === "server"
        ? [...islandFiles().keys(), ...internalFiles()]
        : [...islandFiles().values()].filter(({ library }) => library !== undefined).map(({ file }) => file)),
    ]
    const redirected = [
      ...(target === "server" || hamur.adapter?.clientComponent ? [`.*\\.client(?:\\.[^./\\\\]+)?$`] : []),
      ...(files.length ? [importTargets(hamur, files, target)] : []),
    ]
    // The server sees every `#` specifier: a file it refuses by importer may be loaded first through an allowed import, and no list of spellings covers every `imports` target.
    const hashed = target === "server" ? "#" : "#server(?:/|$)|#hamur/"
    return new RegExp(
      `^(?:${hashed}|node:|bun:|.*\\.server(?:\\.[^./\\\\]+)?$|${[...named, ...redirected].join("|")})`,
      "i",
    )
  }

  /** The `#hamur/<filename>` of each `addTemplate({ server: true })`. */
  const serverTemplates = () =>
    hamur.templates.filter((template) => template.server).map((template) => `#hamur/${template.filename}`)
  let builtTemplates: Set<string> | undefined
  const isServerTemplate = (path: string) =>
    lasting ? serverTemplates().includes(path) : (builtTemplates ??= new Set(serverTemplates())).has(path)

  const packageDirs = new Map<string, boolean>()
  const packageFile = packageFiles(roots, appDirs, packageDirs)

  /** A file the import scan reads: the app's own, not a package's, wherever the layer or door that holds it lives. */
  function appModule(file: string): boolean {
    if (appDirs.some((dir) => inside(file, dir) !== undefined)) return true
    return roots.some((root) => {
      const rel = inside(file, root)
      return rel !== undefined && !rel.split(sep).includes("node_modules")
    })
  }

  let builtLexical: Lexical | undefined
  /**
   * The listed middleware files, which `check` reads whatever directory they are in, by name and by package; `undefined`
   * while the door table cannot be read, so that `check` sees every import and reports the table's own error.
   */
  function lexical(): Lexical | undefined {
    if (builtLexical) return builtLexical
    let listed: ReadonlySet<string> = new Set()
    try {
      if (target === "client") listed = doors().listed
    } catch {
      return undefined
    }
    const facts = {
      names: new Set(stemsOf(listed).map((name) => name.toLowerCase())),
      packages: [...listed]
        .filter((file) => !roots.some((root) => inside(file, root) !== undefined))
        .flatMap((file) => packageOf(file) ?? []),
    }
    if (!lasting) builtLexical = facts
    return facts
  }

  /** Whether `check` may refuse `specifier`, read from its text without resolving it. */
  function mayRefuse(specifier: string, resolveDir: string, facts: Lexical | undefined): boolean {
    if (!facts || matches(deny, specifier)) return true
    const query = specifier.indexOf("?")
    const bare = query === -1 ? specifier : specifier.slice(0, query)
    const path = mapped(bare, resolveDir)
    if (!bare.startsWith(".") && !isAbsolute(bare) && path === bare)
      return facts.packages.some((name) => bare === name || bare.startsWith(`${name}/`))
    const file = appPath(resolve(resolveDir, path))
    if (facts.names.has(stem(file).toLowerCase())) return true
    return [file, join(file, "index")].some(
      (candidate) =>
        fileReason(candidate, candidate) !== undefined || doorBases.some((dir) => inside(candidate, dir) !== undefined),
    )
  }

  function resolveFile(path: string, resolveDir: string): string | undefined {
    if (
      path.startsWith("node:") ||
      path.startsWith("bun:") ||
      path.startsWith("#hamur/") ||
      path.startsWith("data:") ||
      /^https?:/.test(path)
    )
      return undefined
    const target = mapped(path, resolveDir)
    // An absolute target resolves the same from every importer's folder.
    const key = isAbsolute(target) ? target : `${resolveDir}\0${path}`
    if (resolutions.has(key)) return resolutions.get(key)
    let file: string | undefined
    try {
      file = appPath(Bun.resolveSync(target, resolveDir))
    } catch {
      file = islandByStem(target, resolveDir) ?? islandByName(target)
    }
    resolutions.set(key, file)
    return file
  }

  /** An island of a library folder named without its extension (`#app/islands/vue/Chart`), which Bun resolves only for the extensions it knows. */
  function islandByStem(target: string, resolveDir: string): string | undefined {
    if (/\.[\w]+$/.test(target)) return undefined
    for (const extension of new Set((hamur.islandLibraries ?? []).flatMap(({ extensions }) => extensions))) {
      let found: string
      try {
        found = appPath(Bun.resolveSync(`${target}${extension}`, resolveDir))
      } catch {
        continue
      }
      if (islandFiles().get(found)?.library !== undefined) return found
    }
    return undefined
  }

  /** An island's name is the same whatever root holds its file, so `#app/islands/vue/Chart` names the island of a layer's folder when the app's has none. */
  function islandByName(target: string): string | undefined {
    if (!isAbsolute(target)) return undefined
    const real = realPathOf(target)
    for (const entry of islandFiles().values())
      if (entry.library !== undefined && srcDirs.some((dir) => realPathOf(join(dir, "islands", entry.name)) === real))
        return entry.file
    return undefined
  }

  /** What a specifier alone decides, whoever imports it: its file and the rules it breaks. */
  interface Verdict {
    file: string | undefined
    specifierReason: string | undefined
    denied: string | undefined
  }
  const verdicts = new Map<string, Verdict>()

  function verdictOf(path: string, resolveDir: string): Verdict {
    const key = `${resolveDir}\0${path}`
    const known = verdicts.get(key)
    if (known) return known
    const verdict: Verdict = {
      file: resolveFile(path, resolveDir),
      specifierReason: target === "client" ? clientSpecifierReason(path, true) : undefined,
      denied: matches(deny, path) ? `importProtection.${target}.deny` : undefined,
    }
    verdicts.set(key, verdict)
    return verdict
  }

  function reaches(from: string | undefined, file: string): boolean {
    const seen = new Set<string>()
    for (let current = from; current !== undefined && !seen.has(current); current = importers.get(current)) {
      if (current === file) return true
      seen.add(current)
    }
    return false
  }

  function record(file: string, importer: string | undefined): void {
    if (importer === undefined || importer === file) return
    const known = importers.get(file)
    if (known === undefined || (lasting && known !== importer && !reaches(importer, file)))
      importers.set(file, importer)
  }

  /** Keep resolved files in encounter order alongside scans. A repeated edge moves to the end. */
  function link(importer: string | undefined, file: string): void {
    if (importer === undefined) return
    const key = `file:${importer}\0${file}`
    pending.delete(key)
    pending.set(key, { importer, file })
  }

  /** Drops the written imports of `importer`, which hamur dev loads again. */
  function forget(importer: string): void {
    pending.delete(`scan:${importer}`)
    for (const { edges, key } of intoOf.get(importer) ?? []) edges.delete(key)
    intoOf.delete(importer)
  }

  /** What an import records as its target, as `check` records it: nothing for a marker or `#server`, a `#hamur/` module by name, else its file. */
  function edgeTarget(specifier: string, resolveDir: string): string | undefined {
    if (refusedMarkers.includes(specifier) || allowedMarkers.includes(specifier) || specifier === "#server")
      return undefined
    return specifier.startsWith("#hamur/") ? specifier : resolveFile(specifier, resolveDir)
  }

  function settle(): void {
    if (!pending.size) return
    // A build can scan the same importer again with different imports. Keep the last occurrence
    // of each written edge in place, including its order relative to resolved files.
    const edges = new Map<string, Edge>()
    for (const item of pending.values()) {
      if ("file" in item) {
        edges.set(`${item.importer}\0${item.file}`, item)
        continue
      }
      const { importer, resolveDir, imports } = item
      for (const specifier of imports) {
        const key = `${importer}\0${resolveDir}\0${specifier}`
        edges.delete(key)
        edges.set(key, { importer, resolveDir, specifier })
      }
    }
    for (const edge of edges.values()) {
      const file = "file" in edge ? edge.file : edgeTarget(edge.specifier, edge.resolveDir)
      if (file === undefined) continue
      record(file, edge.importer)
      if (!("file" in edge)) written(file, edge)
    }
    pending.clear()
  }

  function written(file: string, edge: Written & { importer: string }): void {
    let edges = into.get(file)
    if (!edges) into.set(file, (edges = new Map()))
    // Keep the first spelling in encounter order, even when a later scan resolves it from a different directory.
    const key = `${edge.importer.length}:${edge.importer}${edge.specifier}`
    if (edges.has(key)) return
    edges.set(key, edge)
    if (lasting) {
      let entries = intoOf.get(edge.importer)
      if (!entries) intoOf.set(edge.importer, (entries = []))
      entries.push({ edges, key })
    }
  }

  /** Finds an importer of `file`, a module the scan does not read (a package's), by reading the packages the known imports reach until one imports it. */
  function expand(file: string, read: Set<string>): void {
    const queue = [...importers.keys()].filter((known) => isAbsolute(known) && !scanned.has(known) && !read.has(known))
    for (const known of queue) read.add(known)
    for (let index = 0; index < queue.length && !importers.has(file); index++) {
      const from = queue[index]!
      const loader = LOADERS[SCANNABLE.exec(from)?.[1] ?? ""]
      if (!loader) continue
      let code: string
      try {
        code = readFileSync(from, "utf8")
      } catch {
        continue
      }
      for (const { path: specifier, kind } of scanImports(code, loader)) {
        const to = RESOLVED_KINDS.has(kind) ? edgeTarget(specifier, dirname(from)) : undefined
        if (to === undefined) continue
        record(to, from)
        written(to, { importer: from, specifier, resolveDir: dirname(from) })
        if (isAbsolute(to) && !scanned.has(to) && !read.has(to)) {
          read.add(to)
          queue.push(to)
        }
      }
    }
  }

  /** `#hamur/server-root-<n>` holds a door's `server/index.ts` with each import rewritten to its file. */
  function rootDoor(name: string): string | undefined {
    const root = SERVER_ROOT.exec(name)
    return root ? serverRootOrder(doors())[Number(root[1])]?.door.door : undefined
  }

  /** The importer a refusal names: the door that lists a middleware file, not the definition file whose client stub embeds the import. */
  function importerOf(file: string): string | undefined {
    const known = importers.get(file)
    if (target !== "client" || known === undefined) return known
    try {
      const table = doors()
      if (table.listed.has(file) && table.files.has(known))
        return (
          [...table.servers].find(([, server]) => server.handlerMiddleware.some((entry) => entry.file === file))?.[0] ??
          known
        )
    } catch {}
    return known
  }

  function chain(importer: string | undefined): string[] {
    settle()
    const links: string[] = []
    const seen = new Set<string>()
    const read = new Set<string>()
    for (let current = importer; current !== undefined && !seen.has(current); current = importerOf(current)) {
      seen.add(current)
      const file = rootDoor(current) ?? (virtual(current) ? undefined : current)
      if (file) links.unshift(shownPath(rootDir, file))
      if (!importers.has(current) && isAbsolute(current) && !scanned.has(current) && !virtual(current))
        expand(current, read)
    }
    return links
  }

  function refusal(found: Refusal): never {
    const links = chain(found.importer)
    const internal = found.rule === INTERNAL_RULE
    if (!internal && links.at(-1) !== found.label) links.push(found.label)
    if (internal && found.virtual !== undefined) links.push(found.virtual)
    const only = found.only ?? side
    const chained = links.join(" → ")
    const [code, text] = found.replaced
      ? ([
          "HAMUR_E1368",
          diagnostic("HAMUR_E1368", {
            label: found.label,
            kind: found.reason,
            specifier: JSON.stringify(found.specifier),
            chain: chained,
          }),
        ] as const)
      : internal
        ? (["HAMUR_E1369", diagnostic("HAMUR_E1369", { label: found.label, chain: chained })] as const)
        : found.rule
          ? ([
              "HAMUR_E1370",
              diagnostic("HAMUR_E1370", { label: found.label, rule: found.rule, target, chain: chained }),
            ] as const)
          : ([
              "HAMUR_E1371",
              diagnostic("HAMUR_E1371", {
                label: found.label,
                only,
                reason: found.reason,
                from: found.from ?? `${only === "server" ? "client" : "server"} code`,
                chain: chained,
                hint:
                  found.reason === "server/" && !found.from ? `; client code reaches a handler through "#server"` : "",
              }),
            ] as const)
    if (found.virtual !== undefined) throw new ImportGuardError(code, text)
    let position: ReturnType<typeof importPosition>
    try {
      const source = found.importer ? readFileSync(found.importer, "utf8") : ""
      // `hamur:import-case` adds an extension that the file does not have.
      position =
        importPosition(source, found.specifier) ?? importPosition(source, found.specifier.replace(SCANNABLE, ""))
    } catch {}
    throw new ImportGuardError(code, text, placeOf(rootDir, found.importer, position))
  }

  /** The private env module is refused in client code by name, whatever `importProtection` lists. */
  function envRefusal(importer: string | undefined): never {
    const text = diagnostic("HAMUR_E1372", { module: JSON.stringify(ENV_PRIVATE), public: JSON.stringify(ENV_PUBLIC) })
    let position: ReturnType<typeof importPosition>
    try {
      position =
        importer && isAbsolute(importer) ? importPosition(readFileSync(importer, "utf8"), ENV_PRIVATE) : undefined
    } catch {}
    throw new ImportGuardError("HAMUR_E1372", text, placeOf(rootDir, importer, position))
  }

  const baseDirs = [...srcDirs, ...sharedDirs]
  const places = new Map<string, { packaged: boolean; folder: string | undefined }>()
  function fileReason(file: string, path: string): string | undefined {
    let place = places.get(file)
    if (!place) {
      const packaged = packageFile(file)
      place = { packaged, folder: packaged ? undefined : folderReason(file, serverDirs, baseDirs) }
      places.set(file, place)
    }
    if (place.packaged) return undefined
    return SERVER_ONLY.test(file) || SERVER_ONLY.test(path) ? ".server file" : place.folder
  }

  const reals = new Map<string, string>()
  function realOf(file: string): string {
    let real = reals.get(file)
    if (real === undefined) {
      real = realPath(file)
      reals.set(file, real)
    }
    return real
  }

  const componentDir = join(buildDir, "server-components")
  let builtComponents: Map<string, ComponentEntry> | undefined
  // hamur dev rescans app/components while the dev client's plugin lives; a build's plugin lives for one build.
  const componentFiles = () =>
    (lasting ? undefined : builtComponents) ??
    (builtComponents = new Map((hamur.serverComponents ?? []).map((entry) => [entry.file, entry])))

  const clientComponentDir = join(buildDir, "client-components")
  let builtClientComponents: Map<string, ComponentEntry> | undefined
  const clientComponentFiles = () =>
    (lasting ? undefined : builtClientComponents) ??
    (builtClientComponents = new Map((hamur.clientComponents ?? []).map((entry) => [entry.file, entry])))

  const islandDir = islandServerDir(hamur)
  let builtIslands: Map<string, IslandEntry> | undefined
  const islandFiles = () =>
    (lasting ? undefined : builtIslands) ??
    (builtIslands = new Map((hamur.islands ?? []).map((entry) => [entry.file, entry])))

  /** The island `file` is, when an import of it from `importer` crosses into it from outside its own library folder; the build replaces such an import. */
  function islandOutside(
    file: string | undefined,
    importer: string | undefined,
    real: string | undefined,
  ): IslandEntry | undefined {
    const island = file ? islandFiles().get(file) : undefined
    if (!island || importer === undefined || (real !== undefined && inside(real, islandDir) !== undefined))
      return undefined
    const own = island.library !== undefined && real !== undefined && fileLibraries(hamur).folderOf(real)
    return own && own.library === island.library && inside(file!, own.dir) !== undefined ? undefined : island
  }

  /** The island an import of `specifier` in the file `importer` reaches, which the server build replaces with the island's server module; as `check` decides. */
  function islandImport(specifier: string, importer: string): IslandEntry | undefined {
    const real = appPath(importer)
    return islandOutside(verdictOf(specifier, dirname(importer)).file, real, real)
  }

  /** The adapter's module for a server-only component in this build, written under `<buildDir>/server-components` so its compile plugin reads it as a file. */
  function componentModule(entry: ComponentEntry): string {
    return serverComponentFile(hamur, entry, target)
  }

  /** The adapter's module for a client-only component in this build, written under `<buildDir>/client-components`. */
  function clientComponentModule(entry: ComponentEntry): string {
    const named = SCANNABLE.test(entry.file)
      ? scanner.scan(readFileSync(entry.file, "utf8")).exports.filter((name) => name !== "default")
      : []
    if (named.length)
      throw new ImportGuardError(
        "HAMUR_E1373",
        diagnostic("HAMUR_E1373", {
          file: shownPath(rootDir, entry.file),
          names: named.map((name) => JSON.stringify(name)).join(", "),
        }),
      )
    const { contents, extension } = hamur.adapter.clientComponent!.module({
      name: entry.name,
      target,
      ...(target === "client" ? { file: entry.file } : {}),
    })
    return writeGenerated(join(clientComponentDir, `${entry.name}-${target}${extension}`), contents)
  }

  /** An app file a server-only component reaches without passing through server code, whose imports keep the client rules. */
  function inComponentGraph(importer: string): boolean {
    const files = componentFiles()
    if (!files.size || ![...srcDirs, ...sharedDirs].some((dir) => inside(importer, dir) !== undefined)) return false
    settle()
    const seen = new Set<string>()
    for (
      let current: string | undefined = importer;
      current !== undefined && !seen.has(current);
      current = importers.get(current)
    ) {
      if (files.has(current)) return true
      if (serverDirs.some((dir) => insideFolded(current!, dir) !== undefined)) return false
      seen.add(current)
    }
    return false
  }

  const builtinsScanned = new Set<string>()
  // Bun's server build takes node: and bun: imports as built-ins before any onResolve sees them, so the component graph's own files are read for them.
  function refuseBuiltins(file: string): void {
    const loader = LOADERS[SCANNABLE.exec(file)?.[1] ?? ""]
    if (!loader || builtinsScanned.has(file)) return
    builtinsScanned.add(file)
    let imports: Bun.Import[]
    try {
      imports = new Bun.Transpiler({ loader }).scanImports(readFileSync(file, "utf8"))
    } catch {
      return
    }
    for (const { path } of imports) {
      const reason = clientSpecifierReason(path)
      if (reason)
        refusal({ reason, label: path, importer: file, specifier: path, only: "server", from: FROM_SERVER_COMPONENT })
    }
  }

  const serverFileRefused = (importer: string | undefined) =>
    importer !== undefined &&
    !importer.startsWith("#hamur/") &&
    !SERVER_ONLY.test(importer) &&
    srcDirs.some((dir) => importer.startsWith(`${dir}${sep}`))

  /** `hamur/server/internal`, by name or by the file it resolves to, only from the `hamur` and `@hamur/*` packages. */
  function internalCheck(
    path: string,
    file: string | undefined,
    importer: string | undefined,
    real: string | undefined,
  ): void {
    const named = path === INTERNAL_ENTRY || path.startsWith(`${INTERNAL_ENTRY}/`)
    if (!named && !(file && internalFiles().has(realOf(file)))) return
    const door = importer === undefined ? undefined : rootDoor(importer)
    const owner = door ?? real
    if (HAMUR_PACKAGE.test((owner && packageOf(owner)) ?? "")) return
    refusal({
      reason: INTERNAL_RULE,
      label: named ? path : INTERNAL_ENTRY,
      importer: owner ?? importer,
      specifier: door ? INTERNAL_ENTRY : path,
      rule: INTERNAL_RULE,
      ...(owner === undefined ? { virtual: importer ?? "the build entry" } : {}),
    })
  }

  function check(path: string, reported: string | undefined, resolveDir: string): Bun.OnResolveResult | undefined {
    if (reported?.startsWith(BUN_POLYFILLS)) return undefined
    const importer = reported ? appPath(reported) : undefined
    const real = importer !== undefined && isAbsolute(importer) ? importer : undefined

    if (refusedMarkers.includes(path)) {
      if (real)
        refusal({ reason: `${side}-only marker`, label: shownPath(rootDir, real), importer: real, specifier: path })
      return undefined
    }
    if (allowedMarkers.includes(path)) return { path: markerFile }

    if (path === ENV_PRIVATE && target === "client") envRefusal(real ?? importer)
    if (path === SERVICE_WORKER_MODULE && real !== undefined && !isServiceWorkerFile(hamur.options, real)) {
      throw new ImportGuardError(
        "HAMUR_E1374",
        diagnostic("HAMUR_E1374", { module: SERVICE_WORKER_MODULE, importer: shownPath(rootDir, real) }),
      )
    }
    if (target === "client" && isServerTemplate(path)) {
      throw new ImportGuardError(
        "HAMUR_E1375",
        diagnostic("HAMUR_E1375", {
          path,
          importer: real ? shownPath(rootDir, real) : (importer ?? "the build entry"),
        }),
      )
    }
    if (target === "client" && path === AUTHZ_POLICIES_MODULE)
      refusal({ reason: "server-only", label: path, importer: real, specifier: path })
    if (path.startsWith("#hamur/")) {
      link(importer, path)
      return undefined
    }

    if (path === "#server") {
      const door = doorOf(doorDirs, real)
      if (!isFile(door.door)) throw new ImportGuardError("HAMUR_E1376", diagnostic("HAMUR_E1376", { door: door.shown }))
      return { path: door.door }
    }
    if (
      target === "server" &&
      path.startsWith("#server/") &&
      mapped(path, resolveDir || rootDir) === path &&
      !doorDirs.some(({ specifier }) => specifier === path)
    ) {
      throw new ImportGuardError("HAMUR_E1377", diagnostic("HAMUR_E1377", { path }), {
        ...(real ? { at: shownPath(rootDir, real) } : {}),
      })
    }

    const { file, specifierReason, denied } = verdictOf(path, resolveDir)
    // shownPath resolves the app root on disk. Only a refusal needs the display name.
    const label = () =>
      file && (path.startsWith(".") || isAbsolute(path) || mapped(path, resolveDir) !== path)
        ? shownPath(rootDir, file)
        : path
    if (file) link(importer, file)
    if (target === "server") internalCheck(path, file, importer, real)
    if (specifierReason) refusal({ reason: specifierReason, label: label(), importer: real, specifier: path })
    if (denied) refusal({ reason: denied, label: label(), importer: real, specifier: path, rule: denied })

    if (target === "server" && file && inComponentGraph(file)) refuseBuiltins(file)
    const component = file && hamur.adapter?.serverComponent ? componentFiles().get(file) : undefined
    if (component) {
      if (
        target === "server" &&
        (importer === SERVER_COMPONENTS_MODULE || (real !== undefined && inside(real, componentDir) !== undefined))
      )
        return undefined
      return { path: componentModule(component) }
    }
    const clientComponent = file && hamur.adapter?.clientComponent ? clientComponentFiles().get(file) : undefined
    if (clientComponent) {
      if (real !== undefined && inside(real, clientComponentDir) !== undefined) return { path: file! }
      return { path: clientComponentModule(clientComponent) }
    }
    const island = file ? islandFiles().get(file) : undefined
    const crossing = islandOutside(file, importer, real)
    if (crossing && target === "server") {
      if (!dev) noteServerIsland(hamur, crossing, importer!)
      return { path: islandServerFile(hamur, crossing) }
    }
    if (crossing?.library !== undefined && target === "client") return { path: islandReferenceFile(hamur, crossing) }
    if (island?.library !== undefined && !path.endsWith(extname(file!))) return { path: file! }
    if (target === "server" && real && inComponentGraph(real)) {
      const reason =
        clientSpecifierReason(path) ??
        (file ? fileReason(file, path) : SERVER_ONLY.test(path) ? ".server file" : undefined)
      if (reason)
        refusal({
          reason,
          label: label(),
          importer: real,
          specifier: path,
          only: "server",
          from: FROM_SERVER_COMPONENT,
        })
    }

    if (target === "client") {
      if (file && real && doorDirs.some(({ door }) => door === real)) return { path: file }
      if (!file && path.startsWith("#server/"))
        refusal({ reason: "server/", label: path, importer: real, specifier: path })
      const reason = file ? fileReason(file, path) : SERVER_ONLY.test(path) ? ".server file" : undefined
      if (
        file &&
        /\.(?:ts|m?js)$/.test(file) &&
        (doors().listed.has(file) || (reason && real && doors().files.has(real)))
      ) {
        const text = readFileSync(file, "utf8")
        const middleware = middlewareFileCheck(text, jsxOf(file))
        if (middleware === true) return undefined
        if (typeof middleware === "number") {
          const line = text.slice(0, middleware).split("\n").length
          throw new ImportGuardError("HAMUR_E1378", diagnostic("HAMUR_E1378", {}), {
            at: `${shownPath(rootDir, file)}:${line}`,
          })
        }
      }
      if (reason) refusal({ reason, label: label(), importer: real, specifier: path })
    } else {
      if (SERVER_ONLY.test(file ?? path) && !(file && packageFile(file)) && serverFileRefused(importer))
        refusal({ reason: ".server file", label: label(), importer: real, specifier: path, only: "server" })
      if (file && clientFile.test(file)) return { path: namespacePath(rootDir, file), namespace: CLIENT_NAMESPACE }
    }
    return undefined
  }

  /** A door module, a definition's client stub, or the server naming appended to it; `undefined` for any other file. */
  function functionModule(file: string, code: string): string | undefined {
    const { baseURL } = hamur.options.app
    const door = doorDirs.some((root) => root.door === file)
    refreshDoors(file, door || code.includes(DEFINE))
    // A `.client.` file a specifier did not name (a package's export, tsconfig `paths`) reaches the server as itself.
    if (target === "server" && clientFile.test(file)) return clientOnlyStub(code, SCANNABLE.test(file))
    const entries = entriesHandlers(hamur)
    if (door) return doorModule(file, doors().doors.get(file) ?? [], target, baseURL, withoutAddress(hamur), entries)
    const found = code.includes(DEFINE) ? doors().files.get(file) : undefined
    if (!found) return undefined
    return target === "client"
      ? clientStubModule(found, baseURL, entries)
      : `${code}${serverNaming(found, baseURL, entries)}`
  }

  const functions: ChainStep = {
    name: "hamur:functions",
    files: target === "server" ? new RegExp(`${functionFilter.source}|${clientFile.source}`) : functionFilter,
    sees: (path, namespace) =>
      namespace === "file" && (functionFilter.test(path) || (target === "server" && clientFile.test(path))),
    version: (id, code) => Bun.hash(functionModule(appPath(id), code) ?? "").toString(36),
    transform(code, { path }) {
      const contents = functionModule(appPath(path), code)
      return contents === undefined ? undefined : { code: contents, loader: "ts" }
    },
  }

  const loadHeaders: ChainStep = {
    name: "hamur:load-headers",
    files: LOAD_FILE,
    sees: (path, namespace) => namespace === "file" && LOAD_FILE.test(path),
    code: /\bheaders\b/,
    transform: (code) => ({ code: withoutHeaders.transformSync(code), loader: "js" }),
  }

  let filter: RegExp | undefined

  /** What `check` replaces `file` with, by its stem: a server-only component's wrapper, an island's server module. */
  function replaced(file: string): string | undefined {
    if (hamur.adapter?.serverComponent && componentFiles().has(file)) return "a server-only component"
    if (hamur.adapter?.clientComponent && clientComponentFiles().has(file)) return "a client-only component"
    const island = islandFiles().get(file)
    return island && (target === "server" || island.library !== undefined) ? "an island" : undefined
  }

  /** Whether `check` may refuse or replace an import that resolves to `file`, by the file's path alone. */
  function refusedPath(file: string): boolean {
    if (replaced(file)) return true
    if (target === "client") return fileReason(file, file) !== undefined
    if (SERVER_ONLY.test(file) && !packageFile(file)) return true
    if (stem(file) === "internal" && internalFiles().has(realOf(file))) return true
    return componentFiles().size > 0 && fileReason(file, file) !== undefined
  }

  /**
   * `check` on each import known to reach `file`, for a specifier whose text named none of its rules (a package's name,
   * tsconfig `paths`, a symlink). A load cannot redirect, so an import `check` would have replaced, and the filter did not see, is refused.
   */
  function refuseLoaded(file: string): void {
    if (!refusedPath(file)) return
    settle()
    // The server refuses these only from app files, which the scan reads; Hamur's own imports of its internal files need no search.
    if (target === "client" && !into.has(file) && !importers.has(file) && !appModule(file)) expand(file, new Set())
    for (const { importer, specifier, resolveDir } of into.get(file)?.values() ?? []) {
      const result = check(specifier, importer, resolveDir)
      if (
        result?.path === undefined ||
        result.namespace !== undefined ||
        result.path === file ||
        (filter ??= resolveFilter()).test(specifier)
      )
        continue
      const kind = replaced(file) ?? "a server-only file"
      const label = shownPath(rootDir, file)
      refusal({
        reason: kind,
        label,
        importer: isAbsolute(importer) ? importer : undefined,
        specifier,
        replaced: true,
      })
    }
  }

  /**
   * Records every import of the module unresolved and runs `check` where the text says it may refuse; on the
   * server only an app file a server-only component reaches can be refused here.
   */
  const importScan: ChainStep = {
    name: "hamur:import-scan",
    check: true,
    files: SCANNED,
    sees: (path, namespace) =>
      namespace === VIRTUAL_NAMESPACE ||
      (namespace === "file" && SCANNED.test(path) && (appModule(appPath(path)) || refusedPath(appPath(path)))),
    transform(code, { path, namespace, loader }) {
      const file = namespace === "file"
      const importer = file ? appPath(path) : path
      const resolveDir = dirname(file ? path : hamur.vfs.path(path, target))
      if (file) refuseLoaded(importer)
      if (file && !appModule(importer)) return undefined
      const imports = moduleImports(hamur, target, path, code, loader)
      scanned.add(importer)
      if (lasting) forget(importer)
      if (imports.length) pending.set(lasting ? `scan:${importer}` : nextBatch++, { importer, resolveDir, imports })
      if (dev && target === "client" && file && inside(importer, buildDir) !== undefined) return undefined
      const graph = target === "server" && file && inComponentGraph(importer)
      if (target === "server" && !graph) return undefined
      const facts = lexical()
      for (const specifier of imports) {
        // Bun's server build takes node: and bun: imports as built-ins before any onResolve sees them.
        const reason = graph ? clientSpecifierReason(specifier) : undefined
        if (reason)
          refusal({ reason, label: specifier, importer, specifier, only: "server", from: FROM_SERVER_COMPONENT })
        if ((filter ??= resolveFilter()).test(specifier) || mayRefuse(specifier, resolveDir, facts))
          check(specifier, path, resolveDir)
      }
      return undefined
    },
  }

  const builtinStubDir = join(buildDir, "builtin-stubs")

  /** A dependency's `import("node:…")` of a refused built-in, as a module that throws where the browser loads it. */
  function builtinStub(path: string, importer: string, kind: string): Bun.OnResolveResult | undefined {
    if (
      target !== "client" ||
      kind !== "dynamic-import" ||
      clientSpecifierReason(path, true) !== "node built-in" ||
      matches(deny, path)
    )
      return undefined
    if (importer.startsWith(BUN_POLYFILLS) || !isAbsolute(importer)) return undefined
    const file = appPath(importer)
    if (appModule(file)) return undefined
    const owner = packageOf(file)
    const message = `${path} is server-only (node built-in) and cannot be loaded in the browser; ${owner ? `the package ${JSON.stringify(owner)}` : "a dependency"} imports it for code that runs on the server`
    return {
      path: writeGenerated(
        join(builtinStubDir, `${Bun.hash(`${path}\0${owner ?? ""}`).toString(36)}.js`),
        `throw new Error(${JSON.stringify(message)});\n`,
      ),
    }
  }

  const resolved = ({ path, importer, resolveDir, kind }: Bun.OnResolveArgs) =>
    RESOLVED_KINDS.has(kind)
      ? (builtinStub(path, importer, kind) ?? bunResolves(path, check(path, importer, resolveDir)))
      : undefined
  const hooks = (): ImportHook[] => [
    importHook({ name: "hamur:server-only-guard", filter: { id: (filter ??= resolveFilter()) }, resolve: resolved }),
    ...deny.flatMap((entry, at): ImportHook[] =>
      entry instanceof RegExp
        ? [
            {
              name: `hamur:import-protection/${at}`,
              filter: { id: new RegExp(entry.source, entry.flags.replace(/[gy]/g, "")) },
              resolve: resolved,
            },
          ]
        : [],
    ),
  ]
  const guardPlugin: Bun.BunPlugin = {
    name: "hamur-server-only-guard",
    setup(build) {
      if (target === "server") {
        build.onLoad({ filter: /.*/, namespace: CLIENT_NAMESPACE }, async (args) => {
          const path = namespaceFile(rootDir, args.path)
          const script = SCANNABLE.test(path)
          return {
            contents: clientOnlyStub(script ? await Bun.file(path).text() : "", script),
            loader: LOADERS[SCANNABLE.exec(path)?.[1] ?? "js"] ?? "js",
          }
        })
      }
    },
  }
  const plugin = Object.assign(withImportHooks(guardPlugin, hooks, target), { [SCAN]: importScan })

  return { plugin, functions, importScan, changed, islandImport, ...(target === "client" ? { loadHeaders } : {}) }
}
