import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { availableParallelism, tmpdir } from "node:os"
import { basename, dirname, join, resolve, sep } from "node:path"
import { tokenize, type Token } from "../packages/hamur/src/scan/tokens.ts"
import { changedPackages, changelog, commitsBetween, prependSection, previousTag, type Commit } from "./changelog.ts"
import { isFrameworkPackage } from "../packages/hamur/src/shared/packages.ts"
import { MIN_BUN } from "../packages/hamur/src/shared/runtimes.ts"
import { registryURL, type Registry } from "../packages/hamur/src/cli/upgrade.ts"
import { SOURCE_CONDITION } from "../packages/hamur/src/build/source-condition.ts"
import { scriptBlocks } from "../packages/hamur/src/build/source-scan.ts"
import { readPackageJson, relativePath, releasedDirs } from "./lib/source.ts"
import { tierOf, type StabilityManifest, type Tier } from "./lib/stability.ts"
import { apiChanges, describeChanges, labelOf, type ApiChange } from "./api-changes.ts"
import { readRows } from "./check-diagnostics.ts"
import { buildAdmin } from "./build-admin.ts"

export interface ReleaseOptions {
  root: string
  version: string
  dryRun?: boolean
  skipGit?: boolean
  skipChecks?: boolean
  only?: string[]
  /** A built docs site's `public` folder; without it the release builds `apps/web` and reads `apps/web/.output/public`. */
  docs?: string
  /** The full SHA of the commit whose preview packages are built. */
  preview?: string
  /** A rehearsal: the tag before it and the commits since, one of which must be marked breaking for every package that lost an export. */
  rehearsed?: { tag: string; commits: Commit[] }
}

type Json = Record<string, any>

const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const ROOT_TOKEN = "__HAMUR_ROOT__"
const RUNTIME_KEYS = /^\.\/(?:app|runtime(?:\/.*)?)$/
const SCANNED = /\.(?:[cm]?[jt]sx?|vue|svelte)$/
const ABBREVIATED = "application/vnd.npm.install-v1+json"

function fail(message: string): never {
  throw new Error(message)
}

/** A build step that has not finished in this long is stuck: the whole release test has 300 s, so a step fails on its own first, naming itself. */
export const STEP_LIMIT_MS = 90_000

export async function run(
  cmd: string[],
  cwd: string,
  quiet = false,
  limit?: { step: string; ms: number },
): Promise<string> {
  const proc = Bun.spawn(cmd, {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    ...(limit ? { timeout: limit.ms, killSignal: "SIGKILL" as const } : {}),
  })
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (limit && proc.signalCode === "SIGKILL")
    fail(`${limit.step} did not finish in ${limit.ms / 1000} s and was killed: ${cmd.join(" ")}\n${out}${err}`)
  if (code !== 0) fail(`${cmd.join(" ")} exited with ${code}\n${out}${err}`)
  if (!quiet) process.stdout.write(out)
  return out + err
}

export async function within<T>(work: Promise<T>, step: string, ms = STEP_LIMIT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const stuck = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${step} did not finish in ${ms / 1000} s`)), ms)
  })
  try {
    return await Promise.race([work, stuck])
  } finally {
    clearTimeout(timer)
  }
}

async function checkGit(root: string): Promise<void> {
  const status = (await run(["git", "status", "--porcelain"], root, true)).trim()
  if (status) fail(`The working tree is not clean:\n${status}`)
  const head = (await run(["git", "rev-parse", "HEAD"], root, true)).trim()
  const main = (await run(["git", "rev-parse", "refs/heads/main"], root, true)).trim()
  if (head !== main) fail(`HEAD (${head.slice(0, 9)}) is not the tip of main (${main.slice(0, 9)})`)
}

function writeJson(file: string, value: unknown): void {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
}

/** Writes `value` unless the file already holds that text; whether it wrote. */
function writeJsonIfChanged(file: string, value: unknown): boolean {
  const text = `${JSON.stringify(value, null, 2)}\n`
  if (existsSync(file) && readFileSync(file, "utf8") === text) return false
  writeFileSync(file, text)
  return true
}

const REPOSITORY_URL = "git+https://github.com/productdevbook/hamur.git"

/** What npm checks a provenance statement against: the repository and the folder the package is built from. */
const repositoryOf = (root: string, dir: string) => ({
  type: "git",
  url: REPOSITORY_URL,
  directory: relativePath(root, dir),
})

/** A package without `exports` ships folders of files (`@hamur/starters`): the app manifests at `<name>/<library>/package.json`. */
function appManifests(dir: string): string[] {
  if ((readPackageJson(dir) as Json).exports) return []
  const manifests: string[] = []
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    if (!name.isDirectory() || name.name === "node_modules") continue
    for (const library of readdirSync(join(dir, name.name), { withFileTypes: true })) {
      const file = join(dir, name.name, library.name, "package.json")
      if (library.isDirectory() && existsSync(file)) manifests.push(file)
    }
  }
  return manifests.sort()
}

const PLUGIN_MANIFEST = "plugins/hamur/.claude-plugin/plugin.json"
const LOCKFILE = "bun.lock"
const EXAMPLE_FOLDERS = ["examples", "apps/web/samples"]

/** The `package.json` of every example and sample app, which depend on the released packages from npm. */
function exampleManifests(root: string): string[] {
  return EXAMPLE_FOLDERS.flatMap((folder) => {
    const base = join(root, folder)
    if (!existsSync(base)) return []
    return readdirSync(base, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(join(base, entry.name, "package.json")))
      .map((entry) => join(base, entry.name, "package.json"))
      .sort()
  })
}

/** The files a release may rewrite: each package's manifest, the app manifests a starter ships, the plugin's, the examples' and the lockfile. */
const releasedManifests = (root: string, dirs: string[]): string[] => [
  ...dirs.flatMap((dir) => [join(dir, "package.json"), ...appManifests(dir)]),
  ...(existsSync(join(root, PLUGIN_MANIFEST)) ? [join(root, PLUGIN_MANIFEST)] : []),
  ...exampleManifests(root),
  ...(existsSync(join(root, LOCKFILE)) ? [join(root, LOCKFILE)] : []),
]

const PREVIEW_URL = "https://pkg.pr.new/productdevbook/hamur"

/** `create-hamur` runs `hamur init` of its own version, and `hamur init` downloads `@hamur/starters` at the core's: both from npm by version, where a preview is not. */
const NOT_PREVIEWED = new Set(["create-hamur", "@hamur/starters"])

export function previewOptions(root: string, sha: string): ReleaseOptions {
  if (!/^[0-9a-f]{40}$/.test(sha)) fail(`--preview needs a full commit SHA (got "${sha}")`)
  return { root, version: `0.0.0-preview-${sha.slice(0, 7)}`, preview: sha, skipGit: true, skipChecks: true }
}

const nameOf = (dir: string): string => (readPackageJson(dir) as Json).name

/** The names of the packages a release publishes that an app may depend on. */
const firstPartyNames = (root: string): string[] =>
  releasedDirs(root)
    .map(nameOf)
    .filter(isFrameworkPackage)
    .sort((a, b) => (a === "hamur" ? -1 : b === "hamur" ? 1 : a.localeCompare(b)))

/**
 * Writes `version` into the manifests of `dirs`, and the exact `version` of every first-party package into `hamur.templateVersions`
 * and the starters' app manifests (a preview: the preview URL). The files it wrote.
 */
function setVersions({ root, preview }: ReleaseOptions, dirs: string[], version: string): string[] {
  const rangeOf = (name: string) => (preview ? `${PREVIEW_URL}/${name}@${preview}` : version)
  const firstParty = firstPartyNames(root)
  const known = new Set(firstParty)
  const written: string[] = []
  let core = false
  for (const dir of dirs) {
    const file = join(dir, "package.json")
    const pkg = readPackageJson(dir) as Json
    if (pkg.name === "hamur") core = true
    pkg.version = version
    const current = pkg.hamur?.templateVersions as Record<string, string> | undefined
    if (current) {
      const others = Object.entries(current).filter(([name]) => !isFrameworkPackage(name))
      pkg.hamur.templateVersions = Object.fromEntries([...firstParty.map((name) => [name, rangeOf(name)]), ...others])
    }
    if (writeJsonIfChanged(file, pkg)) written.push(file)
    for (const manifest of appManifests(dir)) {
      const app = JSON.parse(readFileSync(manifest, "utf8")) as Json
      for (const section of ["dependencies", "devDependencies"]) {
        const ranges = app[section] as Record<string, string> | undefined
        for (const name of Object.keys(ranges ?? {})) if (known.has(name)) ranges![name] = rangeOf(name)
      }
      if (writeJsonIfChanged(manifest, app)) written.push(manifest)
    }
  }
  const plugin = join(root, PLUGIN_MANIFEST)
  if (core && existsSync(plugin)) {
    const value = { ...(JSON.parse(readFileSync(plugin, "utf8")) as Json), version }
    if (writeJsonIfChanged(plugin, value)) written.push(plugin)
  }
  return written
}

const DEPENDENCY_SECTIONS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]

/**
 * Writes the exact `version` for each range an example or sample app holds on a first-party package from npm, and the same lines and
 * the workspace versions in `bun.lock`, so that `bun install --frozen-lockfile` still resolves them from the workspace. The files it wrote.
 */
export function moveExamples(root: string, version: string): string[] {
  const firstParty = new Set(firstPartyNames(root))
  const workspaces = new Set(releasedDirs(root).map(nameOf))
  const moved = (name: string, range: string): string | undefined =>
    firstParty.has(name) && !range.startsWith("workspace:") ? version : undefined
  const written: string[] = []
  for (const file of exampleManifests(root)) {
    const app = JSON.parse(readFileSync(file, "utf8")) as Json
    for (const section of DEPENDENCY_SECTIONS) {
      const ranges = app[section] as Record<string, string> | undefined
      for (const [name, range] of Object.entries(ranges ?? {})) ranges![name] = moved(name, range) ?? range
    }
    if (writeJsonIfChanged(file, app)) written.push(file)
  }
  const lock = join(root, LOCKFILE)
  if (!existsSync(lock)) return written
  let workspace = ""
  let name = ""
  const lines = readFileSync(lock, "utf8").split("\n")
  let inWorkspaces = false
  const text = lines
    .map((line) => {
      if (line === '  "workspaces": {') inWorkspaces = true
      else if (inWorkspaces && line === "  },") inWorkspaces = false
      if (!inWorkspaces) return line
      const entry = /^ {4}"([^"]+)": \{$/.exec(line)
      if (entry) {
        workspace = entry[1]!
        name = ""
        return line
      }
      const own = /^ {6}"name": "([^"]+)",$/.exec(line)
      if (own) name = own[1]!
      if (workspace.startsWith("packages/")) {
        const current = /^( {6}"version": )"[^"]+"(,?)$/.exec(line)
        return current && workspaces.has(name) ? `${current[1]}"${version}"${current[2]}` : line
      }
      const range = workspace.startsWith("examples/") && /^( {8}"([^"]+)": )"([^"]+)"(,?)$/.exec(line)
      const next = range && moved(range[2]!, range[3]!)
      return next ? `${range[1]}"${next}"${range[4]}` : line
    })
    .join("\n")
  if (text !== readFileSync(lock, "utf8")) {
    writeFileSync(lock, text)
    written.push(lock)
  }
  return written
}

/** A package of folders: every folder but `node_modules` and `dist`, as the source holds it. */
function publishFolders(dir: string, publishDir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name !== "node_modules" && entry.name !== "dist")
      cpSync(join(dir, entry.name), join(publishDir, entry.name), { recursive: true })
  }
}

/** The manifest of a package of folders, which exports only `package.json`. */
function foldersManifest(pkg: Json, repository: Json): Json {
  return {
    name: pkg.name,
    version: pkg.version,
    type: "module",
    engines: { bun: `>=${MIN_BUN}` },
    license: pkg.license,
    repository,
    ...(pkg.bin ? { bin: pkg.bin } : {}),
    exports: { "./package.json": "./package.json" },
    files: pkg.files,
    dependencies: {},
  }
}

interface Entry {
  key: string
  source: string
  /** Built into `dist` but not listed in the published `exports`. */
  internal?: boolean
}

/** The core's `src/runtime/*.ts` files that generated code imports by path: built for the browser, not public. */
function runtimeInputs(dir: string, pkg: Json): Entry[] {
  const base = join(dir, "src/runtime")
  if (pkg.name !== "hamur" || !existsSync(base)) return []
  return readdirSync(base)
    .filter((file) => file.endsWith(".ts") && !/\.(?:test|spec)\.ts$/.test(file) && !file.endsWith(".d.ts"))
    .sort()
    .map((file) => ({
      key: `./runtime/${file.slice(0, -3)}`,
      source: join(base, file),
      internal: true,
    }))
}

function exportEntries(dir: string, pkg: Json): Entry[] {
  const exportsMap = pkg.exports as Record<string, string>
  const entries = Object.entries(exportsMap).map(([key, value]): Entry => ({ key, source: resolve(dir, value) }))
  return [...entries, ...runtimeInputs(dir, pkg)]
}

export const isScript = (file: string) => /\.[jt]sx?$/.test(file) && !file.endsWith(".svelte.ts")

function targetOf(pkg: Json, key: string): "bun" | "browser" {
  if (RUNTIME_KEYS.test(key)) return "browser"
  if (key === "." && pkg.name !== "hamur") return "browser"
  return "bun"
}

/**
 * `source` with each `import.meta.dir` and `import.meta.url` expression pointed back at `rel`, the file's path in the package, so it
 * still names the source location once bundled into `dist`; the same words inside a string or template text are code the build
 * generates for the app, where they must keep naming the app's own module.
 */
export function rebaseImportMeta(source: string, rel: string): string {
  const tokens = tokenize(source)
  let out = ""
  let from = 0
  for (let k = 0; k + 4 < tokens.length; k++) {
    const [a, dot, meta, dot2, prop] = tokens.slice(k, k + 5) as [Token, Token, Token, Token, Token]
    const shape = [a, dot, meta, dot2, prop].map((token) => `${token.type}:${token.value}`).join(" ")
    if (
      shape !== "name:import punct:. name:meta punct:. name:dir" &&
      shape !== "name:import punct:. name:meta punct:. name:url"
    )
      continue
    const replacement =
      prop.value === "dir"
        ? `(import.meta.dir + "/${ROOT_TOKEN}/${dirname(rel)}")`
        : `new URL("${ROOT_TOKEN}/${rel}", import.meta.url).href`
    out += source.slice(from, a.start) + replacement
    from = prop.start + prop.value.length
    k += 4
  }
  return out + source.slice(from)
}

function plugin(pkgDir: string): Bun.BunPlugin {
  return {
    name: "hamur-release",
    setup(build) {
      build.onResolve({ filter: /\.(?:vue|svelte)$|\.svelte\.ts$/ }, ({ path, importer }) => {
        if (!path.startsWith(".")) return undefined
        return {
          path: `${ROOT_TOKEN}/src/${relativePath(join(pkgDir, "src"), resolve(dirname(importer), path))}`,
          external: true,
        }
      })
      build.onLoad({ filter: /\.[cm]?[jt]sx?$/ }, async ({ path }) => {
        const rel = relativePath(pkgDir, path)
        if (/^\.\.\/|(?:^|\/)node_modules\/|^[a-z]:/i.test(rel)) return undefined
        const text = await Bun.file(path).text()
        if (!/import\.meta\.(?:dir|url)\b/.test(text)) return undefined
        const contents = rebaseImportMeta(text, rel)
        return {
          contents,
          loader: path.endsWith("x") ? (path.endsWith("tsx") ? "tsx" : "jsx") : path.endsWith("ts") ? "ts" : "js",
        }
      })
    },
  }
}

type AngularFiles = Map<string, { code: string; types?: string }>

/**
 * An Angular package's components are published partial-compiled (`ɵɵngDeclare*`), the format the app's linker step
 * links; the adapter's own `compilePartial` runs `NgtscProgram` in `compilationMode: "partial"`. A module with an `./angular`
 * export is compiled by the adapter's program, with the Angular the adapter installs.
 */
export async function angularPartial(pkgDir: string, pkg: Json): Promise<AngularFiles | undefined> {
  return (await angularPartials([{ dir: pkgDir, pkg }])).get(pkgDir)
}

/** `angularPartial` of several packages in one program, by package folder: a program of its own reads all of Angular's types again. */
export async function angularPartials(
  packages: readonly { dir: string; pkg: Json }[],
): Promise<Map<string, AngularFiles>> {
  const dirs = packages
    .filter(({ pkg }) => pkg.peerDependencies?.["@angular/compiler-cli"] || pkg.exports?.["./angular"])
    .map(({ dir }) => dir)
  if (!dirs.length) return new Map()
  const adapter = join(dirname(dirs[0]!), "adapter-angular")
  const { compilePartial } = (await import(join(adapter, "src/compile.ts"))) as {
    compilePartial(packageDirs: readonly string[], from: string): Promise<AngularFiles>
  }
  const names = dirs.map((dir) => basename(dir)).join(", ")
  const compiled = [...(await within(compilePartial(dirs, adapter), `the partial compile of ${names}`))]
  return new Map(
    dirs.map((dir) => {
      const prefix = `${realpathSync(dir)}${sep}`
      return [dir, new Map(compiled.filter(([file]) => file.startsWith(prefix)))]
    }),
  )
}

/** An app's build reads `src/` and Angular's compiler reads the declarations: both get what the partial compile wrote. */
export function writeAngularFiles(compiled: AngularFiles, pkgDir: string, publishDir: string): void {
  for (const [file, { code, types }] of compiled) {
    const rel = relativePath(realpathSync(pkgDir), file)
    if (!types) fail(`The partial compile of ${basename(pkgDir)} wrote no declarations for ${rel}`)
    writeFileSync(join(publishDir, rel), code)
    writeFileSync(join(publishDir, "dist/types", rel.replace(/\.ts$/, ".d.ts")), types)
  }
}

function angularPlugin(compiled: AngularFiles): Bun.BunPlugin {
  return {
    name: "hamur-release-angular",
    setup(build) {
      build.onLoad({ filter: /\.ts$/ }, ({ path }) => {
        let real = path
        try {
          real = realpathSync(path)
        } catch {}
        const code = compiled.get(real)?.code
        return code === undefined ? undefined : { contents: code, loader: "js" }
      })
    },
  }
}

type QwikFiles = Map<string, string>

/**
 * A package that peers on `@qwik.dev/core` publishes its `component$` files in the form Qwik libraries publish, compiled by the
 * Qwik adapter in `lib` mode to `dist/<name>.qwik.mjs`, which an app's optimizer step splits again.
 */
export async function qwikLibrary(pkgDir: string, pkg: Json): Promise<QwikFiles | undefined> {
  if (!pkg.peerDependencies?.["@qwik.dev/core"]) return undefined
  const adapter = pkg.name === "@hamur/adapter-qwik" ? pkgDir : join(dirname(pkgDir), "adapter-qwik")
  const { compileLibrary } = (await import(join(adapter, "src/library.ts"))) as {
    compileLibrary(packageDir: string, from?: string): Promise<QwikFiles>
  }
  return within(compileLibrary(pkgDir, adapter), `the Qwik library compile of ${pkg.name}`)
}

const RELATIVE_SPECIFIER = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.{1,2}\/[^"']+)\2/g

const relativeSpecifier = (from: string, to: string): string => {
  const path = relativePath(from, to)
  return path.startsWith(".") ? path : `./${path}`
}

/** Each compiled file goes to `dist/`, its relative imports pointed back at `src/`; the published source re-exports it. */
export function writeQwikFiles(compiled: QwikFiles, pkgDir: string, publishDir: string): void {
  const src = realpathSync(join(pkgDir, "src"))
  for (const [file, code] of compiled) {
    const rel = relativePath(src, realpathSync(file))
    const out = join(publishDir, "dist", rel.replace(/\.[jt]sx$/, ".qwik.mjs"))
    const source = join(publishDir, "src", rel)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(
      out,
      code.replace(
        RELATIVE_SPECIFIER,
        (_, lead: string, quote: string, specifier: string) =>
          `${lead}${quote}${relativeSpecifier(dirname(out), join(dirname(source), specifier))}${quote}`,
      ),
    )
    const target = JSON.stringify(relativeSpecifier(dirname(source), out))
    const hasDefault = /^export\s+default\b|\bas\s+default\b/m.test(code)
    writeFileSync(source, `export * from ${target};\n${hasDefault ? `export { default } from ${target};\n` : ""}`)
  }
}

async function bundle(
  pkgDir: string,
  entries: Entry[],
  pkg: Json,
  outdir: string,
  angular: AngularFiles | undefined,
): Promise<Map<string, string>> {
  const groups = new Map<"bun" | "browser", Entry[]>()
  for (const entry of entries) {
    if (!isScript(entry.source)) continue
    const target = targetOf(pkg, entry.key)
    groups.set(target, [...(groups.get(target) ?? []), entry])
  }
  const outputs: string[] = []
  for (const [target, group] of groups) {
    const result = await within(
      Bun.build({
        entrypoints: [...new Set(group.map((entry) => entry.source))],
        outdir,
        root: pkgDir,
        target,
        format: "esm",
        splitting: true,
        packages: "external",
        // Bun.build would bake the releasing process's NODE_ENV in.
        define: { "process.env.NODE_ENV": "process.env.NODE_ENV" },
        naming: {
          entry: "[dir]/[name].[ext]",
          chunk: `chunks/${target}-[name]-[hash].[ext]`,
          asset: "assets/[name]-[hash].[ext]",
        },
        plugins: [...(angular ? [angularPlugin(angular)] : []), plugin(pkgDir)],
      }),
      `Bun.build of ${pkg.name} (${target})`,
    )
    if (!result.success) fail(`Bun.build failed for ${pkg.name} (${target}):\n${result.logs.map(String).join("\n")}`)
    outputs.push(...result.outputs.map((output) => output.path))
  }
  for (const file of outputs) {
    if (!file.endsWith(".js")) continue
    const text = readFileSync(file, "utf8")
    if (!text.includes(ROOT_TOKEN)) continue
    const up = relativePath(dirname(file), pkgDir)
    writeFileSync(file, text.replaceAll(ROOT_TOKEN, up))
  }
  const names = new Map<string, string>()
  for (const entry of entries) {
    if (isScript(entry.source)) names.set(entry.key, relativePath(pkgDir, entry.source).replace(/\.[jt]sx?$/, ".js"))
  }
  return names
}

interface DeclarationPass {
  base: string
  include: string[]
  exclude?: string[]
}

function ambientFiles(dir: string): string[] {
  return existsSync(dir)
    ? readdirSync(dir)
        .filter((file) => file.endsWith(".d.ts"))
        .map((file) => join(dir, file))
    : []
}

/** An adapter package builds against its library's tsconfig; every other package (a module from new-module.ts) is in tsconfig/core.json, its adapter entries in each library's. */
export function declarationPasses(root: string, pkgDir: string, isCore: boolean): DeclarationPass[] {
  const src = join(pkgDir, "src")
  if (isCore) return [{ base: "tsconfig/core.json", include: [src, join(pkgDir, "bin")] }]
  const adapter = /^adapter-(.+)$/.exec(basename(pkgDir))
  if (adapter) return [{ base: `tsconfig/${adapter[1]}.json`, include: [src] }]
  const core = join(root, "packages/hamur/src/index.ts")
  const adaptersDir = join(src, "adapters")
  const libraries = existsSync(adaptersDir)
    ? readdirSync(adaptersDir)
        .filter((file) => /^[a-z]+\.tsx?$/.test(file))
        .map((file) => file.replace(/\.tsx?$/, ""))
        .filter((library) => existsSync(join(root, `tsconfig/${library}.json`)))
    : []
  if (!libraries.length) return [{ base: "tsconfig/core.json", include: [src, core] }]
  return [
    { base: "tsconfig/core.json", include: [src, core], exclude: [adaptersDir] },
    ...libraries.map((library) => ({
      base: `tsconfig/${library}.json`,
      include: [
        join(adaptersDir, existsSync(join(adaptersDir, `${library}.tsx`)) ? `${library}.tsx` : `${library}.ts`),
        core,
        ...ambientFiles(src),
        ...ambientFiles(join(dirname(pkgDir), `adapter-${library}`, "src")),
      ],
    })),
  ]
}

export interface DeclarationTarget {
  dir: string
  /** Gets `types/`. */
  outdir: string
}

/**
 * Emits the declarations of every target. A tsconfig is compiled once for all the targets that build against it: a pass per
 * package would read the core again each time. With several targets an inferred type can be named through another entry of
 * `hamur` that exports it too, so a release gives one target at a time. The core is compiled apart: next to the others its own
 * types would be named through the packages that re-export them.
 */
export async function declarations(root: string, targets: DeclarationTarget[]): Promise<void> {
  const scratch = mkdtempSync(join(tmpdir(), "hamur-dts-"))
  const packages = join(root, "packages")
  const passes = targets.map(({ dir }) => {
    const isCore = basename(dir) === "hamur"
    return declarationPasses(root, dir, isCore).map((pass) => ({
      ...pass,
      program: isCore ? "hamur" : basename(pass.base, ".json"),
    }))
  })
  const programs = [...new Set(passes.flat().map((pass) => pass.program))]
  try {
    let next = 0
    const worker = async () => {
      while (next < programs.length) {
        const program = programs[next++]!
        const own = passes.flat().filter((pass) => pass.program === program)
        const { base } = own[0]!
        const config = join(root, `tsconfig.release-${basename(scratch)}-${program}.json`)
        try {
          writeJson(config, {
            extends: `./${base}`,
            compilerOptions: {
              noEmit: false,
              declaration: true,
              emitDeclarationOnly: true,
              // `bun run check` type-checks first.
              noCheck: true,
              composite: false,
              incremental: false,
              tsBuildInfoFile: null,
              outDir: join(scratch, program),
              rootDir: packages,
            },
            include: [...new Set(own.flatMap((pass) => pass.include))],
            exclude: [
              ...own.flatMap((pass) => pass.exclude ?? []),
              "**/*.test.ts",
              "**/*.test.tsx",
              ...targets.filter(({ dir }) => basename(dir) !== "hamur").map(({ dir }) => join(dir, "src/test")),
              "**/node_modules",
            ],
          })
          await run([join(root, "node_modules/.bin/tsc"), "-p", config], root, true, {
            step: `declarations of ${targets.map(({ dir }) => basename(dir)).join(", ")} (${base})`,
            ms: STEP_LIMIT_MS,
          })
        } finally {
          rmSync(config, { force: true })
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker))
    for (const [index, { dir, outdir }] of targets.entries()) {
      const emitted = passes[index]!.map(({ program }) => join(scratch, program, basename(dir))).filter((from) =>
        existsSync(join(from, "src")),
      )
      if (!emitted.length) fail(`tsc emitted no declarations for ${basename(dir)}`)
      for (const from of emitted) cpSync(from, join(outdir, "types"), { recursive: true })
      dropTextDeclarations(outdir)
      copyComponents(dir, outdir)
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

const TEXT_REFERENCE = /from\s*"(\.[^"]*\/HAMUR_[EW]\d{4})(?:\.ts)?"/g
const TEXT_DECLARATION = /^HAMUR_[EW]\d{4}\.d\.ts$/

/** No entry of `hamur` exports the text module of a code, so its declaration is published only where another one names it. */
function dropTextDeclarations(outdir: string): void {
  const types = join(outdir, "types")
  const base = join(types, "src/shared/diagnostics")
  if (!existsSync(base)) return
  const named = new Set<string>()
  for (const name of readdirSync(types, { recursive: true }) as string[]) {
    if (!name.endsWith(".d.ts")) continue
    const file = join(types, name)
    for (const match of readFileSync(file, "utf8").matchAll(TEXT_REFERENCE))
      named.add(resolve(dirname(file), `${match[1]}.d.ts`))
  }
  for (const entry of readdirSync(base, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const folder = join(base, entry.name)
    for (const file of readdirSync(folder))
      if (TEXT_DECLARATION.test(file) && !named.has(join(folder, file))) rmSync(join(folder, file))
    if (!readdirSync(folder).length) rmSync(folder, { recursive: true })
  }
}

/** `tsc` declares no `.vue` or `.svelte` file: a checker reads a component's props from the component, next to the declarations that import it. */
function copyComponents(pkgDir: string, outdir: string): void {
  const src = join(pkgDir, "src")
  for (const name of readdirSync(src, { recursive: true }) as string[])
    if (/\.(?:vue|svelte)$/.test(name) && existsSync(join(outdir, "types/src", dirname(name))))
      cpSync(join(src, name), join(outdir, "types/src", name))
}

/** An adapter's `src/test/` holds the repo's browser test scripts; the core's is `hamur/test`, which ships. */
export function copySources(pkgDir: string, publishDir: string, isCore: boolean): void {
  const filter = (source: string) => !/\.(?:test|spec)\.[jt]sx?$/.test(source) && basename(source) !== "node_modules"
  const published = (source: string) => {
    const path = relativePath(join(pkgDir, "src"), source)
    return filter(source) && path !== "authz/corpus" && (isCore || path !== "test")
  }
  cpSync(join(pkgDir, "src"), join(publishDir, "src"), { recursive: true, filter: published })
  for (const folder of ["templates", "migrations", "admin-dist"])
    if (existsSync(join(pkgDir, folder)))
      cpSync(join(pkgDir, folder), join(publishDir, folder), {
        recursive: true,
        filter: (source) => basename(source) !== "node_modules",
      })
}

/** The Markdown of every docs page of this version, `docs/<path>.md`, without the generated `/errors/<code>` pages. */
async function copyDocs(options: ReleaseOptions, publishDir: string): Promise<void> {
  const { root } = options
  let source = options.docs
  if (!source) {
    source = join(root, "apps/web/.output/public")
    if (!existsSync(join(root, "apps/web"))) fail("apps/web is missing: the published hamur carries its docs")
    await run(
      [process.execPath, join(root, "packages/hamur/bin/hamur.ts"), "generate", join(root, "apps/web")],
      root,
      true,
    )
  }
  const files = (readdirSync(source, { recursive: true }) as string[])
    .map((name) => name.split("\\").join("/"))
    .filter((name) => name.endsWith(".md") && !name.startsWith("errors/"))
    .sort()
  if (!files.includes("getting-started.md"))
    fail(`${source} has no getting-started.md; the docs build wrote no Markdown pages`)
  for (const name of files) cpSync(join(source, name), join(publishDir, "docs", name))
}

/** A package's `exports` keys whose tier is `internal`, as the specifiers that import them. */
export function internalEntries(core: Json): string[] {
  return Object.keys((core.exports ?? {}) as Json)
    .filter((key) => tierOf(core, key) === "internal")
    .map((key) => `${core.name}${key.slice(1)}`)
}

function specifiersOf(file: string, text: string): string[] {
  const component = /\.(?:vue|svelte)$/.test(file)
  const transpiler = new Bun.Transpiler({
    loader: component || /\.[cm]?tsx$|\.jsx$/.test(file) ? "tsx" : /\.[cm]?ts$/.test(file) ? "ts" : "js",
  })
  const blocks = component ? scriptBlocks(text).map(({ start, end }) => text.slice(start, end)) : [text]
  const paths: string[] = []
  for (const code of blocks) {
    try {
      paths.push(...transpiler.scanImports(code).map(({ path }) => path))
    } catch {
      continue
    }
  }
  return paths
}

/**
 * Bun and every app build read `src/`, the files the CLI, its child processes and the generated code name by path, so a process and
 * a bundle hold each module once. Node runs no TypeScript below `node_modules` and gets the bundle in `dist/`; a build for Node,
 * which resolves with `node` too, asks for the source by a condition of its own.
 */
function publishManifest(
  pkg: Json,
  names: Map<string, string>,
  entries: Entry[],
  pkgDir: string,
  files: string[],
  repository: Json,
  versions: ReadonlyMap<string, string>,
): Json {
  const exportsMap: Record<string, unknown> = {}
  for (const entry of entries) {
    if (entry.internal) continue
    const js = names.get(entry.key)
    if (js) {
      const types = `types/${relativePath(pkgDir, entry.source).replace(/\.[jt]sx?$/, ".d.ts")}`
      const source = `./${relativePath(pkgDir, entry.source)}`
      exportsMap[entry.key] = {
        types: `./dist/${types}`,
        bun: source,
        [SOURCE_CONDITION]: source,
        node: `./dist/${js}`,
        default: source,
      }
    } else {
      exportsMap[entry.key] = `./${relativePath(pkgDir, entry.source)}`
    }
  }
  exportsMap["./package.json"] = "./package.json"
  const out: Json = {
    name: pkg.name,
    version: pkg.version,
    type: "module",
    engines: { bun: `>=${MIN_BUN}` },
    license: pkg.license,
    repository,
  }
  if (pkg.sideEffects !== undefined) out.sideEffects = pkg.sideEffects
  if (pkg.bin) out.bin = pkg.bin
  out.exports = exportsMap
  if (pkg.imports) out.imports = pkg.imports
  out.files = files
  out.dependencies = {}
  if (pkg.peerDependencies) {
    const versionOfPeer = (name: string) =>
      versions.get(name) ?? fail(`${pkg.name} peers on ${name}, which is not in packages/`)
    out.peerDependencies = Object.fromEntries(
      Object.entries(pkg.peerDependencies as Record<string, string>).map(([name, range]) => [
        name,
        range.startsWith("workspace:") ? versionOfPeer(name) : range,
      ]),
    )
  }
  if (pkg.peerDependenciesMeta) out.peerDependenciesMeta = pkg.peerDependenciesMeta
  if (pkg.hamur) out.hamur = pkg.hamur
  return out
}

interface Built {
  dir: string
  publishDir: string
  pkg: Json
  manifest(versions: ReadonlyMap<string, string>): Json
}

/** Builds the publish copy of `dir` at the version its `package.json` holds, all but its `package.json`. */
async function buildCopy(options: ReleaseOptions, dir: string): Promise<Built> {
  const { root } = options
  const pkg = readPackageJson(dir) as Json
  const publishDir = join(root, "dist-publish", basename(dir))
  const repository = repositoryOf(root, dir)
  console.log(`Building ${pkg.name} ${pkg.version}`)
  rmSync(publishDir, { recursive: true, force: true })
  mkdirSync(publishDir, { recursive: true })
  if (existsSync(join(root, "LICENSE"))) cpSync(join(root, "LICENSE"), join(publishDir, "LICENSE"))
  if (existsSync(join(dir, "README.md"))) cpSync(join(dir, "README.md"), join(publishDir, "README.md"))
  if (!pkg.exports) {
    publishFolders(dir, publishDir)
    return { dir, publishDir, pkg, manifest: () => foldersManifest(pkg, repository) }
  }
  const isCore = pkg.name === "hamur"
  const outdir = join(dir, "dist")
  rmSync(outdir, { recursive: true, force: true })
  const entries = exportEntries(dir, pkg)
  const angular = await angularPartial(dir, pkg)
  const qwik = await qwikLibrary(dir, pkg)
  const names = await bundle(dir, entries, pkg, outdir, angular)
  await declarations(root, [{ dir, outdir }])

  cpSync(outdir, join(publishDir, "dist"), { recursive: true })
  if (existsSync(join(dir, "admin/main.ts"))) await buildAdmin(dir)
  copySources(dir, publishDir, isCore)
  if (angular) writeAngularFiles(angular, dir, publishDir)
  if (qwik) writeQwikFiles(qwik, dir, publishDir)
  if (pkg.bin) cpSync(join(dir, "bin"), join(publishDir, "bin"), { recursive: true })
  if (isCore) {
    await copyDocs(options, publishDir)
    if (existsSync(join(dir, "skills"))) cpSync(join(dir, "skills"), join(publishDir, "skills"), { recursive: true })
  }
  const files = [
    "dist",
    "src",
    ...(pkg.bin ? ["bin"] : []),
    ...(existsSync(join(publishDir, "templates")) ? ["templates"] : []),
    ...(existsSync(join(publishDir, "migrations")) ? ["migrations"] : []),
    ...(existsSync(join(publishDir, "admin-dist")) ? ["admin-dist"] : []),
    ...(isCore ? ["docs", "skills"] : []),
  ]
  return {
    dir,
    publishDir,
    pkg,
    manifest: (versions) => publishManifest(pkg, names, entries, dir, files, repository, versions),
  }
}

const writeManifest = (built: Built, versions: ReadonlyMap<string, string>): void =>
  writeJson(join(built.publishDir, "package.json"), built.manifest(versions))

const SCRIPT_FILE = /\.(?:[cm]?[jt]sx?)$/

function exportNames(dir: string, target: string): string[] {
  const loader = /\.[cm]?tsx$|\.jsx$/.test(target) ? "tsx" : /\.[cm]?ts$/.test(target) ? "ts" : "js"
  try {
    return new Bun.Transpiler({ loader }).scan(readFileSync(join(dir, target), "utf8")).exports
  } catch {
    return []
  }
}

function exportTarget(value: unknown): string | undefined {
  if (typeof value === "string") return value
  if (value && typeof value === "object") {
    const conditions = value as Json
    return typeof conditions.node === "string"
      ? conditions.node
      : typeof conditions.default === "string"
        ? conditions.default
        : undefined
  }
  return undefined
}

/** The value an `exports` map gives `key`, itself or the longest pattern key (`./icons/*`) that matches it. */
function exportOf(exportsMap: Json | undefined, key: string): unknown {
  if (!exportsMap) return undefined
  if (key in exportsMap) return exportsMap[key]
  let best: { head: number; value: unknown } | undefined
  for (const [pattern, value] of Object.entries(exportsMap)) {
    const star = pattern.indexOf("*")
    if (star === -1) continue
    const head = pattern.slice(0, star)
    const tail = pattern.slice(star + 1)
    if (
      key.length > head.length + tail.length &&
      key.startsWith(head) &&
      key.endsWith(tail) &&
      head.length > (best?.head ?? -1)
    )
      best = { head: head.length, value }
  }
  return best?.value
}

/** What the published package exports and the candidate does not: a key as its specifier, a name as `<specifier> <export>`; sorted. */
export function removedExports(published: string, candidate: string): string[] {
  const read = (dir: string) => JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Json
  const before = read(published)
  const after = read(candidate)
  const internal = internalEntries(before)
  const removed: string[] = []
  for (const [key, value] of Object.entries((before.exports ?? {}) as Json)) {
    const specifier = key === "." ? before.name : `${before.name}${key.slice(1)}`
    if (key === "./package.json" || internal.includes(specifier)) continue
    const next = exportOf(after.exports as Json | undefined, key)
    if (next === undefined) {
      removed.push(specifier)
      continue
    }
    const target = exportTarget(value)
    const nextTarget = exportTarget(next)
    if (!target || !nextTarget || !SCRIPT_FILE.test(target)) continue
    const kept = new Set(exportNames(candidate, nextTarget))
    for (const name of exportNames(published, target)) if (!kept.has(name)) removed.push(`${specifier} ${name}`)
  }
  return removed.sort()
}

export interface Consumer {
  name: string
  version: string
  dir: string
}

const CODE_LITERAL = /["'`](HAMUR_[EW]\d{4})["'`]/g
const OWN_ROW = /\b(HAMUR_[EW]\d{4})["']?\s*:/g
const PLACEHOLDER = /\{(\w+)\}/g

function specifierKey(specifier: string): string {
  return specifier === "hamur" ? "." : `.${specifier.slice("hamur".length)}`
}

function resolves(exportsMap: unknown, key: string): boolean {
  if (typeof exportsMap === "string") return key === "."
  if (!exportsMap || typeof exportsMap !== "object") return false
  const map = exportsMap as Json
  const keys = Object.keys(map)
  const subpaths = keys.some((name) => name.startsWith("."))
  const value = subpaths ? exportOf(map, key) : key === "." ? map : undefined
  return value !== undefined && value !== null
}

function rowsOf(dir: string): Map<string, string> {
  const root = mkdtempSync(join(tmpdir(), "hamur-rows-"))
  try {
    mkdirSync(join(root, "packages"))
    symlinkSync(realpathSync(dir), join(root, "packages/hamur"), "dir")
    return new Map(readRows(root).rows.map((row) => [row.code, row.message ?? ""]))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const placeholdersOf = (message: string): string[] => [
  ...new Set([...message.matchAll(PLACEHOLDER)].map((match) => `{${match[1]}}`)),
]

/**
 * What a published package that accepts the candidate `hamur` still reads of it: every `hamur` specifier it imports must resolve
 * through the candidate's `exports`, and every code it writes through `hamur`'s table must be a row of the candidate with the
 * placeholders the row of `published` has.
 */
export function consumerBreaks(candidate: string, published: string, consumers: readonly Consumer[]): string[] {
  const manifest = (dir: string) => JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Json
  const next = manifest(candidate)
  const rows = rowsOf(candidate)
  const before = rowsOf(published)
  const lines: string[] = []
  for (const consumer of consumers) {
    const head = `${consumer.name} ${consumer.version} accepts hamur ${next.version}`
    const specifiers = new Set<string>()
    const literals = new Set<string>()
    const own = new Set<string>()
    for (const dir of ["dist", "src", "templates"]) {
      const base = join(consumer.dir, dir)
      if (!existsSync(base)) continue
      for (const name of (readdirSync(base, { recursive: true }) as string[]).sort()) {
        if (!SCANNED.test(name) || /\.d\.[cm]?ts$/.test(name)) continue
        const text = readFileSync(join(base, name), "utf8")
        for (const path of specifiersOf(name, text))
          if (path === "hamur" || path.startsWith("hamur/")) specifiers.add(path)
        if (text.includes("DIAGNOSTICS")) for (const match of text.matchAll(OWN_ROW)) own.add(match[1]!)
        for (const match of text.matchAll(CODE_LITERAL)) literals.add(match[1]!)
      }
    }
    const codes = new Set([...literals].filter((code) => !own.has(code)))
    for (const specifier of [...specifiers].sort())
      if (!resolves(next.exports, specifierKey(specifier)))
        lines.push(
          `${head} and imports ${specifier}, which hamur ${next.version} does not export; keep the path, or release the package again with a range that excludes hamur ${next.version}`,
        )
    for (const code of [...codes].sort()) {
      const message = rows.get(code)
      if (message === undefined) {
        lines.push(`${head} and writes ${code} through hamur's table, which hamur ${next.version} does not hold`)
        continue
      }
      const was = placeholdersOf(before.get(code) ?? message)
      const now = placeholdersOf(message)
      if (was.join(", ") !== now.join(", "))
        lines.push(
          `${head} and fills ${code} with ${was.join(", ")}; its message in hamur ${next.version} names ${now.join(", ")}`,
        )
    }
  }
  return lines
}

/** The npm `latest` of every first-party package whose `hamur` peer accepts `version`, extracted: an app may keep it in a lockfile and move `hamur` alone. */
async function consumersOf(
  names: readonly string[],
  version: string,
  docs: ReadonlyMap<string, Json | undefined>,
  registry: Registry,
  scratch: string,
): Promise<Consumer[]> {
  const consumers: Consumer[] = []
  for (const name of names) {
    if (name === "hamur") continue
    const doc = docs.has(name) ? docs.get(name) : await registryDocument(registry, name)
    const latest = latestOf(doc)
    const range = latest ? doc!.versions[latest]?.peerDependencies?.hamur : undefined
    if (typeof range !== "string" || !Bun.semver.satisfies(version, range)) continue
    consumers.push({ name, version: latest!, dir: await downloaded(doc!, latest!, scratch) })
  }
  return consumers
}

/** `hamur`'s next version that a break needs, when `version` is not one: below 1.0 a minor, from 1.0 a major, and a minor for what is experimental. */
export function breakNeeds(
  version: string,
  latest: string,
  tier: ApiChange["tier"] = "stable",
): { kind: "patch" | "minor"; next: string } | undefined {
  const [major = 0, minor = 0] = latest.split(/[.+-]/).map(Number)
  const [nextMajor = 0, nextMinor = 0] = version.split(/[.+-]/).map(Number)
  const byMinor = major === 0 || tier === "experimental"
  if (nextMajor > major || (byMinor && nextMajor === major && nextMinor > minor)) return undefined
  return {
    kind: nextMajor === major && nextMinor === minor ? "patch" : "minor",
    next: byMinor ? `${major}.${minor + 1}.0` : `${major + 1}.0.0`,
  }
}

/** The first of `changes` that a release of `version` after `latest` may not carry, and the version that may. */
export function refusedChange(
  version: string,
  latest: string,
  changes: readonly ApiChange[],
): { what: string; kind: "patch" | "minor"; next: string } | undefined {
  for (const tier of ["stable", "experimental"] as const) {
    const needs = breakNeeds(version, latest, tier)
    const change = changes.find((entry) => entry.tier === tier)
    if (!needs || !change) continue
    const what = `${change.kind === "removed" ? "removes" : "changes"} ${labelOf(change)}`
    return { ...needs, what: tier === "experimental" ? `${what}, which is experimental` : what }
  }
  return undefined
}

async function registryDocument(registry: Registry, name: string): Promise<Json | undefined> {
  const response = await fetch(`${registry.url}/${name.replace("/", "%2F")}`, {
    headers: { accept: ABBREVIATED },
    signal: AbortSignal.timeout(30_000),
  }).catch((error: unknown) =>
    fail(`Cannot reach ${registry.shown}: ${error instanceof Error ? error.message : String(error)}`),
  )
  if (response.status === 404) {
    await response.body?.cancel()
    return undefined
  }
  if (!response.ok) fail(`Cannot reach ${registry.shown}: ${response.status} ${response.statusText}`.trimEnd())
  const doc = (await response.json().catch(() => undefined)) as Json | undefined
  if (!doc || doc.name !== name || typeof doc.versions !== "object" || typeof doc["dist-tags"] !== "object")
    fail(`${registry.shown} did not answer with a package for ${name}`)
  return doc
}

/** The `package` folder of a tarball, extracted into a new folder below `scratch`. */
async function extract(tarball: string, scratch: string): Promise<string> {
  const into = mkdtempSync(join(scratch, "x-"))
  await run(["tar", "-xzf", tarball, "-C", into], scratch, true)
  return join(into, "package")
}

async function downloaded(doc: Json, version: string, scratch: string): Promise<string> {
  const url = doc.versions[version]?.dist?.tarball
  if (typeof url !== "string") fail(`The registry document of ${doc.name} has no tarball for ${version}`)
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
  if (!response.ok) fail(`Cannot download ${doc.name} ${version}: ${response.status} ${response.statusText}`.trimEnd())
  const file = join(mkdtempSync(join(scratch, "t-")), "package.tgz")
  await Bun.write(file, response)
  return extract(file, scratch)
}

const latestOf = (doc: Json | undefined): string | undefined => doc?.["dist-tags"]?.latest

/** The workspace version of a package on npm is its npm `latest`, the version the last release committed. */
function checkAgreement(dir: string, doc: Json | undefined): void {
  if (!doc) return
  const { name, version } = readPackageJson(dir) as Json
  const latest = latestOf(doc)
  if (!Object.hasOwn(doc.versions, version))
    fail(
      `${name} ${version} in packages/${basename(dir)}/package.json is not on npm; finish the release that set it (run the release workflow of its tag again) first`,
    )
  if (version !== latest)
    fail(
      `${name} is ${version} in packages/${basename(dir)}/package.json and ${latest} on npm; they must agree before a release`,
    )
}

export async function release(options: ReleaseOptions): Promise<string[]> {
  const { root, version, preview } = options
  if (!VERSION.test(version)) fail(`"${version}" is not a semver version such as 0.1.0`)
  if (!options.skipGit) await checkGit(root)
  if (!options.skipChecks) await run(["bun", "run", "check"], root)

  const all = releasedDirs(root)
  const dirs = all
    .filter((dir) => !options.only || options.only.includes(basename(dir)))
    .filter((dir) => !preview || !NOT_PREVIEWED.has(nameOf(dir)))
  if (!dirs.length) fail("No packages to release")
  const originals = releasedManifests(root, all).map((file) => [file, readFileSync(file, "utf8")] as const)
  let finished = false
  try {
    const publishDirs = preview ? await previewCopies(options, all, dirs) : await publishCopies(options, all, dirs)
    finished = true
    return publishDirs
  } finally {
    if (options.dryRun || preview || !finished) for (const [file, text] of originals) writeFileSync(file, text)
  }
}

/** Builds each of `dirs` at the release's version, every first-party peer pinned to it. */
async function buildAll(options: ReleaseOptions, all: string[], dirs: string[]): Promise<Map<string, Built>> {
  const versions = new Map(all.map((dir) => [nameOf(dir), options.version]))
  rmSync(join(options.root, "dist-publish"), { recursive: true, force: true })
  const built = new Map<string, Built>()
  for (const dir of dirs) {
    const copy = await buildCopy(options, dir)
    writeManifest(copy, versions)
    built.set(copy.pkg.name, copy)
  }
  return built
}

async function previewCopies(options: ReleaseOptions, all: string[], dirs: string[]): Promise<string[]> {
  const { root, version } = options
  setVersions(options, dirs, version)
  const built = await buildAll(options, all, dirs)
  console.log(`\nPublish copies ready in ${relativePath(process.cwd(), join(root, "dist-publish")) || "dist-publish"}.`)
  return [...built.values()].map((copy) => copy.publishDir)
}

async function publishCopies(options: ReleaseOptions, all: string[], dirs: string[]): Promise<string[]> {
  const { root, version } = options
  const registry = registryURL()
  const names = [...new Set(["hamur", ...dirs.map(nameOf)])]
  const docs = new Map(
    await Promise.all(names.map(async (name) => [name, await registryDocument(registry, name)] as const)),
  )
  for (const dir of dirs) checkAgreement(dir, docs.get(nameOf(dir)))
  for (const name of names) {
    const latest = latestOf(docs.get(name))
    if (latest && Bun.semver.order(version, latest) <= 0)
      fail(`${name} ${version} is not newer than ${latest}, the latest ${name} on npm`)
  }

  const scratch = mkdtempSync(join(tmpdir(), "hamur-release-"))
  try {
    const written = [...setVersions(options, dirs, version), ...moveExamples(root, version)]
    const built = await buildAll(options, all, dirs)
    const hamurLatest = latestOf(docs.get("hamur"))
    const inGit = existsSync(join(root, ".git"))
    const tag = options.rehearsed?.tag ?? (inGit ? await previousTag(root, `v${version}`) : undefined)
    const changes = tag ? await reportChanges(root, tag, built) : new Map<string, ApiChange[]>()
    if (hamurLatest) {
      if (options.rehearsed) await checkMarks(options.rehearsed, built, changes, docs, scratch)
      else await checkBreaks(root, version, hamurLatest, tag, built, changes, docs, scratch)
      const core = built.get("hamur")
      if (core) {
        const consumers = await consumersOf(all.map(nameOf), version, docs, registry, scratch)
        const lines = consumerBreaks(
          core.publishDir,
          await downloaded(docs.get("hamur")!, hamurLatest, scratch),
          consumers,
        )
        if (lines.length) fail(lines.join("\n"))
      }
    }
    return await finish(options, built, changes, docs, written)
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

const breakOf = (commits: readonly Commit[], dir: string): Commit | undefined =>
  commits.find((commit) => (commit.changed[dir] ?? 0) > 0 && commit.breaking.length)

async function fileAt(root: string, tag: string, path: string): Promise<string | undefined> {
  const listed = (await run(["git", "ls-tree", "--name-only", tag, "--", path], root, true)).trim()
  return listed ? run(["git", "show", `${tag}:${path}`], root, true) : undefined
}

/** By package, what its API report lost since `tag`; a package with no report at `tag` is left out. */
async function reportChanges(
  root: string,
  tag: string,
  built: ReadonlyMap<string, Built>,
): Promise<Map<string, ApiChange[]>> {
  const changes = new Map<string, ApiChange[]>()
  for (const [name, { dir, pkg }] of built) {
    const path = relativePath(root, dir)
    const before = await fileAt(root, tag, `${path}/api-report.d.ts`)
    const manifest = await fileAt(root, tag, `${path}/package.json`)
    if (before === undefined || manifest === undefined) continue
    const report = join(dir, "api-report.d.ts")
    changes.set(
      name,
      apiChanges(
        { manifest: JSON.parse(manifest) as StabilityManifest, report: before },
        { manifest: pkg, report: existsSync(report) ? readFileSync(report, "utf8") : "" },
      ),
    )
  }
  return changes
}

/** What a package's API lost: by its reports, else the exports of its npm latest that its publish copy lacks. */
async function changesOf(
  name: string,
  copy: Built,
  changes: ReadonlyMap<string, ApiChange[]>,
  docs: ReadonlyMap<string, Json | undefined>,
  scratch: string,
): Promise<ApiChange[]> {
  const known = changes.get(name)
  if (known) return known
  const doc = docs.get(name)
  const latest = latestOf(doc)
  if (!doc || !latest) return []
  return removedExports(await downloaded(doc, latest, scratch), copy.publishDir).map((label): ApiChange => {
    const [specifier = label, removed] = label.split(" ")
    return { specifier, name: removed, kind: "removed", tier: "stable" }
  })
}

/**
 * A package of a rehearsal that lost or changed a public declaration needs a commit marked breaking that changed it: the mark is
 * what picks the next release. From 1.0 an experimental one needs none, since a mark asks for a major.
 */
async function checkMarks(
  { tag, commits }: NonNullable<ReleaseOptions["rehearsed"]>,
  built: ReadonlyMap<string, Built>,
  changes: ReadonlyMap<string, ApiChange[]>,
  docs: ReadonlyMap<string, Json | undefined>,
  scratch: string,
): Promise<void> {
  const tiers: Tier[] = tag.startsWith("v0.") ? ["stable", "experimental"] : ["stable"]
  for (const [name, copy] of built) {
    const dir = basename(copy.dir)
    if (breakOf(commits, dir)) continue
    const change = (await changesOf(name, copy, changes, docs, scratch)).find(({ tier }) => tiers.includes(tier))
    if (!change) continue
    const [what, verb] =
      change.kind === "removed" ? ["is no longer exported", "removes"] : ["has another declaration", "changes"]
    fail(
      `${labelOf(change)} ${what}, and no commit since ${tag} that changes packages/${dir} is marked breaking; write "!" after the type of the commit that ${verb} it ("feat!: ...") and a line "BREAKING CHANGE: <what an app must change>" at the end of its message`,
    )
  }
}

/** A break of any package since the last tag needs a minor below 1.0 and a major from 1.0, one of an experimental name a minor from 1.0 too. */
async function checkBreaks(
  root: string,
  version: string,
  latest: string,
  from: string | undefined,
  built: ReadonlyMap<string, Built>,
  changes: ReadonlyMap<string, ApiChange[]>,
  docs: ReadonlyMap<string, Json | undefined>,
  scratch: string,
): Promise<void> {
  const needs = breakNeeds(version, latest)
  if (!needs) return
  const commits = existsSync(join(root, ".git")) ? await commitsBetween(root, from, "HEAD") : []
  for (const [name, copy] of built) {
    const dir = basename(copy.dir)
    const commit = breakOf(commits, dir)
    const refused = commit
      ? { ...needs, what: `${commit.hash.slice(0, 7)} ${commit.subject}` }
      : refusedChange(version, latest, await changesOf(name, copy, changes, docs, scratch))
    if (refused)
      fail(
        `hamur ${version} is a ${refused.kind} release, but ${name} has a breaking change (${refused.what}); release ${refused.next}`,
      )
  }
}

async function finish(
  options: ReleaseOptions,
  built: ReadonlyMap<string, Built>,
  changes: ReadonlyMap<string, ApiChange[]>,
  docs: ReadonlyMap<string, Json | undefined>,
  written: string[],
): Promise<string[]> {
  const { root, version } = options
  const publishDirs: string[] = []
  for (const [name, copy] of built) {
    const latest = latestOf(docs.get(name))
    console.log(latest === undefined ? `${name} ${version} (first release)` : `${name} ${latest} → ${version}`)
    publishDirs.push(copy.publishDir)
  }

  const notes = existsSync(join(root, ".git")) ? await changelogStep(options, changes) : undefined
  const publishRoot = join(root, "dist-publish")
  if (notes) writeFileSync(join(publishRoot, "release-notes.md"), notes)

  if (options.dryRun) {
    for (const dir of publishDirs) {
      console.log(`\nnpm pack --dry-run ${relativePath(root, dir)}`)
      process.stdout.write(await run(["npm", "pack", "--dry-run"], dir, true))
    }
  }
  console.log(
    `\nPublish copies ready in ${relativePath(process.cwd(), publishRoot) || publishRoot}. Nothing was tagged or published.`,
  )
  if (options.dryRun) {
    console.log("Dry run: the package.json files are back at their previous versions.")
    return publishDirs
  }
  const added = [...written, ...(notes ? [join(root, "CHANGELOG.md")] : [])]
  if (notes)
    console.log(
      `Say what is new in a sentence or two under "## ${version}" in CHANGELOG.md: the GitHub release shows it.`,
    )
  console.log("Next, if names and license are confirmed (#97):")
  console.log(`  git add ${added.map((file) => relativePath(root, file)).join(" ")}`)
  console.log(`  git commit -m "chore: release v${version}"`)
  console.log(`  git tag v${version}`)
  console.log(`  git push origin main v${version}`)
  return publishDirs
}

async function changelogStep(options: ReleaseOptions, changes: ReadonlyMap<string, ApiChange[]>): Promise<string> {
  const { root, version } = options
  const from = await previousTag(root, `v${version}`)
  const { section, notes } = await changelog({
    root,
    from,
    to: "HEAD",
    tag: `v${version}`,
    version,
    date: new Date().toISOString().slice(0, 10),
    declarations: new Map(
      [...changes].flatMap(([name, list]) => (list.length ? [[name, describeChanges(list)] as const] : [])),
    ),
  })
  if (options.dryRun) {
    console.log(`CHANGELOG.md would start with:\n\n${section}`)
  } else {
    console.log(
      `Prepended ${version} to ${relativePath(process.cwd(), prependSection(root, section)) || "CHANGELOG.md"}`,
    )
  }
  return notes
}

/** The release workflow on a tag: builds every package as the release commit holds it, each at `hamur`'s version. */
export async function releaseTag(root: string, tag: string, docs?: string): Promise<string[]> {
  const core = readPackageJson(join(root, "packages/hamur")) as Json
  if (tag !== `v${core.version}`) fail(`The tag is ${tag} and hamur is ${core.version} in packages/hamur/package.json`)
  const all = releasedDirs(root)
  for (const dir of all) {
    const { name, version } = readPackageJson(dir) as Json
    if (version !== core.version)
      fail(
        `${name} is ${version} in packages/${basename(dir)}/package.json and hamur is ${core.version}; every package is released at hamur's version`,
      )
  }
  const options: ReleaseOptions = { root, version: core.version, docs, skipGit: true, skipChecks: true }
  const publishDirs = [...(await buildAll(options, all, all)).values()].map((copy) => copy.publishDir)
  console.log(`\nPublish copies of ${tag} ready in dist-publish: ${publishDirs.map((dir) => basename(dir)).join(", ")}`)
  return publishDirs
}

/** The commits since `tag`. CI checks a pull request out merged into its base: its own commits are read as the one they are squashed into. */
async function commitsSince(root: string, tag: string): Promise<Commit[]> {
  const parents = (await run(["git", "rev-list", "--parents", "-n", "1", "HEAD"], root, true))
    .trim()
    .split(" ")
    .slice(1)
  if (parents.length < 2) return commitsBetween(root, tag, "HEAD")
  const own = await commitsBetween(root, parents[0], "HEAD")
  const changed = changedPackages(
    await run(["git", "diff", "--no-renames", "--numstat", parents[0]!, "HEAD"], root, true),
  )
  return [...own.map((commit) => ({ ...commit, changed })), ...(await commitsBetween(root, tag, parents[0]!))]
}

/**
 * What `check` rehearses on the commit at `root`: the release it sets, built as its tag will build it, while no tag names the version
 * of `hamur` yet; every other commit, the next release, which needs the checkout and npm to agree: a patch, or what `breakNeeds` asks
 * for when a commit since the tag is marked breaking.
 */
export async function rehearse(root: string, docs?: string): Promise<string[]> {
  const { version } = readPackageJson(join(root, "packages/hamur")) as Json
  const tag = `v${version}`
  const tagged = (await run(["git", "tag", "--merged", "HEAD", "--list", tag], root, true)).trim()
  if (!tagged) return releaseTag(root, tag, docs)
  const [major = 0, minor = 0, patch = 0] = String(version).split(/[.+-]/).map(Number)
  const commits = await commitsSince(root, tag)
  const next = `${major}.${minor}.${patch + 1}`
  return release({
    root,
    version: commits.some((commit) => commit.breaking.length) ? (breakNeeds(next, version)?.next ?? next) : next,
    docs,
    dryRun: true,
    skipGit: true,
    skipChecks: true,
    rehearsed: { tag, commits },
  })
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const flag = (name: string) => args.includes(name)
  const only = args
    .find((arg) => arg.startsWith("--only="))
    ?.slice("--only=".length)
    .split(",")
  const version = args.find((arg) => !arg.startsWith("--"))
  const preview = args.find((arg) => /^--preview(?:=|$)/.test(arg))?.slice("--preview=".length)
  const tag = args.find((arg) => arg.startsWith("--tag="))?.slice("--tag=".length)
  if (!version && preview === undefined && !tag && !flag("--rehearse")) {
    console.error(
      "Usage: bun scripts/release.ts <version> [--dry-run] [--skip-git] [--skip-checks] [--only=<dirs>]\n       bun scripts/release.ts --tag=<tag>\n       bun scripts/release.ts --rehearse\n       bun scripts/release.ts --preview=<sha>",
    )
    process.exit(2)
  }
  const root = resolve(import.meta.dir, "..")
  try {
    if (flag("--rehearse")) await rehearse(root)
    else if (tag) await releaseTag(root, tag)
    else
      await release(
        preview === undefined
          ? {
              root,
              version: version!,
              dryRun: flag("--dry-run"),
              skipGit: flag("--skip-git"),
              skipChecks: flag("--skip-checks"),
              only,
            }
          : { ...previewOptions(root, preview), only },
      )
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
