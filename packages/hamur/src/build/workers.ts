import { PlacedError, placeOf } from "./error-place.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { existsSync, statSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, extname, join, relative, resolve } from "node:path"
import { shownPath } from "../config/errors.ts"
import { mapImport } from "./imports.ts"
import { fileHash } from "./assets.ts"
import { sha256Hex, publicPath } from "./asset-name.ts"
import { parseFirst, position } from "./asset-url.ts"
import { editShifts, WORKER_PLACEHOLDER, withoutTrailer } from "./chunks.ts"
import type { HamurContext } from "./context.ts"
import { importScanOf } from "./import-guard.ts"
import { fromRealPath, metafilePath, realPath } from "./paths.ts"
import { SCRIPT_EXTENSIONS } from "./query.ts"
import { basePublicPath, runBuild } from "./shared.ts"
import { applyEdits, closing, findCalls, mask, members, type Edit } from "./source-scan.ts"
import { chainPlugin, type ChainStep } from "./transform-chain.ts"
import { shiftMappings, throughInlineMaps, withIgnoreList, type SourceMapV3 } from "../shared/sourcemap.ts"

const SCRIPT = /\.[cm]?[jt]sx?$/
const COMPILED = /\.(?:[cm]?[jt]sx?|vue|svelte|mdx)$/
const FROM_DISK = /\.(?:[cm]?[jt]sx?|mdx)$/
const CONSTRUCTOR = /new\s+(?:Shared)?Worker\s*\(/
// The release build rewrites the literal source text of an import.meta.url read, so it is never written whole.
const BASE = ["import", "meta", "url"].join(".")

interface WorkerState {
  /** Build: the worker file of each placeholder key. */
  keys: Map<string, string>
  /** Dev: the worker file of each `/_hamur/worker/<hash>.js`. */
  paths: Map<string, string>
  /** Build: the keys whose text the client chunk embeds (`?worker&inline`) instead of linking a worker file. */
  inline: Set<string>
  /** Build: the real path of every file a worker build read, for the build cache. */
  inputs: Set<string>
}

const states = new WeakMap<HamurContext, WorkerState>()

function workerState(hamur: HamurContext): WorkerState {
  let state = states.get(hamur)
  if (!state) states.set(hamur, (state = { keys: new Map(), paths: new Map(), inline: new Set(), inputs: new Set() }))
  return state
}

const below = (hamur: HamurContext, file: string) =>
  relative(realPath(hamur.options.rootDir), realPath(file)).split("\\").join("/")

/** The name of a worker chunk, from the text written. */
export function workerChunkName(text: string, salt = ""): string {
  return `${fileHash(text, salt)}.js`
}

/** Dev: the file `/_hamur/worker/<hash>.js` builds, once a transform or `?worker` wrote that URL. */
export function devWorkerFile(hamur: HamurContext, hash: string): string | undefined {
  return workerState(hamur).paths.get(hash)
}

/**
 * The URL a worker constructor gets: in dev `/_hamur/worker/<8 hex of the path below rootDir>.js`, which the runner builds on
 * request; in a build the placeholder `__HAMUR_WORKER_<key>__`, which `stableChunks` replaces with the worker chunk's URL, or with
 * its text for the `inline` form.
 */
export function workerUrl(hamur: HamurContext, file: string, form: "url" | "inline" = "url"): string {
  const state = workerState(hamur)
  const path = below(hamur, file)
  if (hamur.options.dev) {
    const hash = sha256Hex(path)
    state.paths.set(hash, file)
    return `${publicPath(hamur)}worker/${hash}.js`
  }
  const key = sha256Hex(`${path}\0${form}`)
  state.keys.set(key, file)
  if (form === "inline") state.inline.add(key)
  return `__HAMUR_WORKER_${key}__`
}

type Literal = string | number | boolean | null

/** The members of an object literal whose keys are names or strings and whose values are literals; `undefined` for anything else. */
function literalObject(
  code: string,
  masked: string,
  start: number,
  end: number,
): Array<{ key: string; value: Literal; at: number }> | undefined {
  const raw = masked.slice(start, end)
  const open = start + raw.length - raw.trimStart().length
  if (masked[open] !== "{" || closing(masked, open) !== start + raw.trimEnd().length - 1) return undefined
  const found: Array<{ key: string; value: Literal; at: number }> = []
  for (const member of members(masked, open, closing(masked, open))) {
    const colon = masked.indexOf(":", member.start)
    if (colon === -1 || colon >= member.end) return undefined
    const keyRaw = code.slice(member.start, colon)
    const keyText = keyRaw.trim()
    const keyAt = member.start + keyRaw.length - keyRaw.trimStart().length
    const valueRaw = code.slice(colon + 1, member.end)
    const valueText = valueRaw.trim()
    const at = colon + 1 + valueRaw.length - valueRaw.trimStart().length
    let key: string
    if (/^[A-Za-z_$][\w$]*$/.test(keyText)) key = keyText
    else {
      const parsed = parseFirst(keyText, masked.slice(keyAt, keyAt + keyText.length))
      if (!parsed || parsed.quasis.length !== 1) return undefined
      key = parsed.quasis[0]!
    }
    let value: Literal
    if (valueText === "true" || valueText === "false") value = valueText === "true"
    else if (valueText === "null") value = null
    else if (/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(valueText)) value = Number(valueText)
    else {
      const parsed = parseFirst(valueText, masked.slice(at, at + valueText.length))
      if (!parsed || parsed.quasis.length !== 1) return undefined
      value = parsed.quasis[0]!
    }
    found.push({ key, value, at })
  }
  return found
}

/**
 * `new Worker(new URL("<literal>", import.meta.url), <options>?)` and the `SharedWorker` form, with options absent or
 * an object literal of literal values, become `new Worker("<worker URL>", { type: "module", ...<options> })`. A literal that names
 * no script, and every other form, is left as written. `type: "classic"` fails. `undefined` when nothing changes.
 */
export function rewriteWorkers(code: string, file: string, jsx: boolean, hamur: HamurContext): string | undefined {
  const { rootDir } = hamur.options
  const masked = mask(code, { jsx })
  const shown = fromRealPath([rootDir])(file)
  const edits: Edit[] = []
  for (const call of findCalls(masked, ["new\\s+(?:Shared)?Worker"])) {
    const args = members(masked, call.open, call.close)
    if (args.length < 1 || args.length > 2) continue
    const first = masked.slice(args[0]!.start, args[0]!.end)
    const inner = findCalls(first, ["new\\s+URL"])[0]
    if (!inner || first.slice(0, inner.start).trim() !== "" || first.slice(inner.close + 1).trim() !== "") continue
    const open = args[0]!.start + inner.open
    const urlArgs = members(masked, open, args[0]!.start + inner.close)
    if (urlArgs.length !== 2 || masked.slice(urlArgs[1]!.start, urlArgs[1]!.end).replace(/\s+/g, "") !== BASE) continue
    const raw = code.slice(urlArgs[0]!.start, urlArgs[0]!.end)
    const lead = raw.length - raw.trimStart().length
    const literal = raw.trim()
    const parsed = parseFirst(
      literal,
      masked.slice(urlArgs[0]!.start + lead, urlArgs[0]!.start + lead + literal.length),
    )
    if (!parsed || parsed.quasis.length !== 1) continue
    const spec = parsed.quasis[0]!
    let target: string | undefined
    if (spec.startsWith("./") || spec.startsWith("../")) target = resolve(dirname(file), spec)
    else if (mapImport(spec, file) !== spec) target = mapImport(spec, file)
    if (target === undefined || !SCRIPT_EXTENSIONS.has(extname(target).slice(1).toLowerCase())) continue
    try {
      if (!statSync(target).isFile()) continue
    } catch {
      continue
    }
    const options = args[1] ? literalObject(code, masked, args[1].start, args[1].end) : []
    if (!options) continue
    const classic = options.find((option) => option.key === "type" && option.value === "classic")
    if (classic)
      throw new PlacedError(
        "HAMUR_E1452",
        diagnostic("HAMUR_E1452", {}),
        placeOf(rootDir, shown, position(code, classic.at)),
      )
    const rest = args[1] ? `, ...${code.slice(args[1].start, args[1].end).trim()}` : ""
    const callee = code.slice(call.start, call.open).trimEnd()
    edits.push({
      start: call.start,
      end: call.close + 1,
      text: `${callee}(${JSON.stringify(workerUrl(hamur, target))}, { type: "module"${rest} })`,
    })
  }
  return edits.length ? applyEdits(code, edits) : undefined
}

/** `hamur:worker`, in the client and worker builds only; server bundles leave `new Worker(…)` as written. */
export function workerStep(hamur: HamurContext): ChainStep {
  return {
    name: "hamur:worker",
    files: SCRIPT,
    code: CONSTRUCTOR,
    sees: (path, namespace, loaded) => namespace === "file" && (loaded ? COMPILED : FROM_DISK).test(path),
    transform: (code, { path, loader }) => rewriteWorkers(code, path, loader !== "ts", hamur),
  }
}

const GUARDS = new Set(["hamur-preprocessor-guard", "hamur-loader-guard", "hamur-query-guard"])

/**
 * `build.worker.plugins` go after the client's plugins but before its guards, which refuse an import no earlier plugin resolved; the
 * import scan reads each file they load.
 */
function withWorkerPlugins(
  hamur: HamurContext,
  clientPlugins: readonly Bun.BunPlugin[],
  given: readonly Bun.BunPlugin[],
): Bun.BunPlugin[] {
  const scan = importScanOf(clientPlugins)
  const extra = scan
    ? given.map((plugin) =>
        chainPlugin([scan], plugin, { target: "client", dev: hamur.options.dev, rootDir: hamur.options.rootDir }),
      )
    : [...given]
  const at = clientPlugins.findIndex((plugin) => GUARDS.has(plugin.name))
  return at === -1
    ? [...clientPlugins, ...extra]
    : [...clientPlugins.slice(0, at), ...extra, ...clientPlugins.slice(at)]
}

/** The worker build's options from the client build's: one ES module, the client's `minify`, `define`, plugins and conditions, then `build.worker.plugins`. */
export function workerBuildConfig(
  hamur: HamurContext,
  file: string,
  client: Bun.BuildConfig,
  sourcemap: boolean,
  entry = file,
): Bun.BuildConfig {
  const given =
    client.conditions === undefined ? [] : Array.isArray(client.conditions) ? client.conditions : [client.conditions]
  const conditions = [...new Set([...given, ...(hamur.options.build.conditions.client ?? [])])]
  return {
    entrypoints: [entry],
    target: "browser",
    format: "esm",
    splitting: false,
    ...(client.minify !== undefined ? { minify: client.minify } : {}),
    define: { ...client.define, "import.meta.worker": "true" },
    conditions: ["worker", ...conditions.filter((condition) => condition !== "worker")],
    plugins: withWorkerPlugins(hamur, client.plugins ?? [], hamur.options.build.worker.plugins),
    ...(client.jsx ? { jsx: client.jsx } : {}),
    ...(client.publicPath ? { publicPath: client.publicPath } : {}),
    sourcemap: sourcemap ? "external" : "none",
    metafile: true,
  }
}

export interface BuiltWorker {
  code: string
  map?: string
  /** The real path of every file the build read. */
  inputs: string[]
  /** Assets Bun wrote next to the entry, by output path. */
  assets: Array<{ path: string; bytes: Uint8Array }>
}

/** Runs one worker build; fails when it emits CSS, which a worker has no document for. */
export async function runWorkerBuild(
  hamur: HamurContext,
  config: Bun.BuildConfig,
  file = config.entrypoints[0]!,
  kind = "a worker",
): Promise<BuiltWorker> {
  const { rootDir } = hamur.options
  const output = await runBuild(config, "worker", hamur)
  const absolute = (input: string) =>
    realPath([metafilePath(input), resolve(rootDir, input)].find((path) => existsSync(path)) ?? resolve(input))
  const inputs = Object.keys(output.metafile?.inputs ?? {})
    .filter((input) => !/^[\w-]+:/.test(input) || /^[A-Za-z]:[\\/]/.test(input))
    .map(absolute)
  const shown = (path: string) => shownPath(rootDir, fromRealPath([rootDir])(path))
  const css = output.outputs.some((artifact) => artifact.path.endsWith(".css"))
  if (css) {
    const sheet = inputs.find((input) => input.endsWith(".css"))
    throw new DiagnosticError(
      "HAMUR_E1453",
      diagnostic("HAMUR_E1453", { file: shown(file), sheet: sheet ? shown(sheet) : "CSS", kind }),
    )
  }
  const entry = output.outputs.find((artifact) => artifact.kind === "entry-point")
  if (!entry) throw new Error(`The worker build of ${shown(file)} wrote no output.`)
  const external = output.outputs.find((artifact) => artifact.kind === "sourcemap")
  const written = external && (JSON.parse(await external.text()) as SourceMapV3)
  const map = written && !hamur.options.dev ? throughInlineMaps(written) : written
  const assets = await Promise.all(
    output.outputs
      .filter((artifact) => artifact.kind === "asset")
      .map(async (artifact) => ({ path: artifact.path.replace(/^\.\//, ""), bytes: await artifact.bytes() })),
  )
  return {
    code: withoutTrailer(await entry.text()),
    ...(map
      ? {
          map: JSON.stringify(hamur.options.build.sourcemapIgnoreList === false ? map : withIgnoreList(map)),
        }
      : {}),
    inputs,
    assets,
  }
}

export const workerInputs = (hamur: HamurContext): string[] => [...workerState(hamur).inputs]

/** The placeholder keys a text holds. */
export function workerKeys(code: string): string[] {
  return [...new Set([...code.matchAll(WORKER_PLACEHOLDER)].map((found) => found[2]!))]
}

/** The files of the workers whose placeholder `code` holds in the URL form, which needs a script file of its own. */
export function urlWorkerFiles(hamur: HamurContext, code: string): string[] {
  const { keys, inline } = workerState(hamur)
  return workerKeys(code).flatMap((key) => (inline.has(key) ? [] : (keys.get(key) ?? [])))
}

/** Each placeholder of `code` that `urls` holds a URL for, as the edit that writes it. */
function workerEdits(code: string, urls: ReadonlyMap<string, string>): Edit[] {
  return [...code.matchAll(WORKER_PLACEHOLDER)].flatMap((found) => {
    const url = urls.get(found[2]!)
    return url === undefined
      ? []
      : [{ start: found.index, end: found.index + found[0].length, text: JSON.stringify(url) }]
  })
}

/** `code` with each placeholder replaced by the URL `urls` holds for its key. */
export function replaceWorkerPlaceholders(code: string, urls: ReadonlyMap<string, string>): string {
  return applyEdits(code, workerEdits(code, urls))
}

/** The map of `code`, moved by the URLs written into it. */
function shiftedMap(map: string, code: string, urls: ReadonlyMap<string, string>): string {
  const parsed = JSON.parse(map) as SourceMapV3
  return JSON.stringify({
    ...parsed,
    mappings: shiftMappings(parsed.mappings, editShifts(code, workerEdits(code, urls))),
  })
}

/**
 * After the client build and before `stableChunks`, builds each worker whose placeholder a client chunk holds, leaf
 * first, and writes it as `worker-<hash>.js` in `outdir`. Returns the URL of each key for the chunk pass.
 */
export async function buildWorkers(
  hamur: HamurContext,
  metafile: Bun.BuildMetafile,
  client: Bun.BuildConfig & { outdir: string },
): Promise<Map<string, string>> {
  const { rootDir } = hamur.options
  const { keys, inline, inputs } = workerState(hamur)
  const base = basePublicPath(hamur)
  const linked = client.sourcemap === "linked" || client.sourcemap === true
  const maps = linked || client.sourcemap === "external"
  const shown = (file: string) => shownPath(rootDir, fromRealPath([rootDir])(file))
  const urls = new Map<string, string>()
  const codes = await Promise.all(
    Object.keys(metafile.outputs)
      .filter((path) => path.endsWith(".js"))
      .map((path) => readFile(join(client.outdir, path.replace(/^\.\//, "")), "utf8")),
  )

  const visit = async (key: string, stack: string[]): Promise<void> => {
    if (urls.has(key)) return
    const file = keys.get(key)
    if (file === undefined) throw new Error(`The client build holds the placeholder of an unknown worker (${key}).`)
    if (stack.includes(key))
      throw new DiagnosticError(
        "HAMUR_E1454",
        diagnostic("HAMUR_E1454", {
          cycle: [...stack.slice(stack.indexOf(key)), key].map((step) => shown(keys.get(step)!)).join(" → "),
        }),
      )
    const embedded = inline.has(key)
    const built = await runWorkerBuild(hamur, workerBuildConfig(hamur, file, client, maps && !embedded))
    for (const input of built.inputs) inputs.add(input)
    for (const nested of workerKeys(built.code)) await visit(nested, [...stack, key])
    const body = replaceWorkerPlaceholders(built.code, urls)
    const name = workerChunkName(body, hamur.options.build.hashSalt)
    const map = !embedded && maps && built.map ? shiftedMap(built.map, built.code, urls) : undefined
    await mkdir(client.outdir, { recursive: true })
    await Promise.all([
      ...(embedded
        ? []
        : [
            writeFile(
              join(client.outdir, name),
              linked && map ? `${body.replace(/\n*$/, "\n")}//# sourceMappingURL=${base}${name}.map\n` : body,
            ),
          ]),
      ...(map ? [writeFile(join(client.outdir, `${name}.map`), map)] : []),
      ...built.assets.map(async (asset) => {
        await mkdir(dirname(join(client.outdir, asset.path)), { recursive: true })
        await writeFile(join(client.outdir, asset.path), asset.bytes)
      }),
    ])
    urls.set(key, embedded ? body : `${base}${name}`)
  }
  for (const key of new Set(codes.flatMap(workerKeys))) await visit(key, [])
  return urls
}
