import type { AdapterServerEntry, RenderContext } from "../../adapter/types.ts"
import type { KeepAliveOption } from "../../app/keepalive-key.ts"
import type { Manifest } from "../../build/context.ts"
import type { HeadInput, SpeculationRules, PubsubConfig, ResolvedCsp } from "../../config/types.ts"
import { emptyClientPaths, type ClientPaths } from "../../app/client-paths.ts"
import { createHooks, type Hooks } from "../../hooks/index.ts"
import {
  createNotFoundTable,
  createRouteTable,
  type AppRootLoader,
  type LayoutMap,
  type LazyRoute,
  type NotFoundLoader,
  type StandaloneMeta,
  type FixedSource,
  type RouteTable,
} from "../../app/routes.ts"
import { normalizeRuntimeApp, type AppConfigs } from "../../app/app.ts"
import { fixedHead } from "../../app/head.ts"
import type { AppHooks } from "../../app/hooks.ts"
import type { LoaderModule, LoaderRoute } from "../../app/loader.ts"
import { createHref } from "../../app/location.ts"
import type { MiddlewareRecord } from "../../app/middleware.ts"
import type { AppPluginRecord } from "../../app/plugin.ts"
import type { RequestStore } from "../../server/context.ts"
import type { HamurEvent, RuntimeInfo, RequestIPOptions } from "../../server/event.ts"
import { getRequestURL } from "../../server/utils.ts"
import { DEFAULT_APP_ID, graphSpecifier } from "../../shared/app-id.ts"
import { getReroute } from "../../shared/reroute.ts"
import { stringEnv } from "../config.ts"
import type { WebAppManifest } from "../../shared/manifest.ts"
import { siteBase, type SiteBase } from "../../shared/site.ts"
import type { LogFormat, LogLevel, LogSinkFactory } from "../../log/index.ts"
import type { RequestLogSetting } from "../../server/telemetry/request-log.ts"
import type { AsyncContext, ResourceInfo, SpanExporter, TracingSetting } from "../../server/telemetry/trace.ts"
import type { createClientReports, ClientReportsSetting } from "../../server/telemetry/client-reports.ts"
import type { createOtlpLogSink, OtlpLogsOptions } from "../../server/telemetry/otlp-logs.ts"
import type { createServerMetrics, MetricsSetting } from "../../server/telemetry/metrics.ts"
import type { CacheConfig, CacheSeed } from "../../server/cache.ts"
import type { CrossOrigin } from "../../shared/csp.ts"
import { cspHeaderName, headerOnlyPolicy, reportingEndpoints } from "../csp.ts"
import type { FetchLogOptions } from "../../server/fetch-log.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import type { TaskEntry, TaskQueueOptions } from "../../server/task.ts"
import type { TenantSource } from "../../server/tenant-source.ts"
import type { CronEndpointOptions } from "../../server/cron-endpoint.ts"
import type { TaskEndpointOptions } from "../../server/task-endpoint.ts"
import type { RevalidateOptions } from "../../server/revalidate-endpoint.ts"
import type { ServerComponentTable } from "../server-components.ts"
import type { ServerIslandTable } from "../server-islands.ts"
import type { ShellTable } from "../../shared/shells.ts"
import { createServerRouter, type LazyServerMiddleware, type LazyServerRoute } from "../../server/routes.ts"
import type { McpMetadata } from "../../server/mcp/metadata.ts"
import { appRules, createRouteRules, matchAppRule, type RouteRuleTable } from "../../shared/route-rules.ts"
import { memoImport } from "../../shared/memo-import.ts"
import type { FixedParamsTable } from "../../shared/fixed-params.ts"
import type { ListedRedirect } from "../../shared/redirects.ts"
import { isPrerenderServer } from "../../shared/prerender.ts"
import type { StaticOptions } from "../../shared/static.ts"
import { fallbackTarget } from "./response.ts"
import type { PlatformSteps } from "./platform-steps.ts"
import type { WriteLine } from "./setup.ts"
import { stripBase, type TrailingSlash } from "../../shared/url.ts"
import { SECURITY_HEADERS } from "../../config/defaults.ts"
import { errorChain, renderChain, requestSteps, type ServerRootEntry } from "../server-root.ts"
import { defaultPipeline } from "../../pipeline/index.ts"
import { composedStages, type PipelineFetch } from "../../pipeline/stages.ts"
import { pathSegment } from "../../app/route-manifest.ts"
import { buildIdOf } from "../build-id.ts"
import { chunkClosure } from "../chunk-closure.ts"
import {
  pinManifest,
  relocateManifest,
  startBaseURL,
  startPublicPath,
  withFilesOrigin,
  withHeadBase,
  withReportBase,
} from "../public-path.ts"
import { publicPathOf } from "../../shared/public-url.ts"
import { minifyHtml } from "../../shared/minify-html.ts"
import { parseDocumentTemplate, type DocumentTemplate } from "../../shared/document-template.ts"
import { HTML_LIMITED_BOTS } from "../../shared/bots.ts"
import type { ServerFunctionEntry } from "../function.ts"
import { MAX_SYNCED_KEYS, MAX_SYNCED_SUBSCRIPTIONS, SYNCED_PATH } from "../../server/synced-state.ts"
import type { SsrMode } from "../ssr-mode.ts"
import type { ReadRun } from "./reads.ts"
import {
  type RootElement,
  type TeleportElement,
  DEFAULT_ROOT,
  DEFAULT_TELEPORT,
  startTriggerScript,
  startTriggerText,
  earlyImportText,
  importMapTag,
  importMapText,
  speculationRulesText,
} from "../document.ts"

/** What `renderPage` of the bun and node entries answers; `html` is empty and `redirect` set for a redirect, and `error` is the value a page error was made from. */
export interface RenderedPage {
  status: number
  headers: Headers
  html: string
  payload: unknown
  redirect?: string
  error?: unknown
}

/** What `renderPage` takes beside the request; `context` is merged into `event.context`, `address` is the client address. */
export interface RenderPageOptions {
  context?: Record<string, unknown>
  address?: string
}

export interface AppHandlerOptions {
  routes: LazyRoute[]
  layouts?: LayoutMap
  /** The `app/layouts/<name>.server.ts` loader of each layout that has one. */
  layoutLoaders?: Record<string, () => Promise<LoaderModule>>
  /** The `searchKeys` of each layout loader that declares them. */
  layoutSearchKeys?: Record<string, readonly string[]>
  /** `sharedLoaders` of `#hamur/layouts`: the layouts whose loader is `<name>.load.ts`. */
  layoutSharedLoaders?: Record<string, () => Promise<LoaderModule>>
  /** `#hamur/documents`: the text of each `app/documents/<name>.html`. */
  documents?: Record<string, string>
  appRoot?: AppRootLoader
  /** `#hamur/routes`'s `notFound`: `app/pages/_not-found.<ext>`, which answers a URL no page matches. */
  notFound?: NotFoundLoader
  /** `#hamur/routes`'s `notFoundHydrate`: the hydration mode of `notFound`. */
  notFoundHydrate?: "full" | "islands"
  /** `app.notFoundMode`; default `"root"`. */
  notFoundMode?: "root" | "fuzzy"
  middleware?: MiddlewareRecord[]
  plugins?: AppPluginRecord[]
  adapter: AdapterServerEntry
  rootId: string
  /** Config `appId`: names the payload script and the globals the document's scripts set; default `"hamur"`. */
  appId?: string
  baseURL?: string
  buildAssetsDir?: string
  /** Config `app.asyncData.pendingWhenIdle`. */
  pendingWhenIdle?: boolean
  /** Config `app.routeAnnouncer`. */
  routeAnnouncer?: AppConfigs["routeAnnouncer"]
  /** Config `app.link`. */
  link?: AppConfigs["link"]
  /** Config `app.keepalive`: the page entries of a route that keeps its pages carry their keep-alive key from the server render on. */
  keepalive?: KeepAliveOption
  manifest?: Manifest
  /** `buildId` of `#hamur/manifest`, the build id the build computed from `manifest`; without it the handler computes it. */
  buildId?: string
  head?: HeadInput
  config?: AppConfigs
  runtimeConfig?: Record<string, unknown>
  /** The config as the build wrote it, its `env("NAME")` references unresolved; re-resolved from the first invocation's env on Workers without `cloudflare:workers`. */
  runtimeDefaults?: Record<string, unknown>
  /** The entry read the platform env at module load (`cloudflare:workers`), so `runtimeConfig` is final at start on a preset that otherwise resolves it at the first request. */
  envAtLoad?: boolean
  /** `site` of the config as `ResolvedConfig.site` holds it; the server applies the run-time env to it where it resolves `runtimeConfig`. */
  site?: SiteBase
  /** The env the entry read at load, the one `runtimeConfig` was resolved from; the process env when absent. */
  siteEnv?: Record<string, string | undefined>
  /** The public, non-static `app/env.ts` values, written into each document's `__hamur_env` tag. */
  env?: Record<string, unknown>
  runtime?: RuntimeInfo
  /** The preset's `lifetime`; "request" flushes logs and spans after each request. Default "process". */
  lifetime?: "process" | "request"
  /** The preset's `startup`; "request" with `lifetime: "request"` resolves `runtimeConfig` at the first request. Default "load". */
  startup?: "load" | "request"
  ssr?: SsrMode
  /** Whether a page streams when its route rule sets no `stream`: the adapter's `Adapter.stream`, `true` when absent. */
  stream?: boolean
  /** Config `app.htmlLimitedBots`: a request whose `user-agent` matches is buffered; default `HTML_LIMITED_BOTS`. */
  htmlLimitedBots?: RegExp | false
  /** Config `app.streamTimeout`: ms after which a deferred value still pending is rejected with a 504; default `10000`. */
  streamTimeout?: number
  hooks?: Hooks<ServerHooks & AppHooks>
  files?: Pick<StaticOptions, "read" | "assetsPath" | "table">
  /** The files under an access rule that the build moved out of the platform's file layer; the static step asks them before `files` and `assetsBinding`, and answers them `private`. */
  guardedFiles?: Pick<StaticOptions, "read" | "assetsPath" | "table">
  /** The static step asks `env.ASSETS.fetch` for a GET or HEAD, where `files` is absent: the cloudflare preset with a non-empty `assets.run_worker_first`. */
  assetsBinding?: boolean
  errorPage?: unknown
  /** The `meta` of the error page's module: `hydrate: "islands"` makes it an island page and `scripts: false` a page with no scripts. */
  errorPageMeta?: StandaloneMeta
  /** Imports the module of `errorPage` on the first error page instead, so a server starts without it; its `meta` is `errorPageMeta`. */
  loadErrorPage?: () => Promise<{ default?: unknown; meta?: StandaloneMeta }>
  /** `app/redirect.<ext>`, rendered for the redirect pages the prerender writes. */
  redirectPage?: unknown
  serverRoutes?: LazyServerRoute[]
  /** `#hamur/server-components`, the only components `/_hamur/components/<Name>` renders. */
  serverComponents?: ServerComponentTable
  /** `#hamur/server-islands`, the only components `/_hamur/islands/<Name>` renders and `ServerIsland` names. */
  serverIslands?: ServerIslandTable
  /** The island directives modules added, which `Island` takes as `on` beside the built-in ones. */
  islandDirectives?: readonly string[]
  /** Function id → its row of the id table. */
  serverFunctions?: Map<string, ServerFunctionEntry>
  serverMiddleware?: LazyServerMiddleware[]
  /** `#hamur/server-root`, each door's `defineServer` in run order. */
  serverRoot?: ServerRootEntry[]
  /** `#hamur/tasks`. */
  tasks?: TaskEntry[]
  /** The dev task endpoints (`hamur dev`) or `tasks.http` (a build). */
  taskEndpoint?: TaskEndpointOptions
  /** `tasks.queue` of a cloudflare build, its producer binding. */
  taskQueue?: TaskQueueOptions
  /** The vercel build's `scheduledTasks`, served at `<baseURL>_hamur/cron`. */
  cronEndpoint?: CronEndpointOptions
  server?: {
    trustProxy?: boolean
    /** Where step 7 forwards a request nothing matched; unset, step 7 answers the 404. */
    fallbackProxy?: string
    /** The default of `getRequestIP(event)` without options. */
    requestIP?: RequestIPOptions
    allowedHosts?: string[] | true
    maxBodySize?: number
    /** Resolved, names in lower case; the three defaults when unset. */
    securityHeaders?: Record<string, string>
    /** On with no `allow` when unset. */
    originCheck?: false | { allow: string[] }
    /** Off when unset. */
    etag?: false | "weak" | "strong"
    /** Off when unset. */
    earlyHints?: boolean
    /** Resolved; no policy when unset. */
    csp?: false | ResolvedCsp
    /** Off when unset. */
    /** `HAMUR_LOG_LEVEL` and `HAMUR_LOG_FORMAT` override both. */
    logLevel?: LogLevel | "silent"
    logFormat?: LogFormat | false
    logRedact?: string[]
    /** Read only when the entry passes `createLogOtlp`. */
    logOtlp?: false | OtlpLogsOptions
    /** On in dev when unset; `HAMUR_REQUEST_LOG` overrides. */
    requestLog?: RequestLogSetting
    requestIdHeader?: string
    /** Off when unset; `HAMUR_TRACING` overrides the switch. */
    tracing?: TracingSetting
    /** On in dev when unset; `HAMUR_SERVER_TIMING` overrides. */
    serverTiming?: boolean
    /** On when unset; off, the request context exists only while tracing is on. */
    asyncContext?: boolean
    /** Read only when the entry passes `createMetrics` (bun, node, `hamur dev`). */
    metrics?: MetricsSetting
    /** Read only when the entry passes `createClientReports`. */
    clientReports?: false | ClientReportsSetting
    /** The health endpoint's path below `baseURL`; off when unset. */
    health?: false | { path: string }
    /** The mount that holds the maintenance flag; off when unset. */
    maintenance?: false | { storage: string }
    /** The named profiles and the defaults merged under every cache. */
    cache?: CacheConfig
    /** The revalidation endpoint; its token is read when the runtime config is resolved. */
    revalidate?: false | RevalidateOptions
    /** Started by the bun entry and `hamur dev`, not by the handler. */
    pubsub?: false | PubsubConfig
    /** Off when unset. */
    syncedState?: false | { path?: string; maxKeys?: number; maxSubscriptions?: number }
  }
  /** The entry imports it only with `server.clientReports` or `server.csp.report` on, so other bundles hold no report endpoint. */
  createClientReports?: typeof createClientReports
  /** The entry imports it only with `server.metrics` on and a preset that keeps one process, so other bundles hold no metrics code. */
  createMetrics?: typeof createServerMetrics
  /** Passed only with `server.logOtlp` on. */
  createLogOtlp?: typeof createOtlpLogSink
  /** The preset's line writer for the default log sink; without it the sink writes through `console`. */
  writeLine?: WriteLine
  /** The factory `setLogSink` named and its `src` for the error; its sink replaces the default one. */
  logSink?: { factory: LogSinkFactory; src: string }
  /** The default export of the file `addTenantSource` names: the tenants `site.tenants` does not list. */
  tenantSource?: TenantSource
  /** The preset's async context factory, called once, when `server.asyncContext` or tracing is on. */
  asyncContext?: () => AsyncContext<RequestStore> | undefined
  /** The adapter's library id, the `hamur.adapter` attribute of a render span. */
  adapterName?: string
  /** `Adapter.resumes` of a `hamur build`: a page's payload carries the route's `meta` (the keys it can serialize), `params` and `search` as `route`. */
  resumes?: boolean
  /** The minified `startTrigger` of a resumed build whose client has nothing to run on load: a page the server rendered carries it in place of the entry's script and preloads. */
  startTrigger?: string
  /** The chunk specifiers of the files the client entry imports statically, and theirs, dependencies first; the start trigger preloads them with the entry and the chunk graph once the page is idle. */
  entryImports?: string[]
  /** The adapter reports render imports (`Adapter.renderImports`): the start trigger also preloads the render closure of the page on screen once it is idle. */
  renderPreload?: boolean
  /** The minified `earlyImport` of a resumed build: every document that runs scripts defines the chunk importer with it, after the import map, so a chunk that runs before the entry imports another. */
  earlyImport?: string
  /** The app's `package.json` name and version and Hamur's version, from the build. */
  resourceInfo?: ResourceInfo
  /** `hamur dev` only: exporters added to the tracer when tracing is on. */
  spanExporters?: SpanExporter[]
  trailingSlash?: TrailingSlash
  /** Config `app.origin`: the public origin; `HAMUR_ORIGIN` replaces it at start. */
  origin?: string
  /** Config `app.caseSensitive`: `false` matches the static text of page paths in any case and redirects to the lower-case path. */
  caseSensitive?: boolean
  /** Config `app.linkProtocols`. */
  linkProtocols?: string[]
  /** Config `app.teleportId`, `app.teleportTag` and `app.teleportAttrs`. */
  teleport?: TeleportElement
  /** Config `app.rootTag` and `app.rootAttrs`. */
  root?: RootElement
  /** Config `app.spaLoader`: the loader element `html` written into SPA shells at `location`. */
  spaLoader?: { html: string; location: "body" | "within" }
  /** `app.scripts`; `false` makes every page script-free. */
  scripts?: boolean
  /** Config `app.crossOrigin`. */
  crossOrigin?: CrossOrigin | false
  /** Config `experimental.runtimeBaseURL`: `HAMUR_APP_BASE_URL` replaces `baseURL` at start. */
  runtimeBaseURL?: boolean
  /** Config `build.minifyHtml`; `body` is set for the html adapter, whose markup the client never compares. */
  minifyHtml?: { body: boolean }
  /** Config `app.speculationRules`. */
  speculationRules?: false | SpeculationRules
  /** The patterns of the pages a navigation enters by a document load, which the speculation rules leave out. */
  documentPages?: readonly string[]
  /** `#hamur/client-paths`, which the speculation rules leave out. */
  paths?: ClientPaths
  routeRules?: RouteRuleTable
  /** `#hamur/redirects`, the redirects file by `redirectKey`; answered before every route rule. */
  redirects?: ReadonlyMap<string, ListedRedirect>
  /** `#hamur/fixed-params`, the param sets of the pages with `dynamicParams = false` by route name; any other value of such a page answers 404. `hamur dev` passes a function that runs the entries. */
  fixedParams?: FixedParamsTable | FixedSource
  /** `#hamur/shells`, the shells of the `prerender: "shell"` pages by app path; a request of one gets its shell, then its holes. */
  shells?: ShellTable
  /** Extra header that repeats the CDN `Cache-Control` value (`netlify-cdn-cache-control` on Netlify). */
  cdnCacheHeader?: string
  /** The header that carries a cached answer's tags to the CDN (`cache-tag`, `netlify-cache-tag`, `vercel-cache-tag`). */
  cdnTagHeader?: string
  /** What the preset runs around every answer of its server. */
  platformSteps?: PlatformSteps
  /** The stored answer of a prerendered `isr` path by app path, read at a miss of its entry (bun and node). */
  isrSeeds?: (path: string) => Promise<CacheSeed | undefined>
  dev?: boolean
  /** Dev only: called once with the page table, `paths` and a warning logger, for the link check. */
  devLinkCheck?: (table: RouteTable, paths: ClientPaths, baseURL: string, warn: (message: string) => void) => void
  /** Dev only: each server-side `$fetch` writes a record, and an in-process call writes no request line of its own. */
  devFetchLog?: FetchLogOptions
  /** Dev only: told of each read of a page that ended in a server render, inside its request. */
  devReads?: (run: ReadRun) => void
  /** Dev only: `devServer.slowWarning`, the ms after which a running loader, middleware, plugin or async-data handler logs once; `false` or unset, none. */
  devSlowWarning?: number | false
  /** Dev only: the mapped stack lines that a JSON error answer carries. */
  errorStack?: (error: unknown) => Promise<string[]>
  /** Dev only: the text of the inline scripts the dev tooling adds to a document, which the hash policy scan does not warn about. */
  devScripts?: readonly string[]
  /** Dev only: the global CSS URLs of the current request for `useGlobalCss`; builds use `manifest.css`. */
  globalCss?: () => readonly string[]
  /** Builds the GraphQL endpoint; `onError` receives the errors the endpoint does not answer itself and calls the `error` hook. */
  graphql?: (hooks: { onError: (error: unknown, event: HamurEvent) => Promise<void> }) => GraphQLEndpoint
  /** `app.manifest`, served at `<baseURL>manifest.webmanifest`. */
  webManifest?: WebAppManifest
  openapi?: {
    path: string
    ui?: { path: string; serve(event: HamurEvent, baseURL: string): Response }
    serve(event: HamurEvent, routes: LazyServerRoute[], baseURL: string): Promise<Response>
  }
  /** The MCP endpoints with `resourceMetadata`; only a build with one passes it. */
  mcpMetadata?: McpMetadata
}

export interface GraphQLEndpoint {
  path: string
  serve(event: HamurEvent): Promise<Response>
}

const EMPTY_MANIFEST: Manifest = { entry: "", css: [], routes: {} }

export function handlerOptions({
  routes,
  layouts = {},
  layoutLoaders = {},
  layoutSearchKeys = {},
  layoutSharedLoaders = {},
  documents = {},
  appRoot,
  notFound: rootNotFound,
  notFoundHydrate,
  notFoundMode = "root",
  middleware = [],
  plugins: appPlugins = [],
  adapter,
  rootId,
  appId = DEFAULT_APP_ID,
  baseURL: builtBaseURL = "/",
  buildAssetsDir,
  pendingWhenIdle = false,
  routeAnnouncer,
  link,
  keepalive,
  manifest: builtManifest = EMPTY_MANIFEST,
  buildId: builtId,
  head = {},
  config = { public: {} },
  runtimeConfig = { public: config.public },
  runtimeDefaults,
  envAtLoad = false,
  site: siteDefaults = siteBase(undefined, "production"),
  siteEnv,
  env,
  runtime = { name: "unknown" },
  lifetime = "process",
  startup = "load",
  ssr = true,
  stream = true,
  htmlLimitedBots = HTML_LIMITED_BOTS,
  streamTimeout = 10000,
  hooks = createHooks<ServerHooks & AppHooks>(),
  files,
  guardedFiles,
  assetsBinding = false,
  errorPage,
  errorPageMeta,
  loadErrorPage,
  redirectPage,
  serverRoutes: builtServerRoutes = [],
  serverComponents = new Map(),
  serverIslands = new Map(),
  islandDirectives = [],
  serverFunctions = new Map(),
  serverMiddleware = [],
  serverRoot = [],
  tasks = [],
  taskEndpoint: taskEndpointOptions,
  taskQueue,
  cronEndpoint: cronEndpointOptions,
  server = {},
  trailingSlash = "ignore",
  origin: configOrigin,
  caseSensitive = true,
  linkProtocols,
  teleport = DEFAULT_TELEPORT,
  root = DEFAULT_ROOT,
  spaLoader,
  scripts = true,
  crossOrigin = false,
  runtimeBaseURL = false,
  minifyHtml: minifying,
  speculationRules = false,
  documentPages,
  paths = emptyClientPaths(),
  routeRules = {},
  redirects,
  fixedParams,
  shells = {},
  cdnCacheHeader,
  cdnTagHeader,
  platformSteps = {},
  isrSeeds,
  dev = false,
  devLinkCheck,
  devFetchLog,
  devReads,
  devSlowWarning,
  errorStack,
  devScripts = [],
  globalCss,
  openapi,
  mcpMetadata,
  webManifest,
  graphql: graphqlOption,
  writeLine,
  logSink,
  tenantSource,
  asyncContext,
  adapterName,
  resumes = false,
  startTrigger,
  entryImports = [],
  renderPreload = false,
  earlyImport,
  resourceInfo = {},
  spanExporters = [],
  createMetrics,
  createLogOtlp,
  createClientReports: makeClientReports,
}: AppHandlerOptions) {
  /** The base and the files' prefix are chosen once, from the env at server start. */
  const startEnv = stringEnv(siteEnv ?? globalThis.process?.env)
  const baseURL = dev ? builtBaseURL : startBaseURL(builtBaseURL, startEnv, runtimeBaseURL)
  const startPrefix = dev ? undefined : startPublicPath(builtManifest, startEnv, baseURL, buildAssetsDir ?? "/_hamur/")
  const relocated = startPrefix ? relocateManifest(builtManifest, startPrefix) : builtManifest
  const deploymentId = dev ? undefined : builtManifest.deploymentId
  const manifest = deploymentId ? pinManifest(relocated, deploymentId) : relocated
  /** Under a run-time base the build's HTML (prerendered pages, their payload files, shells and isr seeds) holds the old base, so pages render on demand. */
  const baseMoved = baseURL !== builtBaseURL
  const baseField = baseMoved ? { baseURL } : {}
  const builtAssets = baseMoved ? publicPathOf(builtBaseURL, buildAssetsDir ?? "/_hamur/") : undefined
  return {
    routes,
    layouts,
    layoutLoaders,
    layoutSearchKeys,
    layoutSharedLoaders,
    documents,
    appRoot,
    rootNotFound,
    notFoundHydrate,
    notFoundMode,
    middleware,
    appPlugins,
    adapter,
    rootId,
    appId,
    builtBaseURL,
    buildAssetsDir,
    pendingWhenIdle,
    routeAnnouncer,
    link,
    keepalive,
    builtManifest,
    builtId,
    head,
    config,
    runtimeConfig,
    runtimeDefaults,
    envAtLoad,
    siteDefaults,
    siteEnv,
    env,
    runtime,
    lifetime,
    startup,
    ssr,
    stream,
    htmlLimitedBots,
    streamTimeout,
    hooks,
    files,
    guardedFiles,
    assetsBinding,
    errorPage,
    errorPageMeta,
    loadErrorPage,
    redirectPage,
    builtServerRoutes,
    serverComponents,
    serverIslands,
    islandDirectives,
    serverFunctions,
    serverMiddleware,
    serverRoot,
    tasks,
    taskEndpointOptions,
    taskQueue,
    cronEndpointOptions,
    server,
    trailingSlash,
    configOrigin,
    caseSensitive,
    linkProtocols,
    teleport,
    root,
    spaLoader,
    scripts,
    crossOrigin,
    runtimeBaseURL,
    minifying,
    speculationRules,
    documentPages,
    paths,
    routeRules,
    redirects,
    fixedParams,
    shells,
    cdnCacheHeader,
    cdnTagHeader,
    platformSteps,
    isrSeeds,
    dev,
    devLinkCheck,
    devFetchLog,
    devReads,
    devSlowWarning,
    errorStack,
    devScripts,
    globalCss,
    openapi,
    mcpMetadata,
    webManifest,
    graphqlOption,
    writeLine,
    logSink,
    tenantSource,
    asyncContext,
    adapterName,
    resumes,
    startTrigger,
    entryImports,
    renderPreload,
    earlyImport,
    resourceInfo,
    spanExporters,
    createMetrics,
    createLogOtlp,
    makeClientReports,
    baseURL,
    deploymentId,
    manifest,
    baseMoved,
    baseField,
    builtAssets,
  }
}

export type HandlerOptions = ReturnType<typeof handlerOptions>

export function derivedOptions(options: HandlerOptions) {
  const {
    routes,
    layoutLoaders,
    layoutSearchKeys,
    layoutSharedLoaders,
    documents,
    rootNotFound,
    notFoundMode,
    rootId,
    appId,
    builtBaseURL,
    buildAssetsDir,
    pendingWhenIdle,
    routeAnnouncer,
    link,
    builtManifest,
    builtId,
    head,
    config,
    builtServerRoutes,
    serverRoot,
    taskEndpointOptions,
    server,
    trailingSlash,
    caseSensitive,
    crossOrigin,
    minifying,
    speculationRules,
    documentPages,
    paths,
    routeRules,
    fixedParams,
    dev,
    startTrigger,
    entryImports,
    renderPreload,
    earlyImport,
    baseURL,
    deploymentId,
    manifest,
  } = options
  const fixedTable = typeof fixedParams === "function" ? {} : (fixedParams ?? {})
  const fixedSource: FixedSource | undefined =
    typeof fixedParams === "function"
      ? fixedParams
      : Object.keys(fixedTable).length
        ? (route) => (Object.hasOwn(fixedTable, route.name) ? fixedTable[route.name] : undefined)
        : undefined
  const layoutRoutes = new Map<string, LoaderRoute>(
    Object.entries(layoutLoaders).map(([name, loader]) => [
      name,
      {
        name: `layout:${name}`,
        loader: memoImport(loader),
        ...(layoutSearchKeys[name] ? { searchKeys: layoutSearchKeys[name] } : {}),
        ...(Object.hasOwn(layoutSharedLoaders, name) ? { sharedLoader: memoImport(layoutSharedLoaders[name]!) } : {}),
      },
    ]),
  )
  const minifyBody = (html: string) => (minifying?.body ? minifyHtml(html) : html)
  const documentTemplates = new Map<string, DocumentTemplate>()
  for (const [name, source] of Object.entries(documents)) {
    const template = parseDocumentTemplate(source)
    if (template) documentTemplates.set(name, template)
  }
  const devTasks = taskEndpointOptions?.dev !== undefined
  const maintenance = server.maintenance || undefined
  const synced = server.syncedState
    ? {
        path: server.syncedState.path ?? SYNCED_PATH,
        maxKeys: server.syncedState.maxKeys ?? MAX_SYNCED_KEYS,
        maxSubscriptions: server.syncedState.maxSubscriptions ?? MAX_SYNCED_SUBSCRIPTIONS,
      }
    : undefined
  const prerenderServer = isPrerenderServer()
  const contextOn = server.asyncContext ?? true
  const steps = requestSteps(serverRoot)
  const errorLinks = errorChain(serverRoot)
  const renderLinks = renderChain(serverRoot)
  /** The last door's `fetch` in run order, the app's over a layer's; the stages it holds, unless it was written by hand. */
  const appFetch: PipelineFetch =
    serverRoot.findLast(({ server }) => server.fetch !== undefined)?.server.fetch ?? defaultPipeline
  const appStages = composedStages(appFetch)
  const appRuleTable = appRules(routeRules)
  const appRule = (path: string) => matchAppRule(appRuleTable, path, caseSensitive)
  const table = createRouteTable(routes, baseURL, appRule)
  const notFoundTable = createNotFoundTable(routes, baseURL, rootNotFound, notFoundMode, appRule)
  const renderBase = `${baseURL.replace(/\/+$/, "")}/`
  const sharedHref = createHref(routes, baseURL, trailingSlash)
  /** The `href` of one request's render: `output` of `app/reroute.ts` gets the origin of `getRequestURL`, whose host is in the key of every cached render. */
  const hrefOf = (event: HamurEvent): RenderContext["href"] =>
    getReroute()?.output ? createHref(routes, baseURL, trailingSlash, false, getRequestURL(event).origin) : sharedHref
  const subresources = {
    ...(manifest.integrity ? { integrity: manifest.integrity } : {}),
    ...(manifest.inline ? { inline: manifest.inline } : {}),
    crossOrigin,
  }
  const importMapSource = importMapText(manifest.importMap, manifest.integrity)
  const importMap = importMapTag(importMapSource)
  const graphURL = manifest.importMap?.[graphSpecifier(appId)]
  const earlyText = earlyImport && graphURL ? earlyImportText(earlyImport, graphURL, appId, crossOrigin) : ""
  const earlyTag = earlyText ? startTriggerScript(earlyText) : ""
  const buildIntegrity = manifest.integrity
  const headSubresource =
    buildIntegrity &&
    ((url: string) => {
      const integrity = buildIntegrity[url]
      return integrity ? { integrity, crossOrigin } : undefined
    })
  const securityHeaders = Object.entries(server.securityHeaders ?? SECURITY_HEADERS)
  const csp = server.csp
    ? withReportBase(
        withFilesOrigin(server.csp, [builtManifest.publicPath, manifest.publicPath]),
        builtBaseURL,
        baseURL,
      )
    : undefined
  const cspHeader = csp && cspHeaderName(dev || csp.reportOnly)
  const fileCsp = csp && headerOnlyPolicy(csp)
  const reportingHeader = csp ? reportingEndpoints(csp) : []
  const prefetchURLs =
    link?.prefetch === false
      ? []
      : [
          ...new Set([
            manifest.entry,
            ...entryImports.flatMap((specifier) => manifest.importMap?.[specifier] ?? []),
            ...chunkClosure(manifest, [...(manifest.app?.js ?? []), ...(manifest.plugins?.js ?? [])]),
          ]),
        ]
  const triggerText =
    startTrigger &&
    startTriggerText(
      startTrigger,
      manifest.entry,
      renderBase,
      appId,
      rootId,
      [
        ...prefetchURLs.map((url) => (buildIntegrity?.[url] ? { url, integrity: buildIntegrity[url] } : { url })),
        ...(graphURL && prefetchURLs.length
          ? [
              {
                url: graphURL,
                as: "fetch" as const,
                ...(buildIntegrity?.[graphURL] ? { integrity: buildIntegrity[graphURL] } : {}),
              },
            ]
          : []),
      ],
      crossOrigin,
      renderPreload && prefetchURLs.length ? graphURL : undefined,
    )
  const speculationSources = { baseURL, paths, routeRules, documentPages, caseSensitive }
  const speculation = speculationRules
    ? {
        client: speculationRulesText(speculationRules, "client", speculationSources),
        islands: speculationRulesText(speculationRules, "islands", speculationSources),
        bare: speculationRulesText(speculationRules, "bare", speculationSources),
      }
    : undefined
  const originCheck = server.originCheck ?? { allow: [] }
  const appConfigs: AppConfigs = {
    ...config,
    runtimeApp: normalizeRuntimeApp({ baseURL, buildAssetsDir }),
    ...(pendingWhenIdle ? { pendingWhenIdle } : {}),
    ...(routeAnnouncer !== undefined ? { routeAnnouncer } : {}),
    ...(link !== undefined ? { link } : {}),
  }
  const baseConfigs = { config, app: appConfigs }
  const rules = createRouteRules(routeRules, caseSensitive)
  const serverRoutes = builtServerRoutes.map((route) => ({ ...route, handler: memoImport(route.handler) }))
  const serverRouter = createServerRouter(serverRoutes, baseURL)
  const configHead = fixedHead(withHeadBase(head, builtBaseURL, baseURL))
  /** `server.fallbackProxy` without its query, hash and trailing slash; the request path and query follow it. */
  const fallbackPrefix = server.fallbackProxy === undefined ? undefined : fallbackTarget(server.fallbackProxy)
  const buildId = builtId === undefined ? buildIdOf(builtManifest) : Promise.resolve(builtId)
  const buildIdField = async (): Promise<{ buildId?: string }> => (dev ? {} : { buildId: await buildId })
  const deploymentField = deploymentId ? { deploymentId } : {}
  /** Under `app.routeDiscovery: "lazy"`, the route manifest records of the URL's first segment. */
  const routesField = (url: URL): { routes?: unknown[] } => {
    const table = manifest.routeManifest
    if (!table) return {}
    const path = stripBase(url.pathname, baseURL)
    const segment = path === undefined ? undefined : pathSegment(path, caseSensitive)
    return { routes: segment !== undefined && Object.hasOwn(table, segment) ? table[segment]! : [] }
  }
  return {
    ...options,
    fixedSource,
    layoutRoutes,
    minifyBody,
    documentTemplates,
    devTasks,
    maintenance,
    synced,
    prerenderServer,
    contextOn,
    steps,
    errorLinks,
    renderLinks,
    appFetch,
    appStages,
    table,
    notFoundTable,
    renderBase,
    hrefOf,
    subresources,
    importMapSource,
    importMap,
    earlyText,
    earlyTag,
    headSubresource,
    securityHeaders,
    csp,
    cspHeader,
    fileCsp,
    reportingHeader,
    prefetchURLs,
    triggerText,
    speculation,
    originCheck,
    appConfigs,
    baseConfigs,
    rules,
    serverRoutes,
    serverRouter,
    configHead,
    fallbackPrefix,
    buildId,
    buildIdField,
    deploymentField,
    routesField,
  }
}

export type HandlerValues = ReturnType<typeof derivedOptions>
