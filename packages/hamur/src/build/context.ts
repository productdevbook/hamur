import { basename, isAbsolute, join, relative } from "node:path"
import { adapterLabel, loadAdapter, loadIslandLibraries } from "../adapter/load.ts"
import type { Adapter } from "../adapter/types.ts"
import type { ManifestRoute } from "../app/route-manifest.ts"
import type { IslandPlugin } from "./islands.ts"
import { openConfig, type ConfigFlags, type OpenConfig } from "../config/load.ts"
import type { HamurConfig, ResolvedConfig } from "../config/types.ts"
import {
  moduleRuleProblems,
  hydrateProblems,
  mountShapeProblems,
  unknownHookWarnings,
  unknownKeyWarnings,
} from "../config/validate.ts"
import { ConfigError } from "../config/errors.ts"
import { wasSet } from "../config/explicit.ts"
import { createHooks, hookCount, type HookWrap, type Hooks } from "../hooks/index.ts"
import { createHookStats } from "../dev/hook-stats.ts"
import { buildLogger } from "../log/index.ts"
import { findPreset, type Preset } from "../presets/index.ts"
import { markPlatformFiles } from "../shared/platform-files.ts"
import { checkHighlightLanguages, documentListFor } from "./markdown-pages.ts"
import {
  adapterLabelOf,
  kitState,
  registeredAdapter,
  withAdapter,
  withHamur,
  type RunningHook,
} from "../kit/context.ts"
import {
  addKitSources,
  mergeModuleTools,
  applyKit,
  reportPageRules,
  routeRuleTable,
  writeDoorTemplates,
  writeTemplates,
} from "../kit/kit.ts"
import { addConfigPublicAssets } from "../kit/assets.ts"
import { installModules, moduleRuleKeys, modulePackages } from "../kit/module.ts"
import { doorOf, doorRoots, handlerRouteRecords } from "./functions.ts"
import { checkServerRoutes, type ServerRouteRecord } from "../scan/server.ts"
import type {
  AppPlugin,
  DocumentFile,
  Layout,
  MiddlewareEntry,
  PageToolEntry,
  ParamMatcherEntry,
  RouteRecord,
  ToolEntry,
} from "../scan/types.ts"
import { scanAppEvents, type AppEventsScan } from "../scan/events.ts"
import { compileAuthz, type AuthzState } from "./authz.ts"
import type { TaskRecord } from "../scan/tasks.ts"
import { checkFormTools } from "../scan/form-tools.ts"
import { scanPageTools } from "../scan/page-tools.ts"
import { ignoreOf } from "../scan/ignore.ts"
import {
  scanClientComponents,
  scanServerComponents,
  scanServerIslands,
  type ComponentEntry,
} from "../scan/components.ts"
import type { FixedParamsTable } from "../shared/fixed-params.ts"
import type { ShellTable } from "../shared/shells.ts"
import type { HighlightBlock, HighlightHookResult } from "../markdown/highlight/blocks.ts"
import type { RouteRuleTable } from "../shared/route-rules.ts"
import type { Progress } from "../cli/output.ts"
import { createTrace, type BuildTrace, type TraceArgs } from "./trace.ts"
import type { BuildReport } from "./route-report.ts"
import type { LazyStylesTable } from "../runtime/lazy-styles.ts"
import type { PrecacheExclusion } from "./precache-exclude.ts"
import type { PrerenderPage, PrerenderRun, PrerenderedPage } from "./prerender.ts"
import type { RouteFilter } from "./route-filter.ts"
import { scanAllTasks, scheduledTaskTable } from "./tasks.ts"
import { applyRouteTable } from "./route-table.ts"
import {
  checkRemovedAppConfig,
  checkRemovedMiddlewareNames,
  findLayered,
  scanLayeredAppRoot,
  scanDocumentComponents,
  scanLayeredDocuments,
  scanLayeredLayouts,
  scanLayeredPages,
  scanLayeredParams,
  scanLayeredPlugins,
  scanLayeredRootNotFound,
  scanLayeredTools,
  sourceDirs,
} from "./layers.ts"
import { refreshGraphQL, type GraphQLState } from "./graphql.ts"
import { loadEnv, type EnvState } from "./env.ts"
import { registerVirtualModules } from "./register-modules.ts"
import { checkServerOnlyPages, checkServerOnlyRules, prepareServerOnlyPages } from "./server-only-pages.ts"
import { checkMarkdownPages, checkMdxPages } from "../scan/markdown-pages.ts"
import { readUnscanned, scannedLiterals } from "../scan/page-meta.ts"
import {
  checkAppHydrate,
  checkIslandPages,
  checkIslandRules,
  islandLibraryNames,
  resolveHydration,
  scanIslandFiles,
  scanStandaloneHydrate,
} from "./islands.ts"
import { readPageReads } from "./page-reads.ts"
import { readShellMeta } from "./shell-meta.ts"
import type { IslandEntry } from "../scan/islands.ts"
import { typegen } from "./typegen.ts"
import { createVfs, unlistedGenerator, type Vfs, type VirtualModule } from "./vfs.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { slashPath } from "../shared/slash-path.ts"

export interface Template {
  filename: string
  /** `module` is where the text's imports resolve from; write a file's specifier as `module.importPath(file)`. */
  getContents(hamur: HamurContext, module: VirtualModule): string | Promise<string>
  /** `#hamur/<filename>` is for server code only; the client build's import guard refuses it. */
  server?: boolean
}

export type { AppPlugin, Layout, MiddlewareEntry }

/** A page script of a route: its source file from the root directory, and its URL when a built file serves it (none under `build.clientBundle: "inline"`). */
export interface PageScriptEntry {
  source: string
  url?: string
}

export interface Manifest {
  /** The prefix every URL here starts with, the CDN URL's or `app.baseURL`'s; absent in dev. */
  publicPath?: string
  entry: string
  /** The global CSS: `app.css`. */
  css: string[]
  /** Assets of the `#hamur/app-modules` chunk, then the chunks the client entry imports statically, which every page loads; absent in dev. */
  app?: { js: string[]; css: string[] }
  routes: Record<string, { js: string[]; css: string[] }>
  layouts?: Record<string, { js: string[]; css: string[] }>
  /** The assets of the route boundary covering each route, by route name. */
  boundaries?: Record<string, { js: string[]; css: string[] }>
  /** The assets of the route template of each route's folder, by route name. */
  templates?: Record<string, { js: string[]; css: string[] }>
  /** The assets of the not-found component covering each route, by route name, and of `app/pages/_not-found.<ext>` under `":not-found"`. */
  notFound?: Record<string, { js: string[]; css: string[] }>
  /** The assets of the not-found component a parent page renders in its `Outlet` under `app.notFoundMode: "fuzzy"`, by route name. */
  outletNotFound?: Record<string, { js: string[]; css: string[] }>
  /** The assets of the folder configs covering each route, by route name; no CSS. */
  folderConfig?: Record<string, { js: string[]; css: string[] }>
  /** By route name, the page scripts (`import x from "./x.ts?script"`) its page, the pages of its chain, the app root and its layout may name; only for a route that has some. */
  pageScripts?: Record<string, PageScriptEntry[]>
  /** The assets of the pending component covering each route, by route name. */
  pending?: Record<string, { js: string[]; css: string[] }>
  /** The chunks of the app plugins that run in the browser before the app mounts; every fully hydrated page preloads them with their static imports, an island page only its island plugins' (`islands.plugins`). Only when a plugin has its own chunk. */
  plugins?: { js: string[]; css: string[] }
  /** Assets of `app/app.<ext>`; present only when the app has one. */
  root?: { js: string[]; css: string[] }
  /**
   * The islands runtime `#hamur/islands`, and the assets of each island chunk (`islands/Counter`) and directive module (`island-directives/visible`) by key;
   * only when an island page and an island exist. `appLibraries`: the libraries whose islands read the islands' app (`islandAppLibraries`).
   * `plugins`: each client plugin and the islands that read it (`islandPluginTable`), from which the server chooses an island page's plugins.
   */
  islands?: {
    runtime?: string
    js: string[]
    chunks: Record<string, { js: string[]; css: string[] }>
    appLibraries: string[]
    plugins?: IslandPlugin[]
    /** Each island stylesheet whose rules a page's, a layout's or the root's stylesheet holds too, and the URLs of those: a page with one of them links the island's no second time. */
    held?: Array<{ css: string; by: string[] }>
  }
  /** The CSS of what the pages load with `import()`; only when some chunk loaded so has CSS. Absent in dev, with a single client bundle, without scripts, in an app of island pages alone and with an adapter that `resumes`. */
  lazyStyles?: LazyStylesTable
  /**
   * The stylesheets of each server-only component and each server island that has some, by name, which `/_hamur/components/<Name>`
   * and `/_hamur/islands/<Name>` answer in `css`; no page's `css` lists them. Absent when none has, in dev and with a single client bundle.
   */
  serverStyles?: { components: Record<string, string[]>; islands: Record<string, string[]> }
  /**
   * The assets of each component file a document rendered at run time may name, by that name: its chunk, when the client build holds the
   * list of those files, and its stylesheets, which the document links when its render took the component from the file. Absent without
   * such files, in dev and with a single client bundle.
   */
  documentComponents?: Record<string, { js: string[]; css: string[] }>
  /** The registration script of the service worker, `src/runtime/register-sw.ts`, which every document with scripts loads after its entry; only when the build registers or unregisters a worker. */
  registerSW?: string
  /** The route names, `layout:<name>`, `<name>:not-found` (a route's not-found components) and `:not-found` (the root not-found page), held only on a miss or a failure, and `root` (the app root, plugins and error page) whose module graph, dynamic imports included, reaches an island of a library folder: such a page is buffered and loads `islands-runtime`, through `islands-start` when its client entry waits for an event. */
  foreignIslands?: string[]
  /**
   * Every client JS file a record's `js` names and every file those import statically, in chunk specifier order, and by position the chunk
   * key of each (its specifier after `#<appId>-chunk/`, `""` for a file with none) and the positions of the files each one imports
   * statically, direct imports only; `loads` holds the positions of the files with an `import()` of the app
   * or its packages that the chunk graph answers, absent when none has one; the entry is not listed. A record's `js` lists its own files, and `chunkClosure` adds what they import.
   * Absent in dev.
   */
  chunks?: { urls: string[]; keys: string[]; imports: number[][]; loads?: number[] }
  /** The document's import map: the entry, the chunk graph's file, each chunk some chunk imports with a static import and `app.importMap`, the entry first; absent in dev. Every other chunk resolves through the page's chunk table or the chunk graph. */
  importMap?: Record<string, string>
  /** The text of each stylesheet of at most `build.inlineStyles` bytes by its URL, which the document writes as `<style data-hamur-href>`; only with that key. */
  inline?: Record<string, string>
  /** The `integrity` value (`sha384-<base64>`) of each client JS and CSS file by its URL, over the bytes served; only with `build.sri`. */
  integrity?: Record<string, string>
  /** Under `app.routeDiscovery: "lazy"`, the records of each route manifest file by its segment. */
  routeManifest?: Record<string, ManifestRoute[]>
  /**
   * A hash of the text of the scripts the client build deleted since no document loads them, in an app of island pages alone, which makes
   * a change of a layout another build id.
   */
  unshipped?: string
  /** The ids of the door handlers that code without a script names, which its forms post to: island pages, server-only pages and components, and the deleted scripts. */
  handlers?: string[]
  /** The Vercel deployment id of a build with skew protection; the server pins every URL here to it, and the build id leaves it out. */
  deploymentId?: string
}

export interface BuildOutputs {
  client: Bun.BuildOutput
  server: Bun.BuildOutput
  /** The files `--analyze=html` or `--analyze=json` wrote. */
  analyzed?: string[]
  /** The route report. */
  report: BuildReport
}

/** One generated tsconfig of a type context, as `prepare:types` gets it to change before it is written. */
export interface TsConfigFile {
  compilerOptions: Record<string, unknown> & {
    lib?: string[]
    types?: string[]
    paths?: Record<string, string[]>
    rootDirs?: string[]
  }
  include: string[]
  exclude: string[]
  /** Only the app context of an angular app has it. */
  angularCompilerOptions?: Record<string, unknown>
}

/** One watched file event of `hamur dev`; a `dev:change` hook sets the two flags. */
export interface DevChange {
  readonly type: "add" | "change" | "unlink"
  readonly file: string
  readonly relative: string
  reload: boolean
  rebuildServer: boolean
  /** Absolute paths of modules whose output depends on `file`; `hamur dev` drops their cache entries and loads them again. */
  dependents: string[]
}

export interface HamurHooks {
  "config:resolved": (options: ResolvedConfig) => void | Promise<void>
  "modules:done": () => void | Promise<void>
  "pages:extend": (routes: RouteRecord[]) => void | Promise<void>
  "server:extend": (serverRoutes: ServerRouteRecord[]) => void | Promise<void>
  "templates:extend": (templates: Template[]) => void | Promise<void>
  "prepare:types": (contexts: {
    app: TsConfigFile
    server: TsConfigFile
    shared: TsConfigFile
    node: TsConfigFile
    sw?: TsConfigFile
  }) => void | Promise<void>
  "build:before": () => void | Promise<void>
  "build:client:config": (config: Bun.BuildConfig) => void | Promise<void>
  "build:server:config": (config: Bun.BuildConfig) => void | Promise<void>
  "build:done": (outputs: BuildOutputs) => void | Promise<void>
  "prerender:routes": (routes: Set<string>) => void | Promise<void>
  "prerender:page": (page: PrerenderPage) => void | Promise<void>
  "prerender:done": (pages: PrerenderedPage[], run: PrerenderRun) => void | Promise<void>
  "dev:ready": (info: { url: string }) => void | Promise<void>
  ready: (hamur: HamurContext) => void | Promise<void>
  "build:manifest": (manifest: Manifest, client: { metafile: Bun.BuildMetafile }) => void | Promise<void>
  "build:error": (error: unknown) => void | Promise<void>
  restart: () => void | Promise<void>
  "dev:change": (change: DevChange) => void | Promise<void>
  /** Once per code block of a Markdown page or `.md` import; the first result that is not `undefined` replaces the tokenizer. */
  "markdown:highlight": (block: HighlightBlock) => HighlightHookResult | Promise<HighlightHookResult>
  close: () => void | Promise<void>
}

export interface HamurContext {
  options: ResolvedConfig
  /** The build's route rule table, the config's rules over those modules add with `addRouteRules`; what every reader of the rules reads. */
  routeRules: Readonly<RouteRuleTable>
  hooks: Hooks<HamurHooks>
  routes: RouteRecord[]
  /** The `app/params/<name>.ts` matchers of the app and its layers. */
  params: ParamMatcherEntry[]
  serverRoutes: ServerRouteRecord[]
  layouts: Layout[]
  /** `app/documents/*.html` of the app and its layers. */
  documents: DocumentFile[]
  /** `app/app.<ext>`, the root component. */
  appRoot?: string
  /** `app/pages/_not-found.<ext>`, which answers a URL no page matches. */
  notFound?: string
  /** The hydration mode of `notFound`: its literal `meta.hydrate`, else `app.hydrate`. */
  notFoundHydrate?: "full" | "islands"
  /** `RouteRecord.readParams` for `notFound`, by the path the URL starts with (`"/"` for every URL); a longer path wins. Modules set it. */
  notFoundReadParams?: Record<string, Record<string, string>>
  /** `app/error.<ext>`, the app error page, when the app or a layer has one. */
  errorPage?: string
  /** The hydration mode of `errorPage`, or of the adapter's: its literal `meta.hydrate`, else `app.hydrate`. */
  errorPageHydrate?: "full" | "islands"
  /** `app/components/**\/<Name>.server.<ext>`; absent or empty when the adapter has no `serverComponent`. */
  serverComponents?: ComponentEntry[]
  /** `app/components/**\/<Name>.client.<ext>`; absent or empty when the adapter has no `clientComponent`. */
  clientComponents?: ComponentEntry[]
  /** `app/server-islands/**`, the components `/_hamur/islands/<Name>` renders. */
  serverIslands?: ComponentEntry[]
  /** `app/components/content/**` but the `Prose<Tag>` files, by the names documents give them. */
  documentComponents?: ComponentEntry[]
  /** `app/islands/**` of the app and its layers: the framework's own under `islands` with an adapter `islandEntry`, and each library folder's. */
  islands?: IslandEntry[]
  /** The adapters of `experimental.islandLibraries`, in the order listed. */
  islandLibraries?: Adapter[]
  /** The modules' route middleware for every route (kit `addRouteMiddleware`); the app's own are imported by its pages. */
  middleware: MiddlewareEntry[]
  plugins: AppPlugin[]
  /** Empty while `experimental.webmcp` is off. */
  tools: ToolEntry[]
  /** The pages whose module exports `tools`; empty while `experimental.webmcp` is off. */
  pageTools: PageToolEntry[]
  /** `server/tasks/**` of the app and its layers, and the modules' `addTask`. */
  tasks: TaskRecord[]
  /** `server/events.ts` and `server/listeners/**` of the app and its layers, and the modules' `addAppEvents` files. */
  appEvents: AppEventsScan
  /** `server/policies/` of the app and its layers, compiled; absent when none has a policy or schema file. */
  authz?: AuthzState
  templates: Template[]
  adapter: Adapter
  vfs: Vfs
  manifest: Manifest
  /** Every chunk specifier of the last client build and the URL of its file, the chunk graph's included, the entry first; not written to `manifest.json`. Absent in dev and for a build without chunks. */
  chunkURLs?: Record<string, string>
  /** The chunk specifiers of the files the client entry of the last client build imports statically, and of theirs, dependencies first. Absent in dev and for a build without chunks. */
  entryImports?: string[]
  /** By real path of each module with an `import()` whose chunk has CSS: the specifiers of those and the id of each, which the server build marks as they run. */
  lazyImports?: Map<string, Map<string, string>> | undefined
  /** `buildIdOf(manifest)` once the client build and `build:manifest` have run; absent in dev, where it is computed when read. */
  buildId?: string
  /** The source files of each asset the build wrote below `app.buildAssetsDir`, by the name of its file there. */
  assetSources?: Map<string, Set<string>>
  /** What `serviceWorker.exclude` takes from the last client build, also on a restored build cache; `undefined` without the key. */
  precacheExclusion?: PrecacheExclusion | undefined
  /** Door handlers a build found no client code to reach; `undefined` in dev, where every export stays live. */
  closedHandlers?: Set<string>
  /** The `<n> prerendered, <m> on demand` line of the last build on a preset without `prerender`; `hamur build` prints it after the size table. */
  prerenderSummary?: string
  /** The `<k> prerendered pages are served as files only; …` line of the last build that left pages out of its server bundle; `hamur build` prints it after `prerenderSummary`. */
  fileOnlySummary?: string
  /** Route name to the param sets of a `dynamicParams = false` page, set by the prerender and written by `writeFixedParams`. */
  fixedParams?: FixedParamsTable
  /** App path to the shell of a `prerender: "shell"` page, set by the prerender and written by `writeShells`. */
  shells?: ShellTable
  /** Set while `server.graphql` is on. */
  graphql?: GraphQLState
  /** `app/env.ts` of the app and its layers, read at `createContext`. */
  env?: EnvState
  /** `--routes`; `routes` holds only the pages it keeps. */
  routeFilter?: RouteFilter
  /** Every step of the build on a wall clock; the `phase` steps are `BuildReport.phases`. */
  trace: BuildTrace
  /** The prerender's progress line; a build from code gets a no-op, `hamur build` the terminal's. */
  progress: (label: string, total: number, unit?: string) => Progress
  debug: boolean
}

export interface CreateContextOptions extends ConfigFlags {
  /** The config `hamur dev` planned with, read once; the options that read one are then unused. */
  config?: OpenConfig
  rootDir?: string
  dev?: boolean
  dotenv?: string
  mode?: string
  overrides?: HamurConfig
  generate?: boolean
  debug?: boolean
  /** `hamur build --trace` passes its own, so a context that fails to build still leaves its steps to write. */
  trace?: BuildTrace
  /** `hamur build` passes `out.progress`; left out, a build from code shows no progress. */
  progress?: (label: string, total: number, unit?: string) => Progress
}

export function emptyManifest(): Manifest {
  return { entry: "", css: [], routes: {} }
}

function shown(rootDir: string, file: string): string {
  const path = relative(rootDir, file)
  return path.startsWith("..") || isAbsolute(path) ? file : slashPath(path)
}

/** Every server route, the app's, the layers' and the modules', parses and clashes with no other; the error names both and their doors. */
function checkRoutes(hamur: HamurContext, serverRoutes: ServerRouteRecord[]): void {
  const { rootDir } = hamur.options
  const roots = doorRoots(hamur)
  checkServerRoutes(
    serverRoutes,
    (route) => `${shown(rootDir, route.file)}#${route.fn.export}, door ${doorOf(roots, route.file).shown}`,
  )
}

/** `hamur dev` restarts through the runner once it exists; a build has no process to replace. */
async function requestRestart(hamur: HamurContext): Promise<void> {
  if (!hamur.options.dev) {
    buildLogger("hamur").debug("restart requested by a module; a build does not restart")
    return
  }
  const state = kitState(hamur)
  if (state.restart) await state.restart()
  else state.restartRequested = true
}

/** Each adapter's `hooks`, in order, so a kit call in one names its adapter; an unknown name warns as a module's does. */
function registerAdapterHooks(
  hamur: HamurContext,
  adapters: Array<[Adapter, string]>,
  moduleHooks: readonly string[],
): void {
  for (const [adapter, label] of adapters) {
    const names = Object.keys(adapter.hooks ?? {})
    for (const warning of unknownHookWarnings(names, moduleHooks)) buildLogger("hamur").warn(warning)
    for (const [name, fns] of Object.entries(adapter.hooks ?? {}))
      for (const fn of Array.isArray(fns) ? fns : [fns])
        hamur.hooks.hook(
          name as keyof HamurHooks,
          ((...args: unknown[]) => withAdapter(label, () => (fn as (...args: unknown[]) => unknown)(...args))) as never,
        )
  }
}

/** Called once per page by prerender workers that run side by side, so a step of its own would overlap its siblings. */
const UNTRACED_HOOKS = new Set<string>(["prerender:page"])

/** Runs the build hooks inside the kit context and waits for the work kit calls started for them. */
function runHooksInContext(hamur: HamurContext, hooks: Hooks<HamurHooks>): void {
  for (const method of ["callHook", "callHookParallel"] as const) {
    const original = hooks[method] as (name: keyof HamurHooks, ...args: unknown[]) => Promise<void>
    ;(hooks as unknown as Record<string, unknown>)[method] = async (name: keyof HamurHooks, ...args: unknown[]) => {
      const running: RunningHook = { name, args, pending: [] }
      const run = () =>
        withHamur(
          hamur,
          async () => {
            await original(name, ...args)
            await Promise.all(running.pending)
          },
          running,
        )
      const handlers = hookCount(hooks, name)
      await (handlers && !UNTRACED_HOOKS.has(name) ? hamur.trace.step(`hook:${name}`, run, { handlers }) : run())
    }
  }
}

function scanServerComponentFiles(options: ResolvedConfig, adapter: Adapter): Promise<ComponentEntry[]> {
  if (!adapter.serverComponent) return Promise.resolve([])
  return scanServerComponents({
    componentsDir: join(options.srcDir, "components"),
    extensions: adapter.extensions,
    rootDir: options.rootDir,
    ignore: ignoreOf(options),
  })
}

function scanClientComponentFiles(
  options: ResolvedConfig,
  adapter: Adapter,
  serverComponents: ComponentEntry[],
): Promise<ComponentEntry[]> {
  if (!adapter.clientComponent) return Promise.resolve([])
  return scanClientComponents({
    componentsDir: join(options.srcDir, "components"),
    extensions: adapter.extensions,
    rootDir: options.rootDir,
    serverComponents,
    ignore: ignoreOf(options),
  })
}

function scanServerIslandFiles(options: ResolvedConfig, adapter: Adapter): Promise<ComponentEntry[]> {
  return scanServerIslands({
    islandsDir: join(options.srcDir, "server-islands"),
    extensions: adapter.extensions,
    rootDir: options.rootDir,
    enabled: !!options.islands,
    ignore: ignoreOf(options),
  })
}

/** The records of the pages directories after `pages:extend`, and the routes `app/routes.ts` made of them, with their hydration mode. */
async function scanRoutes(options: ResolvedConfig, adapter: Adapter, hooks: Hooks<HamurHooks>) {
  const scanned = await scanLayeredPages(options, adapter.extensions)
  const literals = scannedLiterals(scanned)
  await hooks.callHook("pages:extend", scanned)
  const routes = await applyRouteTable(options, scanned)
  await readUnscanned(routes, literals, options.rootDir)
  resolveHydration(routes, options)
  return { scanned, routes }
}

async function scanAgain(hamur: HamurContext) {
  const { options, adapter, hooks } = hamur
  const params = await scanLayeredParams(options)
  const { routes } = await scanRoutes(options, adapter, hooks)
  checkServerOnlyPages(routes, adapter, options.framework, options.rootDir)
  checkMarkdownPages(routes, adapter, adapterLabelOf(hamur))
  checkMdxPages(routes, adapter, options.rootDir, adapterLabelOf(hamur))
  checkIslandPages(routes, adapter, options)
  const layouts = await scanLayeredLayouts(options, adapter.extensions)
  const documents = await scanLayeredDocuments(options)
  await checkRemovedAppConfig(options)
  await checkRemovedMiddlewareNames(options)
  const appRoot = await scanLayeredAppRoot(options, adapter.extensions)
  const notFound = await scanLayeredRootNotFound(options, adapter.extensions)
  const notFoundHydrate = await scanStandaloneHydrate(notFound, adapter, options)
  const errorPage = await findLayered(options, "error", adapter.extensions)
  const errorPageHydrate = await scanStandaloneHydrate(errorPage, adapter, options)
  const serverComponents = await scanServerComponentFiles(options, adapter)
  const clientComponents = await scanClientComponentFiles(options, adapter, serverComponents)
  const serverIslands = await scanServerIslandFiles(options, adapter)
  const documentComponents = await scanDocumentComponents(options, adapter.extensions)
  const islands = await scanIslandFiles(options, adapter, hamur.islandLibraries)
  const plugins = await scanLayeredPlugins(options)
  const serverRoutes = handlerRouteRecords(hamur)
  await hooks.callHook("server:extend", serverRoutes)
  checkRoutes(hamur, serverRoutes)
  const appEvents = await scanAppEventsOf(hamur)
  const tasks = await scanAllTasks(hamur, appEvents)
  scheduledTaskTable({ ...hamur, tasks })
  return {
    routes,
    params,
    layouts,
    documents,
    appRoot,
    notFound,
    notFoundHydrate,
    errorPage,
    errorPageHydrate,
    serverComponents,
    clientComponents,
    serverIslands,
    documentComponents,
    islands,
    plugins,
    serverRoutes,
    tasks,
    appEvents,
  }
}

function scanAppEventsOf(hamur: HamurContext): Promise<AppEventsScan> {
  return scanAppEvents({
    serverDirs: sourceDirs(hamur.options).map(({ serverDir }) => serverDir),
    rootDir: hamur.options.rootDir,
    modules: kitState(hamur).appEvents,
  })
}

/**
 * Scans pages, layouts, route middleware, app plugins, server routes and tasks again (hamur dev, files added or removed), keeping what
 * modules added and rewriting the `write` templates. Nothing is replaced unless the whole scan and the server route check pass.
 */
export async function rescanSources(hamur: HamurContext): Promise<void> {
  const state = kitState(hamur)
  const next = state.ruleScan.live + 1
  state.ruleScan.filling = next
  const scanned = await scanAgain(hamur).catch((error: unknown) => {
    state.routeRules = state.routeRules.filter(({ scan }) => scan !== next)
    state.ruleScan.filling = state.ruleScan.live
    throw error
  })
  state.routeRules = state.routeRules.filter(({ scan }) => scan === undefined || scan === next)
  state.ruleScan.live = next
  Object.assign(hamur, scanned, { routeRules: routeRuleTable(hamur, scanned.routes) })
  reportPageRules(hamur)
  checkServerOnlyRules(hamur)
  checkIslandRules(hamur)
  await readShellMeta(hamur)
  await prepareServerOnlyPages(hamur)
  addKitSources(hamur)
  await writeTemplates(hamur)
  await readPageReads(hamur)
  await refreshGraphQL(hamur)
}

async function resolveConfig(options: CreateContextOptions, trace = createTrace()) {
  const hookStats = options.dev ? createHookStats() : undefined
  const call: HookWrap = (name, run) => (hookStats ? hookStats.wrap(name, run) : run())
  // `debug.hooks`: read at each call, since the hooks exist before the config that turns it on.
  const wrap: HookWrap = async (name, run) => {
    if (!(hamur.options as ResolvedConfig | undefined)?.debug.hooks) return call(name, run)
    const started = performance.now()
    try {
      await call(name, run)
    } finally {
      buildLogger("hamur").info("hook " + name + " " + Math.round(performance.now() - started) + " ms")
    }
  }
  const hooks = createHooks<HamurHooks>({ wrap })
  const debug = options.debug ?? false
  // Filled in below; modules get it in `setup` while only `options` and `hooks` are final.
  const hamur = {
    hooks,
    routeRules: {},
    routes: [],
    params: [],
    serverRoutes: [],
    serverComponents: [],
    clientComponents: [],
    serverIslands: [],
    documentComponents: [],
    islands: [],
    layouts: [],
    documents: [],
    middleware: [],
    plugins: [],
    tools: [],
    pageTools: [],
    tasks: [],
    appEvents: { files: [], listeners: [] },
    templates: [],
    manifest: emptyManifest(),
    trace,
    progress: options.progress ?? (() => ({ update() {}, stop() {} })),
    debug,
  } as unknown as HamurContext
  runHooksInContext(hamur, hooks)
  hooks.hook("restart", () => requestRestart(hamur))
  if (hookStats) kitState(hamur).hookStats = hookStats

  let moduleHooks: string[] = []
  let userKeys: string[] = []
  const opened =
    options.config ??
    (await openConfig({
      rootDir: options.rootDir,
      dev: options.dev,
      dotenv: options.dotenv,
      mode: options.mode,
      overrides: options.overrides,
      generate: options.generate,
      configFile: options.configFile,
      set: options.set,
      logLevel: options.logLevel,
      debug,
      command: options.command,
    }))
  const resolved = await opened.finish(async (config, info) => {
    userKeys = info.userKeys
    for (const [name, fn] of Object.entries(config.hooks)) hooks.hook(name as keyof HamurHooks, fn as never)
    if (config.hooks["prerender:page"]) kitState(hamur).prerenderPageBy.push("hamur.config.ts")
    hamur.options = config
    await hooks.callHook("config:resolved", config)
    await addConfigPublicAssets(hamur)
    const installed = await installModules(hamur)
    if (
      config.app.hydrate === "islands" &&
      !config.islands &&
      !wasSet(config, "islands") &&
      !wasSet(config, "experimental.islands")
    )
      config.islands = true
    const problems = [...mountShapeProblems(config), ...hydrateProblems(config)]
    if (problems.length)
      throw new ConfigError(
        "HAMUR_E0018",
        diagnostic("HAMUR_E0018", { file: "modules", problems: problems.map((line) => `  ${line}`).join("\n") }),
      )
    moduleHooks = installed.hooks
    return installed.hooks
  })
  return { hamur, hooks, debug, resolved, moduleHooks, userKeys }
}

/** The Bun plugins `@hamur/css` registered for `rootDir`, from the config and modules alone; the `?inline` child process cannot take them from the parent. */
export async function loadStylePlugins(rootDir: string): Promise<Bun.BunPlugin[]> {
  const { resolved } = await resolveConfig({ rootDir })
  return resolved.build.plugins.filter((plugin) => plugin.name === "hamur-css")
}

/** The compiled policies of `rootDir`, its layers and its modules, `modules:done` included, as `createContext` compiles them; no scan. */
export async function loadAuthz(rootDir: string): Promise<AuthzState | undefined> {
  const { hamur, hooks, resolved } = await resolveConfig({ rootDir })
  await hooks.callHook("modules:done")
  return compileAuthz(resolved, kitState(hamur).policies)
}

/** The modules that run for `rootDir`, in install order with their versions, and the adapters they registered, for `hamur info`; no scan, no write. */
export async function loadInstalledModules(
  rootDir: string,
  flags: ConfigFlags = {},
): Promise<{ modules: Array<{ name: string; version?: string }>; adapters: Array<{ name: string; from: string }> }> {
  const { hamur } = await resolveConfig({ rootDir, ...flags })
  const state = kitState(hamur)
  return {
    modules: state.modules.map(({ name, version }) => ({ name, ...(version === undefined ? {} : { version }) })),
    adapters: state.adapters.map(({ name, from }) => ({ name, from })),
  }
}

/** IIS and Amplify answer public files themselves though the server could. */
const platformServesFiles = (preset: Preset | undefined): boolean =>
  preset !== undefined &&
  (["iis-node", "aws-amplify"].includes(preset.name) || (!preset.serveStatic && preset.runtime !== "cloudflare"))

function routeCount(routes: RouteRecord[]): number {
  return routes.reduce((sum, route) => sum + 1 + routeCount(route.children), 0)
}

export async function createContext(options: CreateContextOptions = {}): Promise<HamurContext> {
  const trace = options.trace ?? createTrace()
  return trace.step("scan", async () => {
    const config: TraceArgs = {}
    const { hamur, hooks, debug, resolved, moduleHooks, userKeys } = await trace.step(
      "scan/config",
      async () => {
        const result = await resolveConfig(options, trace)
        config.modules = kitState(result.hamur).modules.length
        return result
      },
      config,
    )

    hamur.routeRules = routeRuleTable(hamur)
    if (!resolved.dev && (resolved.app.cdnURL || platformServesFiles(findPreset(resolved.preset))))
      markPlatformFiles(hamur)

    const { adapter, islandLibraries } = await trace.step("scan/adapter", async () => {
      const added = registeredAdapter(hamur)
      const adapter = await loadAdapter(resolved.rootDir, resolved.framework, {
        from: added?.from,
        base: added?.base,
        registered: kitState(hamur).adapters.map(({ name }) => name),
      })
      checkAppHydrate(adapter, resolved)
      const islandLibraries = await loadIslandLibraries(resolved.rootDir, islandLibraryNames(resolved))
      registerAdapterHooks(
        hamur,
        [
          [adapter, adapterLabelOf(hamur)],
          ...islandLibraries.map((library): [Adapter, string] => [library, adapterLabel(library.name)]),
        ],
        moduleHooks,
      )
      return { adapter, islandLibraries }
    })

    const vfs = createVfs({
      buildDir: resolved.buildDir,
      rootDir: resolved.rootDir,
      checkImports: !resolved.dev,
      async onSource(_id, source, _target, path) {
        if (debug) await Bun.write(path, source)
      },
      answer: (id, importer) => documentListFor(hamur, id, importer),
      generator: (id) => unlistedGenerator(id, hamur.options.rootDir, modulePackages(hamur.options.modules)),
    })

    await hooks.callHook("modules:done")
    checkHighlightLanguages(hamur)
    for (const warning of unknownKeyWarnings(userKeys)) buildLogger("hamur").warn(warning)
    const ruleKeys = moduleRuleKeys(hamur)
    const ruleProblems = moduleRuleProblems(hamur.options.routeRules, ruleKeys)
    if (ruleProblems.length)
      throw new ConfigError(
        "HAMUR_E0018",
        diagnostic("HAMUR_E0018", {
          file: resolved.configFile ? basename(resolved.configFile) : "overrides",
          problems: ruleProblems.map((line) => `  ${line}`).join("\n"),
        }),
      )

    const pageCounts: TraceArgs = {}
    const { params, routes } = await trace.step(
      "scan/pages",
      async () => {
        const params = await scanLayeredParams(resolved)
        const { scanned, routes } = await scanRoutes(resolved, adapter, hooks)
        checkServerOnlyPages(routes, adapter, resolved.framework, resolved.rootDir)
        checkMarkdownPages(routes, adapter, adapterLabelOf(hamur))
        checkMdxPages(routes, adapter, resolved.rootDir, adapterLabelOf(hamur))
        checkIslandPages(routes, adapter, resolved)
        pageCounts.pages = routeCount(scanned)
        pageCounts.routes = routeCount(routes)
        return { params, routes }
      },
      pageCounts,
    )
    const layoutCounts: TraceArgs = {}
    const { layouts, documents, appRoot, notFound, notFoundHydrate, errorPage, errorPageHydrate } = await trace.step(
      "scan/layouts",
      async () => {
        const layouts = await scanLayeredLayouts(resolved, adapter.extensions)
        const documents = await scanLayeredDocuments(resolved)
        await checkRemovedAppConfig(resolved)
        await checkRemovedMiddlewareNames(resolved)
        const appRoot = await scanLayeredAppRoot(resolved, adapter.extensions)
        const notFound = await scanLayeredRootNotFound(resolved, adapter.extensions)
        const notFoundHydrate = await scanStandaloneHydrate(notFound, adapter, resolved)
        const errorPage = await findLayered(resolved, "error", adapter.extensions)
        const errorPageHydrate = await scanStandaloneHydrate(errorPage, adapter, resolved)
        layoutCounts.layouts = layouts.length
        return { layouts, documents, appRoot, notFound, notFoundHydrate, errorPage, errorPageHydrate }
      },
      layoutCounts,
    )
    const componentCounts: TraceArgs = {}
    const { serverComponents, clientComponents, serverIslands, documentComponents, islands } = await trace.step(
      "scan/components",
      async () => {
        const serverComponents = await scanServerComponentFiles(resolved, adapter)
        const clientComponents = await scanClientComponentFiles(resolved, adapter, serverComponents)
        const serverIslands = await scanServerIslandFiles(resolved, adapter)
        const documentComponents = await scanDocumentComponents(resolved, adapter.extensions)
        const islands = await scanIslandFiles(resolved, adapter, islandLibraries)
        componentCounts.files =
          serverComponents.length + clientComponents.length + serverIslands.length + islands.length
        return { serverComponents, clientComponents, serverIslands, documentComponents, islands }
      },
      componentCounts,
    )
    const serverCounts: TraceArgs = {}
    const { plugins, tools, pageTools, serverRoutes } = await trace.step(
      "scan/server",
      async () => {
        const plugins = await scanLayeredPlugins(resolved)
        const tools = resolved.experimental.webmcp
          ? await mergeModuleTools(hamur, await scanLayeredTools(resolved))
          : []
        const pageTools = resolved.experimental.webmcp
          ? await scanPageTools({
              rootDir: resolved.rootDir,
              routes,
              tools,
              warn: (line) => buildLogger("hamur").warn(diagnostic("HAMUR_W1484", line)),
            })
          : []
        if (resolved.experimental.webmcp)
          for (const warning of checkFormTools({ rootDir: resolved.rootDir, routes, layouts, appRoot, tools }))
            buildLogger("hamur").warn(diagnostic("HAMUR_W1203", warning))
        await writeDoorTemplates(hamur)
        hamur.authz = await compileAuthz(resolved, kitState(hamur).policies)
        const serverRoutes = handlerRouteRecords(hamur)
        await hooks.callHook("server:extend", serverRoutes)
        checkRoutes(hamur, serverRoutes)
        serverCounts.serverRoutes = serverRoutes.length
        return { plugins, tools, pageTools, serverRoutes }
      },
      serverCounts,
    )

    const templates: Template[] = []
    await hooks.callHook("templates:extend", templates)

    const env = await trace.step("scan/env", () => loadEnv(resolved))
    Object.assign(hamur, {
      options: resolved,
      routes,
      params,
      serverRoutes,
      layouts,
      documents,
      appRoot,
      notFound,
      notFoundHydrate,
      errorPage,
      errorPageHydrate,
      serverComponents,
      clientComponents,
      serverIslands,
      documentComponents,
      islands,
      islandLibraries,
      plugins,
      tools,
      pageTools,
      templates,
      adapter,
      vfs,
      env,
    })
    hamur.routeRules = routeRuleTable(hamur)
    reportPageRules(hamur)
    await trace.step("scan/kit", () => applyKit(hamur))
    checkServerOnlyRules(hamur)
    checkIslandRules(hamur)
    await readShellMeta(hamur)
    await readPageReads(hamur)
    await trace.step("scan/tasks", async () => {
      hamur.appEvents = await scanAppEventsOf(hamur)
      hamur.tasks = await scanAllTasks(hamur, hamur.appEvents)
      scheduledTaskTable(hamur)
    })
    await trace.step("scan/graphql", () => refreshGraphQL(hamur))
    await trace.step("scan/virtual-modules", () => registerVirtualModules(hamur))
    await trace.step("scan/types", () => typegen(hamur))
    await hooks.callHook("ready", hamur)
    return hamur
  })
}
