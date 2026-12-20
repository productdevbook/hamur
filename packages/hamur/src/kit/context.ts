import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { AsyncLocalStorage } from "node:async_hooks"
import type { AddedPolicies } from "../build/authz.ts"
import type { WatchDir } from "../dev/named-dirs.ts"
import type { ImportHook } from "../build/import-hooks.ts"
import type { HamurContext, HamurHooks, Layout, MiddlewareEntry, AppPlugin } from "../build/context.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import type { DevHandler, DevEventHandler } from "./dev.ts"
import type { DevChannelTarget } from "../shared/dev-channel.ts"
import type { TemplateInput } from "./kit.ts"
import type { TransformOptions } from "../build/transform-chain.ts"
import type { AdapterBuildContext } from "../adapter/types.ts"
import { adapterLabel, adapterPackage } from "../adapter/load.ts"
import type { Language } from "../markdown/highlight/languages.ts"
import type { DevServerConfig, DevServerRoutes, DevtoolsRecords } from "./devtools.ts"
import type { HookCount, HookStats } from "../dev/hook-stats.ts"
import type { SpanRing } from "../dev/spans.ts"
import type { TaskRunRecord } from "../server/task.ts"
import type { DevAnalyzeReport } from "../dev/analyze.ts"
import type { DevProcesses, DevProcessSpec } from "../dev/processes.ts"

/** The tsconfig contexts that can see a type template. */
export type TypeContext = "app" | "server" | "shared" | "node"

export interface KitState {
  layouts: Layout[]
  middleware: MiddlewareEntry[]
  plugins: AppPlugin[]
  /** Tools added with `addTool`, in call order; `module` is the adding module's `meta.name`. */
  tools: Array<{ name?: string; src: string; module?: string }>
  /** Client plugins added through a build hook, which `hamur dev` never calls; its client bundler reads this list. */
  clientPlugins: Bun.BunPlugin[]
  typeTemplates: Array<{
    filename: string
    getContents(hamur: HamurContext): string | Promise<string>
    context?: TypeContext[]
  }>
  /** Module doors. */
  serverDoors: Array<{ name: string; file: string; root: string }>
  /** Tasks added with `addTask`; `module` is the adding module's `meta.name`. */
  tasks: Array<{ name: string; file: string; module?: string }>
  /** `addAppEvents` files in call order; `module` is the adding module's `meta.name`. */
  appEvents: Array<{ file: string; module: string }>
  /** `addServerGraphQL` calls in call order; both paths absolute, `module` the adding module's `meta.name`. */
  graphql: Array<{ schema: string; resolvers: string; module?: string }>
  /** `addServerAssets` calls: `dir` is absolute. */
  serverAssets: Array<{ name: string; dir: string }>
  /** `addRouteRules` calls in order; `scan` numbers the scan whose `pages:extend` or `server:extend` made the call. */
  routeRules: Array<{ rules: Record<string, RouteRule>; scan?: number }>
  /** The scan that `pages:extend` and `server:extend` calls belong to now, and the one whose rules `hamur.routeRules` holds. */
  ruleScan: { filling: number; live: number }
  /** What `addTemplate` was given, before `templates:extend` runs: a generated door is read earlier. */
  templates: TemplateInput[]
  /** `addDevServerHandler` calls in call order; only `hamur dev` reads them. */
  devHandlers: Array<{ route: string; handler: DevHandler; module?: string; adapter?: string }>
  /** The `on` handlers of `useDevChannel()`, and the runner's way to send a text to every page or every devtools socket; `hamur dev` fills `broadcast`. */
  devChannel: { handlers: Map<string, Set<DevEventHandler>>; broadcast?: (text: string, to?: DevChannelTarget) => void }
  /** `addDevtoolsTab`, `addDevtoolsApp` and `extendDevtoolsRpc` calls, recorded in `hamur dev` only. */
  devtools: DevtoolsRecords
  /** The runner's reach into the SSR process for the Config tab; `hamur dev` fills it. */
  devServerConfig?: {
    read(): Promise<DevServerConfig | undefined>
    patchPublic(path: string[], value: unknown): Promise<void>
    reset(): Promise<void>
  }
  /** The runner's reach into the SSR process for the Server routes tab; `hamur dev` fills it. */
  devServerRoutes?: { read(): Promise<DevServerRoutes | undefined> }
  /** The build hooks' counts in `hamur dev`, which `createContext` fills. */
  hookStats?: HookStats
  /** The server spans of the SSR processes `hamur dev` ran, newest 1000; `createSsrWorkers` fills it. */
  devSpans?: SpanRing
  /** The task runs of every SSR process of `hamur dev` and the way to cancel a pending one; `createSsrWorkers` fills it. */
  devTaskRuns?: { list(): TaskRunRecord[]; cancel(id: string): Promise<boolean> }
  /** The runner's reach into the SSR process for the server hooks; `hamur dev` fills it. */
  devServerHooks?: { read(): Promise<HookCount[] | undefined> }
  /** The runner's client build for the Analyze tab; `hamur dev` fills it. */
  devAnalyze?: { run(): Promise<DevAnalyzeReport> }
  /** `startDevProcess` calls in call order, recorded in `hamur dev` only. */
  devProcesses: DevProcessSpec[]
  /** The runner's running dev processes; `hamur dev` fills it. */
  devProcessRunner?: DevProcesses
  /** The runner's restart (it logs and exits 75); `hamur dev` fills it. */
  restart?: () => Promise<void>
  /** A module called the `restart` hook before the runner could restart; the runner restarts once it is up. */
  restartRequested?: boolean
  /** `addWatchFile` paths, absolute; only `hamur dev` reads them. */
  watchFiles: string[]
  /** `addWatchDir` calls, equal ones once; `hamur dev`, `hamur build --watch` and the build cache read them. */
  watchDirs: WatchDir[]
  /** `addIslandDirective` calls in call order; `entry` is absolute, `module` the adding module's `meta.name`. */
  islandDirectives: Array<{ name: string; entry: string; module: string }>
  /** Who registered a `prerender:page` hook, by module `meta.name` or `hamur.config.ts`, for the log that turns `prerender.cache` off. */
  prerenderPageBy: string[]
  /** The modules `installModules` ran, in order, with the options their `setup` was given. */
  modules: Array<{
    name: string
    entry?: string
    file?: string
    version?: string
    options: Record<string, unknown>
    duration: number
  }>
  /** The `setLogSink` call; `src` is as written, `shown` its path from `rootDir`, `applied` once the build logger switched to it. */
  logSink?: { src: string; by: string; shown: string; applied: boolean }
  /** The `addTenantSource` call: `file` is absolute, `by` the adding module's `meta.name` or entry. */
  tenantSource?: { file: string; by: string }
  /** `addPolicies` calls in call order; `dir` is absolute, `module` the adding module as messages name it. */
  policies: AddedPolicies[]
  /** `addAdapter` calls; `from` is an absolute path or a package specifier, `by` the adding module's `meta.name`, `base` its file's directory. */
  adapters: Array<{ name: string; from: string; by: string; base?: string }>
  /** `addTransform` calls in call order. */
  transforms: TransformOptions[]
  importHooks: ImportHook[]
  /** The `setStylePreprocessor` call, with the `use` entry that made it. */
  stylePreprocessor?: { preprocess: NonNullable<AdapterBuildContext["preprocessStyle"]>; by: string }
  /** `addHighlightLanguage` calls in call order. */
  highlightLanguages: Language[]
  /** `meta.name` of the module whose setup is running. */
  currentModule?: string
  /** The `use` entry of that module, or its `meta.name` for an inline module. */
  currentEntry?: string
  /** The resolved file of that module; absent for an inline module. */
  currentFile?: string
}

/** The build hook that is running, with the arguments it was called with and the work kit calls made for it. */
export interface RunningHook {
  name: keyof HamurHooks
  args: unknown[]
  pending: Promise<unknown>[]
}

interface Active {
  hamur: HamurContext
  hook?: RunningHook
  /** The label of the adapter whose hook is running. */
  adapter?: string
  /** The module whose setup or hook is running: its `meta.name`, else its `use` entry. */
  module?: string
}

/** Holds the context per async chain: builds, hooks and devtools calls overlap in one process, so a shared variable would be restored out of order. */
const scoped = new AsyncLocalStorage<Active>()
const current = (): Active | undefined => scoped.getStore()
const states = new WeakMap<HamurContext, KitState>()

/** Whether the app has tenants to serve: `site.tenants` lists one or a module added a tenant source. */
export const servesTenants = (hamur: HamurContext): boolean =>
  Boolean(hamur.options.site.tenants?.length || kitState(hamur).tenantSource)

/** From `build:before` on, pages, server routes and templates have been read, so a kit call that adds to them would be lost. */
const AFTER_READ = new Set<keyof HamurHooks>([
  "ready",
  "build:manifest",
  "build:error",
  "restart",
  "build:before",
  "build:client:config",
  "build:server:config",
  "build:done",
  "prerender:routes",
  "prerender:page",
  "prerender:done",
  "dev:ready",
  "dev:change",
  "markdown:highlight",
  "close",
])

/** What modules added to this context through the kit, beyond the hooks they registered. */
export function kitState(hamur: HamurContext): KitState {
  let state = states.get(hamur)
  if (!state)
    states.set(
      hamur,
      (state = {
        layouts: [],
        middleware: [],
        plugins: [],
        tools: [],
        clientPlugins: [],
        typeTemplates: [],
        serverDoors: [],
        graphql: [],
        serverAssets: [],
        tasks: [],
        appEvents: [],
        routeRules: [],
        devHandlers: [],
        devChannel: { handlers: new Map() },
        devtools: { tabs: [], apps: [], rpc: new Map() },
        devProcesses: [],
        watchFiles: [],
        watchDirs: [],
        islandDirectives: [],
        prerenderPageBy: [],
        modules: [],
        adapters: [],
        policies: [],
        transforms: [],
        importHooks: [],
        highlightLanguages: [],
        ruleScan: { filling: 0, live: 0 },
        templates: [],
      }),
    )
  return state
}

export async function withHamur<T>(hamur: HamurContext, fn: () => T | Promise<T>, hook?: RunningHook): Promise<T> {
  return scoped.run({ hamur, hook }, async () => await fn())
}

/** Runs `fn` as code of `module`: its setup, or a hook it registered, whose kit calls are then its own. */
export function asModule<T>(hamur: HamurContext, module: string, fn: () => T): T {
  return scoped.run({ ...(current() ?? { hamur }), module }, fn)
}

/** The module whose setup or hook is running, as `asModule` named it, else the one whose setup `kitState` records. */
export function runningModule(state: KitState): string | undefined {
  return current()?.module ?? state.currentModule ?? state.currentEntry
}

const PLUGIN_CALLBACKS = new Set<string | symbol>(["onStart", "onEnd", "onResolve", "onLoad"])

/**
 * `plugins` whose callbacks run in the context that is active now, or in `hamur`'s when none is. Bun's bundler calls
 * `onStart`, `onResolve`, `onLoad` and `onEnd` from native code, where the async context of the build is lost.
 */
export function bindPlugins(hamur: HamurContext, plugins: readonly Bun.BunPlugin[]): Bun.BunPlugin[] {
  const bound = current() ?? { hamur }
  return plugins.map((plugin) => ({
    ...plugin,
    setup(build) {
      const proxy: Bun.PluginBuilder = new Proxy(build, {
        get(target, key) {
          if (PLUGIN_CALLBACKS.has(key)) {
            return (...args: unknown[]) => {
              const callback = args.pop() as (...given: unknown[]) => unknown
              ;(target as unknown as Record<string | symbol, (...given: unknown[]) => unknown>)[key](
                ...args,
                (...given: unknown[]) => scoped.run(bound, () => callback(...given)),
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
  }))
}

/** Runs an adapter's hook function so the kit calls in it name the adapter `label`. */
export function withAdapter<T>(label: string, fn: () => T | Promise<T>): Promise<T> {
  const running = current()
  if (!running) return Promise.resolve().then(fn)
  return scoped.run({ ...running, adapter: label }, async () => await fn())
}

/** The label of the adapter whose hook is running, if any. */
export const runningAdapter = (): string | undefined => current()?.adapter

/** The context of the running module or hook, if any. */
export const activeHamur = (): HamurContext | undefined => current()?.hamur

export function useHamur(): HamurContext {
  const running = current()
  if (!running) throw new DiagnosticError("HAMUR_E1267", diagnostic("HAMUR_E1267", {}))
  return running.hamur
}

/** The running hook when it is `name`, whose array a kit call then extends directly instead of registering a hook. */
export function extending(name: keyof HamurHooks): RunningHook | undefined {
  const hook = current()?.hook
  return hook?.name === name ? hook : undefined
}

/** Throws for a kit function that adds to what the build already read; `fn` is its name, and `also` the earlier hooks that are too late for it. */
export function assertNotAfterRead(fn: string, also: ReadonlyArray<keyof HamurHooks> = []): void {
  const hook = current()?.hook?.name
  if (hook && (AFTER_READ.has(hook) || also.includes(hook))) {
    throw new DiagnosticError("HAMUR_E1268", diagnostic("HAMUR_E1268", { function: fn, hook }))
  }
}

/** The `addAdapter` entry of the app's `framework`, when a module registered one. */
export const registeredAdapter = (hamur: HamurContext): KitState["adapters"][number] | undefined =>
  kitState(hamur).adapters.find((added) => added.name === hamur.options.framework)

/** The package the app imports the adapter's composables from, which the call-site rewrites key on; none for an adapter registered by path. */
export const adapterPackageOf = (hamur: HamurContext): string | undefined =>
  adapterPackage(hamur.options.framework, registeredAdapter(hamur)?.from)

/** The adapter as errors name it. */
export const adapterLabelOf = (hamur: HamurContext): string =>
  adapterLabel(hamur.options.framework, registeredAdapter(hamur)?.from)

/** The build hook that is running, if any. */
export function runningHook(): RunningHook | undefined {
  return current()?.hook
}
