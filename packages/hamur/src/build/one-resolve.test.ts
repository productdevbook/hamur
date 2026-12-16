import { afterEach, expect, spyOn, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, isAbsolute, join, relative, sep } from "node:path"
import { generateTree, pageSource } from "../../../../bench/lib.ts"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { countCrossings } from "../../../../tests/utils/count-loads.ts"
import { formatPosition, shownPath } from "../config/errors.ts"
import type { ComponentEntry } from "../scan/components.ts"
import type { IslandEntry } from "../scan/islands.ts"
import { build } from "./build.ts"
import { packageNames } from "./call-sites.ts"
import { buildClient } from "./client.ts"
import { createContext, type HamurContext } from "./context.ts"
import { ENV_PRIVATE, ENV_PUBLIC } from "./env.ts"
import {
  doorOf,
  doorRoots,
  doorTable,
  isFile,
  middlewareFileCheck,
  serverRootOrder,
  type DoorTable,
} from "./functions.ts"
import { serverOnlyGuard } from "./import-guard.ts"
import { mapImport } from "./imports.ts"
import { islandServerDir, islandServerFile } from "./islands.ts"
import { sourceDirs } from "./layers.ts"
import { fromRealPath, realPath } from "./paths.ts"
import { buildServer } from "./server.ts"
import { writeGenerated } from "./server-only-pages.ts"
import { runChain, scriptLoader } from "./transform-chain.ts"
import { VIRTUAL_NAMESPACE, type BuildTarget } from "./vfs.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

// The import guard before it narrowed (import-guard.ts at 77269cdac), kept as the oracle of the differential test.
/** Bun's own browser polyfills (`node:timers` imports `node:timers/promises`) load from this tree; it is not app code. */
const BUN_POLYFILLS = "/bun-vfs$$/"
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
const SERVER_COMPONENTS_MODULE = "#hamur/server-components"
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
const CLIENT_NODE_BUILTINS: ReadonlySet<string> = new Set([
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

function matches(deny: ReadonlyArray<string | RegExp>, specifier: string): boolean {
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
}

function oracleGuard(
  hamur: HamurContext,
  target: BuildTarget,
): (args: Bun.OnResolveArgs) => Bun.OnResolveResult | undefined {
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
  const refusedMarkers = target === "client" ? SERVER_MARKERS : CLIENT_MARKERS
  const allowedMarkers = target === "client" ? CLIENT_MARKERS : SERVER_MARKERS
  const markerFile = target === "client" ? CLIENT_MARKER_FILE : SERVER_MARKER_FILE
  const side = target === "client" ? "server" : "client"
  const clientFile = new RegExp(`\\.client\\.(?:${CLIENT_EXTENSIONS.join("|")})$`)
  const importers = new Map<string, string>()
  const packageOf = packageNames()
  const resolutions = new Map<string, string | undefined>()
  let builtTable: DoorTable | undefined
  // hamur dev reads the doors on each load: they change while it runs, and a build's plugin lives for one build.
  const doors = () => (dev ? doorTable(hamur) : (builtTable ??= doorTable(hamur)))
  const virtual = (name: string) => name.startsWith("#hamur/") || inside(name, buildDir) !== undefined

  function resolveFile(path: string, resolveDir: string): string | undefined {
    if (
      path.startsWith("node:") ||
      path.startsWith("bun:") ||
      path.startsWith("#hamur/") ||
      path.startsWith("data:") ||
      /^https?:/.test(path)
    )
      return undefined
    const key = `${resolveDir}\0${path}`
    if (!dev && resolutions.has(key)) return resolutions.get(key)
    let file: string | undefined
    try {
      file = appPath(Bun.resolveSync(mapImport(path, resolveDir), resolveDir))
    } catch {}
    if (!dev) resolutions.set(key, file)
    return file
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
    if (known === undefined || (dev && known !== importer && !reaches(importer, file))) importers.set(file, importer)
  }

  /** `#hamur/server-root-<n>` holds a door's `server/index.ts` with each import rewritten to its file. */
  function rootDoor(name: string): string | undefined {
    const root = SERVER_ROOT.exec(name)
    return root ? serverRootOrder(doors())[Number(root[1])]?.door.door : undefined
  }

  function chain(importer: string | undefined): string[] {
    const links: string[] = []
    const seen = new Set<string>()
    for (let current = importer; current !== undefined && !seen.has(current); current = importers.get(current)) {
      seen.add(current)
      const file = rootDoor(current) ?? (virtual(current) ? undefined : current)
      if (file) links.unshift(shownPath(rootDir, file))
    }
    return links
  }

  function refusal(found: Refusal): never {
    const links = chain(found.importer)
    const internal = found.rule === INTERNAL_RULE
    if (!internal && links.at(-1) !== found.label) links.push(found.label)
    if (internal && found.virtual !== undefined) links.push(found.virtual)
    const only = found.only ?? side
    const message = internal
      ? `${found.label} is internal to Hamur and cannot be imported outside the hamur and @hamur/* packages: ${links.join(" → ")}`
      : found.rule
        ? `${found.label} is refused by ${found.rule} and cannot be imported from ${target} code: ${links.join(" → ")}`
        : `${found.label} is ${only}-only (${found.reason}) and cannot be imported from ${found.from ?? `${only === "server" ? "client" : "server"} code`}: ${links.join(" → ")}${found.reason === "server/" && !found.from ? `; client code reaches a handler through "#server"` : ""}`
    if (found.virtual !== undefined) throw new Error(message)
    let position: ReturnType<typeof importPosition>
    try {
      position = found.importer ? importPosition(readFileSync(found.importer, "utf8"), found.specifier) : undefined
    } catch {}
    throw new Error(
      position
        ? formatPosition(rootDir, message, { file: found.importer, ...position })
        : `${shownPath(rootDir, found.importer ?? "")}: ${message}`.replace(/^: /, ""),
    )
  }

  /** The private env module is refused in client code by name, whatever `importProtection` lists. */
  function envRefusal(importer: string | undefined): never {
    const message = `${JSON.stringify(ENV_PRIVATE)} is server-only; read a public variable from ${JSON.stringify(ENV_PUBLIC)}`
    let position: ReturnType<typeof importPosition>
    try {
      position =
        importer && isAbsolute(importer) ? importPosition(readFileSync(importer, "utf8"), ENV_PRIVATE) : undefined
    } catch {}
    if (position) throw new Error(formatPosition(rootDir, message, { file: importer, ...position }))
    throw new Error(importer ? `${shownPath(rootDir, importer)}: ${message}` : message)
  }

  function fileReason(file: string, path: string): string | undefined {
    return serverOnlyReason(file, path, serverDirs, [...srcDirs, ...sharedDirs])
  }

  const componentDir = join(buildDir, "server-components")
  let builtComponents: Map<string, ComponentEntry> | undefined
  // hamur dev rescans app/components while it runs; a build's plugin lives for one build.
  const componentFiles = () =>
    (dev ? undefined : builtComponents) ??
    (builtComponents = new Map((hamur.serverComponents ?? []).map((entry) => [entry.file, entry])))

  const islandDir = islandServerDir(hamur)
  let builtIslands: Map<string, IslandEntry> | undefined
  const islandFiles = () =>
    (dev ? undefined : builtIslands) ??
    (builtIslands = new Map((hamur.islands ?? []).map((entry) => [entry.file, entry])))

  /** The adapter's module for a server-only component in this build, written under `<buildDir>/server-components` so its compile plugin reads it as a file. */
  function componentModule(entry: ComponentEntry): string {
    const { contents, extension } = hamur.adapter.serverComponent!.module({
      name: entry.name,
      target,
      ...(target === "server" ? { file: entry.file } : {}),
    })
    return writeGenerated(join(componentDir, `${entry.name}-${target}${extension}`), contents)
  }

  /** An app file a server-only component reaches without passing through server code, whose imports keep the client rules. */
  function inComponentGraph(importer: string): boolean {
    const files = componentFiles()
    if (!files.size || ![...srcDirs, ...sharedDirs].some((dir) => inside(importer, dir) !== undefined)) return false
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
    if (!loader || (!dev && builtinsScanned.has(file))) return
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
    if (!named && !(file && internalFiles().has(realPath(file)))) return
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
    if (path.startsWith("#hamur/")) {
      record(path, importer)
      return undefined
    }

    if (path === "#server") {
      const door = doorOf(doorDirs, real)
      if (!isFile(door.door))
        throw new Error(`#server needs ${door.shown}: create it and export the handlers the client may call`)
      return { path: door.door }
    }
    if (
      target === "server" &&
      path.startsWith("#server/") &&
      mapImport(path, resolveDir || rootDir) === path &&
      !doorDirs.some(({ specifier }) => specifier === path)
    ) {
      throw new Error(
        `${real ? `${shownPath(rootDir, real)}: ` : ""}${path} is not a door; import it by a relative path`,
      )
    }

    const specifierReason = target === "client" ? clientSpecifierReason(path, true) : undefined
    const denied = matches(deny, path) ? `importProtection.${target}.deny` : undefined
    const file = resolveFile(path, resolveDir)
    if (file) record(file, importer)
    const label =
      file && (path.startsWith(".") || isAbsolute(path) || mapImport(path, resolveDir) !== path)
        ? shownPath(rootDir, file)
        : path
    if (target === "server") internalCheck(path, file, importer, real)
    if (specifierReason) refusal({ reason: specifierReason, label, importer: real, specifier: path })
    if (denied) refusal({ reason: denied, label, importer: real, specifier: path, rule: denied })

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
    const island = target === "server" && file ? islandFiles().get(file) : undefined
    if (island && !(real !== undefined && inside(real, islandDir) !== undefined))
      return { path: islandServerFile(hamur, island) }
    if (target === "server" && real && inComponentGraph(real)) {
      const reason =
        clientSpecifierReason(path) ??
        (file ? fileReason(file, path) : SERVER_ONLY.test(path) ? ".server file" : undefined)
      if (reason)
        refusal({ reason, label, importer: real, specifier: path, only: "server", from: FROM_SERVER_COMPONENT })
    }

    if (target === "client") {
      if (file && real && doorDirs.some(({ door }) => door === real)) return { path: file }
      if (!file && path.startsWith("#server/"))
        refusal({ reason: "server/", label: path, importer: real, specifier: path })
      const reason = file ? fileReason(file, path) : SERVER_ONLY.test(path) ? ".server file" : undefined
      if (file?.endsWith(".ts") && (doors().listed.has(file) || (reason && real && doors().files.has(real)))) {
        const text = readFileSync(file, "utf8")
        const middleware = middlewareFileCheck(text, false)
        if (middleware === true) return undefined
        if (typeof middleware === "number") {
          const line = text.slice(0, middleware).split("\n").length
          throw new Error(
            `${shownPath(rootDir, file)}:${line}: a function middleware file that client code imports may hold only imports and \`export const <name> = defineMiddleware({ server, client })\`; move server code into server/utils`,
          )
        }
      }
      if (reason) refusal({ reason, label, importer: real, specifier: path })
    } else {
      if (SERVER_ONLY.test(file ?? path) && serverFileRefused(importer))
        refusal({ reason: ".server file", label, importer: real, specifier: path, only: "server" })
      if (file && clientFile.test(file)) return { path: file, namespace: CLIENT_NAMESPACE }
    }
    return undefined
  }

  return ({ path, importer, resolveDir, kind }) =>
    RESOLVED_KINDS.has(kind) && !path.startsWith("react-refresh/")
      ? bunResolves(path, check(path, importer, resolveDir))
      : undefined
}

const FIXTURES = join(import.meta.dir, "../../../../tests/fixtures")
const HAMUR = /^(?:hamur|@hamur\/)/
const GUARD = "hamur-server-only-guard"
const PAGE = "app/pages/index.ts"
const TIMEOUT = 120_000
const roots: string[] = []
const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all([
    ...roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
    ...apps.splice(0).map((app) => app.cleanup()),
  ])
})

async function write(root: string, files: Record<string, string>): Promise<void> {
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
}

async function stage(fixture: string, files: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-one-resolve-"))
  roots.push(root)
  await cp(join(FIXTURES, fixture), root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await write(root, files)
  await linkPackages(root)
  return root
}

async function app(files: Record<string, string>, protection = "{}"): Promise<string> {
  const made = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { importProtection: ${protection} } }));`,
  )
  apps.push(made)
  await linkPackages(made.root)
  return made.root
}

test(
  "over a generated tree of 200 components, react, react/jsx-runtime and the relative specifiers cross no Hamur onResolve",
  async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-one-resolve-"))
    roots.push(root)
    await write(root, {
      "package.json": JSON.stringify({ name: "scale-200", private: true, type: "module" }),
      "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react" }));\n`,
      "app/pages/index.tsx": pageSource(200),
    })
    await generateTree(join(root, "app/tree"), 200)
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root })
    const { crossings } = await countCrossings(() => build(hamur))
    expect(crossings.some((crossing) => crossing.hook === "onLoad" && crossing.path.endsWith(`${sep}C199.tsx`))).toBe(
      true,
    )
    const crossed = crossings.filter(
      (crossing) =>
        crossing.hook === "onResolve" &&
        HAMUR.test(crossing.plugin) &&
        (crossing.path === "react" || crossing.path === "react/jsx-runtime" || crossing.path.startsWith(".")),
    )
    expect(crossed).toEqual([])
  },
  TIMEOUT,
)

const BEFORE_GUARD = new Set(["hamur-import-hooks", "hamur-import-map-externals", "hamur-env"])

test(
  "over the same tree written with #app/ specifiers and a stylesheet's @import \"#app/x.css\", no #app/ specifier crosses a Hamur onResolve of the client build, and the server's guard sees them",
  async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-one-resolve-"))
    roots.push(root)
    await write(root, {
      "package.json": JSON.stringify({
        name: "scale-200",
        private: true,
        type: "module",
        imports: { "#app/*": "./app/*" },
      }),
      "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react" }));\n`,
      "app/pages/index.tsx": `import "#app/style.css";\n${pageSource(200).replace('"../tree/C0"', '"#app/tree/C0"')}`,
      "app/style.css": `@import "#app/x.css";\nmain { color: red; }\n`,
      "app/x.css": `.imported-through-app { color: blue; }\n`,
    })
    await generateTree(join(root, "app/tree"), 200)
    for (let i = 0; i < 200; i++) {
      const file = join(root, "app/tree", `C${i}.tsx`)
      await writeFile(file, readFileSync(file, "utf8").replaceAll(`from "./C`, `from "#app/tree/C`))
    }
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root })
    const { crossings } = await countCrossings(() => build(hamur))
    const client = new Set(
      crossings.filter((crossing) => crossing.plugin === "hamur-virtual-client").map((crossing) => crossing.build),
    )
    expect(client.size).toBeGreaterThan(0)
    const crossed = crossings.filter(
      (crossing) => crossing.hook === "onResolve" && HAMUR.test(crossing.plugin) && crossing.path.startsWith("#app/"),
    )
    expect(crossed.filter((crossing) => client.has(crossing.build))).toEqual([])
    expect(crossed.some((crossing) => crossing.path === "#app/tree/C0")).toBe(true)
    const css = await Array.fromAsync(new Bun.Glob("**/*.css").scan(join(root, ".output/public")))
    const texts = await Promise.all(css.map((file) => Bun.file(join(root, ".output/public", file)).text()))
    expect(texts.some((text) => text.includes("imported-through-app"))).toBe(true)
  },
  TIMEOUT,
)

test(
  "an island imported as #app/islands/Counter crosses once and is replaced",
  async () => {
    const root = await stage("islands-html", {
      "package.json": JSON.stringify({
        name: "islands-hash",
        private: true,
        type: "module",
        imports: { "#app/*": "./app/*" },
      }),
      "app/pages/hash.ts": `import Counter from "#app/islands/Counter"\nexport default function Hash(): string {\n  return \`<article>\${Counter.render({ start: 3, label: "Hash" })}</article>\`\n}\n`,
    })
    const hamur = await createContext({ rootDir: root })
    const { crossings } = await countCrossings(() => build(hamur))
    const crossed = crossings.filter(
      (crossing) =>
        crossing.hook === "onResolve" && HAMUR.test(crossing.plugin) && crossing.path === "#app/islands/Counter",
    )
    expect(crossed.length).toBe(1)
    const server = await Array.fromAsync(new Bun.Glob("**/*.mjs").scan(join(root, ".output/server")))
    const texts = await Promise.all(server.map((file) => Bun.file(join(root, ".output/server", file)).text()))
    expect(texts.some((text) => /label:\s*"Hash"/.test(text))).toBe(true)
    expect(texts.some((text) => text.includes('"islands/Counter"'))).toBe(true)
  },
  TIMEOUT,
)

/** Runs `fn` with a plugin just before the guard in each build that has one, which records each `onResolve` Bun makes there: what the old guard saw. */
async function recordResolves(
  fn: () => Promise<unknown>,
): Promise<Array<{ target: BuildTarget; calls: Bun.OnResolveArgs[] }>> {
  const builds: Array<{ target: BuildTarget; calls: Bun.OnResolveArgs[] }> = []
  const original = Bun.build.bind(Bun)
  const spy = spyOn(Bun, "build").mockImplementation(((config: Bun.BuildConfig) => {
    const plugins = config.plugins ?? []
    let at = plugins.findIndex((plugin) => plugin.name === GUARD)
    if (at === -1) return original(config)
    // The guard's hooks are registered ahead of its run of plugins, merged with their neighbours'.
    while (at > 0 && BEFORE_GUARD.has(plugins[at - 1]!.name)) at--
    const entry = {
      target: (plugins.some((plugin) => plugin.name === "hamur-virtual-client") ? "client" : "server") as BuildTarget,
      calls: [] as Bun.OnResolveArgs[],
    }
    builds.push(entry)
    const recorder: Bun.BunPlugin = {
      name: "test-recorder",
      setup(build) {
        build.onResolve({ filter: /.*/ }, (args) => {
          entry.calls.push({ ...args })
          return undefined
        })
      },
    }
    return original({ ...config, plugins: [...plugins.slice(0, at), recorder, ...plugins.slice(at)] })
  }) as typeof Bun.build)
  try {
    await fn()
  } finally {
    spy.mockRestore()
  }
  return builds
}

function firstRefusal(run: () => void): string | undefined {
  try {
    run()
    return undefined
  } catch (error) {
    return (error as Error).message
  }
}

for (const fixture of [
  "conformance-react",
  "conformance-vue",
  "conformance-svelte",
  "conformance-solid",
  "conformance-preact",
  "conformance-html",
]) {
  test(
    `the production builds of ${fixture} pass, and the old check() refuses none of the imports the old guard saw`,
    async () => {
      const hamur = await createContext({ rootDir: await stage(fixture) })
      const builds = await recordResolves(() => build(hamur))
      expect(builds.map(({ target }) => target)).toContain("client")
      expect(builds.map(({ target }) => target)).toContain("server")
      for (const { target, calls } of builds) {
        expect(calls.length).toBeGreaterThan(0)
        const old = oracleGuard(hamur, target)
        expect(
          firstRefusal(() => calls.forEach((args) => old(args))),
          `${fixture}, ${target}`,
        ).toBeUndefined()
      }
    },
    TIMEOUT,
  )
}

type Start = string | { id: string; imports: string[] }
interface Module {
  id: string
  namespace: string
  code: string
  loader: Bun.Loader
}
interface Side {
  resolve(args: Bun.OnResolveArgs): Bun.OnResolveResult | undefined
  load?(module: Module): Promise<void>
}

/** The new guard as a build runs it: the import scan on each module, then its `onResolve` hooks for the specifiers their filters match. */
function narrowed(hamur: HamurContext, target: BuildTarget): Side {
  const guard = serverOnlyGuard(hamur, target)
  const hooks: Array<[RegExp, Bun.OnResolveCallback]> = []
  const builder = {
    onResolve: (constraints: Bun.PluginConstraints, callback: Bun.OnResolveCallback) =>
      void hooks.push([constraints.filter, callback]),
    onLoad: () => {},
    config: {},
  }
  void guard.plugin.setup(builder as unknown as Bun.PluginBuilder)
  return {
    resolve(args) {
      for (const [filter, callback] of hooks) {
        if (!filter.test(args.path)) continue
        const result = callback(args) as Bun.OnResolveResult | undefined
        if (result !== undefined) return result
      }
      return undefined
    },
    async load({ id, namespace, code, loader }) {
      if (!guard.importScan.sees(id, namespace, false)) return
      await runChain([guard.importScan], code, {
        id: namespace === "file" ? id : `${namespace}:${id}`,
        path: id,
        namespace,
        loader,
        target,
        dev: false,
        rootDir: hamur.options.rootDir,
        source: code,
      })
    },
  }
}

/**
 * Walks the app's modules from `starts` in the order a build loads them, each file as `hamur:functions` hands it on, and resolves each
 * import through `side`; the first error is the refusal. Bun's server build takes `node:` and `bun:` as built-ins before any plugin.
 */
async function walk(
  hamur: HamurContext,
  target: BuildTarget,
  starts: Start[],
  side: Side,
): Promise<{ refused?: string; code?: string; modules: string[] }> {
  const { rootDir } = hamur.options
  const functions = serverOnlyGuard(hamur, target).functions
  const queue: Module[] = []
  const seen = new Set<string>()
  const add = async (file: string) => {
    if (seen.has(file)) return
    seen.add(file)
    const loader = scriptLoader(file)!
    const source = await Bun.file(file).text()
    const out = functions.sees(file, "file", false)
      ? await runChain([functions], source, {
          id: file,
          path: file,
          namespace: "file",
          loader,
          target,
          dev: false,
          rootDir,
          source,
        })
      : undefined
    queue.push({ id: file, namespace: "file", code: out?.code ?? source, loader: out?.loader ?? loader })
  }
  try {
    for (const start of starts) {
      if (typeof start === "string") await add(join(rootDir, start))
      else
        queue.push({
          id: start.id,
          namespace: VIRTUAL_NAMESPACE,
          code: start.imports.map((file) => `import ${JSON.stringify(file)};`).join("\n"),
          loader: "js",
        })
    }
    for (let index = 0; index < queue.length; index++) {
      const module = queue[index]!
      await side.load?.(module)
      const resolveDir = module.namespace === "file" ? dirname(module.id) : rootDir
      for (const { path, kind } of new Bun.Transpiler({ loader: module.loader as Bun.JavaScriptLoader }).scanImports(
        module.code,
      )) {
        if (target === "server" && /^(?:node|bun):/.test(path)) continue
        const result = side.resolve({
          path,
          importer: module.id,
          resolveDir,
          kind,
          namespace: module.namespace,
        } as Bun.OnResolveArgs)
        if (result?.namespace !== undefined && result.namespace !== "file") continue
        let file = result?.path
        if (file === undefined) {
          try {
            file = fromRealPath([rootDir])(realPath(Bun.resolveSync(path, resolveDir)))
          } catch {
            continue
          }
        }
        if (scriptLoader(file) && !relative(rootDir, file).startsWith("..")) await add(file)
      }
    }
  } catch (error) {
    return {
      refused: withoutCode((error as Error).message),
      code: (error as { code?: string }).code,
      modules: [...seen],
    }
  }
  return { modules: [...seen] }
}

const withoutCode = (message: string) => message.replace(/HAMUR_[EW]\d+ /g, "").replace(/; see \S+/g, "")

const DB = { "server/utils/db.ts": `export const db = "DB";\n` }
const SECRET = { "app/utils/secret.server.ts": `export const secret = "S";\n` }

async function linked(files: Record<string, string>, links: Record<string, string>): Promise<string> {
  const root = await app(files)
  for (const [link, target] of Object.entries(links)) {
    await mkdir(dirname(join(root, link)), { recursive: true })
    await symlink(join(root, target), join(root, link))
  }
  return root
}

const CORPUS: Array<{
  name: string
  target: BuildTarget
  refused: boolean
  root: () => Promise<string>
  starts: (root: string) => Start[]
}> = [
  {
    name: "a .server file",
    target: "client",
    refused: true,
    root: () =>
      app({
        [PAGE]: `import { a } from "../utils/a.ts";\nexport default () => a;\n`,
        "app/utils/a.ts": `import { secret } from "./secret.server.ts";\nexport const a = secret;\n`,
        ...SECRET,
      }),
    starts: () => [PAGE],
  },
  {
    name: "a server/ file from the client",
    target: "client",
    refused: true,
    root: () => app({ [PAGE]: `import { db } from "../../server/utils/db.ts";\nexport default () => db;\n`, ...DB }),
    starts: () => [PAGE],
  },
  {
    name: "a server/ file through a dynamic import",
    target: "client",
    refused: true,
    root: () =>
      app({
        [PAGE]: `export default async () => (await import("../utils/a.ts")).a;\n`,
        "app/utils/a.ts": `import { db } from "../../server/utils/db.ts";\nexport const a = db;\n`,
        ...DB,
      }),
    starts: () => [PAGE],
  },
  {
    name: "a server folder through package.json imports",
    target: "client",
    refused: true,
    root: () =>
      app({
        "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } }),
        [PAGE]: `import { key } from "#app/utils/server/key.ts";\nexport default () => key;\n`,
        "app/utils/server/key.ts": `export const key = "k";\n`,
      }),
    starts: () => [PAGE],
  },
  {
    name: "#server/x",
    target: "client",
    refused: true,
    root: () => app({ [PAGE]: `import { posts } from "#server/posts";\nexport default () => String(posts);\n` }),
    starts: () => [PAGE],
  },
  {
    name: "hamur/server/internal from an app file",
    target: "server",
    refused: true,
    root: () =>
      app({
        [PAGE]: `import * as internal from "hamur/server/internal";\nexport default () => String(Object.keys(internal).length);\n`,
      }),
    starts: () => [PAGE],
  },
  {
    name: "a server component that imports node:fs",
    target: "server",
    refused: true,
    root: () =>
      stage("server-components-html", {
        "app/components/Files.server.ts": `import { readFileSync } from "node:fs";\nexport default function Files(): string {\n  return String(readFileSync);\n}\n`,
      }),
    starts: (root) => [{ id: SERVER_COMPONENTS_MODULE, imports: [join(root, "app/components/Files.server.ts")] }],
  },
  {
    name: "a server component a page imports, in the server build",
    target: "server",
    refused: false,
    root: () => stage("server-components-html"),
    starts: () => [PAGE],
  },
  {
    name: "a server component a page imports, in the client build",
    target: "client",
    refused: false,
    root: () => stage("server-components-html"),
    starts: () => [PAGE],
  },
  {
    name: "an island that imports a server/ file",
    target: "client",
    refused: true,
    root: () =>
      stage("islands-html", {
        "app/islands/Leak.ts": `import { db } from "../../server/utils/db.ts";\nexport default () => db;\n`,
        ...DB,
      }),
    starts: () => ["app/islands/Leak.ts"],
  },
  {
    name: "an island a page imports, in the server build",
    target: "server",
    refused: false,
    root: () => stage("islands-html"),
    starts: () => ["app/pages/single.ts"],
  },
  {
    name: "a .client. file in the server build",
    target: "server",
    refused: false,
    root: () =>
      app({
        [PAGE]: `import { w } from "../utils/w.client.ts";\nexport default () => String(w);\n`,
        "app/utils/w.client.ts": `import { secret } from "./secret.server.ts";\nexport const w = secret;\n`,
        ...SECRET,
      }),
    starts: () => [PAGE],
  },
  {
    name: "a denied pattern",
    target: "client",
    refused: true,
    root: () =>
      app(
        {
          [PAGE]: `import { x } from "../internal/secrets.ts";\nexport default () => x;\n`,
          "app/internal/secrets.ts": `export const x = 1;\n`,
        },
        `{ client: { deny: [/internal\\/secrets/] } }`,
      ),
    starts: () => [PAGE],
  },
  {
    name: "a denied string",
    target: "client",
    refused: true,
    root: () =>
      app(
        { [PAGE]: `import pg from "pg/lib/pool";\nexport default () => String(pg);\n` },
        `{ client: { deny: ["pg"] } }`,
      ),
    starts: () => [PAGE],
  },
  {
    name: "node:fs in client code",
    target: "client",
    refused: true,
    root: () =>
      app({ [PAGE]: `import { readFileSync } from "node:fs";\nexport default () => String(readFileSync);\n` }),
    starts: () => [PAGE],
  },
  {
    name: "node:fs in a package client code imports",
    target: "client",
    refused: true,
    root: () =>
      app({
        [PAGE]: `import { leak } from "leaky";\nexport default () => leak;\n`,
        "node_modules/leaky/package.json": `{ "name": "leaky", "type": "module", "exports": "./index.js" }`,
        "node_modules/leaky/index.js": `export { leak } from "./lib.js";\n`,
        "node_modules/leaky/lib.js": `import { readFileSync } from "node:fs";\nexport const leak = String(readFileSync);\n`,
      }),
    starts: () => [PAGE],
  },
  {
    name: "a client-only marker in the server build",
    target: "server",
    refused: true,
    root: () =>
      app({
        [PAGE]: `import { chart } from "../utils/chart.ts";\nexport default () => chart;\n`,
        "app/utils/chart.ts": `import "client-only";\nexport const chart = "c";\n`,
      }),
    starts: () => [PAGE],
  },
  {
    name: "a missing door",
    target: "client",
    refused: true,
    root: () => app({ [PAGE]: `import { addTodo } from "#server";\nexport default () => String(addTodo);\n` }),
    starts: () => [PAGE],
  },
  {
    name: "a door and the handler it exports",
    target: "client",
    refused: false,
    root: () =>
      app({
        [PAGE]: `import { addTodo } from "#server";\nexport default () => String(addTodo.id);\n`,
        "server/index.ts": `export { addTodo } from "./todo.ts";\n`,
        "server/todo.ts": `import { defineHandler } from "hamur/server";\nexport const addTodo = defineHandler({ handler: (title: string) => title });\n`,
      }),
    starts: () => [PAGE],
  },
  {
    name: "a tsconfig paths entry into server/",
    target: "client",
    refused: true,
    root: () =>
      app({
        [PAGE]: `import { db } from "@srv/utils/db.ts";\nexport default () => db;\n`,
        "tsconfig.json": JSON.stringify({ compilerOptions: { paths: { "@srv/*": ["./server/*"] } } }),
        ...DB,
      }),
    starts: () => [PAGE],
  },
  {
    name: "a symlinked server file",
    target: "client",
    refused: true,
    root: () =>
      linked(
        { [PAGE]: `import { db } from "../utils/link.ts";\nexport default () => db;\n`, ...DB },
        { "app/utils/link.ts": "server/utils/db.ts" },
      ),
    starts: () => [PAGE],
  },
  {
    name: "an allowed import",
    target: "client",
    refused: false,
    root: () =>
      app({
        [PAGE]: `import { ok } from "../utils/ok.ts";\nexport default () => ok;\n`,
        "app/utils/ok.ts": `export const ok = "ok";\n`,
      }),
    starts: () => [PAGE],
  },
]

for (const { name, target, refused, root: make, starts } of CORPUS) {
  test(
    `${name}: the narrowed guard and the old check() give the same refusal text, and the ${target} build fails with it`,
    async () => {
      const root = await make()
      const hamur = await createContext({ rootDir: root })
      const old = await walk(hamur, target, starts(root), { resolve: oracleGuard(hamur, target) })
      const now = await walk(hamur, target, starts(root), narrowed(hamur, target))
      expect(old.refused !== undefined, old.refused).toBe(refused)
      expect(now.refused).toBe(old.refused)
      if (!old.refused) expect(now.modules).toEqual(old.modules)
      const fresh = await createContext({ rootDir: root })
      const built = await (target === "client" ? buildClient(fresh) : buildServer(fresh)).then(
        () => "",
        (error: Error) => withoutCode(error.message),
      )
      if (old.refused) expect(built).toContain(old.refused.split("\n")[0]!)
      else expect(built).toBe("")
    },
    TIMEOUT,
  )
}

test(
  "an island reached by a name that does not end in its file's is refused, since the load cannot replace it",
  async () => {
    const root = await stage("islands-html", {
      "tsconfig.json": JSON.stringify({
        compilerOptions: { paths: { "@widgets/counter-island": ["./app/islands/Counter.ts"] } },
      }),
      "app/pages/aliased.ts": `import { island } from "@hamur/adapter-html";\nimport Counter from "@widgets/counter-island";\nexport const meta = { hydrate: "islands" };\nexport default () => island(Counter, { start: 1, label: "L" });\n`,
    })
    const hamur = await createContext({ rootDir: root })
    const now = await walk(hamur, "server", ["app/pages/aliased.ts"], narrowed(hamur, "server"))
    expect(now.refused).toContain(
      `app/islands/Counter.ts is an island, which the build replaces only where the import's last segment names its file, and "@widgets/counter-island" does not; import it by its path: app/pages/aliased.ts → app/islands/Counter.ts`,
    )
    expect(now.code).toBe("HAMUR_E1368")
  },
  TIMEOUT,
)

const WORKER_PLUGIN = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  build: {
    worker: {
      plugins: [
        {
          name: "worker-source",
          setup(build) {
            build.onLoad({ filter: /workers[\\\\/]w\\.ts$/ }, () => ({ contents: 'import { db } from "../../server/utils/db.ts";\\npostMessage(db);\\n', loader: "ts" }));
          },
        },
      ],
    },
  },
}));`

test(
  "a file build.worker.plugins loads is scanned: its import of a server/ file is refused",
  async () => {
    const made = await createApp(
      {
        [PAGE]: `export default () => String(new Worker(new URL("../workers/w.ts", import.meta.url)));\n`,
        "app/workers/w.ts": `postMessage(1);\n`,
        ...DB,
      },
      WORKER_PLUGIN,
    )
    apps.push(made)
    await linkPackages(made.root)
    const built = await buildClient(await createContext({ rootDir: made.root })).then(
      () => "",
      (error: Error) => error.message,
    )
    expect(built).toContain("server/utils/db.ts is server-only (server/) and cannot be imported from client code")
    expect(built).toContain("app/workers/w.ts")
  },
  TIMEOUT,
)
