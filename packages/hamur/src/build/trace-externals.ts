import { existsSync } from "node:fs"
import { copyFile, mkdir, readdir, readFile, realpath, stat, writeFile } from "node:fs/promises"
import { dirname, join, relative, sep } from "node:path"
import { buildLogger } from "../log/index.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

interface PackageJson {
  name?: string
  version?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
  exports?: unknown
  files?: unknown
  main?: unknown
  module?: unknown
  bin?: unknown
}

type Metafile = NonNullable<Bun.BuildOutput["metafile"]>

const BUILTIN = /^(node|bun|cloudflare):/
const SKIPPED_DIRS = new Set(["node_modules", ".git"])

/** `pkg`, `pkg/sub` and `@scope/pkg/sub` name the package `pkg` or `@scope/pkg`. */
export function packageName(specifier: string): string {
  const parts = specifier.split("/")
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!
}

/** The entries of `build.external` that a server output has to carry: a `node:`, `bun:` or `cloudflare:` module or a wildcard is not a package. */
export function externalPackages(external: readonly string[]): string[] {
  return [...new Set(external.filter((entry) => !BUILTIN.test(entry) && !entry.includes("*")).map(packageName))]
}

/** The packages of `node_modules` that own an input of the server build ending in `.node`, which a bundle cannot hold. */
export function nativePackages(metafile: Metafile | undefined): string[] {
  const found = new Set<string>()
  const add = (file: string) => {
    if (!file.endsWith(".node")) return
    const path = file.replaceAll("\\", "/")
    const at = path.lastIndexOf("node_modules/")
    if (at === -1) return
    found.add(packageName(path.slice(at + "node_modules/".length)))
  }
  for (const [file, input] of Object.entries(metafile?.inputs ?? {})) {
    add(file)
    for (const entry of input.imports) add(entry.path)
  }
  return [...found].toSorted()
}

function findPackage(name: string, from: string): string | undefined {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, "node_modules", name)
    if (existsSync(join(candidate, "package.json"))) return candidate
    if (dirname(dir) === dir) return undefined
  }
}

const readManifest = async (dir: string): Promise<PackageJson | undefined> =>
  JSON.parse(await readFile(join(dir, "package.json"), "utf8").catch(() => "null")) ?? undefined

/**
 * A package that is not reachable from `rootDir`, as a dependency of a dependency is not under an isolated install (Bun's `node_modules/.bun`, pnpm),
 * is looked up from the real folder of the nearest package of the app's dependency graph that depends on it.
 */
async function findDependency(name: string, rootDir: string): Promise<string | undefined> {
  const app = await readManifest(rootDir)
  if (!app) return undefined
  const queue = [
    { dir: rootDir, names: Object.keys({ ...app.dependencies, ...app.devDependencies, ...app.optionalDependencies }) },
  ]
  const seen = new Set<string>()
  for (const { dir, names } of queue) {
    if (names.includes(name)) {
      const found = findPackage(name, dir)
      if (found) return found
    }
    for (const dependency of names) {
      const found = findPackage(dependency, dir)
      if (!found) continue
      const real = await realpath(found)
      if (seen.has(real)) continue
      seen.add(real)
      const manifest = await readManifest(real)
      if (manifest)
        queue.push({
          dir: real,
          names: Object.keys({
            ...manifest.dependencies,
            ...manifest.optionalDependencies,
            ...manifest.peerDependencies,
          }),
        })
    }
  }
  return undefined
}

function exportTargets(value: unknown, into: string[]): void {
  if (typeof value === "string") into.push(value)
  else if (Array.isArray(value)) for (const item of value) exportTargets(item, into)
  else if (value && typeof value === "object") for (const item of Object.values(value)) exportTargets(item, into)
}

const clean = (path: string) => path.replace(/^\.\//, "").replace(/\/+$/, "")

/**
 * The globs of what `files` names with the targets of `exports`, `main`, `module` and `bin`, or `undefined` without `files`: then the whole directory is copied,
 * since a module reaches files by relative `require` that no entry names.
 */
function keepGlobs(manifest: PackageJson): string[] | undefined {
  if (!Array.isArray(manifest.files)) return undefined
  const files = manifest.files.filter((entry): entry is string => typeof entry === "string" && !entry.startsWith("!"))
  const globs = ["package.json", "*.node", "**/*.node"]
  for (const entry of files) globs.push(clean(entry), `${clean(entry)}/**`)
  const targets: string[] = []
  exportTargets(manifest.exports, targets)
  for (const key of [manifest.main, manifest.module]) if (typeof key === "string") targets.push(key)
  if (typeof manifest.bin === "string") targets.push(manifest.bin)
  else exportTargets(manifest.bin, targets)
  for (const target of targets) {
    const path = clean(target)
    if (!path || path.startsWith("..")) continue
    globs.push(path, `${path}.*`, `${path}/**`)
    const [top, ...rest] = path.split("/")
    if (rest.length && !top!.includes("*")) globs.push(`${top}/**`)
    // a target at the root imports its siblings there, which `exports` does not name
    else if (!rest.length) globs.push("*.{js,mjs,cjs,json}")
  }
  return globs
}

async function* walk(root: string, real: string, dir = ""): AsyncGenerator<string> {
  for (const entry of await readdir(join(root, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) yield* walk(root, real, rel)
    } else if (entry.isFile()) {
      yield rel
    } else if (entry.isSymbolicLink()) {
      // a link out of the package would copy whatever it points at, a monorepo included
      const target = await realpath(join(root, rel)).catch(() => undefined)
      if (target?.startsWith(real + sep) && (await stat(target)).isFile()) yield rel
    }
  }
}

async function copyFiles(from: string, to: string, files: Iterable<string>): Promise<void> {
  for (const file of files) {
    await mkdir(dirname(join(to, file)), { recursive: true })
    await copyFile(join(from, file), join(to, file))
  }
}

async function copyPackage(real: string, manifest: PackageJson, to: string): Promise<void> {
  const globs = keepGlobs(manifest)?.map((glob) => new Bun.Glob(glob))
  const files: string[] = []
  for await (const file of walk(real, real)) if (!globs || globs.some((glob) => glob.match(file))) files.push(file)
  await copyFiles(real, to, files)
}

interface Tracer {
  out: string
  claimed: Map<string, string>
}

interface Copied {
  dir: string
  dest: string
  manifest: PackageJson
}

/** Copies one package; `copied` is set when its dependencies are still to be placed. */
async function place(
  tracer: Tracer,
  name: string,
  from: string,
  parent: string | undefined,
  optional: boolean,
): Promise<{ version: string; copied?: Copied } | undefined> {
  const found = findPackage(name, from) ?? (parent === undefined ? await findDependency(name, from) : undefined)
  if (!found) {
    if (!optional) buildLogger("hamur").warn(diagnostic("HAMUR_W1225", diagnostic("HAMUR_W1225", { name, from })))
    return undefined
  }
  const real = await realpath(found)
  const manifest = JSON.parse(await readFile(join(real, "package.json"), "utf8")) as PackageJson
  const version = manifest.version ?? "*"
  let dest = join(tracer.out, name)
  if (tracer.claimed.has(dest) && tracer.claimed.get(dest) !== real && parent !== undefined)
    dest = join(parent, "node_modules", name)
  const taken = tracer.claimed.get(dest)
  if (taken === real) return { version }
  if (taken !== undefined) {
    buildLogger("hamur").warn(
      diagnostic("HAMUR_W1226", diagnostic("HAMUR_W1226", { name, copy: relative(tracer.out, dest) })),
    )
    return { version }
  }
  tracer.claimed.set(dest, real)
  await copyPackage(real, manifest, dest)
  return { version, copied: { dir: real, dest, manifest } }
}

async function placeDependencies(tracer: Tracer, { dir, dest, manifest }: Copied): Promise<void> {
  const groups = [
    [manifest.dependencies, () => false],
    [manifest.optionalDependencies, () => true],
    [manifest.peerDependencies, (name: string) => manifest.peerDependenciesMeta?.[name]?.optional === true],
  ] as const
  for (const [group, isOptional] of groups) {
    for (const name of Object.keys(group ?? {})) {
      const placed = await place(tracer, name, dir, dest, isOptional(name))
      if (placed?.copied) await placeDependencies(tracer, placed.copied)
    }
  }
}

/**
 * Copies each package of `names` with its `dependencies`, `optionalDependencies` and `peerDependencies` into `<serverDir>/node_modules`, the files of `build.traceInclude`
 * (paths kept relative to `rootDir`) into `serverDir`, and writes `<serverDir>/package.json` listing the top-level packages.
 */
export async function traceExternals(
  rootDir: string,
  serverDir: string,
  names: readonly string[],
  traceInclude: readonly string[],
): Promise<void> {
  const tracer: Tracer = { out: join(serverDir, "node_modules"), claimed: new Map() }
  const dependencies: Record<string, string> = {}
  const copied: Copied[] = []
  // every named package takes its place at the top before a dependency of another one can
  for (const name of names) {
    const placed = await place(tracer, name, rootDir, undefined, false)
    if (!placed) continue
    dependencies[name] = placed.version
    if (placed.copied) copied.push(placed.copied)
  }
  for (const item of copied) await placeDependencies(tracer, item)
  for (const pattern of traceInclude) {
    const files: string[] = []
    for await (const file of new Bun.Glob(pattern).scan({
      cwd: rootDir,
      dot: true,
      onlyFiles: true,
      followSymlinks: true,
    }))
      files.push(file)
    await copyFiles(rootDir, serverDir, files)
  }
  if (Object.keys(dependencies).length) {
    await writeFile(join(serverDir, "package.json"), `${JSON.stringify({ type: "module", dependencies }, null, 2)}\n`)
  }
}
