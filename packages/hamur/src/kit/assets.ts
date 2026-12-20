import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { statSync } from "node:fs"
import { copyFile, mkdir, readdir } from "node:fs/promises"
import { dirname, extname, join, relative, resolve, sep } from "node:path"
import { shownPath } from "../config/errors.ts"
import { assetName, sha256Hex } from "../build/assets.ts"
import type { HamurContext } from "../build/context.ts"
import { publicDirs } from "../build/layers.ts"
import { assetsPath, publicPath } from "../build/shared.ts"
import { isPublicPath, resolveStaticPath, type StaticFile } from "../shared/static.ts"
import { assertNotAfterRead, kitState, runningHook, useHamur, withHamur } from "./context.ts"
import { addRouteRules } from "./kit.ts"

interface PublicDir {
  dir: string
  baseURL: string
  module?: string
}

interface Emitted {
  bytes: Uint8Array<ArrayBuffer>
  label: string
  at: number
  module?: string
}

interface AssetState {
  dirs: PublicDir[]
  emitted: Map<string, Emitted>
}

/** One public file of the output: where it comes from, as the collision message names it, and its bytes or file. */
export interface PublicSource {
  kind: "public" | "dir" | "emitted"
  label: string
  file?: string
  bytes?: Uint8Array<ArrayBuffer>
  module?: string
}

const states = new WeakMap<HamurContext, AssetState>()

function assetState(hamur: HamurContext): AssetState {
  let state = states.get(hamur)
  if (!state) states.set(hamur, (state = { dirs: [], emitted: new Map() }))
  return state
}

/** The public files are written after `prerender:done`; a call in a later hook would be lost. */
const AFTER_WRITE = new Set(["build:done", "dev:ready", "close"])

function assertBeforeWrite(fn: string): void {
  const hook = runningHook()?.name
  if (hook && AFTER_WRITE.has(hook))
    throw new DiagnosticError("HAMUR_E1269", diagnostic("HAMUR_E1269", { function: fn, hook }))
}

/** Runs `fn` and drops what it emitted: the `--check-links` pass runs `prerender:done` again after the files are written. */
export async function discardEmits(hamur: HamurContext, fn: () => Promise<void>): Promise<void> {
  const { emitted } = assetState(hamur)
  const before = new Set(emitted.keys())
  try {
    await fn()
  } finally {
    for (const key of [...emitted.keys()]) if (!before.has(key)) emitted.delete(key)
  }
}

function inModule(module: string | undefined): string {
  return module ? ` (module ${module})` : ""
}

/** Serves `dir` below `baseURL` (starts and ends with `/`, below `app.baseURL`); `maxAge` seconds makes the files immutable for that long. */
export function addPublicAssets({
  dir,
  baseURL = "/",
  maxAge,
}: {
  dir: string
  baseURL?: string
  maxAge?: number
}): void {
  assertNotAfterRead("addPublicAssets")
  const hamur = useHamur()
  if (typeof baseURL !== "string" || !baseURL.startsWith("/") || !baseURL.endsWith("/"))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addPublicAssets",
        subject: `baseURL ${JSON.stringify(baseURL)}`,
        problem: 'must start and end with "/"',
      }),
    )
  if (maxAge !== undefined && !(Number.isInteger(maxAge) && maxAge >= 0))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addPublicAssets",
        subject: "maxAge",
        problem: `must be a non-negative integer (got ${String(maxAge)})`,
      }),
    )
  const path = resolve(hamur.options.rootDir, dir)
  let isDirectory = false
  try {
    isDirectory = statSync(path).isDirectory()
  } catch {}
  if (!isDirectory)
    throw new DiagnosticError(
      "HAMUR_E1278",
      diagnostic("HAMUR_E1278", { function: "addPublicAssets", dir: JSON.stringify(dir) }),
    )
  const module = kitState(hamur).currentModule
  assetState(hamur).dirs.push({ dir: path, baseURL, ...(module ? { module } : {}) })
  if (maxAge !== undefined)
    addRouteRules({ [`${baseURL}**`]: { headers: { "cache-control": `public, max-age=${maxAge}, immutable` } } })
}

/** The `publicAssets` of the config, each as an `addPublicAssets` call made for the app, before any module runs. */
export async function addConfigPublicAssets(hamur: HamurContext): Promise<void> {
  await withHamur(hamur, () => {
    for (const entry of hamur.options.publicAssets) addPublicAssets(entry)
  })
}

function toBytes(data: string | Uint8Array): Uint8Array<ArrayBuffer> {
  return typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data)
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index])
}

function emit(fn: "emitPublicAsset" | "emitFile", path: string, data: string | Uint8Array): void {
  assertBeforeWrite(fn)
  const hamur = useHamur()
  const bytes = toBytes(data)
  const { emitted } = assetState(hamur)
  const known = emitted.get(path)
  if (known) {
    if (!sameBytes(known.bytes, bytes))
      throw new DiagnosticError("HAMUR_E1283", diagnostic("HAMUR_E1283", { function: fn, path: JSON.stringify(path) }))
    return
  }
  const module = kitState(hamur).currentModule
  emitted.set(path, { bytes, label: `${fn}${inModule(module)}`, at: Date.now(), ...(module ? { module } : {}) })
}

/** Writes `data` at the fixed public path `path` (below `app.baseURL`, starting with `/`). */
export function emitPublicAsset(path: string, data: string | Uint8Array): void {
  if (typeof path !== "string" || !path.startsWith("/"))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "emitPublicAsset",
        subject: `path ${JSON.stringify(path)}`,
        problem: 'must start with "/"',
      }),
    )
  const file = resolveStaticPath(path)
  if (file === undefined)
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "emitPublicAsset",
        subject: `path ${JSON.stringify(path)}`,
        problem: "is not a publishable file path",
      }),
    )
  emit("emitPublicAsset", `/${file}`, data)
}

/** Writes `data` as `<name>-<8 hex of SHA-256>.<ext>` below `app.buildAssetsDir` and returns its URL. */
export async function emitFile({ name, source }: { name: string; source: string | Uint8Array }): Promise<string> {
  if (typeof name !== "string" || name === "" || extname(name) === "")
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", { fn: "emitFile", name: JSON.stringify(name), rule: "needs an extension" }),
    )
  const hamur = useHamur()
  const bytes = toBytes(source)
  const fileName = assetName(name, sha256Hex(bytes))
  emit("emitFile", `/${assetsPath(hamur)}${fileName}`, bytes)
  return `${publicPath(hamur)}${fileName}`
}

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .filter(isPublicPath)
    .toSorted()
}

/**
 * Every public file of the output below `app.baseURL`, `/<path>` to its source: `public/` of the app, then of each layer (the app's file wins a path), then the `addPublicAssets` dirs in call order,
 * then the emitted assets. One path from two sources fails the build naming both.
 */
export async function publicSources(hamur: HamurContext): Promise<Map<string, PublicSource>> {
  const { rootDir } = hamur.options
  const state = assetState(hamur)
  const table = new Map<string, PublicSource>()
  const add = (path: string, source: PublicSource) => {
    const other = table.get(path)
    if (other)
      throw new DiagnosticError(
        "HAMUR_E1284",
        diagnostic("HAMUR_E1284", { path, first: other.label, second: source.label }),
      )
    table.set(path, source)
  }
  for (const publicDir of publicDirs(hamur.options)) {
    for (const rel of await listFiles(publicDir)) {
      if (table.has(`/${rel}`)) continue
      const file = join(publicDir, ...rel.split("/"))
      add(`/${rel}`, { kind: "public", label: shownPath(rootDir, file), file })
    }
  }
  for (const { dir, baseURL, module } of state.dirs) {
    for (const rel of await listFiles(dir)) {
      const file = join(dir, ...rel.split("/"))
      add(`${baseURL}${rel}`, {
        kind: "dir",
        label: `${shownPath(rootDir, file)} (addPublicAssets${module ? `, module ${module}` : ""})`,
        file,
        ...(module ? { module } : {}),
      })
    }
  }
  for (const [path, { bytes, label, module }] of state.emitted)
    add(path, { kind: "emitted", label, bytes, ...(module ? { module } : {}) })
  return table
}

/** The file that `path` (below `app.baseURL`, starting with `/`) names in `public/` of the app or a layer, or in an `addPublicAssets` dir; `undefined` when none does. */
export function publicFileAt(hamur: HamurContext, path: string): string | undefined {
  const name = resolveStaticPath(path)
  if (name === undefined) return undefined
  const isFile = (file: string): boolean => {
    try {
      return statSync(file).isFile()
    } catch {
      return false
    }
  }
  const segments = name.split("/")
  for (const dir of publicDirs(hamur.options)) {
    const file = join(dir, ...segments)
    if (isFile(file)) return file
  }
  for (const { dir, baseURL } of assetState(hamur).dirs) {
    if (!path.startsWith(baseURL) || path.length === baseURL.length) continue
    const inside = resolveStaticPath(`/${path.slice(baseURL.length)}`)
    if (inside === undefined) continue
    const file = join(dir, ...inside.split("/"))
    if (isFile(file)) return file
  }
  return undefined
}

/** Whether `path` (below `app.baseURL`, starting with `/`) names a file of `public/`, of an `addPublicAssets` dir or an emitted asset. */
export function hasPublicFile(hamur: HamurContext, path: string): boolean {
  const name = resolveStaticPath(path)
  return name !== undefined && (assetState(hamur).emitted.has(`/${name}`) || publicFileAt(hamur, path) !== undefined)
}

/** One public file `hamur dev` serves; `path` is below `app.baseURL` and starts with `/`. */
export interface DevPublicAsset {
  path: string
  source: "public" | "dir" | "emitted"
  file?: string
  bytes?: Uint8Array
  module?: string
}

/** Every public file: `public/`, the `addPublicAssets` dirs and the emitted assets, sorted by path. Needs an active context. */
export async function useDevPublicAssets(): Promise<DevPublicAsset[]> {
  const table = await publicSources(useHamur())
  return [...table]
    .map(([path, { kind, file, bytes, module }]) => ({
      path,
      source: kind,
      ...(file ? { file } : {}),
      ...(bytes ? { bytes } : {}),
      ...(module ? { module } : {}),
    }))
    .toSorted((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
}

/** Copies the `addPublicAssets` files into `.output/public`; run with the copy of `public/`. */
export async function copyModulePublic(hamur: HamurContext, target: string): Promise<void> {
  for (const [path, { kind, file }] of await publicSources(hamur)) {
    if (kind !== "dir" || !file) continue
    const to = join(target, ...path.slice(1).split("/"))
    await mkdir(dirname(to), { recursive: true })
    await copyFile(file, to)
  }
}

/** Writes the emitted assets into `.output/public`; run after `prerender:done`. */
export async function writeEmitted(hamur: HamurContext, target: string): Promise<void> {
  for (const [path, { bytes }] of await publicSources(hamur)) {
    if (!bytes) continue
    const to = join(target, ...path.slice(1).split("/"))
    await mkdir(dirname(to), { recursive: true })
    await Bun.write(to, bytes)
  }
}

/** `hamur dev`: the emitted asset or `addPublicAssets` file at `path` (below `app.baseURL`, no leading `/`); emitted assets come from memory. */
export async function readModuleAsset(hamur: HamurContext, path: string): Promise<StaticFile | undefined> {
  const url = `/${path}`
  const state = assetState(hamur)
  const emitted = state.emitted.get(url)
  if (emitted) {
    const { bytes, at } = emitted
    return {
      size: bytes.length,
      mtimeMs: at,
      open: (range) => new Blob([range ? bytes.subarray(range.start, range.end + 1) : bytes]),
    }
  }
  for (const { dir, baseURL } of state.dirs) {
    if (!url.startsWith(baseURL) || url.length === baseURL.length) continue
    const file = Bun.file(join(dir, ...url.slice(baseURL.length).split("/")))
    const info = await file.stat().catch(() => undefined)
    if (info?.isFile())
      return {
        size: info.size,
        mtimeMs: info.mtimeMs,
        open: (range) => (range ? file.slice(range.start, range.end + 1) : file),
      }
  }
  return undefined
}
