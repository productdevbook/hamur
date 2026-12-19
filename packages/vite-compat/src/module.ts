import { existsSync } from "node:fs"
import { dirname, extname, isAbsolute, resolve, sep, win32 } from "node:path"
import type { BunPlugin, Loader, OnResolveArgs, OnResolveResult } from "bun"
import {
  addBunPlugin,
  addDevServerHandler,
  addTransform,
  defineModule,
  diagnostic,
  slashPath,
  useLogger,
  type HamurContext,
  type ModuleUse,
  type SourceMapV3,
  type TransformContext,
  type TransformResult as HamurTransformResult,
} from "hamur/kit"
import { pluginContext, Runtime, type ModuleRef } from "./context.ts"
import { compileFilter, hookOf, narrowest, type Hook } from "./filter.ts"
import type {
  BuildHook,
  ConfigHook,
  ConfigResolvedHook,
  LoadHook,
  LoadResult,
  ResolveIdHook,
  ResolveIdResult,
  TransformHook,
  ViteConfigEnv,
  ViteConfigView,
  VitePluginLike,
  VitePluginOption,
} from "./types.ts"
import { HAMUR_W6604 } from "./diagnostics/HAMUR_W6604.ts"
import { HAMUR_W6605 } from "./diagnostics/HAMUR_W6605.ts"

/** Hooks that need Vite's server, an HTML entry or a bundle; a plugin with one is warned about once per hook. */
const NOT_RUN = [
  "configureServer",
  "configurePreviewServer",
  "transformIndexHtml",
  "handleHotUpdate",
  "hotUpdate",
  "options",
  "outputOptions",
  "renderStart",
  "renderChunk",
  "generateBundle",
  "writeBundle",
  "augmentChunkHash",
  "banner",
  "footer",
  "intro",
  "outro",
  "moduleParsed",
  "resolveDynamicImport",
  "resolveFileUrl",
  "resolveImportMeta",
  "renderDynamicImport",
  "shouldTransformCachedModule",
  "watchChange",
  "closeWatcher",
] as const

const NAMESPACE = "vite"
const SCRIPT_LOADERS = new Set<Loader>(["js", "jsx", "ts", "tsx"])
const TRANSPILED = new Set<Loader>(["ts", "tsx", "jsx"])
const MODULE_TYPES = new Set<Loader>(["js", "jsx", "ts", "tsx", "css", "json", "text"])
const SCRIPT_IMPORTS = new Set(["import-statement", "dynamic-import", "require-call", "require-resolve"])
/** Hamur's loader and query guards never refuse these without a query, so no plugin has to claim them. */
const SCRIPT_OR_DATA = [".js", ".cjs", ".mjs", ".mts", ".cts", ".ts", ".tsx", ".jsx", ".css", ".json"]
const TRANSFORM_NAME = /[^a-z0-9@/:._-]+/g

/** A path of this platform or a Windows drive path, whichever platform reads it. */
const isFilePath = (id: string) => isAbsolute(id) || win32.isAbsolute(id)

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return value !== null && typeof value === "object" && typeof (value as { then?: unknown }).then === "function"
}

/** The first plugin's name without awaiting: `undefined` when a promise comes first, so the module is told apart by identity. */
function firstName(option: VitePluginOption): string | undefined {
  if (!option || isThenable(option)) return undefined
  if (!Array.isArray(option)) return typeof option.name === "string" ? option.name : undefined
  for (const item of option) {
    const found = firstName(item)
    if (found !== undefined || isThenable(item)) return found
  }
  return undefined
}

async function flatten(option: VitePluginOption): Promise<VitePluginLike[]> {
  // Awaiting the recursive option type itself is TS1062; a thenable is awaited as `PromiseLike<unknown>` and read as an option again.
  if (isThenable(option)) return flatten((await (option as PromiseLike<unknown>)) as VitePluginOption)
  const value = option
  if (!value) return []
  if (!Array.isArray(value)) return [value]
  const out: VitePluginLike[] = []
  for (const item of value) out.push(...(await flatten(item)))
  return out
}

const rank = (order: "pre" | "post" | undefined) => (order === "pre" ? 0 : order === "post" ? 2 : 1)

/**
 * The hooks named `hook` of `plugins` (already in `enforce` order) in Vite's order: those with `order: "pre"`, those without, then
 * `order: "post"`, each in plugin order. `order` is the hook's `order`, else its plugin's `enforce`: the chain group it joins.
 */
function withHook<T>(
  plugins: VitePluginLike[],
  hook: keyof VitePluginLike,
): Array<{ plugin: VitePluginLike; hook: Hook<T>; order?: "pre" | "post" }> {
  return plugins
    .flatMap((plugin) => {
      const found = hookOf<T>(plugin[hook])
      if (!found) return []
      const order = found.order ?? plugin.enforce
      return [{ plugin, hook: found, bucket: rank(found.order), ...(order ? { order } : {}) }]
    })
    .sort((a, b) => a.bucket - b.bucket)
    .map(({ bucket: _bucket, ...entry }) => entry)
}

/** The client's mode: `hamur dev` always writes maps, a string covers both bundles and an object sets `client`, `"none"` by default. */
function sourcemap(value: HamurContext["options"]["build"]["sourcemap"], dev: boolean): boolean | "hidden" {
  const client = dev ? "linked" : typeof value === "string" ? value : (value.client ?? "none")
  return client === "none" ? false : client === "external" ? "hidden" : true
}

function configView(hamur: HamurContext): ViteConfigView {
  const { rootDir, app, mode, dev, outputDir, build } = hamur.options
  return {
    root: rootDir,
    base: app.baseURL,
    mode,
    command: dev ? "serve" : "build",
    isProduction: mode === "production",
    build: {
      outDir: outputDir,
      assetsDir: app.buildAssetsDir.replace(/^\/+|\/+$/g, ""),
      sourcemap: sourcemap(build.sourcemap, dev),
    },
    define: { ...build.define },
    resolve: { alias: {} },
    plugins: [],
  }
}

function frozen(view: ViteConfigView): Readonly<ViteConfigView> {
  Object.freeze(view.build)
  Object.freeze(view.define)
  Object.freeze(view.resolve.alias)
  Object.freeze(view.resolve)
  Object.freeze(view.plugins)
  return Object.freeze(view)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

/** Of a partial config `config()` returns, `define` goes to `build.define`, the app's own keys winning; Hamur has no alias, so `resolve.alias` is warned like any other key. */
function applyConfig(hamur: HamurContext, plugin: string, result: unknown, own: { define: Set<string> }): void {
  if (!isRecord(result)) return
  const log = useLogger("hamur")
  const skipped = (key: string) => log.warn(diagnostic(HAMUR_W6604, { plugin: JSON.stringify(plugin), key }))
  for (const [key, value] of Object.entries(result)) {
    if (value === undefined) continue
    if (key === "define" && isRecord(value)) {
      for (const [name, code] of Object.entries(value)) {
        if (!own.define.has(name))
          hamur.options.build.define[name] = typeof code === "string" ? code : JSON.stringify(code)
      }
      continue
    }
    if (key === "resolve" && isRecord(value)) {
      for (const [inner, entry] of Object.entries(value)) if (entry !== undefined) skipped(`resolve.${inner}`)
      continue
    }
    skipped(key)
  }
}

/** The loader of a module `load` returns, from its id's extension. */
function loaderOf(id: string): Loader {
  const extension = extname(id.replace(/[?#].*$/, ""))
  if (extension === ".css") return "css"
  if (extension === ".ts" || extension === ".mts" || extension === ".cts") return "ts"
  if (extension === ".tsx") return "tsx"
  if (extension === ".jsx") return "jsx"
  return "js"
}

/** A plugin may throw a string, `{ message }` or an esbuild-style `{ errors }`, and Bun's build log names no plugin for an `Error` either; the message names it. */
function asError(plugin: string, id: string, error: unknown): Error {
  const first = isRecord(error) && Array.isArray(error.errors) ? error.errors[0] : undefined
  const text =
    typeof error === "string"
      ? error
      : isRecord(error) && typeof error.message === "string"
        ? error.message
        : isRecord(first) && typeof first.text === "string"
          ? first.text
          : (JSON.stringify(error) ?? String(error))
  if (error instanceof Error && error.message.includes(`vite plugin ${JSON.stringify(plugin)}`)) return error
  return new Error(`vite plugin ${JSON.stringify(plugin)}: ${text} (${id})`, { cause: error })
}

async function guarded<T>(plugin: string, id: string, run: () => T | Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    throw asError(plugin, id, error)
  }
}

function code(result: LoadResult): { code: string; map?: unknown } | undefined {
  if (result === null || result === undefined) return undefined
  if (typeof result === "string") return { code: result }
  return typeof result.code === "string" ? result : undefined
}

const MAP_COMMENT = "//# sourceMappingURL=data:application/json;base64,"

function withMap(source: string, map: unknown, loader: Loader): string {
  if (!SCRIPT_LOADERS.has(loader) || map === null || map === undefined) return source
  const json = typeof map === "string" ? map : JSON.stringify(map)
  return `${source}\n${MAP_COMMENT}${Buffer.from(json).toString("base64")}`
}

/** The Rollup ids of the modules this `fromVite` module put in namespace `vite`, by their Bun path; both are written with `/`, as Vite's `normalizePath` does. */
class Ids {
  private readonly ids = new Map<string, string>()
  private readonly importers = new Map<string, Set<string>>()

  add(given: string, importer: string | undefined): string {
    const id = slashPath(given)
    const path = id.startsWith("\0") ? id.slice(1) : id
    this.ids.set(path, id)
    if (importer && isAbsolute(importer)) {
      let files = this.importers.get(path)
      if (!files) this.importers.set(path, (files = new Set()))
      files.add(importer)
    }
    return path
  }

  has(path: string): boolean {
    return this.ids.has(path)
  }

  of(path: string): string {
    return this.ids.get(path) ?? `\0${slashPath(path)}`
  }

  /** The files that import the module at `path`, as the paths Bun gave. */
  importersOf(path: string): Set<string> {
    return this.importers.get(path) ?? new Set()
  }
}

function importerOf(args: OnResolveArgs, ids: Ids): string | undefined {
  if (!args.importer) return undefined
  if (args.namespace === NAMESPACE) return ids.of(args.importer)
  if (!args.namespace || args.namespace === "file") return slashPath(args.importer)
  return `\0${args.namespace}:${slashPath(args.importer)}`
}

/** A `resolveId` result as Bun's: an absolute path, written with either separator, is a `file` module, any other id one of namespace `vite`; `importer` is the importing file's own path. */
function resolved(
  result: ResolveIdResult,
  source: string,
  importer: string | undefined,
  ids: Ids,
): OnResolveResult | undefined {
  if (result === null || result === undefined) return undefined
  if (result === false) return { path: source, external: true }
  const { id, external } = typeof result === "string" ? { id: result, external: false } : result
  if (typeof id !== "string") return undefined
  if (external) return { path: id, external: true }
  if (isFilePath(id) && !/[?#]/.test(id)) return { path: id, namespace: "file" }
  return { path: ids.add(id, importer), namespace: NAMESPACE }
}

/** Bun's dev bundler injects `react-refresh/runtime` itself and falls back to its own copy unless a plugin sees the import. */
function resolveFilter(filter: RegExp): RegExp {
  return filter.source === ".*" ? /^(?!react-refresh\/)/ : filter
}

const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")

/** Relative and absolute imports with a query, or with an extension neither Bun nor the adapter (`.vue`) loads. */
function claimFilter(adapterExtensions: string[]): RegExp {
  const loaded = [...SCRIPT_OR_DATA, ...adapterExtensions].map((extension) => escape(extension.slice(1)))
  return new RegExp(`^(?:\\.{1,2}/|/)(?:.*[?#]|.*\\.(?!(?:${loaded.join("|")})$)[^./]+$)`)
}

function bunPlugin(name: string, plugins: VitePluginLike[], runtime: Runtime, ids: Ids): BunPlugin | undefined {
  const resolvers = withHook<ResolveIdHook>(plugins, "resolveId")
  const loaders = withHook<LoadHook>(plugins, "load")
  const transforms = withHook<TransformHook>(plugins, "transform")
  if (!resolvers.length && !loaders.length && !transforms.length) return undefined
  const root = runtime.hamur.options.rootDir
  return {
    name: `vite:${name}`,
    setup(build) {
      const ssr = isServerBuild(build.config)
      for (const { plugin, hook } of resolvers) {
        const matches = compileFilter(hook.filter?.id, "id", root)
        build.onResolve({ filter: resolveFilter(narrowest(hook.filter?.id)) }, async (given) => {
          if (matches && !matches(given.path)) return undefined
          // A plugin joins a relative id with its importer, so a virtual module is named by the path its imports resolve from.
          const args =
            given.namespace === "hamur-virtual"
              ? {
                  ...given,
                  importer: runtime.hamur.vfs.path(given.importer, ssr ? "server" : "client"),
                  namespace: "file",
                }
              : given
          const importer = importerOf(args, ids)
          const key = args.namespace && args.namespace !== "file" ? `${args.namespace}:${args.importer}` : args.importer
          const file =
            args.importer && (!args.namespace || args.namespace === "file") && isAbsolute(args.importer)
              ? args.importer
              : undefined
          const module: ModuleRef = { id: importer ?? "", key, ...(file ? { file } : {}) }
          const result = await guarded(plugin.name, args.path, () =>
            hook.handler.call(pluginContext(plugin.name, runtime, module), args.path, importer, {
              ssr,
              isEntry: false,
              attributes: {},
            }),
          )
          return resolved(result, args.path, file, ids)
        })
      }
      for (const { plugin, hook } of loaders) {
        const matches = compileFilter(hook.filter?.id, "id", root)
        const load = async (id: string, module: ModuleRef) => {
          if (matches && !matches(id)) return undefined
          const out = code(
            await guarded(plugin.name, id, () =>
              hook.handler.call(pluginContext(plugin.name, runtime, module), id, { ssr }),
            ),
          )
          if (!out) return undefined
          const loader = loaderOf(id)
          return { contents: withMap(out.code, out.map, loader), loader }
        }
        build.onLoad({ filter: /.*/, namespace: NAMESPACE }, (args) => {
          const id = ids.of(args.path)
          return load(id, {
            id,
            key: `${NAMESPACE}:${args.path}`,
            importers: ids.importersOf(args.path),
          })
        })
        if (hook.filter?.id !== undefined)
          build.onLoad({ filter: narrowest(hook.filter.id, sep), namespace: "file" }, (args) =>
            load(slashPath(args.path), { id: slashPath(args.path), key: args.path, file: args.path }),
          )
      }
      if (loaders.length || transforms.length) {
        build.onResolve({ filter: claimFilter(runtime.hamur.adapter?.extensions ?? []) }, async (args) => {
          if (!SCRIPT_IMPORTS.has(args.kind) || !args.resolveDir) return undefined
          const at = args.path.search(/[?#]/)
          const file = resolve(args.resolveDir, at === -1 ? args.path : args.path.slice(0, at))
          const query = at === -1 ? "" : args.path.slice(at)
          if (!existsSync(file)) return undefined
          const id = slashPath(file + query)
          const module: ModuleRef = { id, key: file + query, file }
          for (const { plugin, hook } of loaders) {
            if (hook.filter?.id !== undefined && !compileFilter(hook.filter.id, "id", root)!(id)) continue
            if (
              code(
                await guarded(plugin.name, id, () =>
                  hook.handler.call(pluginContext(plugin.name, runtime, module), id, { ssr }),
                ),
              )
            )
              return { path: ids.add(id, args.importer), namespace: NAMESPACE }
          }
          if (query) return undefined
          const source = await Bun.file(file)
            .text()
            .catch(() => undefined)
          if (source === undefined) return undefined
          for (const { plugin, hook } of transforms) {
            if (hook.filter?.id !== undefined && !compileFilter(hook.filter.id, "id", root)!(id)) continue
            const result = await guarded(plugin.name, id, () =>
              hook.handler.call(pluginContext(plugin.name, runtime, module), source, id, { ssr, moduleType: "js" }),
            )
            if (typeof result === "string" || typeof result?.code === "string") return { path: file, namespace: "file" }
          }
          return undefined
        })
      }
      if (resolvers.length && loaders.length) {
        // Relative imports only in the dev client: Bun.resolveSync picks a package's server build, a second copy beside the browser build Bun picks for the app.
        const filter = !ssr && runtime.hamur.options.dev ? /^\.{1,2}\// : resolveFilter(/.*/)
        build.onResolve({ filter, namespace: NAMESPACE }, (args) => {
          // Every `fromVite` module has this namespace.
          if (!ids.has(args.importer)) return undefined
          const first = [...ids.importersOf(args.importer)][0]
          const from = [args.path.startsWith(".") && first ? dirname(first) : root]
          if (args.path.startsWith(".") && isAbsolute(args.importer))
            from.unshift(dirname(args.importer.split("?")[0]!))
          const adapter = runtime.hamur.adapter?.serverEntry
          if (adapter && !args.path.startsWith(".")) {
            try {
              from.push(dirname(Bun.resolveSync(adapter, root)))
            } catch {}
          }
          for (const dir of from) {
            try {
              return { path: Bun.resolveSync(args.path, dir) }
            } catch {}
          }
          return undefined
        })
      }
    },
  }
}

/** The id a Vite plugin knows a module by: the path, `\0<path>` for namespace `vite`, `\0<namespace>:<path>` for Hamur's own. */
function viteId(ctx: TransformContext, ids: Ids): { id: string; module: ModuleRef } {
  const colon = ctx.id.indexOf(":")
  if (isFilePath(ctx.id) || colon === -1) {
    const id = slashPath(ctx.id)
    return { id, module: { id, key: ctx.id, file: ctx.id } }
  }
  const namespace = ctx.id.slice(0, colon)
  const path = ctx.id.slice(colon + 1)
  if (namespace === NAMESPACE) {
    const id = ids.of(path)
    return { id, module: { id, key: ctx.id, importers: ids.importersOf(path) } }
  }
  const id = `\0${slashPath(ctx.id)}`
  return { id, module: { id, key: ctx.id } }
}

/** Two plugins, or two `fromVite` modules, may share a plugin name; `addTransform` takes each name once. */
const transformNames = new WeakMap<HamurContext, Set<string>>()

function transformName(plugin: string, taken: Set<string>): string {
  const base = `vite:${plugin.toLowerCase().replace(TRANSFORM_NAME, "-")}`
  let name = base
  for (let n = 2; taken.has(name); n++) name = `${base}:${n}`
  taken.add(name)
  return name
}

function addViteTransforms(plugins: VitePluginLike[], runtime: Runtime, ids: Ids): void {
  const { hamur } = runtime
  const root = hamur.options.rootDir
  const taken = transformNames.get(hamur) ?? new Set<string>()
  transformNames.set(hamur, taken)
  const transpilers = new Map<Loader, Bun.Transpiler>()
  const transpile = (source: string, loader: Loader) => {
    let transpiler = transpilers.get(loader)
    if (!transpiler) {
      const jsx = hamur.adapter?.jsx
      const tsconfig = jsx
        ? ({
            compilerOptions: { jsx: jsx.development ? "react-jsxdev" : "react-jsx", jsxImportSource: jsx.importSource },
          } as const)
        : undefined
      transpilers.set(
        loader,
        (transpiler = new Bun.Transpiler({
          loader: loader as Bun.JavaScriptLoader,
          ...(tsconfig ? { tsconfig } : {}),
        })),
      )
    }
    return transpiler.transformSync(source)
  }
  for (const { plugin, hook, order } of withHook<TransformHook>(plugins, "transform")) {
    const idMatches = compileFilter(hook.filter?.id, "id", root)
    const codes = compileFilter(hook.filter?.code, "code", root)
    const narrow = narrowest(hook.filter?.id, sep)
    addTransform({
      name: transformName(plugin.name, taken),
      filter: { id: narrow.source === ".*" ? narrow : new RegExp(`^${NAMESPACE}:|${narrow.source}`) },
      ...(order ? { enforce: order } : {}),
      version: (id) => runtime.version(id),
      async transform(source, ctx): Promise<HamurTransformResult> {
        const { id, module } = viteId(ctx, ids)
        if (idMatches && !idMatches(id)) return undefined
        const transpiled = order !== "pre" && TRANSPILED.has(ctx.loader)
        const input = transpiled ? transpile(source, ctx.loader) : source
        if (codes && !codes(input)) return undefined
        const moduleType = transpiled ? "js" : ctx.loader
        const result = await guarded(plugin.name, id, () =>
          hook.handler.call(pluginContext(plugin.name, runtime, module), input, id, {
            ssr: ctx.target === "server",
            moduleType,
          }),
        )
        if (result === null || result === undefined) return undefined
        const out: { code?: string; map?: unknown; moduleType?: string } =
          typeof result === "string" ? { code: result } : result
        if (typeof out.code !== "string") return undefined
        const declared = out.moduleType as Loader | undefined
        const loader =
          declared && MODULE_TYPES.has(declared)
            ? declared
            : transpiled || !(SCRIPT_LOADERS.has(ctx.loader) || ctx.loader === "css")
              ? "js"
              : undefined
        const map =
          !transpiled && isRecord(out.map) && typeof out.map.mappings === "string" && out.map.mappings !== ""
            ? (out.map as unknown as SourceMapV3)
            : undefined
        return { code: out.code, ...(loader ? { loader } : {}), ...(map ? { map } : {}) }
      },
    })
  }
}

async function runHook(
  plugins: VitePluginLike[],
  name: "buildStart" | "buildEnd" | "closeBundle",
  runtime: Runtime,
): Promise<void> {
  for (const { plugin, hook } of withHook<BuildHook>(plugins, name)) {
    await hook.handler.call(pluginContext(plugin.name, runtime))
    await runtime.settle()
  }
}

function applies(plugin: VitePluginLike, view: Readonly<ViteConfigView>, env: ViteConfigEnv): boolean {
  const { apply } = plugin
  if (apply === undefined) return true
  if (typeof apply === "function") return Boolean(apply(view, env))
  return apply === env.command
}

async function setupPlugins(option: VitePluginOption, hamur: HamurContext, name: string | undefined): Promise<void> {
  const runtime = new Runtime(hamur)
  const log = useLogger("hamur")
  const env: ViteConfigEnv = { command: hamur.options.dev ? "serve" : "build", mode: hamur.options.mode }
  const given = (await flatten(option)).filter((plugin) => typeof plugin.name === "string")
  const before = frozen(configView(hamur))
  const plugins = given
    .filter((plugin) => applies(plugin, before, env))
    .sort((a, b) => rank(a.enforce) - rank(b.enforce))
  if (!plugins.length) return
  const own = {
    define: new Set(Object.keys(hamur.options.build.define)),
  }
  for (const { plugin, hook } of withHook<ConfigHook>(plugins, "config")) {
    applyConfig(
      hamur,
      plugin.name,
      await hook.handler.call(pluginContext(plugin.name, runtime), configView(hamur), env),
      own,
    )
    await runtime.settle()
  }
  const view = frozen(configView(hamur))
  for (const { plugin, hook } of withHook<ConfigResolvedHook>(plugins, "configResolved")) {
    await hook.handler.call(pluginContext(plugin.name, runtime), view)
    await runtime.settle()
  }
  for (const plugin of plugins)
    for (const hook of NOT_RUN)
      if (plugin[hook] !== undefined) log.warn(diagnostic(HAMUR_W6605, { plugin: JSON.stringify(plugin.name), hook }))
  const ids = new Ids()
  const bun = bunPlugin(name ?? plugins[0]!.name, plugins, runtime, ids)
  if (bun) addBunPlugin(bun)
  addViteTransforms(plugins, runtime, ids)
  if (hamur.options.dev) {
    const base = hamur.options.app.baseURL
    addDevServerHandler({
      route: "/",
      handler: (request) => runtime.served(`/${new URL(request.url).pathname.slice(base.length)}`),
    })
    await runHook(plugins, "buildStart", runtime)
  } else {
    hamur.hooks.hook("build:before", () => runHook(plugins, "buildStart", runtime))
    hamur.hooks.hook("prerender:done", () => runtime.flush())
    hamur.hooks.hook("build:done", () => runHook(plugins, "buildEnd", runtime))
  }
  hamur.hooks.hook("close", async () => {
    if (hamur.options.dev) await runHook(plugins, "buildEnd", runtime)
    await runHook(plugins, "closeBundle", runtime)
    runtime.close()
  })
}

/** Modules run once per `meta.name`, and two `fromVite` calls may start with the same plugin (one plugin with two option sets): each call gets its own name. */
const moduleNames = new Map<string, number>()

function moduleName(plugin: string): string {
  const count = (moduleNames.get(plugin) ?? 0) + 1
  moduleNames.set(plugin, count)
  return count === 1 ? `vite:${plugin}` : `vite:${plugin}:${count}`
}

/** The side of a Bun build: every Hamur build defines `import.meta.server`; a Workers or edge server build has Bun's `browser` target. */
function isServerBuild(config: Bun.BuildConfig | undefined): boolean {
  const defined = config?.define?.["import.meta.server"]
  if (defined !== undefined) return defined === "true"
  return config?.target === "bun" || config?.target === "node"
}

/** A use of a Hamur module that runs the Rollup-hook subset of one Vite plugin, or of a list of them, in Hamur's build and `hamur dev`: `use: [fromVite(mdx())]`. */
export function fromVite(plugin: VitePluginOption): ModuleUse {
  const name = firstName(plugin)
  return defineModule({
    ...(name !== undefined ? { meta: { name: moduleName(name) } } : {}),
    setup: (_options, hamur) => setupPlugins(plugin, hamur, name),
  })()
}
