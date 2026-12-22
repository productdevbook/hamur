import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { statSync } from "node:fs"
import { mkdir } from "node:fs/promises"
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import type { BunPlugin, OnLoadCallback, OnResolveCallback, PluginBuilder, PluginConstraints } from "bun"
import type { HamurContext, Template } from "../build/context.ts"
import { doorTable, serverRootOrder } from "../build/functions.ts"
import { sessionDefaultDriver } from "../build/storage-entry.ts"
import { fromRealPath, importPath } from "../build/paths.ts"
import { shownFile } from "../build/module-parts.ts"
import type { AppPlugin, RouteRecord, ToolEntry } from "../scan/types.ts"
import { TOOL_NAME, toolFromFile } from "../scan/tools.ts"
import { isIgnoredPath } from "../scan/ignore.ts"
import { pageRules } from "../scan/page-meta.ts"
import { hasServiceWorker } from "../scan/service-worker.ts"
import { badTaskSegment } from "../scan/tasks.ts"
import { buildLogger, type Logger } from "../log/index.ts"
import {
  findPreset,
  getPreset,
  resolveFeatures,
  runsOn,
  SCHEDULE_PRESETS,
  type PresetFeatures,
} from "../presets/index.ts"
import { BUILTIN_CACHE_PROFILES } from "../server/cache-profile.ts"
import { show } from "../config/checks.ts"
import {
  moduleRuleProblems,
  routeRuleProblems,
  routeRuleWarnings,
  streamRuleWarning,
  unknownRuleKeyLines,
} from "../config/validate.ts"
import { isPlainObject, merge } from "../shared/merge.ts"
import type { ConfigHead } from "../config/types.ts"
import {
  everyRouteRule,
  finiteRouteRule,
  type RouteRule,
  type RouteRuleTable,
  type RuleEntry,
} from "../shared/route-rules.ts"
import type { TransformOptions } from "../build/transform-chain.ts"
import { checkImportHook, importHooksPlugin, type ImportHook } from "../build/import-hooks.ts"
import type { AdapterBuildContext } from "../adapter/types.ts"
import { RESERVED_DIRECTIVES } from "../app/island.ts"
import { mapImport } from "../build/imports.ts"
import { pagesDirs } from "../build/layers.ts"
import { layerName } from "../config/layers.ts"
import { FIRST_PARTY_ADAPTERS, UNPUBLISHED_ADAPTERS } from "../adapter/load.ts"
import {
  activeHamur,
  assertNotAfterRead,
  extending,
  kitState,
  runningModule,
  useHamur,
  type TypeContext,
} from "./context.ts"
import { moduleRuleKeys, moduleShown } from "./module.ts"
import { slashPath } from "../shared/slash-path.ts"

export { useHamur }

/** The context `useHamur()` would return, else `undefined`. */
export function tryUseHamur(): HamurContext | undefined {
  return activeHamur()
}
export type { Logger }

export interface Resolver {
  resolve(...paths: string[]): string
  resolvePath(id: string): string
}

/** `base` is a directory, a file path or a `file:` URL such as `import.meta.url`. */
export function createResolver(base: string): Resolver {
  const path = base.startsWith("file:") ? fileURLToPath(base) : base
  const dir = extname(path) ? dirname(path) : path
  return {
    resolve: (...paths) => resolve(dir, ...paths),
    resolvePath(id) {
      try {
        return Bun.resolveSync(mapImport(id, dir), dir)
      } catch (error) {
        throw new DiagnosticError(
          "HAMUR_E1277",
          diagnostic("HAMUR_E1277", {
            fn: "resolvePath",
            subject: JSON.stringify(id),
            dir,
            reason: error instanceof Error ? error.message : String(error),
          }),
          { cause: error },
        )
      }
    },
  }
}

/** True when the scans skip `path` (absolute, or from `rootDir`): a name with `ignorePrefix` that is not a reserved one, a dot name, a test or `.d.ts` file, or a match of `ignore` or a `.hamurignore`; a trailing `/` marks a folder. */
export function isIgnored(path: string): boolean {
  return isIgnoredPath(useHamur().options, path)
}

export interface LayerDirectories {
  name?: string
  root: string
  app: string
  appPages: string[]
  appLayouts: string
  appMiddleware: string
  appPlugins: string
  server: string
  public: string
  shared: string
}

const dirPath = (...parts: string[]): string => {
  const path = resolve(...parts)
  return path.endsWith(sep) ? path : path + sep
}

/** The app's directories, then each layer's, highest priority first, every path absolute and ending in `/`. */
export function getLayerDirectories(): LayerDirectories[] {
  const { options } = useHamur()
  const entry = (
    root: string,
    srcDir: string,
    serverDir: string,
    publicDir: string,
    name?: string,
  ): LayerDirectories => ({
    ...(name !== undefined ? { name } : {}),
    root: dirPath(root),
    app: dirPath(srcDir),
    appPages: pagesDirs(options, srcDir).map((dir) => dirPath(dir)),
    appLayouts: dirPath(srcDir, options.dir.layouts),
    appMiddleware: dirPath(srcDir, options.dir.middleware),
    appPlugins: dirPath(srcDir, "plugins"),
    server: dirPath(serverDir),
    public: dirPath(publicDir),
    shared: dirPath(root, "shared"),
  })
  return [
    entry(options.rootDir, options.srcDir, options.serverDir, options.publicDir),
    ...options.layers.map((layer) =>
      entry(layer.rootDir, layer.srcDir, layer.serverDir, layer.publicDir, layerName(layer)),
    ),
  ]
}

export type PageInput = Omit<RouteRecord, "children"> & { children?: PageInput[] }

function toRecord({ children = [], ...page }: PageInput): RouteRecord {
  return { ...page, children: children.map(toRecord) }
}

export function addPage(page: PageInput): void {
  const { hooks } = useHamur()
  const record = toRecord(page)
  const running = extending("pages:extend")
  if (running) (running.args[0] as RouteRecord[]).push(record)
  else hooks.hook("pages:extend", (routes) => void routes.push(record))
}

export function extendPages(fn: (routes: RouteRecord[]) => void | Promise<void>): void {
  const { hooks } = useHamur()
  const running = extending("pages:extend")
  if (!running) {
    hooks.hook("pages:extend", fn)
    return
  }
  const done = Promise.resolve(fn(running.args[0] as RouteRecord[]))
  done.catch(() => {})
  running.pending.push(done)
}

export function addLayout(layout: { name: string; file: string }): void {
  assertNotAfterRead("addLayout")
  kitState(useHamur()).layouts.push(layout)
}

/** A module's route middleware for every route; one for some pages is exported from the module's package and imported by the page. */
export function addRouteMiddleware(entry: { path: string; global: true }): void {
  assertNotAfterRead("addRouteMiddleware")
  if (entry.global !== true || "name" in entry) throw new DiagnosticError("HAMUR_E1281", diagnostic("HAMUR_E1281", {}))
  kitState(useHamur()).middleware.push({ path: entry.path })
}

/** Registers an app plugin and returns its `file`, the name an island page's payload lists it by. */
export function addAppPlugin(
  plugin:
    | string
    | {
        src: string
        mode?: "client" | "server" | "all"
        payload?: string[]
        islands?: { files?: string[]; links?: boolean }
      },
): string {
  assertNotAfterRead("addAppPlugin")
  const hamur = useHamur()
  const { islands, ...rest } = typeof plugin === "string" ? { src: plugin, islands: undefined } : plugin
  const entry: AppPlugin = islands === undefined ? rest : { ...rest, islands: pluginIslands(hamur, rest, islands) }
  kitState(hamur).plugins.push(entry)
  return shownFile(hamur.options.rootDir, entry.src)
}

function pluginIslands(
  hamur: HamurContext,
  { src, mode }: { src: string; mode?: string },
  islands: unknown,
): NonNullable<AppPlugin["islands"]> {
  if (!isPlainObject(islands) || (islands.files !== undefined && !Array.isArray(islands.files)))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addAppPlugin",
        subject: "islands",
        problem: `must be { files?, links? } (got ${show(islands)})`,
      }),
    )
  if (mode === "server")
    throw new DiagnosticError("HAMUR_E1367", diagnostic("HAMUR_E1367", { file: shownFile(hamur.options.rootDir, src) }))
  const files = (islands.files ?? []) as unknown[]
  for (const file of files)
    if (typeof file !== "string" || !isAbsolute(file) || !statSync(file, { throwIfNoEntry: false })?.isFile())
      throw new DiagnosticError(
        "HAMUR_E1279",
        diagnostic("HAMUR_E1279", {
          fn: "addAppPlugin",
          subject: `islands.files entry ${show(file)}`,
          problem: "must be the absolute path of a file",
        }),
      )
  if (islands.links !== undefined && typeof islands.links !== "boolean")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addAppPlugin",
        subject: "islands.links",
        problem: `must be a boolean (got ${show(islands.links)})`,
      }),
    )
  return { files: files as string[], links: islands.links === true }
}

/** A module's WebMCP tool file; `name` defaults as an `app/tools` file's does. Does nothing while `experimental.webmcp` is off. */
export function addTool({ name, src }: { name?: string; src: string }): void {
  assertNotAfterRead("addTool")
  const hamur = useHamur()
  if (typeof src !== "string" || !isAbsolute(src) || !/\.(ts|js|mjs)$/.test(src))
    throw new DiagnosticError(
      "HAMUR_E1275",
      diagnostic("HAMUR_E1275", {
        fn: "addTool",
        argument: "src",
        value: show(src),
        kind: "an absolute .ts, .js or .mjs path",
      }),
    )
  if (name !== undefined && !TOOL_NAME.test(name))
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", {
        fn: "addTool",
        name: show(name),
        rule: 'must be 1 to 128 characters of A-Z, a-z, 0-9, "_", "-", "."',
      }),
    )
  if (!hamur.options.experimental.webmcp) return
  const state = kitState(hamur)
  state.tools.push({
    ...(name === undefined ? {} : { name }),
    src: appFile(hamur, src),
    ...(state.currentModule ? { module: state.currentModule } : {}),
  })
}

/** The scanned app and layer tools first, then the modules' in install order; a name already taken is shadowed and logged once. */
export async function mergeModuleTools(hamur: HamurContext, scanned: ToolEntry[]): Promise<ToolEntry[]> {
  const tools = [...scanned]
  const owner = new Map(
    scanned.map((tool) => [tool.name, relative(hamur.options.rootDir, tool.path).split(sep).join("/")]),
  )
  for (const added of kitState(hamur).tools) {
    const file = relative(hamur.options.rootDir, added.src).split(sep).join("/")
    const tool = await toolFromFile(added.src, `module "${added.module ?? "unknown"}" tool ${file}`)
    const name = added.name ?? tool.name
    const winner = owner.get(name)
    if (winner) {
      buildLogger("hamur").warn(
        diagnostic("HAMUR_W1232", diagnostic("HAMUR_W1232", { name, module: added.module ?? "unknown", winner })),
      )
      continue
    }
    owner.set(name, file)
    tools.push({ name, path: tool.path })
  }
  return tools
}

export interface TemplateInput extends Template {
  /** Also write the contents to `.hamur/<filename>`. */
  write?: boolean
}

export function addTemplate(template: TemplateInput): TemplateInput {
  assertNotAfterRead("addTemplate")
  const hamur = useHamur()
  const { hooks } = hamur
  kitState(hamur).templates.push(template)
  const running = extending("templates:extend")
  if (running) (running.args[0] as Template[]).push(template)
  else hooks.hook("templates:extend", (templates) => void templates.push(template))
  return template
}

const TYPE_CONTEXTS: readonly TypeContext[] = ["app", "server", "shared", "node"]

export function addTypeTemplate(
  template: { filename: string; getContents(hamur: HamurContext): string | Promise<string> },
  options: { context?: TypeContext[] } = {},
): void {
  assertNotAfterRead("addTypeTemplate")
  const { context } = options
  if (context !== undefined) {
    const bad =
      Array.isArray(context) && context.length ? context.find((name) => !TYPE_CONTEXTS.includes(name)) : context
    if (!Array.isArray(context) || !context.length || bad !== undefined)
      throw new DiagnosticError(
        "HAMUR_E1279",
        diagnostic("HAMUR_E1279", {
          fn: "addTypeTemplate",
          subject: "context",
          problem: `must list "app", "server", "shared" or "node" (got ${JSON.stringify(bad)})`,
        }),
      )
  }
  kitState(useHamur()).typeTemplates.push(context ? { ...template, context: [...new Set(context)] } : template)
}

interface BunPluginOptions {
  client?: boolean
  server?: boolean
  include?: RegExp
  exclude?: RegExp
  apply?: "dev" | "build"
}

function passes(path: string | undefined, include: RegExp | undefined, exclude: RegExp | undefined): boolean {
  const test = (pattern: RegExp) => {
    pattern.lastIndex = 0
    return pattern.test(path ?? "")
  }
  return !(exclude && test(exclude)) && (!include || test(include))
}

/** `filter` with `include` and `exclude` in it, so Bun tests all three before it calls the plugin; `undefined` when they cannot share one pattern. */
export function composedFilter(
  filter: RegExp,
  include: RegExp | undefined,
  exclude: RegExp | undefined,
): RegExp | undefined {
  const parts = [filter, include, exclude].filter((part) => part !== undefined)
  if (parts.some((part) => part.flags !== filter.flags || /\\[1-9]|\\k<|\(\?</.test(part.source))) return undefined
  return new RegExp(
    `^${include ? `(?=[\\s\\S]*?(?:${include.source}))` : ""}${exclude ? `(?![\\s\\S]*?(?:${exclude.source}))` : ""}[\\s\\S]*?(?:${filter.source})`,
    filter.flags,
  )
}

function filtered(plugin: BunPlugin, include: RegExp | undefined, exclude: RegExp | undefined): BunPlugin {
  return {
    ...plugin,
    setup(build) {
      const proxy: PluginBuilder = new Proxy(build, {
        get(target, key) {
          if (key === "onLoad") {
            return (constraints: PluginConstraints, callback: OnLoadCallback) => {
              const filter = composedFilter(constraints.filter, include, exclude)
              if (filter) target.onLoad({ ...constraints, filter }, callback)
              else
                target.onLoad(constraints, (args) => (passes(args.path, include, exclude) ? callback(args) : undefined))
              return proxy
            }
          }
          if (key === "onResolve") {
            return (constraints: PluginConstraints, callback: OnResolveCallback) => {
              target.onResolve(constraints, (args) =>
                passes(args.importer, include, exclude) ? callback(args) : undefined,
              )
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

/** `include`/`exclude` gate `onLoad` by path and `onResolve` by importer; `apply` keeps the plugin to `hamur dev` or `hamur build`. */
export function addBunPlugin(plugin: BunPlugin, options: BunPluginOptions = {}): void {
  const hamur = useHamur()
  const { client = true, server = true, include, exclude, apply } = options
  for (const key of ["include", "exclude"] as const) {
    const value = options[key]
    if (value !== undefined && !(value instanceof RegExp))
      throw new DiagnosticError(
        "HAMUR_E1279",
        diagnostic("HAMUR_E1279", {
          fn: "addBunPlugin",
          subject: key,
          problem: `must be a RegExp (got ${show(value)})`,
        }),
      )
  }
  if (apply !== undefined && apply !== "dev" && apply !== "build")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addBunPlugin",
        subject: "apply",
        problem: `must be "dev" or "build" (got ${show(apply)})`,
      }),
    )
  if (apply && (apply === "dev") !== hamur.options.dev) return
  const added = include || exclude ? filtered(plugin, include, exclude) : plugin
  if (client && server && !Object.isFrozen(hamur.options.build.plugins)) {
    hamur.options.build.plugins.push(added)
    return
  }
  if (client) {
    kitState(hamur).clientPlugins.push(added)
    hamur.hooks.hook("build:client:config", (config) => void (config.plugins ??= []).push(added))
  }
  if (server) hamur.hooks.hook("build:server:config", (config) => void (config.plugins ??= []).push(added))
}

/** `hook` as one `onResolve` given as data: its `filter.id` is merged with the import hooks next to it into the fewest registrations. */
export function addImportHook(hook: ImportHook): void {
  const hamur = useHamur()
  const name = (hook as { name?: unknown } | undefined)?.name
  if (typeof name === "string" && /^[a-z0-9@][a-z0-9@/:._-]*$/.test(name) && name.startsWith("hamur:"))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addImportHook",
        subject: `name ${JSON.stringify(name)}`,
        problem: "is reserved",
      }),
    )
  checkImportHook(hook)
  const state = kitState(hamur)
  if (state.importHooks.some((other) => other.name === hook.name))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", { fn: "addImportHook", subject: JSON.stringify(hook.name), problem: "is added twice" }),
    )
  state.importHooks.push(hook)
  const target = hook.target ?? "both"
  if (target === "both" && !Object.isFrozen(hamur.options.build.plugins)) {
    hamur.options.build.plugins.push(importHooksPlugin([hook]))
    return
  }
  if (target !== "server") {
    const plugin = importHooksPlugin([hook], "client")
    kitState(hamur).clientPlugins.push(plugin)
    hamur.hooks.hook("build:client:config", (config) => void (config.plugins ??= []).push(plugin))
  }
  if (target !== "client") {
    const plugin = importHooksPlugin([hook], "server")
    hamur.hooks.hook("build:server:config", (config) => void (config.plugins ??= []).push(plugin))
  }
}

/** The one function that compiles an adapter's style blocks, read as `AdapterBuildContext.preprocessStyle`. */
export function setStylePreprocessor(preprocess: NonNullable<AdapterBuildContext["preprocessStyle"]>): void {
  assertNotAfterRead("setStylePreprocessor")
  const state = kitState(useHamur())
  if (state.stylePreprocessor)
    throw new DiagnosticError(
      "HAMUR_E1282",
      diagnostic("HAMUR_E1282", {
        setting: "a style preprocessor",
        first: JSON.stringify(state.stylePreprocessor.by),
        second: JSON.stringify(state.currentEntry ?? "(config)"),
      }),
    )
  state.stylePreprocessor = { preprocess, by: state.currentEntry ?? "(config)" }
}

/** Replaces the default log sink of the build and server loggers with the one the default export of `src` (`defineLogSink` of `hamur/server`) makes. */
export function setLogSink(src: string): void {
  assertNotAfterRead("setLogSink")
  const hamur = useHamur()
  if (typeof src !== "string" || src === "" || src.startsWith("."))
    throw new DiagnosticError(
      "HAMUR_E1276",
      diagnostic("HAMUR_E1276", { fn: "setLogSink", argument: "src", value: show(src) }),
    )
  const state = kitState(hamur)
  const shown = (file: string) => {
    if (!isAbsolute(file)) return file
    const path = relative(hamur.options.rootDir, file)
    return path.startsWith("..") || isAbsolute(path) ? file : path.split(sep).join("/")
  }
  const by = state.currentModule ?? state.currentEntry ?? "(config)"
  if (state.logSink)
    throw new DiagnosticError(
      "HAMUR_E1282",
      diagnostic("HAMUR_E1282", {
        setting: "the log sink",
        first: `module ${JSON.stringify(state.logSink.by)} (${state.logSink.shown})`,
        second: `module ${JSON.stringify(by)} (${shown(src)})`,
      }),
    )
  state.logSink = { src, by, shown: shown(src), applied: false }
}

/** `path` is a server file whose default export, `defineTenantSource(…)` of `hamur/server`, answers the hosts `site.tenants` does not list; an app has one. */
export function addTenantSource(path: string): void {
  assertNotAfterRead("addTenantSource")
  if (typeof path !== "string" || !isAbsolute(path) || !/\.(?:ts|m?js)$/.test(path))
    throw new DiagnosticError(
      "HAMUR_E1275",
      diagnostic("HAMUR_E1275", {
        fn: "addTenantSource",
        argument: "path",
        value: show(path),
        kind: "an absolute .ts, .js or .mjs path",
      }),
    )
  const hamur = useHamur()
  const state = kitState(hamur)
  if (state.tenantSource)
    throw new DiagnosticError("HAMUR_E1488", diagnostic("HAMUR_E1488", { by: state.tenantSource.by }))
  state.tenantSource = {
    file: appFile(hamur, path),
    by: state.currentModule ?? state.currentEntry ?? "hamur.config.ts",
  }
}

/**
 * A module's folder of policies: the `.cedarschema` files that declare its types and actions in one namespace of its own, the policies on
 * them, which a file of the app at the same path below `server/policies/` replaces, and the `entities.ts` that gives its principal and
 * its sources. `lists` names the pairs its code passes to `authorizedWhere`, whose policies the build then checks for an SQL form.
 */
export function addPolicies(
  dir: string,
  { lists = [] }: { lists?: ReadonlyArray<{ action: string; type: string }> } = {},
): void {
  assertNotAfterRead("addPolicies", ["pages:extend", "server:extend", "templates:extend", "prepare:types"])
  if (typeof dir !== "string" || !isAbsolute(dir))
    throw new DiagnosticError(
      "HAMUR_E1275",
      diagnostic("HAMUR_E1275", { fn: "addPolicies", argument: "dir", value: show(dir), kind: "an absolute path" }),
    )
  const hamur = useHamur()
  const state = kitState(hamur)
  const module = moduleShown(hamur, runningModule(state) ?? "hamur.config.ts")
  state.policies.push({ dir: appFile(hamur, dir), module, lists })
}

/** The adapter of framework id `name` is the default export of `from`; `createContext` loads it after the last setup. */
export function addAdapter(options: { name: string; from: string }): void {
  const hamur = useHamur()
  if (Object.isFrozen(hamur.options))
    throw new DiagnosticError("HAMUR_E1270", diagnostic("HAMUR_E1270", { function: "addAdapter" }))
  const { name, from } = (options ?? {}) as Partial<typeof options>
  if (typeof name !== "string" || name === "")
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", { fn: "addAdapter", name: show(name), rule: "must be a non-empty string" }),
    )
  if (typeof from !== "string" || from === "" || from.startsWith("."))
    throw new DiagnosticError(
      "HAMUR_E1276",
      diagnostic("HAMUR_E1276", { fn: "addAdapter", argument: "from", value: show(from) }),
    )
  if ((FIRST_PARTY_ADAPTERS as readonly string[]).includes(name) && !UNPUBLISHED_ADAPTERS.includes(name))
    throw new DiagnosticError("HAMUR_E1280", diagnostic("HAMUR_E1280", { quoted: JSON.stringify(name), name }))
  const state = kitState(hamur)
  const by = state.currentModule ?? state.currentEntry ?? "(config)"
  const earlier = state.adapters.find((added) => added.name === name)
  if (earlier?.by === by)
    throw new DiagnosticError(
      "HAMUR_E1274",
      diagnostic("HAMUR_E1274", {
        fn: "addAdapter",
        subject: JSON.stringify(name),
        by: `module ${JSON.stringify(by)}`,
      }),
    )
  if (earlier)
    throw new DiagnosticError(
      "HAMUR_E1274",
      diagnostic("HAMUR_E1274", {
        fn: "addAdapter",
        subject: JSON.stringify(name),
        by: `module ${JSON.stringify(earlier.by)}, and module ${JSON.stringify(by)} adds it again`,
      }),
    )
  state.adapters.push({ name, from, by, ...(state.currentFile ? { base: dirname(state.currentFile) } : {}) })
}

const TRANSFORM_PATTERN = "^[a-z0-9@][a-z0-9@/:._-]*$"
const TRANSFORM_NAME = new RegExp(TRANSFORM_PATTERN)
const TRANSFORM_TARGETS = ["client", "server", "both"]

/** A source transform on the transform chain of the client, server, worker and dev builds. */
export function addTransform(options: TransformOptions): void {
  assertNotAfterRead("addTransform")
  const hamur = useHamur()
  const { name, filter, target, enforce, version, transform } = (options ?? {}) as Partial<TransformOptions>
  if (typeof name !== "string" || !TRANSFORM_NAME.test(name))
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", { fn: "addTransform", name: show(name), rule: `must match /${TRANSFORM_PATTERN}/` }),
    )
  if (name.startsWith("hamur:"))
    throw new DiagnosticError(
      "HAMUR_E1273",
      diagnostic("HAMUR_E1273", { fn: "addTransform", name: JSON.stringify(name), owner: "the core" }),
    )
  const state = kitState(hamur)
  if (state.transforms.some((added) => added.name === name))
    throw new DiagnosticError(
      "HAMUR_E1274",
      diagnostic("HAMUR_E1274", { fn: "addTransform", subject: JSON.stringify(name), by: "an earlier call" }),
    )
  if (filter !== undefined && !isPlainObject(filter))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addTransform",
        subject: "filter",
        problem: `must be { id?: RegExp; code?: RegExp } (got ${show(filter)})`,
      }),
    )
  for (const key of ["id", "code"] as const) {
    const value = filter?.[key]
    if (value !== undefined && !(value instanceof RegExp))
      throw new DiagnosticError(
        "HAMUR_E1279",
        diagnostic("HAMUR_E1279", {
          fn: "addTransform",
          subject: `filter.${key}`,
          problem: `must be a RegExp (got ${show(value)})`,
        }),
      )
  }
  if (target !== undefined && !TRANSFORM_TARGETS.includes(target))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addTransform",
        subject: "target",
        problem: `must be "client", "server" or "both" (got ${show(target)})`,
      }),
    )
  if (enforce !== undefined && enforce !== "pre" && enforce !== "post")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addTransform",
        subject: "enforce",
        problem: `must be "pre" or "post" (got ${show(enforce)})`,
      }),
    )
  if (typeof transform !== "function")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addTransform",
        subject: "transform",
        problem: `must be a function (got ${show(transform)})`,
      }),
    )
  if (version !== undefined && typeof version !== "function")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addTransform",
        subject: "version",
        problem: `must be a function (got ${show(version)})`,
      }),
    )
  state.transforms.push({
    name,
    filter: { ...filter },
    ...(target ? { target } : {}),
    ...(enforce ? { enforce } : {}),
    ...(version ? { version } : {}),
    transform,
  })
}

/** `import.meta` gives a module its real path; the build keys files by the root it was given, which may be a symlink. */
function appFile({ options: { rootDir, layers } }: HamurContext, path: string): string {
  return fromRealPath([rootDir, ...layers.map((layer) => layer.rootDir)])(resolve(rootDir, path))
}

/** `file` is the module's door, read like `server/index.ts`; `root` (default its folder) holds the client code whose `#server` is this door. */
export function addServer(file: string, { root }: { root?: string } = {}): void {
  assertNotAfterRead("addServer")
  if (!/\.(?:ts|m?js)$/.test(file))
    throw new DiagnosticError(
      "HAMUR_E1275",
      diagnostic("HAMUR_E1275", {
        fn: "addServer",
        argument: "file",
        value: JSON.stringify(file),
        kind: "a .ts, .js or .mjs file",
      }),
    )
  const hamur = useHamur()
  const state = kitState(hamur)
  const name = state.currentModule
  if (!name) throw new DiagnosticError("HAMUR_E1299", diagnostic("HAMUR_E1299", {}))
  const other = state.serverDoors.find((door) => door.name === name)
  if (other)
    throw new DiagnosticError(
      "HAMUR_E1274",
      diagnostic("HAMUR_E1274", {
        fn: "addServer",
        subject: `door of module ${JSON.stringify(name)}`,
        by: `${slashPath(other.file)}; list its handlers in that file`,
      }),
    )
  const door = appFile(hamur, file)
  state.serverDoors.push({ name, file: door, root: root === undefined ? dirname(door) : appFile(hamur, root) })
}

/** A module's task; `file` default-exports `defineTask(…)` and is read as a `server/tasks` file is. */
export function addTask({ name, file }: { name: string; file: string }): void {
  assertNotAfterRead("addTask")
  const bad = badTaskSegment(name)
  if (bad !== undefined)
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", {
        fn: "addTask",
        name: JSON.stringify(name),
        rule: `must have segments of A-Z, a-z, 0-9, _ and - only (got ${JSON.stringify(bad)})`,
      }),
    )
  if (!isAbsolute(file) || !file.endsWith(".ts"))
    throw new DiagnosticError(
      "HAMUR_E1275",
      diagnostic("HAMUR_E1275", {
        fn: "addTask",
        argument: "file",
        value: JSON.stringify(file),
        kind: "an absolute .ts path",
      }),
    )
  const hamur = useHamur()
  const state = kitState(hamur)
  state.tasks.push({
    name,
    file: appFile(hamur, file),
    ...(state.currentModule ? { module: state.currentModule } : {}),
  })
}

/** A module's app events; `file` default-exports `defineAppEvents({ … })` and is read as `server/events.ts` is, after the app's and the layers'. */
export function addAppEvents(file: string): void {
  assertNotAfterRead("addAppEvents")
  if (typeof file !== "string" || !isAbsolute(file) || !/\.(?:ts|m?js)$/.test(file))
    throw new DiagnosticError(
      "HAMUR_E1275",
      diagnostic("HAMUR_E1275", {
        fn: "addAppEvents",
        argument: "file",
        value: show(file),
        kind: "an absolute .ts, .js or .mjs path",
      }),
    )
  const hamur = useHamur()
  const state = kitState(hamur)
  const added = appFile(hamur, file)
  if (state.appEvents.some((entry) => entry.file === added))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addAppEvents",
        subject: `file ${JSON.stringify(file)}`,
        problem: "is added twice",
      }),
    )
  state.appEvents.push({ file: added, module: runningModule(state) ?? "hamur.config.ts" })
}

/** A module's SDL file and resolvers module, merged with the app's `server/graphql/` while `server.graphql` is on. */
export function addServerGraphQL({ schema, resolvers }: { schema: string; resolvers: string }): void {
  assertNotAfterRead("addServerGraphQL")
  const hamur = useHamur()
  if (typeof schema !== "string" || !isAbsolute(schema) || !schema.endsWith(".graphql"))
    throw new DiagnosticError(
      "HAMUR_E1275",
      diagnostic("HAMUR_E1275", {
        fn: "addServerGraphQL",
        argument: "schema",
        value: show(schema),
        kind: "an absolute .graphql path",
      }),
    )
  if (typeof resolvers !== "string" || !isAbsolute(resolvers) || !resolvers.endsWith(".ts"))
    throw new DiagnosticError(
      "HAMUR_E1275",
      diagnostic("HAMUR_E1275", {
        fn: "addServerGraphQL",
        argument: "resolvers",
        value: show(resolvers),
        kind: "an absolute .ts path",
      }),
    )
  const state = kitState(hamur)
  if (state.graphql.some((added) => added.schema === schema))
    throw new DiagnosticError(
      "HAMUR_E1274",
      diagnostic("HAMUR_E1274", {
        fn: "addServerGraphQL",
        subject: `schema ${JSON.stringify(schema)}`,
        by: "an earlier call",
      }),
    )
  state.graphql.push({ schema, resolvers, ...(state.currentModule ? { module: state.currentModule } : {}) })
}

const ASSET_NAME = /^[a-z0-9][a-z0-9-]*$/

/** Mounts `dir` read-only as `useStorage("assets:<name>")` in the server; the build inlines or copies its files. */
export function addServerAssets({ name, dir }: { name: string; dir: string }): void {
  assertNotAfterRead("addServerAssets")
  const hamur = useHamur()
  if (typeof name !== "string" || !ASSET_NAME.test(name))
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", {
        fn: "addServerAssets",
        name: JSON.stringify(name),
        rule: `must match ${ASSET_NAME}`,
      }),
    )
  if (name === "server")
    throw new DiagnosticError(
      "HAMUR_E1273",
      diagnostic("HAMUR_E1273", { fn: "addServerAssets", name: '"server"', owner: "the app's server/assets" }),
    )
  const state = kitState(hamur)
  if (state.serverAssets.some((added) => added.name === name))
    throw new DiagnosticError(
      "HAMUR_E1274",
      diagnostic("HAMUR_E1274", {
        fn: "addServerAssets",
        subject: `name ${JSON.stringify(name)}`,
        by: "an earlier call",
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
      diagnostic("HAMUR_E1278", { function: "addServerAssets", dir: JSON.stringify(dir) }),
    )
  state.serverAssets.push({ name, dir: path })
}

/** True when the build mounts storage `name` on its preset: a `storage.<name>` of the config, `data` (every preset has one), or `session` where the preset gives it a default. */
export function hasStorageMount(name: string): boolean {
  const hamur = useHamur()
  if (Object.hasOwn(hamur.options.storage, name) || name === "data") return true
  return name === "session" && sessionDefaultDriver(hamur) !== undefined
}

/** The `features` of preset `name`, as `getPreset` finds it (an unknown name throws `Unknown preset`), evaluated for the running build's config. */
export function presetFeatures(name: string): PresetFeatures {
  return { ...resolveFeatures(getPreset(name), activeHamur()?.options) }
}

/**
 * The SHA-256, in hex, of which patterns of `routeRules` an `ipRestriction` or `basicAuth` protects (or opens, with `false`), never of a
 * credential or an address. Call it once the rules are final, in a template's `getContents`.
 */
export function accessFingerprint(hamur: HamurContext): string {
  const rules = everyRouteRule(hamur.routeRules).flatMap(([pattern, rule]) =>
    (["ipRestriction", "basicAuth"] as const).flatMap((key) =>
      rule[key] === undefined ? [] : [JSON.stringify(rule[key] ? [pattern, key] : [pattern, key, false])],
    ),
  )
  return new Bun.CryptoHasher("sha256").update(`[${rules.sort().join(",")}]`).digest("hex")
}

/** Whether preset `name` runs `scheduledTasks`, as the build's preset check judges it: elsewhere a schedule fails the build. */
export function runsScheduledTasks(name: string): boolean {
  return runsOn(SCHEDULE_PRESETS, findPreset(name)?.name ?? name)
}

const DIRECTIVE_NAME = /^[a-z][a-z0-9-]*$/

/** An island directive `name`; `entry`, an absolute path or a package specifier, default-exports `(load, options, el) => void`. */
export function addIslandDirective({ name, entry }: { name: string; entry: string }): void {
  assertNotAfterRead("addIslandDirective")
  if (typeof name !== "string" || !DIRECTIVE_NAME.test(name))
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", {
        fn: "addIslandDirective",
        name: JSON.stringify(name),
        rule: `must match ${DIRECTIVE_NAME}`,
      }),
    )
  if (RESERVED_DIRECTIVES.has(name))
    throw new DiagnosticError(
      "HAMUR_E1273",
      diagnostic("HAMUR_E1273", {
        fn: "addIslandDirective",
        name: JSON.stringify(name),
        owner: "the built-in directives",
      }),
    )
  if (typeof entry !== "string" || entry === "" || entry.startsWith("."))
    throw new DiagnosticError(
      "HAMUR_E1276",
      diagnostic("HAMUR_E1276", {
        fn: "addIslandDirective",
        argument: "entry",
        value: `${show(entry)} of ${JSON.stringify(name)}`,
      }),
    )
  const hamur = useHamur()
  const state = kitState(hamur)
  const module = state.currentModule ?? "(config)"
  const other = state.islandDirectives.find((added) => added.name === name)
  if (other)
    throw new DiagnosticError(
      "HAMUR_E1274",
      diagnostic("HAMUR_E1274", {
        fn: "addIslandDirective",
        subject: `name ${JSON.stringify(name)}`,
        by: `${other.module}, and ${module} adds it again`,
      }),
    )
  let file: string
  try {
    file = isAbsolute(entry) ? entry : Bun.resolveSync(entry, hamur.options.rootDir)
  } catch (error) {
    throw new DiagnosticError(
      "HAMUR_E1277",
      diagnostic("HAMUR_E1277", {
        fn: "addIslandDirective",
        subject: `entry ${JSON.stringify(entry)} of ${JSON.stringify(name)}`,
        dir: hamur.options.rootDir,
        reason: error instanceof Error ? error.message : String(error),
      }),
    )
  }
  state.islandDirectives.push({ name, entry: file, module })
}

/** What `useServerPlugins` gives back, frozen. */
export interface ServerPlugins {
  /** The `plugins` entries of every `defineServer` door; `undefined` when one door writes `plugins` as anything but an array literal. */
  readonly count: number | undefined
  /** The file of each `plugins` item in `count` order, with the module whose door lists it; empty when `count` is `undefined`. */
  readonly files: ReadonlyArray<{ readonly file: string; readonly module?: string }>
}

/** The server plugins the door reader found, counted over every `defineServer` door. */
export function useServerPlugins(): ServerPlugins {
  const ordered = serverRootOrder(doorTable(useHamur()))
  const roots = ordered.map(({ root }) => root.plugins)
  return Object.freeze({
    count: roots.some((count) => count === undefined)
      ? undefined
      : roots.reduce<number>((sum, count) => sum + count!, 0),
    files: Object.freeze(
      ordered.flatMap(({ door, root }) =>
        root.pluginFiles.map((file) =>
          Object.freeze({ file, ...(door.kind === "module" ? { module: door.name } : {}) }),
        ),
      ),
    ),
  })
}

export function updateRuntimeConfig(patch: Record<string, unknown>): void {
  const { options } = useHamur()
  if (Object.isFrozen(options))
    throw new DiagnosticError("HAMUR_E1270", diagnostic("HAMUR_E1270", { function: "updateRuntimeConfig" }))
  options.runtimeConfig = merge(patch, options.runtimeConfig)
}

function mergeHead(module: Record<string, unknown>, app: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...app }
  for (const [key, value] of Object.entries(module)) {
    const current = app[key]
    if (Array.isArray(value) || Array.isArray(current))
      result[key] = [
        ...(Array.isArray(value) ? value : value === undefined ? [] : [value]),
        ...(Array.isArray(current) ? current : current === undefined ? [] : [current]),
      ]
    else if (isPlainObject(value) && isPlainObject(current)) result[key] = merge(current, value)
    else if (current === undefined) result[key] = value
  }
  return result
}

/** Head tags every page gets, merged under `app.head`: the app's scalars win, the module's array entries come first. */
export function setGlobalHead(input: ConfigHead): void {
  const { options } = useHamur()
  if (Object.isFrozen(options))
    throw new DiagnosticError("HAMUR_E1270", diagnostic("HAMUR_E1270", { function: "setGlobalHead" }))
  const prefix = "hamur/kit: setGlobalHead: "
  if (!isPlainObject(input))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "setGlobalHead:",
        subject: "head",
        problem: `must be an object (got ${show(input)})`,
      }),
    )
  if (typeof (input as { titleTemplate?: unknown }).titleTemplate === "function")
    throw new DiagnosticError("HAMUR_E1285", diagnostic("HAMUR_E1285", { prefix }))
  options.app = {
    ...options.app,
    head: mergeHead(input as Record<string, unknown>, options.app.head as Record<string, unknown>) as ConfigHead,
  }
}

/** The app's first pages folder relative to `rootDir`, as a route rule's message names it. */
const pagesFolder = ({ options }: HamurContext): string =>
  relative(options.rootDir, resolve(options.srcDir, options.dir.pages[0]!)).split(sep).join("/")

/** Route rules a module adds once the routes are known; the config's rule on the same pattern wins. */
export function addRouteRules(rules: Record<string, RouteRule>): void {
  assertNotAfterRead("addRouteRules")
  const hamur = useHamur()
  const prefix = "hamur/kit: addRouteRules: "
  if (!isPlainObject(rules))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addRouteRules:",
        subject: "rules",
        problem: `must be an object of patterns to rules (got ${show(rules)})`,
      }),
    )
  const ruleKeys = moduleRuleKeys(hamur)
  for (const [pattern, rule] of Object.entries(rules)) {
    const problem =
      routeRuleProblems(
        { [pattern]: rule },
        hamur.options.server.maxRequestBodySize,
        hamur.options.app,
        profileNames(hamur),
        pagesFolder(hamur),
      )[0] ?? moduleRuleProblems({ [pattern]: rule }, ruleKeys)[0]
    if (problem !== undefined)
      throw new DiagnosticError("HAMUR_E1286", diagnostic("HAMUR_E1286", { problem, origin: "addRouteRules" }))
  }
  for (const line of unknownRuleKeyLines(rules, ruleKeys.keys()))
    buildLogger("hamur").warn(`${prefix}${diagnostic("HAMUR_W0259", line)}`)
  for (const warning of routeRuleWarnings(rules)) buildLogger("hamur").warn(`${prefix}${warning}`)
  const state = kitState(hamur)
  const scan = extending("pages:extend") !== undefined || extending("server:extend") !== undefined
  const copied = Object.fromEntries(
    Object.entries(rules).map(([pattern, rule]) => [pattern, finiteRouteRule(copyRule(rule) as RouteRule)]),
  )
  state.routeRules.push({ rules: copied, ...(scan ? { scan: state.ruleScan.filling } : {}) })
  hamur.routeRules = routeRuleTable(hamur)
}

/** A rule is kept apart from the object the module holds; a `RegExp` of `cors.origin` stays a `RegExp`. */
function copyRule(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copyRule)
  if (value instanceof RegExp) return new RegExp(value.source, value.flags)
  if (isPlainObject(value))
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, copyRule(entry)]))
  return value
}

/** A browser finds a new worker by fetching the same URL, so `sw.js` revalidates on every request; the app's own rule for the key wins. */
const SERVICE_WORKER_RULE: RouteRuleTable = { "/sw.js": { headers: { "cache-control": "no-cache" } } }

/** The version file keeps one name and changes each deploy, so it revalidates on every request. */
const VERSION_FILE_RULE: RouteRuleTable = { "/_version.json": { headers: { "cache-control": "no-cache" } } }

/** The build's rule table, per pattern `merge(<config rule>, <module rules in call order>, <the pages' meta.redirect and meta.rules>)`, with the live scan's rules only. */
export function routeRuleTable(hamur: HamurContext, routes: RouteRecord[] = hamur.routes): Readonly<RouteRuleTable> {
  const config = hamur.options.routeRules
  const { routeRules, ruleScan } = kitState(hamur)
  const added = routeRules.filter(({ scan }) => scan === undefined || scan === ruleScan.live).map(({ rules }) => rules)
  const pages = pageRules(routes, hamur.options.rootDir)
  const worker: RouteRuleTable = {
    ...(hasServiceWorker(hamur.options) ? SERVICE_WORKER_RULE : {}),
    ...(hamur.options.dev ? {} : VERSION_FILE_RULE),
  }
  const patterns = new Set([
    ...added.flatMap((rules) => Object.keys(rules)),
    ...Object.keys(pages),
    ...Object.keys(worker),
  ])
  if (!patterns.size) return config
  const pageSource = (pattern: string) =>
    `meta.rules of ${relative(hamur.options.rootDir, pageRuleFile(routes, pattern) ?? "")}`
  const ruleOf = (pattern: string): RouteRule | RuleEntry[] => {
    const values = [
      { from: () => "the config", value: config[pattern] },
      ...added.map((rules) => ({
        from: () => "addRouteRules",
        value: rules[pattern] as RouteRule | RuleEntry[] | undefined,
      })),
      { from: () => pageSource(pattern), value: pages[pattern] },
      {
        from: () => (pattern === "/_version.json" ? "the version file" : "the service worker"),
        value: worker[pattern] as RouteRule | RuleEntry[] | undefined,
      },
    ].filter((source) => source.value !== undefined)
    const [kept, ...rest] = values as [(typeof values)[number], ...typeof values]
    const list = kept.value
    if (!Array.isArray(list))
      return merge<RouteRule>(...values.flatMap(({ value }) => (Array.isArray(value) ? [] : [value])))
    for (const other of rest) {
      const access = Array.isArray(other.value)
        ? undefined
        : ACCESS_KEYS.find((name) => (other.value as RouteRule)[name] !== undefined)
      if (access) {
        throw new DiagnosticError(
          "HAMUR_E1287",
          diagnostic("HAMUR_E1287", {
            pattern: JSON.stringify(pattern),
            kept: kept.from(),
            access,
            other: other.from(),
            example: JSON.stringify(`GET ${pattern}`),
          }),
        )
      }
    }
    return list
  }
  return { ...config, ...Object.fromEntries([...patterns].map((pattern) => [pattern, ruleOf(pattern)])) }
}

/** The keys an entry list cannot hold, so a list must not silently drop them from another source of its key. */
/** The profile names a rule may use. */
const profileNames = (hamur: HamurContext) => [
  ...Object.keys(BUILTIN_CACHE_PROFILES),
  ...Object.keys(hamur.options.server.cache.profiles),
]

const ACCESS_KEYS = ["basicAuth", "ipRestriction", "rateLimit"] as const

/** The file of the page whose `meta.redirect` or `meta.rules` writes a rule under `pattern`. */
function pageRuleFile(routes: RouteRecord[], pattern: string): string | undefined {
  for (const route of routes) {
    if ((route.rules || route.redirect) && Object.hasOwn(pageRules([{ ...route, children: [] }]), pattern))
      return route.file
    const found = pageRuleFile(route.children, pattern)
    if (found) return found
  }
  return undefined
}

/** The build fails on a `meta.rules` the config's checks refuse, and logs each page rule a config rule on the same pattern overrides. */
export function reportPageRules(hamur: HamurContext): void {
  const config = hamur.options.routeRules
  const logger = buildLogger("hamur")
  const ruleKeys = moduleRuleKeys(hamur)
  const walk = (routes: RouteRecord[]) => {
    for (const route of routes) {
      if (route.rules) {
        const shown = slashPath(relative(hamur.options.rootDir, route.file))
        const { redirect: _redirect, ...own } = route
        for (const pattern of Object.keys(pageRules([{ ...own, children: [] }], hamur.options.rootDir))) {
          const problem =
            routeRuleProblems(
              { [pattern]: route.rules },
              hamur.options.server.maxRequestBodySize,
              hamur.options.app,
              profileNames(hamur),
              pagesFolder(hamur),
            )[0] ?? moduleRuleProblems({ [pattern]: route.rules }, ruleKeys)[0]
          if (problem !== undefined)
            throw new DiagnosticError(
              "HAMUR_E1286",
              diagnostic("HAMUR_E1286", { problem, origin: `meta.rules of ${shown}` }),
            )
          const from = ` (from meta.rules of ${shown})`
          for (const line of unknownRuleKeyLines({ [pattern]: route.rules }, ruleKeys.keys(), from))
            logger.warn(diagnostic("HAMUR_W0259", line))
          if (config[pattern] !== undefined)
            logger.warn(
              diagnostic("HAMUR_W1233", diagnostic("HAMUR_W1233", { pattern: JSON.stringify(pattern), shown })),
            )
          const buffered = streamRuleWarning(pattern, route.rules, from)
          if (buffered) logger.warn(diagnostic("HAMUR_W0194", buffered))
        }
      }
      walk(route.children)
    }
  }
  walk(hamur.routes)
}

/** The build logger's child bound with `name: tag`. */
export function useLogger(tag = "hamur"): Logger {
  return buildLogger(tag)
}

/** Adds the layouts, route middleware and app plugins modules registered through the kit to the scanned ones. */
export function addKitSources(hamur: HamurContext): void {
  const state = kitState(hamur)
  const layouts = new Set(hamur.layouts.map((layout) => layout.name))
  hamur.layouts.push(...state.layouts.filter((layout) => !layouts.has(layout.name)))
  hamur.middleware = [...state.middleware]
  hamur.plugins.unshift(...state.plugins)
}

async function writeTemplateFiles(
  hamur: HamurContext,
  templates: TemplateInput[],
  filter: (template: { filename: string }) => boolean,
): Promise<void> {
  for (const template of templates) {
    if (!template.write || !filter(template)) continue
    const file = join(hamur.options.buildDir, template.filename)
    await mkdir(dirname(file), { recursive: true })
    await Bun.write(
      file,
      await template.getContents(hamur, {
        id: `#hamur/${template.filename}`,
        path: file,
        importPath: (target) => importPath(file, target),
      }),
    )
    if (hamur.options.debug?.templates)
      buildLogger("hamur").info("template " + relative(hamur.options.rootDir, file).split(sep).join("/"))
  }
}

/** Writes the `write: true` templates (all of them, or those `filter` accepts) to `.hamur/<filename>`. */
export function writeTemplates(
  hamur: HamurContext,
  filter: (template: { filename: string }) => boolean = () => true,
): Promise<void> {
  return writeTemplateFiles(hamur, hamur.templates as TemplateInput[], filter)
}

/** The build reads a handler's `route` from the doors before the scan ends, so a generated door's folder is on disk first; its `getContents` sees `options`, not the scan. */
export function writeDoorTemplates(hamur: HamurContext): Promise<void> {
  const { serverDoors, templates } = kitState(hamur)
  const folders = serverDoors.map(({ file }) => `${dirname(file)}${sep}`)
  return writeTemplateFiles(hamur, templates, ({ filename }) =>
    folders.some((folder) => join(hamur.options.buildDir, filename).startsWith(folder)),
  )
}

/** Recomputes the templates `filter` accepts (all by default) and rewrites the `write: true` files; virtual modules read their contents on every load. */
export function updateTemplates({
  filter,
}: { filter?: (template: { filename: string }) => boolean } = {}): Promise<void> {
  return writeTemplates(useHamur(), filter)
}

/** Adds what modules registered through the kit to the scanned context and writes `write` templates. */
export async function applyKit(hamur: HamurContext): Promise<void> {
  addKitSources(hamur)
  await writeTemplates(hamur)
}
