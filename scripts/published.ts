import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs"
import { basename, join } from "node:path"
import type { angularPartials } from "./release.ts"
import { packageDirs, readPackageJson } from "./lib/source.ts"

const ROOT = join(import.meta.dir, "..")
const CACHE = join(ROOT, "node_modules/.cache/hamur-published")
const SHIPPED = ["src", "bin", "templates", "migrations", "skills"]
const INPUTS = ["bun.lock", "scripts/release.ts", "scripts/published.ts", "scripts/lib/source.ts"]
const STALE_LOCK_MS = 15 * 60_000
const UNUSED_MS = 3 * 24 * 60 * 60_000
const WITH_TYPES = process.env.HAMUR_PUBLISHED_TYPES !== "0"

type Json = Record<string, any>

interface Laid {
  dir: string
  out: string
  pkg: Json
}

function filesBelow(dir: string): string[] {
  if (!existsSync(dir)) return []
  return (readdirSync(dir, { recursive: true }) as string[])
    .filter((file) => !file.split(/[\\/]/).includes("node_modules") && statSync(join(dir, file)).isFile())
    .sort()
}

/** A hash of everything the declarations and the published manifests are made from. */
export function inputHash(root = ROOT): string {
  const hash = new Bun.CryptoHasher("sha1")
  hash.update(WITH_TYPES ? "types" : "runtime")
  const add = (file: string) => {
    hash.update(file.slice(root.length))
    hash.update(readFileSync(file))
  }
  for (const file of INPUTS) if (existsSync(join(root, file))) add(join(root, file))
  for (const file of filesBelow(join(root, "tsconfig"))) add(join(root, "tsconfig", file))
  for (const dir of packageDirs(root)) {
    if (existsSync(join(dir, "package.json"))) add(join(dir, "package.json"))
    for (const sub of ["src", "bin", "migrations"])
      for (const file of filesBelow(join(dir, sub))) add(join(dir, sub, file))
  }
  return hash.digest("hex").slice(0, 16)
}

/** `pkg.exports` as published: a script entry gets its declaration as `types` and keeps its source as the runtime target. */
function publishedExports(
  exports: Record<string, unknown>,
  out: string,
  isScript: (path: string) => boolean,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(exports).map(([key, value]) => {
      if (typeof value !== "string" || !isScript(value)) return [key, value]
      const types = `./dist/types/${value.slice(2).replace(/\.[jt]sx?$/, ".d.ts")}`
      return [key, existsSync(join(out, types)) ? { types, default: value } : value]
    }),
  )
}

/** The package's own `node_modules`, without the workspace's `hamur` and `@hamur/*`: those resolve to the published siblings. */
function linkDependencies(dir: string, out: string): void {
  const modules = join(dir, "node_modules")
  if (!existsSync(modules)) return
  for (const entry of readdirSync(modules)) {
    if (entry === "hamur" || entry === "@hamur" || entry.startsWith(".")) continue
    const names = entry.startsWith("@") ? readdirSync(join(modules, entry)).map((name) => `${entry}/${name}`) : [entry]
    for (const name of names) {
      mkdirSync(join(out, "node_modules", name, ".."), { recursive: true })
      symlinkSync(realpathSync(join(modules, name)), join(out, "node_modules", name))
    }
  }
}

/**
 * The packages whose sources are copied: those `compiled` holds, and each that peers on a copied one. A linked source is loaded from
 * `packages/`, where its imports find the workspace's siblings, so a linked package would load a second instance of a copied one.
 */
function copiedDirs(packages: readonly Laid[], compiled: ReadonlyMap<string, unknown>): Set<string> {
  const copied = new Set(compiled.keys())
  for (let size = -1; size !== copied.size;) {
    size = copied.size
    const names = new Set(packages.filter(({ dir }) => copied.has(dir)).map(({ pkg }) => pkg.name as string))
    for (const { dir, pkg } of packages)
      if (Object.keys(pkg.peerDependencies ?? {}).some((name) => names.has(name))) copied.add(dir)
  }
  return copied
}

async function build(root: string, target: string): Promise<void> {
  const modules = join(target, "node_modules")
  mkdirSync(join(modules, "@hamur"), { recursive: true })
  const { angularPartials, declarations } = await import("./release.ts")
  const packages: Laid[] = []
  for (const dir of packageDirs(root)) {
    const name = basename(dir)
    const out = name === "hamur" ? join(modules, "hamur") : join(modules, "@hamur", name)
    const pkg = readPackageJson(dir) as Json
    if (pkg?.exports) packages.push({ dir, out, pkg })
    else symlinkSync(dir, out)
  }
  const targets = packages.map(({ dir, out }) => ({ dir, outdir: join(out, "dist") }))
  for (const { outdir } of targets) mkdirSync(outdir, { recursive: true })
  const [angular] = WITH_TYPES
    ? await Promise.all([angularPartials(packages), declarations(root, targets)])
    : [new Map<string, never>()]
  await layPackages(packages, angular)
}

/** Writes each package's sources, a copy or a link, its dependencies and its manifest into its `out`; `angular` holds the partial compiles by package folder. */
export async function layPackages(
  packages: readonly Laid[],
  angular: Awaited<ReturnType<typeof angularPartials>>,
): Promise<void> {
  const { copySources, isScript, qwikLibrary, writeAngularFiles, writeQwikFiles } = await import("./release.ts")
  const copied = copiedDirs(packages, angular)
  for (const { dir, out, pkg } of packages) {
    const compiled = angular.get(dir)
    if (copied.has(dir)) copySources(dir, out, pkg.name === "hamur")
    if (existsSync(join(dir, "admin/main.ts"))) {
      // A test builds the admin after this folder is made.
      rmSync(join(out, "admin-dist"), { recursive: true, force: true })
      symlinkSync(join(dir, "admin-dist"), join(out, "admin-dist"), "dir")
    }
    for (const entry of SHIPPED)
      if (existsSync(join(dir, entry)) && !existsSync(join(out, entry))) symlinkSync(join(dir, entry), join(out, entry))
    if (compiled) {
      writeAngularFiles(compiled, dir, out)
      const qwik = await qwikLibrary(dir, pkg)
      if (qwik) writeQwikFiles(qwik, dir, out)
    }
    linkDependencies(dir, out)
    writeFileSync(
      join(out, "package.json"),
      `${JSON.stringify({ ...pkg, exports: publishedExports(pkg.exports, out, isScript) }, null, 2)}\n`,
    )
  }
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** The `node_modules` of `target`, marked as used now; `undefined` when it is not built. */
export function modulesOf(target: string): string | undefined {
  const modules = join(target, "node_modules")
  if (!existsSync(modules)) return undefined
  const now = new Date()
  utimesSync(target, now, now)
  return modules
}

/** Removes the builds of `cache` that no command asked for in the last three days; a command still running may read a newer one. */
export function pruneUnused(cache: string): void {
  for (const entry of readdirSync(cache)) {
    if (!/^[0-9a-f]{16}$/.test(entry)) continue
    const used = statSync(join(cache, entry), { throwIfNoEntry: false })
    if (used && Date.now() - used.mtimeMs > UNUSED_MS) rmSync(join(cache, entry), { recursive: true, force: true })
  }
}

/** Takes `lock`, or gives `false` while another build holds it; one held too long is removed, for the next try. */
export function takeLock(lock: string): boolean {
  try {
    mkdirSync(lock)
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
  }
  const held = statSync(lock, { throwIfNoEntry: false })
  if (held && Date.now() - held.mtimeMs > STALE_LOCK_MS) rmSync(lock, { recursive: true, force: true })
  return false
}

async function ensure(root: string): Promise<string> {
  const hash = inputHash(root)
  const target = join(CACHE, hash)
  const lock = `${target}.lock`
  mkdirSync(CACHE, { recursive: true })
  for (;;) {
    const modules = modulesOf(target)
    if (modules) return modules
    if (!takeLock(lock)) {
      await sleep(500)
      continue
    }
    const scratch = `${target}.${process.pid}`
    try {
      rmSync(scratch, { recursive: true, force: true })
      await build(root, scratch)
      renameSync(scratch, target)
      pruneUnused(CACHE)
    } finally {
      rmSync(scratch, { recursive: true, force: true })
      rmSync(lock, { recursive: true, force: true })
    }
  }
}

let built: Promise<string> | undefined

/**
 * The `node_modules` folder of every package of `packages/` as it is published: each script export resolves its types to the
 * declarations the release emits and runs its source; an Angular package carries its partial compile and, as its sources are
 * copied, the Qwik library compile of its `component$` files, as a release writes them. With `HAMUR_PUBLISHED_TYPES=0` neither
 * is made, for a run that only executes the packages and never type-checks an app. Built for
 * the current sources, keyed by their hash; a run started by this script reads the one it built from `HAMUR_PUBLISHED_MODULES`, so
 * a test that writes below `packages/` never makes another process build it again.
 */
export function publishedModules(): Promise<string> {
  const pinned = process.env.HAMUR_PUBLISHED_MODULES
  return (built ??= pinned ? Promise.resolve(pinned) : buildApart())
}

/** Builds in a process of its own, so the caller, a test run or the launcher waiting on one, never holds the compilers' memory. */
async function buildApart(): Promise<string> {
  const child = Bun.spawn([process.execPath, import.meta.path], { stdout: "pipe", stderr: "inherit" })
  const [out, code] = await Promise.all([new Response(child.stdout).text(), child.exited])
  if (code !== 0) throw new Error(`bun scripts/published.ts exited with ${code}`)
  return out.trim()
}

if (import.meta.main) {
  const command = process.argv.slice(2)
  if (!command.length) {
    const start = performance.now()
    const modules = await ensure(ROOT)
    console.error(`published packages in ${modules} (${((performance.now() - start) / 1000).toFixed(1)} s)`)
    console.log(modules)
  } else {
    const modules = await publishedModules()
    const child = Bun.spawn(command, {
      stdio: ["inherit", "inherit", "inherit"],
      env: { ...process.env, HAMUR_PUBLISHED_MODULES: modules },
    })
    process.exit(await child.exited)
  }
}
