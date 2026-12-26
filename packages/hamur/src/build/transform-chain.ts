import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import type { BunPlugin, OnLoadCallback, OnLoadResult, PluginBuilder, PluginConstraints } from "bun"
import { shownPath } from "../config/errors.ts"
import { buildLogger } from "../log/index.ts"
import { composeMappings, decodeInlineMap, splitInlineMap, type SourceMapV3 } from "../shared/sourcemap.ts"
import { buildConditions } from "./imports.ts"
import { fromRealPath, realPath } from "./paths.ts"
import { VIRTUAL_NAMESPACE, type BuildTarget } from "./vfs.ts"

export interface TransformContext {
  /** The absolute path; `<namespace>:<path>` for a module of another namespace. */
  id: string
  /** The language of the code now: `"tsx"` for a `.tsx` page, `"ts"` for vue's output, `"css"`, … */
  loader: Bun.Loader
  /** Worker builds are `"client"`. */
  target: BuildTarget
  dev: boolean
}

export type TransformResult =
  string | { code: string; map?: SourceMapV3 | string | null; loader?: Bun.Loader } | null | undefined

export interface TransformOptions {
  name: string
  filter?: { id?: RegExp; code?: RegExp }
  /** Default `"both"`. */
  target?: "client" | "server" | "both"
  enforce?: "pre" | "post"
  /** Part of `hamur dev`'s cache key for module `id`: changes when the output depends on more than the code, such as a file the transform reads. */
  version?(id: string): number | string
  transform(code: string, ctx: TransformContext): TransformResult | Promise<TransformResult>
}

export const onTarget = (target: TransformOptions["target"], side: BuildTarget): boolean =>
  target === undefined || target === "both" || target === side

export interface StepContext extends TransformContext {
  /** The loader’s original inline source map, before the chain splits it off. */
  inlineMap?: string
  path: string
  namespace: string
  /** The file's text as read from disk when no plugin loaded it; `undefined` for a plugin's `onLoad` result. Always set for a check. */
  source?: string
  rootDir: string
  /** What the build that loads the module reads `package.json` `imports` with; `undefined` when its config is not known. */
  conditions?: ReadonlySet<string>
}

/** One step of the transform chain. */
export interface ChainStep {
  name: string
  /** What files no plugin loads may need this step; `sees` decides. */
  files: RegExp
  /** Whether the step runs on the module, decided before a file is read; `loaded` when the code is a plugin's `onLoad` result. */
  sees(path: string, namespace: string, loaded: boolean): boolean
  /** Tested on the code before `transform`; for a check, on `ctx.source`. */
  code?: RegExp
  /** Reads, may throw or warn, never changes anything; runs after every transform, on each load, outside the cache. */
  check?: true
  /** Part of the cache key: changes when state the step reads (not only the incoming `code`) changes. */
  version?(id: string, code: string): number | string
  transform(code: string, ctx: StepContext): TransformResult | Promise<TransformResult>
  /** The text of the file as written, with what the step keeps from the browser taken out: for the source map and the recording. */
  source?(text: string, ctx: StepContext): string
}

export interface ChainOptions {
  target: BuildTarget
  dev: boolean
  rootDir: string
  cache?: ChainCache
  inspect?: InspectStore
}

/** One applied step: the loader it received, the text it returned and its time. */
export interface InspectStep {
  name: string
  loader: Bun.Loader
  code: string
  ms: number
}

/** What the chain did to one module on one side: the text and loader it started from and each step that returned a result. */
export interface InspectEntry {
  id: string
  target: BuildTarget
  loader: Bun.Loader
  input: string
  steps: InspectStep[]
}

/** The last run per module and side, replaced by the next one: the recording holds at most the modules a build loaded. */
export type InspectStore = Map<string, InspectEntry>

export const createInspectStore = (): InspectStore => new Map()

export const inspectKey = (target: BuildTarget, id: string): string => `${target}\0${id}`

export const inspectFinal = (entry: InspectEntry): string => entry.steps.at(-1)?.code ?? entry.input

type ChainResult = { code: string; loader: Bun.Loader } | undefined

/** One entry per module and target: an edit replaces it, so the cache holds at most the files the dev process has loaded. */
export type ChainCache = Map<string, { key: string; out: ChainResult }>

export const createChainCache = (): ChainCache => new Map()

const cacheKey = (steps: readonly ChainStep[], content: string, ctx: StepContext): string =>
  `${Bun.hash(content).toString(36)}:${content.length}:${ctx.loader}:${steps.map((step) => `${step.name}@${step.version?.(ctx.id, content) ?? ""}`).join(",")}`

const SCRIPT_LOADERS: Record<string, Bun.Loader> = {
  js: "js",
  mjs: "js",
  cjs: "js",
  jsx: "jsx",
  ts: "ts",
  mts: "ts",
  cts: "ts",
  tsx: "tsx",
}
const SCRIPT = /\.([cm]?[jt]sx?)$/
const LOADERS: readonly Bun.Loader[] = [
  "js",
  "jsx",
  "ts",
  "tsx",
  "css",
  "json",
  "text",
  "jsonc",
  "toml",
  "yaml",
  "xml",
  "html",
  "file",
  "napi",
  "wasm",
]
const BINARY_LOADERS = new Set<Bun.Loader>(["file", "napi", "wasm"])
/** Hamur's value namespaces: their modules are generated values, never source. */
const VALUE_NAMESPACES = new Set(["hamur-query", "hamur-asset", "hamur-wasm"])
const MAP_COMMENT = "//# sourceMappingURL=data:application/json;base64,"

export function scriptLoader(path: string): Bun.Loader | undefined {
  return SCRIPT_LOADERS[SCRIPT.exec(path)?.[1] ?? ""]
}

/** `pattern.test(text)` from the start, whatever a `g` or `y` flag left in `lastIndex`. */
export function matches(pattern: RegExp, text: string): boolean {
  pattern.lastIndex = 0
  return pattern.test(text)
}

function toMap(map: SourceMapV3 | string): SourceMapV3 {
  return typeof map === "string" ? (JSON.parse(map) as SourceMapV3) : map
}

function compose(outer: SourceMapV3, inner: SourceMapV3): SourceMapV3 {
  return {
    version: 3,
    sources: inner.sources,
    ...(inner.sourcesContent ? { sourcesContent: inner.sourcesContent } : {}),
    ...(inner.sourceRoot ? { sourceRoot: inner.sourceRoot } : {}),
    names: outer.names ?? [],
    mappings: composeMappings(outer.mappings, inner.mappings),
  }
}

/**
 * Runs `steps` in order on `content`: the trailing inline map is taken off first, composed with each step's map and put back
 * as one inline map. `undefined` when no step changed the code or the loader.
 */
export async function runChain(
  steps: readonly ChainStep[],
  content: string,
  ctx: StepContext,
  cache?: ChainCache,
  inspect?: InspectStore,
): Promise<ChainResult> {
  const transforms = steps.filter((step) => !step.check)
  const out = transforms.length ? await cached(transforms, content, ctx, cache, inspect) : undefined
  const checks = steps.filter((step) => step.check)
  if (checks.length) await runChecks(checks, out ? out.code : content, { ...ctx, loader: out?.loader ?? ctx.loader })
  return out
}

async function cached(
  steps: readonly ChainStep[],
  content: string,
  ctx: StepContext,
  cache?: ChainCache,
  inspect?: InspectStore,
): Promise<ChainResult> {
  if (!cache) return chain(steps, content, ctx, inspect)
  const slot = `${ctx.target}\0${ctx.id}`
  const key = cacheKey(steps, content, ctx)
  const hit = cache.get(slot)
  if (hit?.key === key) return hit.out
  const out = await chain(steps, content, ctx, inspect)
  cache.set(slot, { key, out })
  return out
}

/** The checks on the final code, with `source` the file as written; a file that cannot be read is not checked. */
async function runChecks(checks: readonly ChainStep[], code: string, ctx: StepContext): Promise<void> {
  const source =
    ctx.source ??
    (ctx.namespace === "file"
      ? await Bun.file(ctx.path)
          .text()
          .catch(() => undefined)
      : code)
  if (source === undefined) return
  for (const check of checks) {
    if (check.code && !matches(check.code, source)) continue
    if ((await check.transform(code, { ...ctx, source })) !== undefined)
      throw new DiagnosticError("HAMUR_E1392", diagnostic("HAMUR_E1392", { name: JSON.stringify(check.name) }))
  }
}

async function chain(
  steps: readonly ChainStep[],
  content: string,
  ctx: StepContext,
  inspect?: InspectStore,
): Promise<ChainResult> {
  const timings: string[] = []
  const trace: InspectStep[] = []
  const out = await apply(steps, content, ctx, timings, trace)
  if (inspect) {
    const own = steps.filter((step) => step.source)
    const { code } = splitInlineMap(content)
    inspect.set(inspectKey(ctx.target, realPath(ctx.id)), {
      id: ctx.id,
      target: ctx.target,
      loader: ctx.loader,
      input: await recorded(own, code, ctx.loader, ctx),
      steps: await Promise.all(
        trace.map(async (step, index) => ({
          ...step,
          code: await recorded(own, step.code, trace[index + 1]?.loader ?? out?.loader ?? ctx.loader, ctx),
        })),
      ),
    })
  }
  if (timings.length && ctx.dev) {
    const log = buildLogger("hamur")
    if (log.enabled("debug"))
      log.debug(
        `transforms ${shownPath(ctx.rootDir, fromRealPath([ctx.rootDir])(ctx.id))} (${ctx.target}): ${timings.join(", ")}`,
      )
  }
  return out
}

/** `code` of a recorded step as `own`, the steps that keep something from the browser, leave it; empty where one refuses it. */
async function recorded(own: readonly ChainStep[], code: string, loader: Bun.Loader, ctx: StepContext) {
  for (const step of own) {
    try {
      const out = await step.transform(code, { ...ctx, loader })
      if (typeof out === "string") code = out
    } catch {
      return ""
    }
  }
  return code
}

async function apply(
  steps: readonly ChainStep[],
  content: string,
  ctx: StepContext,
  timings: string[],
  trace: InspectStep[],
): Promise<ChainResult> {
  const incoming = splitInlineMap(content)
  if (ctx.dev && ctx.target === "client" && incoming.encoded) ctx = { ...ctx, inlineMap: incoming.encoded }
  let code = incoming.code
  let loader = ctx.loader
  let map: SourceMapV3 | undefined
  let remapped = false
  let changed = false
  for (const step of steps) {
    if (step.code && !matches(step.code, code)) continue
    const started = performance.now()
    const received = loader
    const result = await step.transform(code, { ...ctx, loader })
    if (result === undefined || result === null) continue
    const ms = performance.now() - started
    timings.push(`${step.name} ${ms.toFixed(1)} ms`)
    const next: Exclude<TransformResult, string | null | undefined> =
      typeof result === "string" ? { code: result } : result
    if (typeof next.code !== "string")
      throw new DiagnosticError(
        "HAMUR_E1393",
        diagnostic("HAMUR_E1393", { name: JSON.stringify(step.name), id: ctx.id }),
      )
    trace.push({ name: step.name, loader: received, code: next.code, ms })
    if (next.loader !== undefined && next.loader !== loader) {
      if (!LOADERS.includes(next.loader))
        throw new DiagnosticError(
          "HAMUR_E1394",
          diagnostic("HAMUR_E1394", {
            name: JSON.stringify(step.name),
            loader: JSON.stringify(next.loader),
            loaders: LOADERS.join(", "),
          }),
        )
      loader = next.loader
      changed = true
    }
    if (next.map) {
      const outer = toMap(next.map)
      const inner = remapped ? map : incoming.encoded ? decodeInlineMap(incoming.encoded) : undefined
      map = inner ? compose(outer, inner) : outer
      remapped = changed = true
    }
    if (next.code !== code) {
      code = next.code
      changed = true
    }
  }
  const own = steps.flatMap((step) => (step.source ? [step.source] : []))
  const written = remapped ? map : own.length && incoming.encoded ? decodeInlineMap(incoming.encoded) : undefined
  const texts = written?.sourcesContent
  const left = own.length ? texts?.map((text) => text && own.reduce((rest, keep) => keep(rest, ctx), text)) : undefined
  if (written && left?.some((text, index) => text !== texts![index])) {
    map = { ...written, sourcesContent: left }
    remapped = changed = true
  }
  if (!changed) return undefined
  // Bun writes the sources of a namespaced module's map as they are, and a virtual module has no file they could name.
  if (remapped && map?.sources.length === 1 && ctx.namespace === VIRTUAL_NAMESPACE && incoming.encoded === undefined)
    map = {
      version: 3,
      sources: [ctx.id],
      sourcesContent: map.sourcesContent ?? [incoming.code],
      names: map.names ?? [],
      mappings: map.mappings,
    }
  if (remapped && map)
    return { code: `${code}\n${MAP_COMMENT}${Buffer.from(JSON.stringify(map)).toString("base64")}`, loader }
  return { code: code + incoming.tail, loader }
}

function union(patterns: RegExp[]): RegExp {
  if (patterns.some((pattern) => pattern.flags.replace(/[gy]/g, "") !== "" || /\\[1-9]|\\k</.test(pattern.source)))
    return /.*/
  return new RegExp(patterns.map((pattern) => `(?:${pattern.source})`).join("|"))
}

/** A plugin's `contents` as text: Bun also takes bytes, which the chain reads as UTF-8 unless the loader is a binary one. */
function contentsText(contents: unknown, loader: Bun.Loader): string | undefined {
  if (typeof contents === "string") return contents
  if (BINARY_LOADERS.has(loader)) return undefined
  if (ArrayBuffer.isView(contents))
    return Buffer.from(contents.buffer, contents.byteOffset, contents.byteLength).toString("utf8")
  if (contents instanceof ArrayBuffer || contents instanceof SharedArrayBuffer)
    return Buffer.from(contents).toString("utf8")
  return undefined
}

function stepContext(
  options: ChainOptions,
  path: string,
  namespace: string,
  loader: Bun.Loader,
  conditions: ReadonlySet<string> | undefined,
  source?: string,
): StepContext {
  return {
    id: namespace === "file" ? path : `${namespace}:${path}`,
    loader,
    target: options.target,
    dev: options.dev,
    path,
    namespace,
    rootDir: options.rootDir,
    ...(conditions ? { conditions } : {}),
    ...(source === undefined ? {} : { source }),
  }
}

const conditionsOf = ({ config }: { config?: Bun.BuildConfig }, { dev }: ChainOptions) =>
  config && buildConditions(config, dev)

/** Adapters keep their thrown diagnostics for direct calls. Bun needs their positions in the loader result. */
function loadFailure(error: unknown) {
  if (!(error instanceof Error) || !("pluginLocation" in error)) throw error
  const location = error.pluginLocation as Bun.PluginMessageLocation
  return { contents: "", errors: [{ text: error.message, location }] }
}

/** `plugin` with each `onLoad` result whose `contents` is text or bytes put through the steps that see it. */
export function chainPlugin(steps: readonly ChainStep[], plugin: BunPlugin, options: ChainOptions): BunPlugin {
  return {
    ...plugin,
    setup(build) {
      const conditions = conditionsOf(build, options)
      const proxy: PluginBuilder = new Proxy(build, {
        get(target, key) {
          if (key === "onLoad") {
            return (constraints: PluginConstraints, callback: OnLoadCallback) => {
              target.onLoad(constraints, async (args) => {
                try {
                  const result = (await callback(args)) as OnLoadResult
                  if (!result || !("contents" in result) || result.errors?.length) return result
                  const { path } = args
                  const namespace = args.namespace || "file"
                  if (VALUE_NAMESPACES.has(namespace)) return result
                  const seen = steps.filter((step) => step.sees(path, namespace, true))
                  if (!seen.length) return result
                  const loader = result.loader ?? scriptLoader(path) ?? args.loader
                  const contents = contentsText(result.contents, loader)
                  if (contents === undefined) return result
                  const out = await runChain(
                    seen,
                    contents,
                    stepContext(options, path, namespace, loader, conditions),
                    options.cache,
                    options.inspect,
                  )
                  if (!out) return result
                  return out.loader === loader
                    ? { ...result, contents: out.code }
                    : { ...result, contents: out.code, loader: out.loader }
                } catch (error) {
                  return loadFailure(error)
                }
              })
              return proxy
            }
          }
          const value = Reflect.get(target, key)
          return typeof value === "function" ? value.bind(target) : value
        },
      })
      return plugin.setup(proxy)
    },
  }
}

/**
 * Every plugin's `onLoad` result whose `contents` is text or bytes goes through the steps that see it, and one last
 * plugin reads the files no plugin loads that some step sees, with the extension's loader.
 */
export function withChain(steps: readonly ChainStep[], plugins: BunPlugin[], options: ChainOptions): BunPlugin[] {
  const rest: BunPlugin = {
    name: "hamur-transforms",
    setup(build) {
      const conditions = conditionsOf(build, options)
      build.onLoad({ filter: union(steps.map((step) => step.files)), namespace: "file" }, async (args) => {
        const seen = steps.filter((step) => step.sees(args.path, "file", false))
        if (!seen.length) return undefined
        const source = await Bun.file(args.path).text()
        try {
          const out = await runChain(
            seen,
            source,
            stepContext(options, args.path, "file", scriptLoader(args.path) ?? args.loader, conditions, source),
            options.cache,
            options.inspect,
          )
          return out && { contents: out.code, loader: out.loader }
        } catch (error) {
          return loadFailure(error)
        }
      })
    },
  }
  return [...plugins.map((plugin) => chainPlugin(steps, plugin, options)), rest]
}
