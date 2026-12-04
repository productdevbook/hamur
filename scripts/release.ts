import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, relative, resolve } from "node:path"
import { tokenize, type Token } from "../packages/hamur/src/scan/tokens.ts"
import { changelog, prependSection, previousTag } from "./changelog.ts"
import { isFrameworkPackage } from "../packages/hamur/src/shared/packages.ts"
import { SOURCE_CONDITION } from "../packages/hamur/src/build/source-condition.ts"
import { packageDirs, readPackageJson } from "./lib/source.ts"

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
}

type Json = Record<string, any>

const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const ROOT_TOKEN = "__HAMUR_ROOT__"
const RUNTIME_KEYS = /^\.\/(?:app|runtime(?:\/.*)?)$/
const INTERNAL_ENTRY = "hamur/server/internal"
const SCANNED = /\.(?:[cm]?[jt]sx?|vue|svelte)$/
const SCRIPT_BLOCK = /<script\b[^>]*>([\s\S]*?)<\/script>/g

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

const REPOSITORY_URL = "git+https://github.com/productdevbook/hamur.git"

/** What npm checks a provenance statement against: the repository and the folder the package is built from. */
const repositoryOf = (root: string, dir: string) => ({
  type: "git",
  url: REPOSITORY_URL,
  directory: relative(root, dir).split("\\").join("/"),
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

/** The plugin for coding agents has the version of `hamur`, so it is released with it. */
function pluginManifests(root: string, dirs: string[]): string[] {
  const file = join(root, "plugins/hamur/.claude-plugin/plugin.json")
  return dirs.includes(join(root, "packages/hamur")) && existsSync(file) ? [file] : []
}

/** The manifests a release rewrites: each package's, the app manifests a starter ships, and the plugin's. */
const releasedManifests = (root: string, dirs: string[]): string[] => [
  ...dirs.flatMap((dir) => [join(dir, "package.json"), ...appManifests(dir)]),
  ...pluginManifests(root, dirs),
]

const PREVIEW_URL = "https://pkg.pr.new/productdevbook/hamur"

/** `create-hamur` and `hamur init` download these from npm by version, where a preview is not. */
const NOT_PREVIEWED = new Set(["create-hamur", "@hamur/starters"])

export function previewOptions(root: string, sha: string): ReleaseOptions {
  if (!/^[0-9a-f]{40}$/.test(sha)) fail(`--preview needs a full commit SHA (got "${sha}")`)
  return { root, version: `0.0.0-preview-${sha.slice(0, 7)}`, preview: sha, skipGit: true, skipChecks: true }
}

function setVersions({ root, version, preview }: ReleaseOptions, dirs: string[]): void {
  const rangeOf = (name: string) => (preview ? `${PREVIEW_URL}/${name}@${preview}` : `^${version}`)
  for (const dir of dirs) {
    const file = join(dir, "package.json")
    const pkg = readPackageJson(dir) as Json
    pkg.version = version
    const versions = pkg.hamur?.templateVersions as Record<string, string> | undefined
    if (versions) {
      for (const name of Object.keys(versions)) if (isFrameworkPackage(name)) versions[name] = rangeOf(name)
    }
    writeJson(file, pkg)
    for (const manifest of appManifests(dir)) {
      const app = JSON.parse(readFileSync(manifest, "utf8")) as Json
      for (const section of ["dependencies", "devDependencies"]) {
        const ranges = app[section] as Record<string, string> | undefined
        for (const name of Object.keys(ranges ?? {})) if (isFrameworkPackage(name)) ranges![name] = rangeOf(name)
      }
      writeJson(manifest, app)
    }
  }
  for (const file of pluginManifests(root, dirs))
    writeJson(file, { ...(JSON.parse(readFileSync(file, "utf8")) as Json), version })
}

/** A package of folders: every folder but `node_modules` and `dist`, as the source holds it, and a manifest that exports only `package.json`. */
function publishFolders(pkg: Json, version: string, dir: string, publishDir: string, repository: Json): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name !== "node_modules" && entry.name !== "dist")
      cpSync(join(dir, entry.name), join(publishDir, entry.name), { recursive: true })
  }
  writeJson(join(publishDir, "package.json"), {
    name: pkg.name,
    version,
    type: "module",
    license: pkg.license,
    repository,
    ...(pkg.bin ? { bin: pkg.bin } : {}),
    exports: { "./package.json": "./package.json" },
    files: pkg.files,
    dependencies: {},
  })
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
  const entries = Object.entries(pkg.exports as Record<string, string>).map(([key, value]): Entry => ({
    key,
    source: resolve(dir, value),
  }))
  return [...entries, ...runtimeInputs(dir, pkg)]
}

const isScript = (file: string) => /\.[jt]sx?$/.test(file) && !file.endsWith(".svelte.ts")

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
          path: `${ROOT_TOKEN}/src/${relative(join(pkgDir, "src"), resolve(dirname(importer), path))}`,
          external: true,
        }
      })
      build.onLoad({ filter: /\.[cm]?[jt]sx?$/ }, async ({ path }) => {
        if (!path.startsWith(`${pkgDir}/`) || path.includes("/node_modules/")) return undefined
        const text = await Bun.file(path).text()
        if (!/import\.meta\.(?:dir|url)\b/.test(text)) return undefined
        const contents = rebaseImportMeta(text, relative(pkgDir, path))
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
async function angularPartial(pkgDir: string, pkg: Json): Promise<AngularFiles | undefined> {
  if (!pkg.peerDependencies?.["@angular/compiler-cli"] && !pkg.exports?.["./angular"]) return undefined
  const adapter = existsSync(join(pkgDir, "src/compile.ts")) ? pkgDir : join(dirname(pkgDir), "adapter-angular")
  const { compilePartial } = (await import(join(adapter, "src/compile.ts"))) as {
    compilePartial(packageDir: string, from?: string): Promise<AngularFiles>
  }
  return within(compilePartial(pkgDir, adapter), `the partial compile of ${pkg.name}`)
}

/** An app's build reads `src/` and Angular's compiler reads the declarations: both get what the partial compile wrote. */
function writeAngularFiles(compiled: AngularFiles, pkgDir: string, publishDir: string): void {
  for (const [file, { code, types }] of compiled) {
    const rel = relative(realpathSync(pkgDir), file)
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
    const up = relative(dirname(file), pkgDir)
    writeFileSync(file, text.replaceAll(ROOT_TOKEN, up))
  }
  const names = new Map<string, string>()
  for (const entry of entries) {
    if (isScript(entry.source))
      names.set(entry.key, relative(outdir, join(outdir, relative(pkgDir, entry.source).replace(/\.[jt]sx?$/, ".js"))))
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
        .filter((file) => /^[a-z]+\.ts$/.test(file))
        .map((file) => file.slice(0, -3))
        .filter((library) => existsSync(join(root, `tsconfig/${library}.json`)))
    : []
  if (!libraries.length) return [{ base: "tsconfig/core.json", include: [src, core] }]
  return [
    { base: "tsconfig/core.json", include: [src, core], exclude: [adaptersDir] },
    ...libraries.map((library) => ({
      base: `tsconfig/${library}.json`,
      include: [
        join(adaptersDir, `${library}.ts`),
        core,
        ...ambientFiles(src),
        ...ambientFiles(join(dirname(pkgDir), `adapter-${library}`, "src")),
      ],
    })),
  ]
}

async function declarations(root: string, pkgDir: string, outdir: string, isCore: boolean): Promise<void> {
  const scratch = mkdtempSync(join(tmpdir(), "hamur-dts-"))
  const config = join(root, `tsconfig.release-${basename(pkgDir)}.json`)
  try {
    for (const pass of declarationPasses(root, pkgDir, isCore)) {
      writeJson(config, {
        extends: `./${pass.base}`,
        compilerOptions: {
          noEmit: false,
          declaration: true,
          emitDeclarationOnly: true,
          // `bun run check` type-checks first; checking the core again in each of the ~80 passes ran the release test past its 300 s.
          noCheck: true,
          composite: false,
          incremental: false,
          tsBuildInfoFile: null,
          outDir: scratch,
          rootDir: isCore ? pkgDir : dirname(pkgDir),
        },
        include: pass.include,
        exclude: [
          ...(pass.exclude ?? []),
          "**/*.test.ts",
          "**/*.test.tsx",
          ...(isCore ? [] : ["**/src/test/**"]),
          "**/node_modules",
        ],
      })
      await run([join(root, "node_modules/.bin/tsc"), "-p", config], root, true, {
        step: `declarations of ${basename(pkgDir)} (${pass.base})`,
        ms: STEP_LIMIT_MS,
      })
    }
    const emitted = [scratch, join(scratch, basename(pkgDir))].find((dir) => existsSync(join(dir, "src")))
    if (!emitted) fail(`tsc emitted no declarations for ${basename(pkgDir)}`)
    cpSync(emitted, join(outdir, "types"), { recursive: true })
    copyComponents(pkgDir, outdir)
  } finally {
    rmSync(config, { force: true })
    rmSync(scratch, { recursive: true, force: true })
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
function copySources(pkgDir: string, publishDir: string, isCore: boolean): void {
  const filter = (source: string) => !/\.(?:test|spec)\.[jt]sx?$/.test(source) && basename(source) !== "node_modules"
  const published = (source: string) => {
    const path = relative(join(pkgDir, "src"), source)
    return filter(source) && path !== "authz/corpus" && (isCore || path !== "test")
  }
  cpSync(join(pkgDir, "src"), join(publishDir, "src"), { recursive: true, filter: published })
  if (existsSync(join(pkgDir, "templates")))
    cpSync(join(pkgDir, "templates"), join(publishDir, "templates"), {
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

/** A published file that imports `hamur/server/internal`, whose names change in a minor release of `hamur`. */
function importsInternal(publishDir: string, files: string[]): boolean {
  return files.some((dir) => {
    const base = join(publishDir, dir)
    if (!existsSync(base)) return false
    return (readdirSync(base, { recursive: true }) as string[]).some(
      (name) => SCANNED.test(name) && fileImportsInternal(join(base, name)),
    )
  })
}

function fileImportsInternal(file: string): boolean {
  const text = readFileSync(file, "utf8")
  if (!text.includes(INTERNAL_ENTRY)) return false
  const component = /\.(?:vue|svelte)$/.test(file)
  const transpiler = new Bun.Transpiler({
    loader: component || /\.[cm]?tsx$|\.jsx$/.test(file) ? "tsx" : /\.[cm]?ts$/.test(file) ? "ts" : "js",
  })
  const blocks = component ? [...text.matchAll(SCRIPT_BLOCK)].map((block) => block[1]!) : [text]
  return blocks.some((code) => {
    try {
      return transpiler
        .scanImports(code)
        .some(({ path }) => path === INTERNAL_ENTRY || path.startsWith(`${INTERNAL_ENTRY}/`))
    } catch {
      return false
    }
  })
}

/**
 * Bun and every app build read `src/`, the files the CLI, its child processes and the generated code name by path, so a process and
 * a bundle hold each module once. Node runs no TypeScript below `node_modules` and gets the bundle in `dist/`; a build for Node,
 * which resolves with `node` too, asks for the source by a condition of its own.
 */
function publishManifest(
  pkg: Json,
  version: string,
  names: Map<string, string>,
  entries: Entry[],
  pkgDir: string,
  files: string[],
  publishDir: string,
  repository: Json,
): Json {
  const exportsMap: Record<string, unknown> = {}
  for (const entry of entries) {
    if (entry.internal) continue
    const js = names.get(entry.key)
    if (js) {
      const types = join("types", relative(pkgDir, entry.source).replace(/\.[jt]sx?$/, ".d.ts"))
      const source = `./${relative(pkgDir, entry.source)}`
      exportsMap[entry.key] = {
        types: `./dist/${types}`,
        bun: source,
        [SOURCE_CONDITION]: source,
        node: `./dist/${js}`,
        default: source,
      }
    } else {
      exportsMap[entry.key] = `./${relative(pkgDir, entry.source)}`
    }
  }
  exportsMap["./package.json"] = "./package.json"
  const out: Json = { name: pkg.name, version, type: "module", license: pkg.license, repository }
  if (pkg.bin) out.bin = pkg.bin
  out.exports = exportsMap
  if (pkg.imports) out.imports = pkg.imports
  out.files = files
  out.dependencies = {}
  if (pkg.peerDependencies) {
    const hamurRange = importsInternal(publishDir, files) ? `~${version}` : `^${version}`
    out.peerDependencies = Object.fromEntries(
      Object.entries(pkg.peerDependencies as Record<string, string>).map(([name, range]) => [
        name,
        range.startsWith("workspace:") ? (name === "hamur" ? hamurRange : `^${version}`) : range,
      ]),
    )
  }
  if (pkg.peerDependenciesMeta) out.peerDependenciesMeta = pkg.peerDependenciesMeta
  if (pkg.hamur) out.hamur = pkg.hamur
  return out
}

export async function release(options: ReleaseOptions): Promise<string[]> {
  const { root, version, preview } = options
  if (!VERSION.test(version)) fail(`"${version}" is not a semver version such as 0.1.0`)
  if (!options.skipGit) await checkGit(root)
  if (!options.skipChecks) await run(["bun", "run", "check"], root)

  const notes = !preview && existsSync(join(root, ".git")) ? await changelogStep(options) : undefined

  const dirs = packageDirs(root)
    .filter((dir) => !options.only || options.only.includes(basename(dir)))
    .filter((dir) => !preview || !NOT_PREVIEWED.has((readPackageJson(dir) as Json).name))
  if (!dirs.length) fail("No packages to release")
  const originals =
    options.dryRun || preview
      ? releasedManifests(root, dirs).map((file) => [file, readFileSync(file, "utf8")] as const)
      : []
  try {
    const publishDirs = await publishCopies(options, dirs)
    if (notes) writeFileSync(join(root, "dist-publish", "release-notes.md"), notes)
    return publishDirs
  } finally {
    for (const [file, text] of originals) writeFileSync(file, text)
  }
}

async function changelogStep(options: ReleaseOptions): Promise<string> {
  const { root, version } = options
  const from = await previousTag(root, `v${version}`)
  const { section, notes } = await changelog({
    root,
    from,
    to: "HEAD",
    tag: `v${version}`,
    version,
    date: new Date().toISOString().slice(0, 10),
  })
  if (options.dryRun) {
    console.log(`CHANGELOG.md would start with:\n\n${section}`)
  } else {
    console.log(`Prepended ${version} to ${relative(process.cwd(), prependSection(root, section)) || "CHANGELOG.md"}`)
  }
  return notes
}

async function publishCopies(options: ReleaseOptions, dirs: string[]): Promise<string[]> {
  const { root, version } = options
  setVersions(options, dirs)

  const publishRoot = join(root, "dist-publish")
  rmSync(publishRoot, { recursive: true, force: true })
  const publishDirs: string[] = []
  for (const dir of dirs) {
    const pkg = readPackageJson(dir) as Json
    const name = basename(dir)
    console.log(`Building ${pkg.name} ${version}`)
    const publishDir = join(publishRoot, name)
    if (!pkg.exports) {
      mkdirSync(publishDir, { recursive: true })
      publishFolders(pkg, version, dir, publishDir, repositoryOf(root, dir))
      if (existsSync(join(root, "LICENSE"))) cpSync(join(root, "LICENSE"), join(publishDir, "LICENSE"))
      if (existsSync(join(dir, "README.md"))) cpSync(join(dir, "README.md"), join(publishDir, "README.md"))
      publishDirs.push(publishDir)
      continue
    }
    const outdir = join(dir, "dist")
    rmSync(outdir, { recursive: true, force: true })
    const entries = exportEntries(dir, pkg)
    const angular = await angularPartial(dir, pkg)
    const names = await bundle(dir, entries, pkg, outdir, angular)
    await declarations(root, dir, outdir, pkg.name === "hamur")

    mkdirSync(publishDir, { recursive: true })
    cpSync(outdir, join(publishDir, "dist"), { recursive: true })
    copySources(dir, publishDir, pkg.name === "hamur")
    if (angular) writeAngularFiles(angular, dir, publishDir)
    if (pkg.bin) cpSync(join(dir, "bin"), join(publishDir, "bin"), { recursive: true })
    if (existsSync(join(root, "LICENSE"))) cpSync(join(root, "LICENSE"), join(publishDir, "LICENSE"))
    if (existsSync(join(dir, "README.md"))) cpSync(join(dir, "README.md"), join(publishDir, "README.md"))
    const isCore = pkg.name === "hamur"
    if (isCore) {
      await copyDocs(options, publishDir)
      if (existsSync(join(dir, "skills"))) cpSync(join(dir, "skills"), join(publishDir, "skills"), { recursive: true })
    }
    const files = [
      "dist",
      "src",
      ...(pkg.bin ? ["bin"] : []),
      ...(existsSync(join(publishDir, "templates")) ? ["templates"] : []),
      ...(isCore ? ["docs", "skills"] : []),
    ]
    writeJson(
      join(publishDir, "package.json"),
      publishManifest(pkg, version, names, entries, dir, files, publishDir, repositoryOf(root, dir)),
    )
    publishDirs.push(publishDir)
  }

  if (options.dryRun) {
    for (const dir of publishDirs) {
      console.log(`\nnpm pack --dry-run ${relative(root, dir)}`)
      process.stdout.write(await run(["npm", "pack", "--dry-run"], dir, true))
    }
  }

  console.log(
    `\nPublish copies ready in ${relative(process.cwd(), publishRoot) || publishRoot}. Nothing was tagged or published.`,
  )
  if (options.dryRun) {
    console.log("Dry run: the package.json files are back at their previous versions.")
    return publishDirs
  }
  if (options.preview) return publishDirs
  console.log("Next, if names and license are confirmed (#97):")
  console.log(
    `  git add ${releasedManifests(root, dirs)
      .map((file) => relative(root, file))
      .join(" ")}`,
  )
  console.log(`  git commit -m "chore: release v${version}"`)
  console.log(`  git tag v${version}`)
  console.log(`  git push origin main v${version}`)
  return publishDirs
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
  if (!version && preview === undefined) {
    console.error("Usage: bun scripts/release.ts <version> [--dry-run]\n       bun scripts/release.ts --preview=<sha>")
    process.exit(2)
  }
  const root = resolve(import.meta.dir, "..")
  try {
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
