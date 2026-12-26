import { existsSync, type Dirent } from "node:fs"
import { mkdir, readdir, rename, rm, stat, utimes } from "node:fs/promises"
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path"
import pkg from "../../package.json" with { type: "json" }
import { findConfigFile } from "../config/load.ts"
import { namedDirs } from "../dev/named-dirs.ts"
import { isInside, isProbeFile } from "../dev/watch.ts"
import { publicSources } from "../kit/assets.ts"
import { kitState } from "../kit/context.ts"
import type { TraceArgs } from "./trace.ts"
import { buildLogger } from "../log/index.ts"
import { moduleFiles } from "../kit/module.ts"
import { getPreset, presetSource } from "../presets/index.ts"
import type { HamurContext } from "./context.ts"
import { buildReads, scanFiles, type FileMatch } from "./build-reads.ts"
import type { OnDemandCall } from "./file-only.ts"
import { listFiles, type FileRules, type Listing } from "./list-files.ts"
import { fromRealPath, realPath } from "./paths.ts"
import type { PrecacheExclusion } from "./precache-exclude.ts"
import { vercelDeploymentId } from "./skew-protection.ts"
import { queryInputs } from "./query.ts"
import { serverAssetMounts } from "./server-assets.ts"
import { serverBundles } from "./server-bundles.ts"
import { workerInputs } from "./workers.ts"

/** What the build writes before the prerender, relative to `outputDir`. */
const OUTPUTS = ["public", "server", "server-edge", ".hamur-license.md"]
const KEEP = 10
const LOCKFILES = ["bun.lock", "bun.lockb", "package-lock.json", "yarn.lock", "pnpm-lock.yaml"]
const ROOT_FILES = ["package.json", "tsconfig.json", "jsconfig.json", "bunfig.toml", ".hamurignore"]
const LOADERS: Record<string, Bun.JavaScriptLoader> = {
  ".ts": "ts",
  ".mts": "ts",
  ".cts": "ts",
  ".tsx": "tsx",
  ".js": "js",
  ".mjs": "js",
  ".cjs": "js",
  ".jsx": "jsx",
}

export const buildCacheDir = (cacheDir: string): string => join(cacheDir, "build")

interface StoredInputs {
  parts: Record<string, string>
  files: string[]
  inputs: Record<string, string>
  /** Each pattern the build listed files for, with what it found; paths are relative to `rootDir`. */
  matches: Array<{ match: FileMatch; found: string[] }>
  /** The real `rootDir` of a build whose output holds it, which restores only there. */
  root?: string
  /** The call of the stored server build that renders prerendered pages at request time; a page served as a file only needs it to be `null`. */
  onDemand: OnDemandCall | null
  precacheExclusion?: PrecacheExclusion
}

export interface BuildCache {
  key: string
  /** Extracts the archive into `outputDir` and sets `hamur.precacheExclusion` when every stored input hashes as before and the listed files are the stored ones; else says why not. */
  restore(): Promise<{ restored: true; onDemand: OnDemandCall | null } | { restored: false; reason: string }>
  store(metafiles: Array<Bun.BuildMetafile | undefined>, onDemand: OnDemandCall | null): Promise<void>
}

/** Whether `path` is `dir` or below it, also when a config joined the rest with `/` on Windows. */
const isUnder = (path: string, dir: string): boolean =>
  path.startsWith(dir) && ["", "/", sep].includes(path.slice(dir.length, dir.length + 1))

/**
 * A stable text of a config value: object keys sorted, a function by its source, a value with `toJSON` by what it returns, a path
 * under `rootDir` as `root:` and its rest, apart from any string. A function's closure is not seen, which is why the config files and the files they import are
 * inputs too.
 */
export function canonical(value: unknown, rootDir?: string, stack: object[] = []): string {
  if (value === undefined) return "undefined"
  if (typeof value === "string" && rootDir !== undefined && isUnder(value, rootDir))
    return `root:${JSON.stringify(value.slice(rootDir.length).split(sep).join("/"))}`
  if (value === null || typeof value === "boolean" || typeof value === "string") return JSON.stringify(value)
  if (typeof value === "number") return Number.isFinite(value) ? JSON.stringify(value) : String(value)
  if (typeof value === "bigint") return `${value}n`
  if (typeof value === "symbol") return String(value)
  if (typeof value === "function") return `fn:${JSON.stringify(Function.prototype.toString.call(value))}`
  if (value instanceof RegExp) return `re:${String(value)}`
  if (stack.includes(value)) return "cycle"
  stack.push(value)
  try {
    const toJSON = (value as { toJSON?: unknown }).toJSON
    if (typeof toJSON === "function") return `json:${canonical(toJSON.call(value), rootDir, stack)}`
    if (Array.isArray(value)) return `[${value.map((item) => canonical(item, rootDir, stack)).join(",")}]`
    if (value instanceof Map)
      return `map[${[...value].map(([key, item]) => `${canonical(key, rootDir, stack)}:${canonical(item, rootDir, stack)}`).join(",")}]`
    if (value instanceof Set) return `set[${[...value].map((item) => canonical(item, rootDir, stack)).join(",")}]`
    if (ArrayBuffer.isView(value))
      return `bytes:${new Bun.CryptoHasher("sha256").update(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)).digest("hex")}`
    if (value instanceof ArrayBuffer) return `bytes:${new Bun.CryptoHasher("sha256").update(value).digest("hex")}`
    const record = value as Record<string, unknown>
    const keys = Object.keys(record).toSorted()
    const prototype: unknown = Object.getPrototypeOf(value)
    const name =
      prototype === Object.prototype || prototype === null
        ? ""
        : ((value as { constructor?: { name?: string } }).constructor?.name ?? "?")
    const own = keys.map((key) => `${JSON.stringify(key)}:${canonical(record[key], rootDir, stack)}`).join(",")
    return `${name}{${own}}${name && !keys.length ? String(value) : ""}`
  } finally {
    stack.pop()
  }
}

const sha256 = (data: string | Uint8Array): string => new Bun.CryptoHasher("sha256").update(data).digest("hex")

async function hashFile(file: string): Promise<string> {
  try {
    return sha256(await Bun.file(file).bytes())
  } catch {
    return ""
  }
}

async function hashFiles(files: Iterable<string>): Promise<Map<string, string>> {
  const list = [...new Set(files)]
  const hashes = new Map<string, string>()
  for (let start = 0; start < list.length; start += 64) {
    const batch = list.slice(start, start + 64)
    const values = await Promise.all(batch.map(hashFile))
    batch.forEach((file, index) => hashes.set(file, values[index]!))
  }
  return hashes
}

async function lockfileHash(rootDir: string): Promise<string> {
  for (let dir = rootDir; ; dir = dirname(dir)) {
    const found = LOCKFILES.map((name) => join(dir, name)).filter((file) => existsSync(file))
    if (found.length)
      return (await Promise.all(found.map(async (file) => `${basename(file)}:${await hashFile(file)}`))).join(",")
    if (dirname(dir) === dir) return ""
  }
}

/** The hashed parts of the key: each top-level config key, the preset, the mode, the build's env values, Bun's and Hamur's versions and the lockfile. */
export async function buildCacheKeyParts(hamur: HamurContext): Promise<Record<string, string>> {
  const { options } = hamur
  const parts: Record<string, string> = {}
  for (const name of Object.keys(options).toSorted())
    parts[`config.${name}`] = sha256(canonical((options as unknown as Record<string, unknown>)[name], options.rootDir))
  Object.assign(parts, {
    preset: sha256(canonical(getPreset(options.preset), options.rootDir)),
    mode: sha256(canonical(options.mode)),
    env: sha256(canonical(hamur.env, options.rootDir)),
    routes: sha256(canonical(hamur.routeFilter?.patterns ?? null)),
    bun: sha256(`${Bun.version}+${Bun.revision}`),
    hamur: sha256(pkg.version),
    lockfile: sha256(await lockfileHash(options.rootDir)),
  })
  const deploymentId = vercelDeploymentId(hamur)
  if (deploymentId) parts.deployment = sha256(deploymentId)
  return parts
}

const transpilers = new Map<Bun.JavaScriptLoader, Bun.Transpiler>()

/** The files `entries` import, followed through relative and workspace imports; a package under `node_modules` is the lockfile's. */
async function localImports(entries: string[]): Promise<string[]> {
  const seen = new Set<string>()
  const queue = [...entries]
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    const loader = LOADERS[extname(file)]
    if (!loader) continue
    let transpiler = transpilers.get(loader)
    if (!transpiler) transpilers.set(loader, (transpiler = new Bun.Transpiler({ loader })))
    let imports: Bun.Import[]
    try {
      imports = transpiler.scanImports(await Bun.file(file).text())
    } catch {
      continue
    }
    for (const { path } of imports) {
      let target: string
      try {
        target = realPath(Bun.resolveSync(path, dirname(file)))
      } catch {
        continue
      }
      if (isAbsolute(target) && !target.split(sep).includes("node_modules")) queue.push(target)
    }
  }
  return [...seen]
}

function presetFile(spec: string | undefined, rootDir: string): string[] {
  if (!spec) return []
  if (spec.startsWith("./") || spec.startsWith("../") || isAbsolute(spec)) return [resolve(rootDir, spec)]
  try {
    return [Bun.resolveSync(spec, rootDir)]
  } catch {
    return []
  }
}

/** Files the build reads that no metafile lists: the config files, modules and a preset with what they import, `addWatchFile` paths and the root's package and compiler files. */
async function fixedInputs(hamur: HamurContext): Promise<string[]> {
  const { options } = hamur
  const roots = [options.rootDir, ...options.layers.map((layer) => layer.rootDir)]
  const layerConfigs = await Promise.all(options.layers.map((layer) => findConfigFile(layer.rootDir)))
  const configs = [options.configFile, ...layerConfigs].filter((file): file is string => typeof file === "string")
  const entries = [
    ...configs,
    ...moduleFiles(options.modules),
    ...presetFile(presetSource(options.preset), options.rootDir),
  ]
  const files = [
    ...(await localImports(entries)),
    ...kitState(hamur).watchFiles,
    ...roots.flatMap((root) => ROOT_FILES.map((name) => join(root, name))),
  ]
  return [...new Set(files)].filter((file) => existsSync(file))
}

/** The files under `srcDir`, `serverDir`, `publicDir`, `shared/` of the app and of each layer, the server asset dirs, those that count in the `addWatchDir` dirs and the `addPublicAssets` files. */
async function listedFiles(hamur: HamurContext): Promise<Listing> {
  const { options } = hamur
  const sources = [
    { rootDir: options.rootDir, srcDir: options.srcDir, serverDir: options.serverDir, publicDir: options.publicDir },
    ...options.layers,
  ]
  const dirs = new Set([
    ...sources.flatMap((source) => [source.srcDir, source.serverDir, source.publicDir, join(source.rootDir, "shared")]),
    ...serverAssetMounts(hamur).flatMap((mount) => mount.dirs),
  ])
  const generated = [options.outputDir, options.buildDir, options.cacheDir]
  const kept = (file: string) => !isProbeFile(basename(file)) && !generated.some((dir) => isInside(file, dir))
  const listing: Listing = { files: new Set(), links: new Map() }
  const own: FileRules = {
    enters(dir) {
      const name = basename(dir)
      return name !== "node_modules" && (!name.startsWith(".") || name === ".well-known") && kept(dir)
    },
    counts: kept,
  }
  for (const dir of dirs) await listFiles(dir, own, listing)
  const named = namedDirs(kitState(hamur).watchDirs, generated)
  const rules: FileRules = {
    enters: (dir) => named.enters(dir),
    counts: (file) => !isProbeFile(basename(file)) && named.counts(file),
  }
  for (const dir of named.dirs) await listFiles(dir, rules, listing)
  for (const source of (await publicSources(hamur)).values())
    if (source.kind === "dir" && source.file) listing.files.add(source.file)
  return listing
}

/** Every file of the client, server and worker builds' metafile inputs and queried imports, with the nearest `package.json` of each. */
function builtInputs(hamur: HamurContext, metafiles: Array<Bun.BuildMetafile | undefined>): string[] {
  const { rootDir } = hamur.options
  const bundles = serverBundles(hamur)
  const bases = [rootDir, process.cwd(), ...(bundles ? [bundles.dir] : [])]
  const files = new Set<string>()
  for (const metafile of metafiles) {
    for (const input of Object.keys(metafile?.inputs ?? {})) {
      if (/^[\w-]+:/.test(input) && !/^[A-Za-z]:[\\/]/.test(input)) continue
      const path = input.split("?")[0]!
      const found = bases.map((base) => resolve(base, path)).find((file) => existsSync(file))
      if (found) files.add(found)
    }
  }
  const read = [...buildReads(hamur).files].map(fromRealPath([rootDir]))
  for (const file of [...workerInputs(hamur), ...queryInputs(hamur), ...read]) if (existsSync(file)) files.add(file)
  const manifests = new Map<string, string | undefined>()
  const nearest = (dir: string): string | undefined => {
    if (manifests.has(dir)) return manifests.get(dir)
    const own = join(dir, "package.json")
    const found = existsSync(own) ? own : dirname(dir) === dir ? undefined : nearest(dirname(dir))
    manifests.set(dir, found)
    return found
  }
  for (const file of [...files]) {
    const manifest = nearest(dirname(file))
    if (manifest) files.add(manifest)
  }
  return [...files]
}

const mapMatch = (match: FileMatch, path: (file: string) => string): FileMatch => ({
  ...match,
  parts: match.parts.map(({ cwd, glob }) => ({ cwd: path(cwd), glob })),
  without: match.without.map(path),
  skipDirs: match.skipDirs.map(path),
})

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string")

function isStoredMatch(value: unknown): value is StoredInputs["matches"][number] {
  if (typeof value !== "object" || value === null) return false
  const { match, found } = value as Record<string, unknown>
  if (typeof match !== "object" || match === null || !isStrings(found)) return false
  const { parts, without, dot, skipNames, skipDirs } = match as Record<string, unknown>
  return (
    Array.isArray(parts) &&
    parts.every((part) => isHashes(part) && "cwd" in part && "glob" in part) &&
    isStrings(without) &&
    typeof dot === "boolean" &&
    isStrings(skipNames) &&
    isStrings(skipDirs)
  )
}

const isHashes = (value: unknown): value is Record<string, string> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((hash) => typeof hash === "string")

function isExclusion(value: unknown): value is PrecacheExclusion {
  if (typeof value !== "object" || value === null) return false
  const { files, matched } = value as Record<string, unknown>
  return (
    isHashes(matched) &&
    typeof files === "object" &&
    files !== null &&
    Object.values(files).every((globs) => Array.isArray(globs) && globs.every((index) => typeof index === "number"))
  )
}

function isStored(value: unknown): value is StoredInputs {
  if (typeof value !== "object" || value === null) return false
  const { parts, files, inputs, matches, root, onDemand, precacheExclusion } = value as Record<string, unknown>
  return (
    isHashes(parts) &&
    isStrings(files) &&
    isHashes(inputs) &&
    Array.isArray(matches) &&
    matches.every(isStoredMatch) &&
    (root === undefined || typeof root === "string") &&
    (onDemand === null || onDemand === "useDraftMode" || onDemand === "bypassCache") &&
    (precacheExclusion === undefined || isExclusion(precacheExclusion))
  )
}

async function readStored(file: string): Promise<StoredInputs | undefined> {
  try {
    const value: unknown = await Bun.file(file).json()
    return isStored(value) ? value : undefined
  } catch {
    return undefined
  }
}

/** Why no archive has this key: the first key part that differs from the newest stored one. */
async function keyMiss(dir: string, parts: Record<string, string>): Promise<string> {
  const names = await readdir(dir).catch((): string[] => [])
  const archives = await Promise.all(
    names
      .filter((name) => name.endsWith(".tar"))
      .map(async (name) => ({ name, at: (await stat(join(dir, name)).catch(() => undefined))?.mtimeMs ?? 0 })),
  )
  for (const { name } of archives.toSorted((a, b) => b.at - a.at)) {
    const stored = await readStored(join(dir, `${name.slice(0, -".tar".length)}.inputs.json`))
    if (!stored) continue
    const changed = [...new Set([...Object.keys(parts), ...Object.keys(stored.parts)])]
      .toSorted()
      .find((part) => parts[part] !== stored.parts[part])
    return changed ? `the key part ${changed} differs from the newest archive's` : "no archive has this key"
  }
  return "no archive has this key"
}

/** Whether a file of the output holds `rootDir`, as written or as a JSON string: a config or env value under it, kept as it is. */
export async function holdsRoot(entries: Record<string, Blob>, rootDir: string): Promise<boolean> {
  const needles = [...new Set([rootDir, realPath(rootDir)].flatMap((dir) => [dir, JSON.stringify(dir).slice(1, -1)]))]
  for (const blob of Object.values(entries)) {
    const bytes = Buffer.from(await blob.arrayBuffer())
    if (needles.some((needle) => bytes.includes(needle))) return true
  }
  return false
}

async function outputFiles(outputDir: string): Promise<Record<string, Blob>> {
  const entries: Record<string, Blob> = {}
  for (const owned of OUTPUTS) {
    const path = join(outputDir, owned)
    const info = await stat(path).catch(() => undefined)
    if (info?.isFile()) entries[owned] = new Blob([await Bun.file(path).bytes()])
    if (!info?.isDirectory()) continue
    const found: Dirent[] = await readdir(path, { recursive: true, withFileTypes: true })
    for (const entry of found) {
      const file = join(entry.parentPath, entry.name)
      if (!entry.isFile() && !(entry.isSymbolicLink() && (await stat(file).catch(() => undefined))?.isFile())) continue
      entries[relative(outputDir, file).split(sep).join("/")] = new Blob([await Bun.file(file).bytes()])
    }
  }
  return entries
}

/** Keeps the `keep` newest archives by modification time, with their `.inputs.json`, and drops an index without its archive. */
export async function pruneBuildCache(dir: string, keep = KEEP): Promise<void> {
  const names = await readdir(dir).catch((): string[] => [])
  const archives = await Promise.all(
    names
      .filter((name) => name.endsWith(".tar"))
      .map(async (name) => ({ name, at: (await stat(join(dir, name)).catch(() => undefined))?.mtimeMs ?? 0 })),
  )
  const kept = new Set(
    archives
      .toSorted((a, b) => b.at - a.at)
      .slice(0, keep)
      .map(({ name }) => name.slice(0, -".tar".length)),
  )
  for (const name of names) {
    const key = name.endsWith(".tar")
      ? name.slice(0, -".tar".length)
      : name.endsWith(".inputs.json")
        ? name.slice(0, -".inputs.json".length)
        : undefined
    if (key !== undefined && !kept.has(key)) await rm(join(dir, name), { force: true })
  }
}

/** The build cache of this build, its key and the hashes of the files known before the bundlers run. */
export async function openBuildCache(hamur: HamurContext): Promise<BuildCache> {
  const { options } = hamur
  const dir = buildCacheDir(options.cacheDir)
  const parts = await buildCacheKeyParts(hamur)
  const key = sha256(canonical(parts))
  const archive = join(dir, `${key}.tar`)
  const index = join(dir, `${key}.inputs.json`)
  const shown = (file: string) => relative(options.rootDir, file).split(sep).join("/")
  const snapshot = async () => {
    const { files, links, unread } = await listedFiles(hamur)
    const listed = [...files].toSorted()
    const known = await hashFiles([...listed, ...(await fixedInputs(hamur))])
    for (const [link, target] of links) known.set(link, `link:${target}`)
    return { listed, known, unread }
  }
  const hashed: TraceArgs = {}
  const { listed, known, unread } = await hamur.trace.step(
    "cache/inputs",
    async () => {
      const inputs = await snapshot()
      hashed.files = inputs.known.size
      return inputs
    },
    hashed,
  )
  const generated = [options.outputDir, options.buildDir, options.cacheDir]
  const isGenerated = (file: string) => generated.some((dir) => file === dir || file.startsWith(`${dir}${sep}`))
  const portable = (file: string) => shown(fromRealPath([options.rootDir])(file))
  const counted = (found: Iterable<string>) =>
    [...found]
      .filter((file) => !isGenerated(file) && !isProbeFile(basename(file)))
      .map(portable)
      .toSorted()
  const miss = (reason: string) => ({ restored: false as const, reason })
  return {
    key,
    async restore() {
      const stored = await readStored(index)
      if (!stored || !(await Bun.file(archive).exists())) return miss(await keyMiss(dir, parts))
      if (stored.root !== undefined && stored.root !== realPath(options.rootDir))
        return miss(`the stored output holds its build directory ${stored.root}`)
      if (unread) return miss(`${shown(unread.dir)} could not be read (${unread.code})`)
      const files = new Set(listed.map(shown))
      const before = new Set(stored.files)
      const added = [...files].find((file) => !before.has(file))
      if (added) return miss(`${added} was added`)
      const removed = stored.files.find((file) => !files.has(file))
      if (removed) return miss(`${removed} was removed`)
      // a link that leads nowhere is listed and has no hash, so it is stored as no input
      for (const [file, hash] of known)
        if (hash !== "" && !Object.hasOwn(stored.inputs, shown(file))) return miss(`${shown(file)} is a new input`)
      for (const [name, hash] of Object.entries(stored.inputs)) {
        const file = resolve(options.rootDir, name)
        const now = known.get(file) ?? (await hashFile(file))
        if (now !== hash) return miss(now === "" ? `the input ${name} is gone` : `the input ${name} changed`)
      }
      for (const { match, found } of stored.matches) {
        const now = counted((await scanFiles(mapMatch(match, (path) => resolve(options.rootDir, path)))).keys())
        const added = now.find((file) => !found.includes(file))
        if (added) return miss(`${added} was added`)
        const removed = found.find((file) => !now.includes(file))
        if (removed) return miss(`${removed} was removed`)
      }
      try {
        const extracted: TraceArgs = {}
        await hamur.trace.step(
          "cache/extract",
          async () => {
            const bytes = await Bun.file(archive).bytes()
            extracted.bytes = bytes.length
            await new Bun.Archive(bytes).extract(options.outputDir)
          },
          extracted,
        )
      } catch (error) {
        for (const owned of OUTPUTS) await rm(join(options.outputDir, owned), { recursive: true, force: true })
        return miss(`the archive did not extract (${error instanceof Error ? error.message : String(error)})`)
      }
      hamur.precacheExclusion = stored.precacheExclusion
      const now = new Date()
      await utimes(archive, now, now).catch(() => {})
      return { restored: true as const, onDemand: stored.onDemand }
    },
    async store(metafiles, onDemand) {
      const current = await snapshot()
      if (
        unread ||
        current.unread ||
        listed.length !== current.listed.length ||
        listed.some((file, index) => file !== current.listed[index]) ||
        known.size !== current.known.size ||
        [...known].some(([file, hash]) => current.known.get(file) !== hash)
      ) {
        buildLogger("hamur").debug(
          "Build cache: inputs changed or could not be read during the build, skipping storage",
        )
        return
      }
      const hashes = new Map(known)
      const built = builtInputs(hamur, metafiles).filter((file) => !known.has(file) && !isGenerated(file))
      // a file under the output, build or cache directory is written by a build; what it is made from is in the key or the inputs
      for (const [file, hash] of await hamur.trace.step("store/inputs", () => hashFiles(built), {
        files: built.length,
      }))
        hashes.set(file, hash)
      const inputs = Object.fromEntries(
        [...hashes]
          .filter(([, hash]) => hash !== "")
          .map(([file, hash]) => [shown(file), hash] as const)
          .toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      )
      const suffix = `${process.pid}-${Math.random().toString(36).slice(2)}`
      try {
        await mkdir(dir, { recursive: true })
        // the old index goes first: a new archive beside it would pass the old index's checks
        await rm(index, { force: true })
        const written: TraceArgs = {}
        const root = await hamur.trace.step(
          "store/archive",
          async () => {
            const entries = await outputFiles(options.outputDir)
            const root = (await holdsRoot(entries, options.rootDir)) ? realPath(options.rootDir) : undefined
            await Bun.Archive.write(`${archive}.tmp-${suffix}`, entries)
            await rename(`${archive}.tmp-${suffix}`, archive)
            written.files = Object.keys(entries).length
            written.bytes = Bun.file(archive).size
            return root
          },
          written,
        )
        const { precacheExclusion } = hamur
        const stored: StoredInputs = {
          parts,
          files: listed.map(shown),
          inputs,
          matches: [...buildReads(hamur).matches.values()].map(({ match, found }) => ({
            match: mapMatch(match, portable),
            found: counted(found),
          })),
          ...(root ? { root } : {}),
          onDemand,
          ...(precacheExclusion ? { precacheExclusion } : {}),
        }
        await Bun.write(`${index}.tmp-${suffix}`, `${JSON.stringify(stored)}\n`)
        await rename(`${index}.tmp-${suffix}`, index)
      } catch (error) {
        buildLogger("hamur").warn(
          `Build cache: the build was not stored (${error instanceof Error ? error.message : String(error)})`,
        )
        return
      } finally {
        await rm(`${archive}.tmp-${suffix}`, { force: true })
        await rm(`${index}.tmp-${suffix}`, { force: true })
      }
      await pruneBuildCache(dir)
    },
  }
}
