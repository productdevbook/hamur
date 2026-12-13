import type { AdapterServerEntry } from "../adapter/types.ts"
import type { KeepAliveOption } from "../app/keepalive-key.ts"
import type { Manifest } from "../build/context.ts"
import type { HeadInput, RouteRule, SpeculationRules } from "../config/types.ts"
import { emptyClientPaths, type ClientPaths } from "../app/client-paths.ts"
import { createHooks, type Hooks } from "../hooks/index.ts"
import {
  createNotFoundTable,
  createRouteTable,
  setRouteMatching,
  type AppRootLoader,
  type LayoutMap,
  type LayoutModule,
  type LazyRoute,
  type FixedSource,
  type RouteTable,
} from "../app/routes.ts"
import { createAppContext, normalizeRuntimeApp, runtimeConfigOf, type AppConfigs, type AppContext } from "../app/app.ts"
import { createServerCookieJar } from "./cookie.ts"
import { createError, type HamurError } from "../app/error.ts"
import { createHead, fixedHead, type Head } from "../app/head.ts"
import type { AppHooks } from "../app/hooks.ts"
import type { BaseLoaderContext, LoaderContext, LoaderModule, LoaderRoute } from "../app/loader.ts"
import { fetchDependency } from "../app/fetch-dependency.ts"
export { fetchDependency }
import { assertNotSelf, assertSameOrigin, resolveRedirect, type HamurRedirect } from "../app/redirect.ts"
import { createHref } from "../app/location.ts"
import type { MiddlewareRecord } from "../app/middleware.ts"
import type { RouteContext } from "../app/route-context.ts"
import { runAppPlugins, type AppPluginRecord } from "../app/plugin.ts"
import { setDevWarnings } from "../app/dev-warn.ts"
import { createSlowWatch } from "../shared/dev-warnings.ts"
import { createAsyncData } from "../app/async-data.ts"
import { createState } from "../app/state.ts"
import { startPreviewMode } from "../app/preview.ts"
import { MalformedPathError } from "../router/index.ts"
import type { RequestStore } from "../server/context.ts"
import { once } from "../server/in-flight.ts"
import { taintCheck } from "../server/taint.ts"
import {
  createEvent,
  eventInternals,
  eventStage,
  setServerLogger,
  type HamurEvent,
  type RuntimeInfo,
  type EventTelemetry,
  type RequestIPOptions,
} from "../server/event.ts"
import { freezeRuntimeConfig, tenantRequestHost, useRuntimeConfig, type ServerRuntimeConfig } from "../server/config.ts"
import { createPayloadSecretCheck } from "../shared/payload-secrets.ts"
import { DEFAULT_APP_ID, graphSpecifier, scopedApp } from "../shared/app-id.ts"
import { stringEnv } from "./config.ts"
import { siteHeadInput } from "../app/head-defaults.ts"
import type { WebAppManifest } from "../shared/manifest.ts"
import { payloadSite, siteBase, siteOfConfig, type SiteBase, type SiteConfig } from "../shared/site.ts"
import type { ErrorPhase } from "../server/error-context.ts"
import type { LogFormat, LogLevel, LogSinkFactory } from "../log/index.ts"
import { DEFAULT_REQUEST_ID_HEADER, callerOf } from "../server/telemetry/request-id.ts"
import type { RequestLogSetting } from "../server/telemetry/request-log.ts"
import type { AsyncContext, ResourceInfo, SpanExporter, TracingSetting } from "../server/telemetry/trace.ts"
import type { createClientReports, ClientReports, ClientReportsSetting } from "../server/telemetry/client-reports.ts"
import type { createOtlpLogSink, OtlpLogsOptions } from "../server/telemetry/otlp-logs.ts"
import type { createServerMetrics, MetricsSetting } from "../server/telemetry/metrics.ts"
import {
  invalidateCachedHandler,
  isCacheFork,
  setCacheConfig,
  setPageRouteResolver,
  setRouteCacheInvalidator,
  type CacheConfig,
  type CacheSeed,
} from "../server/cache.ts"
import type { CrossOrigin } from "../shared/csp.ts"
import type { PubsubConfig, ResolvedCsp } from "../config/types.ts"
import { cspHeaderName, headerOnlyPolicy, reportingEndpoints } from "./csp.ts"
import { setAppRouteRules } from "../server/route-rules.ts"
import { createFileAccess, setFileAccess } from "../server/file-access.ts"
import { createFetch, setAppFetch, setFetchCache } from "../server/fetch.ts"
import { setFetchLog, type FetchLogOptions } from "../server/fetch-log.ts"
import { cacheFetch } from "../server/fetch-cache.ts"
import "../server/app-side.ts"
import { createForwardedCookies, type ForwardedCookies } from "../server/cookie.ts"
import { isDraftRequest } from "../server/draft.ts"
import type { ServerHooks } from "../server/plugin.ts"
import { disposeStorage } from "../server/storage/index.ts"
import { setMaintenanceStorage } from "../server/maintenance.ts"
import { closeTasks, setTasks, type TaskEntry, type TaskQueueOptions } from "../server/task.ts"
import { closeAfterTasks } from "../server/after.ts"
import { createCronEndpoint, type CronEndpointOptions } from "../server/cron-endpoint.ts"
import { createTaskEndpoint, type TaskEndpointOptions } from "../server/task-endpoint.ts"
import { createRevalidateEndpoint, type RevalidateOptions } from "../server/revalidate-endpoint.ts"
import { getRequestURL } from "../server/utils.ts"
import type { ServerComponentTable } from "./server-components.ts"
import { sealServerIslandProps, type ServerIslandTable } from "./server-islands.ts"
import { skewAnswer } from "./skew.ts"
import { beginServerIslands } from "../app/server-island.ts"
import type { ShellTable } from "../shared/shells.ts"
import { createServerRouter, type LazyServerMiddleware, type LazyServerRoute } from "../server/routes.ts"
import type { McpMetadata } from "../server/mcp/metadata.ts"
import {
  appRules,
  createAccessRules,
  createRouteRules,
  matchAppRule,
  type RouteRuleTable,
} from "../shared/route-rules.ts"
import { memoImport } from "../shared/memo-import.ts"
import type { FixedParamsTable } from "../shared/fixed-params.ts"
import type { ListedRedirect } from "../shared/redirects.ts"
import {
  addServerIslands,
  isPrerender,
  isPrerenderServer,
  markMiddlewareRedirect,
  sharedPrerenderRun,
} from "../shared/prerender.ts"
import type { DeferredWrite } from "../shared/serialize.ts"
import type { StaticOptions } from "../shared/static.ts"
import type { StaticContext } from "./handler/static.ts"
import type { AccessContext } from "./handler/access.ts"
import type { ShellContext } from "./handler/shell.ts"
import type { CdnContext } from "./handler/cdn.ts"
import type { ServerComponentContext } from "./handler/server-component.ts"
import type { ErrorPageContext } from "./handler/error-page.ts"
import { renderIsolated, standaloneResponse, type StandaloneContext } from "./handler/standalone.ts"
import { pageResponse, resolveScripts, type FormPost, type PageRenderContext } from "./handler/render.ts"
import { documentMode, documentPolicy, documentTags, respond, type DocumentContext } from "./handler/document.ts"
import { loadFileOf, loaderChain, loadersOf, type LoadersContext } from "./handler/loaders.ts"
import { routeHandler, type ServerFunctionContext } from "./handler/server-function.ts"
import { pageCache, routeCache, type CacheContext, type CachedHandler } from "./handler/cache.ts"
import type { FormContext } from "./handler/form.ts"
import {
  answersPage,
  findRoute,
  functionIdOf,
  matchRoute,
  pageRouteOf,
  routeOf,
  type MatchContext,
} from "./handler/match.ts"
import { fallbackTarget, ruleHeaders, withHeaders, type Platform, type ResponseContext } from "./handler/response.ts"
import {
  notFailedByRedirect,
  sampledTrace,
  timed,
  tracedLoaders,
  tracedMiddleware,
  type TracingContext,
} from "./handler/tracing.ts"
import {
  callErrorHook,
  leftOut,
  maskedValue,
  maskRendered,
  normalizeError,
  rendered,
  report,
  type ErrorsContext,
} from "./handler/errors.ts"
import { socketOptions, socketRoute, type SocketsContext } from "./handler/sockets.ts"
import { dispatch, renderPage, type DispatchContext, type PageAsk } from "./handler/dispatch.ts"
import {
  createServerLog,
  inPlugin,
  ready,
  setPayloadSite,
  setup,
  startPlugins,
  startSetup,
  type SetupContext,
  type WriteLine,
} from "./handler/setup.ts"
import { setLinkProtocols, stripBase, type TrailingSlash } from "../shared/url.ts"
import { SECURITY_HEADERS } from "../config/defaults.ts"
import { errorChain, renderChain, requestSteps, type ServerRootEntry } from "./server-root.ts"
import { defaultPipeline } from "../pipeline/index.ts"
import { composedStages, type PipelineFetch, type StageName } from "../pipeline/stages.ts"
import { pathSegment } from "../app/route-manifest.ts"
import { buildIdOf } from "./build-id.ts"
import { chunkClosure } from "./chunk-closure.ts"
import { payloadDecisions } from "../server/authz/expose.ts"
import type { AuthzDecisions } from "../shared/authz.ts"
import {
  pinManifest,
  relocateManifest,
  startBaseURL,
  startPublicPath,
  withFilesOrigin,
  withHeadBase,
  withReportBase,
} from "./public-path.ts"
import { setRouteBase } from "../app/route-paths.ts"
import { publicPathOf, withOrigin } from "../shared/public-url.ts"
import { minifyHtml } from "../shared/minify-html.ts"
import { parseDocumentTemplate, type DocumentTemplate } from "../shared/document-template.ts"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"
import type { ServerFunctionEntry } from "./function.ts"
import {
  MAX_SYNCED_KEYS,
  MAX_SYNCED_SUBSCRIPTIONS,
  memoryStorage,
  SYNCED_PATH,
  syncedSocket,
  syncedStore,
  type SyncedStore,
} from "../server/synced-state.ts"
import type { WebSocketHooks, WebSocketOptions } from "../server/websocket.ts"
import type { SsrMode } from "./ssr-mode.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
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
  payloadScript,
  speculationRulesText,
} from "./document.ts"

export type { LazyRoute }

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

const PAGE_STAGES: ReadonlySet<StageName> = new Set(["pages", "notFound"])
/** The 404s the handler makes for a path no page matches: an answer nothing threw, so `renderPage` gives no `error` for them. */
const unmatched = new WeakSet<object>()
const noPage = (): HamurError => {
  const error = createError({ status: 404 })
  unmatched.add(error)
  return error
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
  notFound?: () => Promise<LayoutModule>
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
  files?: Pick<StaticOptions, "read" | "assetsPath">
  /** The static step asks `env.ASSETS.fetch` for a GET or HEAD, where `files` is absent: the cloudflare preset with a non-empty `assets.run_worker_first`. */
  assetsBinding?: boolean
  errorPage?: unknown
  /** Imports the module of `errorPage` on the first error page instead, so a server starts without it. */
  loadErrorPage?: () => Promise<{ default?: unknown }>
  /** `app/redirect.<ext>`, rendered for the redirect pages the prerender writes. */
  redirectPage?: unknown
  serverRoutes?: LazyServerRoute[]
  /** `#hamur/server-components`, the only components `/_hamur/components/<Name>` renders. */
  serverComponents?: ServerComponentTable
  /** `#hamur/server-islands`, the only components `/_hamur/islands/<Name>` renders and `ServerIsland` names. */
  serverIslands?: ServerIslandTable
  /** The island directives modules added, which `Island` takes as `on` beside the built-in ones. */
  islandDirectives?: readonly string[]
  /** The `app.modulePayload` keys the client plugins read; an island page's payload carries them and `authz`, no other. */
  islandPayload?: readonly string[]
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
  /** `#hamur/client-paths`, which the speculation rules leave out. */
  paths?: ClientPaths
  routeRules?: RouteRuleTable
  /** `#hamur/redirects`, the redirects file by `redirectKey`; answered before every route rule. */
  redirects?: ReadonlyMap<string, ListedRedirect>
  /** `#hamur/fixed-params`, the param sets of the pages with `dynamicParams = false` by route name; any other value of such a page answers 404. */
  fixedParams?: FixedParamsTable
  /** `#hamur/shells`, the shells of the `prerender: "shell"` pages by app path; a request of one gets its shell, then its holes. */
  shells?: ShellTable
  /** Extra header that repeats the CDN `Cache-Control` value (`netlify-cdn-cache-control` on Netlify). */
  cdnCacheHeader?: string
  /** The header that carries a cached answer's tags to the CDN (`cache-tag`, `netlify-cache-tag`, `vercel-cache-tag`). */
  cdnTagHeader?: string
  /** The stored answer of a prerendered `isr` path by app path, read at a miss of its entry (bun and node). */
  isrSeeds?: (path: string) => Promise<CacheSeed | undefined>
  dev?: boolean
  /** Dev only: called once with the page table, `paths` and a warning logger, for the link check. */
  devLinkCheck?: (table: RouteTable, paths: ClientPaths, baseURL: string, warn: (message: string) => void) => void
  /** Dev only: each server-side `$fetch` writes a record, and an in-process call writes no request line of its own. */
  devFetchLog?: FetchLogOptions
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

export type { WriteLine }

export interface GraphQLEndpoint {
  path: string
  serve(event: HamurEvent): Promise<Response>
}

const EMPTY_MANIFEST: Manifest = { entry: "", css: [], routes: {} }

export function createAppHandler({
  routes,
  layouts = {},
  layoutLoaders = {},
  layoutSearchKeys = {},
  layoutSharedLoaders = {},
  documents = {},
  appRoot,
  notFound: rootNotFound,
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
  assetsBinding = false,
  errorPage,
  loadErrorPage,
  redirectPage,
  serverRoutes: builtServerRoutes = [],
  serverComponents = new Map(),
  serverIslands = new Map(),
  islandDirectives = [],
  islandPayload = [],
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
  paths = emptyClientPaths(),
  routeRules = {},
  redirects,
  fixedParams,
  shells = {},
  cdnCacheHeader,
  cdnTagHeader,
  isrSeeds,
  dev = false,
  devLinkCheck,
  devFetchLog,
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
  setRouteBase(baseURL)
  setLinkProtocols(linkProtocols)
  setRouteMatching({ caseSensitive, trailingSlash })
  const fixedTable = fixedParams ?? {}
  const fixedSource: FixedSource | undefined = Object.keys(fixedTable).length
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
  const graphql = graphqlOption?.({ onError: (error, event) => report(errorsContext, error, event, "graphql") })
  const log = createServerLog(server, { dev, runtime: runtime.name, lifetime, baseURL, writeLine, logSink })
  const taskEndpoint = createTaskEndpoint(taskEndpointOptions ?? {}, () => log.hamur)
  const cronEndpoint = cronEndpointOptions && createCronEndpoint(cronEndpointOptions, () => log.hamur)
  /** The cron and revalidation answers keep their own `cache-control: no-store`: a route rule must not let a CDN answer the next call. */
  const noStoreAnswers = new WeakSet<HamurEvent>()
  const revalidate = server.revalidate ? createRevalidateEndpoint(server.revalidate) : undefined
  const devTasks = taskEndpointOptions?.dev !== undefined
  const maintenance = server.maintenance || undefined
  if (maintenance) setMaintenanceStorage(maintenance.storage)
  const synced = server.syncedState
    ? {
        path: server.syncedState.path ?? SYNCED_PATH,
        maxKeys: server.syncedState.maxKeys ?? MAX_SYNCED_KEYS,
        maxSubscriptions: server.syncedState.maxSubscriptions ?? MAX_SYNCED_SUBSCRIPTIONS,
      }
    : undefined
  const syncedSockets = new WeakMap<SyncedStore, WebSocketHooks & WebSocketOptions>()
  let syncedMemory: SyncedStore | undefined
  /** The route's hooks over `store`, process memory unless the cloudflare socket object passes its storage. */
  const syncedHooks = (
    store: SyncedStore = (syncedMemory ??= syncedStore(memoryStorage())),
  ): WebSocketHooks & WebSocketOptions => {
    let found = syncedSockets.get(store)
    if (!found) syncedSockets.set(store, (found = syncedSocket(store, synced!, hooks)))
    return found
  }
  const telemetry: EventTelemetry = {
    logger: log.logger,
    requestIdHeader: server.requestIdHeader ?? DEFAULT_REQUEST_ID_HEADER,
    report: (...args) => report(errorsContext, ...args),
  }
  const prerenderServer = isPrerenderServer()
  const contextOn = server.asyncContext ?? true
  const setupContext: SetupContext = {
    dev,
    baseURL,
    runtime,
    lifetime,
    server,
    hooks,
    config,
    siteDefaults,
    siteEnv,
    configOrigin,
    runtimeDefaults,
    asyncContext,
    resourceInfo,
    spanExporters,
    createMetrics,
    createLogOtlp,
    serverRoot,
    routes,
    files,
    assetsBinding,
    routeRules,
    redirects,
    serverMiddleware,
    serverFunctions,
    openapi,
    webManifest,
    graphql,
    cronEndpoint,
    synced,
    log,
    prerenderServer,
    contextOn,
    noContext: contextOn ? "missing" : "off",
    get appConfigs() {
      return appConfigs
    },
    get steps() {
      return steps
    },
    get appStages() {
      return appStages
    },
    get serverRoutes() {
      return serverRoutes
    },
    get reports() {
      return reports
    },
    startPlugins: once(() => startPlugins(setupContext)),
    runtimeConfig,
    resolvedConfig:
      startup === "request" && lifetime === "request" && !envAtLoad
        ? undefined
        : (freezeRuntimeConfig(runtimeConfig) as ServerRuntimeConfig),
    resolvedSite: undefined,
    appKeyRead: false,
    publicOrigin: undefined,
    originRead: false,
    requestContext: undefined,
    tracer: undefined,
    serverTiming: false,
    metrics: undefined,
    logOtlp: false,
    revalidateEnv: undefined,
    revalidateSecret: undefined,
    startFailure: undefined,
    pluginsRunning: false,
    pluginsDone: false,
  }
  startSetup(setupContext)
  /** The request's site, the tenant its host names or the base. */
  const siteOf = (event: HamurEvent): SiteConfig | undefined =>
    setupContext.resolvedSite && siteOfConfig(setupContext.resolvedConfig!, () => tenantRequestHost(event))
  /** A tenant's request never takes a prerendered file, payload or `isr` seed, which the build rendered with the base site. */
  const forTenant = (event: HamurEvent): boolean => siteOf(event) !== setupContext.resolvedSite
  /** The payload carries the public origin, so `useRequestURL()` in the browser agrees with the server. */
  const originField = () => (setupContext.publicOrigin ? { origin: setupContext.publicOrigin } : {})

  const assetAnswers = new WeakSet<HamurEvent>()
  const steps = requestSteps(serverRoot)
  const errorLinks = errorChain(serverRoot)
  const renderLinks = renderChain(serverRoot)
  /** The events whose error handlers are running, so an error inside them never enters them again. */
  const errorChained = new WeakSet<HamurEvent>()
  /** The last door's `fetch` in run order, the app's over a layer's; the stages it holds, unless it was written by hand. */
  const appFetch: PipelineFetch =
    serverRoot.findLast(({ server }) => server.fetch !== undefined)?.server.fetch ?? defaultPipeline
  const appStages = composedStages(appFetch)
  const runsStage = (name: StageName, event?: HamurEvent) => {
    const held = event && pageAsks.has(event) ? PAGE_STAGES : appStages
    return held === undefined || held.has(name)
  }
  /** The requests `renderPage` made, then their events: the context to merge and the payload the render built. */
  const askedPages = new WeakMap<Request, PageAsk>()
  const pageAsks = new WeakMap<HamurEvent, PageAsk>()

  const appRuleTable = appRules(routeRules)
  const appRule = (path: string) => matchAppRule(appRuleTable, path)
  const table = createRouteTable(routes, baseURL, appRule)
  const notFoundTable = createNotFoundTable(routes, baseURL, rootNotFound, notFoundMode, appRule)
  if (dev) devLinkCheck?.(table, paths, baseURL, (message) => log.hamur.warn(message))
  let reports: ClientReports | undefined
  const renderBase = `${baseURL.replace(/\/+$/, "")}/`
  const href = createHref(routes, baseURL, trailingSlash)
  const subresources = {
    ...(manifest.integrity ? { integrity: manifest.integrity } : {}),
    ...(manifest.inline ? { inline: manifest.inline } : {}),
    crossOrigin,
  }
  const importMapSource = importMapText(manifest.importMap, manifest.integrity)
  const importMap = importMapTag(importMapSource)
  const graphURL = manifest.importMap?.[graphSpecifier(appId)]
  /** A document that loads the entry preloads the chunk graph right after it: the start imports the route's chunks through it. */
  const withGraph = <T extends { js: string[] }>(assets: T): T =>
    graphURL ? { ...assets, js: [graphURL, ...assets.js] } : assets
  const earlyText = earlyImport && graphURL ? earlyImportText(earlyImport, graphURL, appId) : ""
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
  const fileAnswers = new WeakSet<HamurEvent>()
  const prefetchURLs =
    link?.prefetch === false
      ? []
      : [
          ...new Set([
            manifest.entry,
            ...entryImports.flatMap((specifier) => manifest.importMap?.[specifier] ?? []),
            ...chunkClosure(manifest, [...(manifest.app?.js ?? []), ...(manifest.plugins?.js ?? [])]),
            ...(graphURL ? [graphURL] : []),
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
      prefetchURLs.map((url) => (buildIntegrity?.[url] ? { url, integrity: buildIntegrity[url] } : { url })),
      crossOrigin,
      renderPreload && prefetchURLs.length ? graphURL : undefined,
    )
  const speculation = speculationRules
    ? {
        client: speculationRulesText(speculationRules, true, { baseURL, paths, routeRules }),
        bare: speculationRulesText(speculationRules, false, { baseURL, paths, routeRules }),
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
  if (setupContext.resolvedSite) setPayloadSite(setupContext, setupContext.resolvedSite)
  const baseConfigs = { config, app: appConfigs }
  const tenantConfigs = new WeakMap<SiteConfig, typeof baseConfigs>()
  /** The payload config and the app context's config of the request's site, one pair per tenant. */
  function configsOf(event: HamurEvent): typeof baseConfigs {
    const site = siteOf(event)
    if (!site || site === setupContext.resolvedSite) return baseConfigs
    let found = tenantConfigs.get(site)
    if (!found)
      tenantConfigs.set(
        site,
        (found = { config: { ...config, site: payloadSite(site) }, app: { ...appConfigs, site: payloadSite(site) } }),
      )
    return found
  }
  const rules = createRouteRules(routeRules)
  const accessContext: AccessContext = {
    ipRestrictionRules: createAccessRules(routeRules, "ipRestriction"),
    basicAuthRules: createAccessRules(routeRules, "basicAuth"),
  }
  const serverRoutes = builtServerRoutes.map((route) => ({ ...route, handler: memoImport(route.handler) }))
  const serverRouter = createServerRouter(serverRoutes, baseURL)
  const configHead = fixedHead(withHeadBase(head, builtBaseURL, baseURL))
  const errorHeads = new WeakMap<Head, () => void>()
  const createRequestHead = (site: SiteConfig | undefined, nonce?: string, error?: HamurError, url?: URL) => {
    const manager = createHead({
      nonce,
      ...(headSubresource ? { subresource: headSubresource } : {}),
      ...(site ? { site, baseURL } : {}),
    })
    const page = url && { baseURL, trailingSlash, pathname: url.pathname, search: url.search }
    const siteHead = site && page && siteHeadInput(site, { ...page, error: error !== undefined })
    if (siteHead) {
      const entry = manager.push(siteHead, { layer: "base" })
      if (!error) errorHeads.set(manager, () => entry.patch(siteHeadInput(site, { ...page, error: true })!))
    }
    if (error) manager.push({ title: `${error.status} ${error.message}` }, { layer: "base" })
    manager.push(configHead, { layer: "config" })
    return manager
  }

  const apps = new WeakMap<HamurEvent, AppContext>()
  const forwarded = new WeakMap<HamurEvent, ForwardedCookies>()
  const sent = new WeakSet<HamurEvent>()
  const fallingThrough = new WeakSet<HamurEvent>()
  const shellAnswers = new WeakSet<HamurEvent>()
  const proxied = new WeakSet<HamurEvent>()
  /** `server.fallbackProxy` without its query, hash and trailing slash; the request path and query follow it. */
  const fallbackPrefix = server.fallbackProxy === undefined ? undefined : fallbackTarget(server.fallbackProxy)

  /** One per request, shared by `AppContext.fetch` and the loader's `ctx.fetch`. */
  function cookiesOf(event: HamurEvent): ForwardedCookies {
    let cookies = forwarded.get(event)
    if (!cookies) {
      cookies = createForwardedCookies(event, (url, method) => {
        if (!sent.has(event)) return true
        if (dev)
          log.hamur.warn(
            diagnostic(
              "HAMUR_W2009",
              `set-cookie from ${method} ${url} arrived after the response was sent; it was dropped`,
            ),
          )
        return false
      })
      forwarded.set(event, cookies)
    }
    return cookies
  }

  /** The reason a client abort gave an in-process call, so its rejection adds no log line. */
  const abortReasons = new WeakSet<object>()
  /** The errors a handler call was shown as: reported once, so a rethrow is not reported again. */
  const shownErrors = new WeakSet<object>()
  const notedSignals = new WeakSet<AbortSignal>()
  function noteAbort({ request: { signal } }: HamurEvent): void {
    if (notedSignals.has(signal)) return
    notedSignals.add(signal)
    const note = () => typeof signal.reason === "object" && signal.reason !== null && abortReasons.add(signal.reason)
    if (signal.aborted) note()
    else signal.addEventListener("abort", note, { once: true })
  }

  const requestFetch = (event: HamurEvent) => (
    noteAbort(event),
    createFetch({ local: () => fetch, event, baseURL, cookies: cookiesOf(event), hooks: () => hooks })
  )

  /** One app context per request; the plugins run before middleware. */
  async function setupApp(event: HamurEvent, head: Head = createRequestHead(siteOf(event))): Promise<AppContext> {
    const asyncData = createAsyncData({
      ssr: true,
      mask: maskRendered(errorsContext, event),
      redirect: (target) => answerable(target, event, new URL(event.request.url)),
      shared: (key, run) => sharedPrerenderRun(event, key, run),
    })
    const cookies = createServerCookieJar(event)
    await cookies.prepare?.()
    const app = createAppContext({
      state: createState(),
      asyncData,
      config: configsOf(event).app,
      head,
      cookies,
      fetch: requestFetch(event),
      event,
    })
    app.maskError = maskRendered(errorsContext, event)
    if (isDraftRequest(event)) startPreviewMode(app, true)
    apps.set(event, app)
    if (serverIslands.size) {
      const prerendered = isPrerender(event.request)
      beginServerIslands(app, {
        names: serverIslandNames,
        seal: async (name, text) => sealServerIslandProps(name, await buildId, text),
        ...(prerendered ? { onRender: (name: string) => addServerIslands(event.request, [name]) } : {}),
      })
    }
    await runAppPlugins(appPlugins, app)
    return app
  }
  const serverIslandNames: ReadonlySet<string> = new Set(serverIslands.keys())

  /** Two loaders that primed one key, logged in dev. */
  const reportPrime = (message: string) => {
    if (dev) log.hamur.warn(diagnostic("HAMUR_W2010", message))
  }

  /** `payloadScript`, and in dev a warning for each private runtime config value its text holds. */
  const checkPayloadSecrets = dev
    ? createPayloadSecretCheck((message) => log.hamur.warn(diagnostic("HAMUR_W2011", message)))
    : undefined
  const checkSecrets = (event: HamurEvent, url: URL, text: string) => {
    if (!checkPayloadSecrets) return
    const resolved = useRuntimeConfig(event)
    checkPayloadSecrets(url.pathname, text, resolved)
  }
  const payloadTag = (
    event: HamurEvent,
    url: URL,
    payload: unknown,
    nonce: string | undefined,
    app?: AppContext,
    script = payloadScript,
    deferred?: DeferredWrite,
  ) => {
    const tag = script(payload, nonce, app, taintCheck(event, dev), deferred, appId)
    checkSecrets(event, url, tag)
    return tag
  }

  /** A signed cookie a streamed component reads after the payload was made is not in it. */
  const lateSignedCookie = (url: URL) => (name: string) => {
    if (dev)
      log.hamur.warn(
        diagnostic(
          "HAMUR_W2012",
          `useCookie(${JSON.stringify(name)}, { signed: true }) was read after the response started streaming on ${url.pathname}; its value is not in the payload, so the client reads it as absent`,
        ),
      )
  }

  /** What a component's `setResponseStatus` or `useResponseHeader().set` after the document's headers are final does. */
  const ignoredWrite = (url: URL) => (message: string) => {
    if (dev) log.hamur.warn(diagnostic("HAMUR_W2013", `${message} on ${url.pathname}; ignored`))
  }

  function loaderContext(
    event: HamurEvent,
    url: URL,
    route: LoaderContext["route"],
    context: RouteContext,
  ): BaseLoaderContext {
    event.params = route.params
    const { headers } = event.response
    return {
      params: route.params,
      query: route.query,
      search: route.search,
      url,
      route,
      event,
      fetch: requestFetch(event),
      setHeaders(values) {
        for (const [name, value] of Object.entries(values)) headers.set(name, value)
      },
      runtimeConfig: (eventInternals(event).runtimeConfig ??
        setupContext.resolvedConfig ??
        setupContext.runtimeConfig) as unknown as BaseLoaderContext["runtimeConfig"],
      context,
      draft: isDraftRequest(event),
    }
  }

  /** A shared `load` sees the client runtime config on both sides, and the request's signal. */
  const sharedContext = (app: AppContext, event: HamurEvent) => ({
    runtimeConfig: runtimeConfigOf(app) as unknown as BaseLoaderContext["runtimeConfig"],
    signal: event.request.signal,
  })

  /** The loop guard compares the answered URL on the origin `assertSameOrigin` uses, so an absolute target on the public origin is caught too. */
  const answerable = (redirect: HamurRedirect, event: HamurEvent, url: URL) => {
    const { origin } = getRequestURL(event)
    return assertNotSelf(
      assertSameOrigin(resolveRedirect(redirect, routes, baseURL), origin),
      withOrigin(new URL(url), origin),
    )
  }

  function redirectResponse({ to, status }: { to: string; status: number }, headers: Headers): Response {
    headers.set("location", to)
    return new Response(null, { status, headers })
  }

  /** A redirect of a request step answers before any render, on the document. */
  const redirectAnswer = (redirect: HamurRedirect, event: HamurEvent, url: URL) =>
    markMiddlewareRedirect(redirectResponse(answerable(redirect, event, url), new Headers(event.response.headers)))

  /** Errors a page path answers as an API does, JSON unless the request prefers HTML. */
  const apiErrors = new WeakSet<object>()

  function render(
    event: HamurEvent,
    rule?: RouteRule,
    cached?: boolean,
    formPost?: FormPost,
    marked?: boolean,
    lostOnly?: boolean,
  ): Promise<Response> {
    return pageResponse(pageRenderContext, event, rule, cached, formPost, marked, lostOnly)
  }

  /** The decisions made so far as `app.modulePayload.authz`; none without a request context, where the render's `can` answered `false`. */
  function writeDecisions(app: AppContext, event: HamurEvent): void {
    const found = setupContext.requestContext && payloadDecisions(event)
    const written = app.modulePayload.authz as AuthzDecisions | undefined
    if (found && (!written || written.principal === found.principal)) app.modulePayload.authz = found
  }

  /** The 409 on the event's response headers; route rules do not replace its `no-store`. */
  function skewOf(event: HamurEvent, extra: Record<string, string> = {}): Response {
    noStoreAnswers.add(event)
    const headers = new Headers(event.response.headers)
    for (const [name, value] of Object.entries(extra)) headers.set(name, value)
    return skewAnswer(headers)
  }

  const reportedErrors = new WeakMap<object, unknown>()

  const staticContext: StaticContext = {
    table,
    baseURL,
    builtBaseURL,
    baseMoved,
    builtAssets,
    files,
    assetsBinding,
    forTenant,
  }

  const matchContext: MatchContext = {
    routes,
    table,
    baseURL,
    serverRouter,
    serverFunctions,
  }

  if (makeClientReports && (server.clientReports || csp?.report) && !prerenderServer) {
    const names = new Set<string>()
    const collect = (list: typeof routes) => list.forEach((route) => (names.add(route.name), collect(route.children)))
    collect(routes)
    reports = makeClientReports(server.clientReports || false, {
      baseURL,
      csp: !!csp?.report,
      cspReportOnly: dev || !!csp?.reportOnly,
      log: log.logger,
      routes: names,
      tracer: () => setupContext.tracer,
      hook: (clientReport, event) => hooks.callHook("client:report", clientReport, event),
      onHookError: (error, event) => void report(errorsContext, error, event, "hook", { handled: false }),
      event: (request, env) =>
        createEvent(request, {
          telemetry,
          runtime: env === undefined ? runtime : { ...runtime, env: env as RuntimeInfo["env"] },
          trustProxy: server.trustProxy,
          requestIP: server.requestIP,
          allowedHosts: server.allowedHosts,
          origin: setupContext.publicOrigin,
          maxBodySize: server.maxBodySize,
          runtimeConfig: setupContext.resolvedConfig,
          baseURL,
        }),
    })
  }

  const buildId = builtId === undefined ? buildIdOf(builtManifest) : Promise.resolve(builtId)
  const buildIdField = async (): Promise<{ buildId?: string }> => (dev ? {} : { buildId: await buildId })
  const deploymentField = deploymentId ? { deploymentId } : {}
  /** Under an `appId` other than `"hamur"`, the app path the server rendered, where the client starts when the page's address is outside `app.baseURL`. */
  const appPathField = (url: URL): { path?: string } =>
    scopedApp(appId) ? { path: `${stripBase(url.pathname, baseURL) ?? url.pathname}${url.search}` } : {}
  /** Under `app.routeDiscovery: "lazy"`, the route manifest records of the URL's first segment. */
  const routesField = (url: URL): { routes?: unknown[] } => {
    const table = manifest.routeManifest
    if (!table) return {}
    const path = stripBase(url.pathname, baseURL)
    const segment = path === undefined ? undefined : pathSegment(path, caseSensitive)
    return { routes: segment !== undefined && Object.hasOwn(table, segment) ? table[segment]! : [] }
  }

  /** The `isr` page and `GET` route answers that run through no page cache because only the CDN keeps them. */
  const cdnAnswers = new WeakSet<HamurEvent>()

  const responseContext: ResponseContext = {
    dev,
    server,
    securityHeaders,
    cdnCacheHeader,
    log,
    warnedNonceCache: false,
  }

  const tracingContext: TracingContext = {
    middleware,
    runtime,
    lifetime,
    get tracer() {
      return setupContext.tracer
    },
    routeOf: (request) => routeOf(matchContext, request),
  }

  const fetch = (request: Request, platform: Platform = {}): Promise<Response> =>
    dispatch(dispatchContext, request, platform)

  /** The app path, with its query, asked for (`useRoute().mask`) and the one a rewrite rendered for (`payload.rewrite`). */
  const rewrittenPaths = new WeakMap<HamurEvent, { from: string; to: string }>()
  /** A route-rule cache renders on a fork of the event, so the mask and the key's source path come from the event it was made for. */
  const rewriteOf = (event: HamurEvent) => {
    const caller = isCacheFork(event) ? callerOf(event.request) : undefined
    return rewrittenPaths.get(event) ?? (caller ? rewrittenPaths.get(caller) : undefined)
  }

  const at = (event: HamurEvent, phase: ErrorPhase) => void (eventStage(event).phase = phase)

  const documentContext: DocumentContext = {
    dev,
    scripts,
    rootId,
    root,
    teleport,
    manifest,
    importMap,
    importMapSource,
    earlyText,
    earlyTag,
    csp,
    cspHeader,
    reportingHeader,
    devScripts,
    scannedPaths: new Set(),
    answerSources: new WeakMap(),
    hooks,
    log,
    siteOf,
    report: (...args) => report(errorsContext, ...args),
  }

  const cacheContext: CacheContext = {
    table,
    buildId,
    baseMoved,
    runtime,
    cdnTagHeader,
    isrSeeds,
    pageCaches: new Map(),
    routeCaches: new WeakMap(),
    cdnAnswers,
    forTenant,
    rewriteOf,
    render,
  }

  const serverFunctionContext: ServerFunctionContext = {
    serverFunctions,
    hooks,
    dev,
    buildId,
    get serverTiming() {
      return setupContext.serverTiming
    },
    shownErrors,
    reportedErrors,
    checkedRoutes: new WeakSet(),
    routeHandlers: new WeakMap(),
    functionCaches: new WeakMap(),
    liveOwners: new WeakMap(),
    leftOut: (raw, event) => leftOut(errorsContext, raw, event),
    report: (...args) => report(errorsContext, ...args),
    normalizeError: (raw) => normalizeError(errorsContext, raw),
    timed,
    sampledTrace,
    at,
    answerable,
    redirectResponse,
    skewOf,
  }

  const loadersContext: LoadersContext = {
    dev,
    routes,
    layoutRoutes,
    get requestContext() {
      return setupContext.requestContext
    },
    get serverTiming() {
      return setupContext.serverTiming
    },
    log,
    serverFunctionContext,
    keptLoaderRoutes: new WeakMap(),
    warnedStatic: new Set(),
    staticWindows: new WeakMap(),
    requestFetch,
  }

  const standaloneContext: StandaloneContext = {
    scripts,
    dev,
    appId,
    env,
    manifest,
    redirectPage,
    importMap,
    subresources,
    deploymentField,
    baseField,
    hooks,
    pageAsks,
    apps,
    sent,
    adapter,
    renderBase,
    href,
    configsOf,
    buildIdField,
    routesField,
    appPathField,
    originField,
    siteOf,
    createRequestHead,
    setupApp,
    report: (...args) => report(errorsContext, ...args),
    documentMode: (event, cached) => documentMode(documentContext, event, cached),
    documentPolicy: (...args) => documentPolicy(documentContext, ...args),
    documentTags: (event, head, nonce, bare) => documentTags(documentContext, event, head, nonce, bare),
    withGraph,
    minifyBody,
    payloadTag,
    lateSignedCookie,
    ignoredWrite,
    writeDecisions,
    respond: (...args) => respond(documentContext, ...args),
  }

  const shellContext: ShellContext = {
    shells,
    baseURL,
    baseMoved,
    streamTimeout,
    dev,
    buildId,
    serverIslands,
    shellAnswers,
    sent,
    ignoredWrite,
    maskRendered: (event) => maskRendered(errorsContext, event),
    resolveScripts: (event, app, nonce, deferred, pending) =>
      resolveScripts(pageRenderContext, event, app, nonce, deferred, pending),
    loaderChain: (chain, layout) => loaderChain(loadersContext, chain, layout),
    loadersOf: (...args) => loadersOf(loadersContext, ...args),
    sharedContext,
    renderIsolated: (event, id, module, props) => renderIsolated(standaloneContext, event, id, module, props),
  }

  const pageRenderContext: PageRenderContext = {
    dev,
    scripts,
    ssr,
    stream,
    resumes,
    renderPreload,
    streamTimeout,
    appId,
    rootId,
    root,
    teleport,
    crossOrigin,
    adapter,
    adapterName,
    layouts,
    appRoot,
    rootNotFound,
    keepalive,
    islandDirectives,
    islandPayload,
    spaLoader,
    env,
    runtime,
    files,
    server,
    cdnCacheHeader,
    hooks,
    manifest,
    baseURL,
    renderBase,
    href,
    importMap,
    subresources,
    fixedSource,
    notFoundTable,
    documentTemplates,
    log,
    get metrics() {
      return setupContext.metrics
    },
    get serverTiming() {
      return setupContext.serverTiming
    },
    pageAsks,
    sent,
    shellContext,
    assetTagCache: new WeakMap(),
    warnedSlots: new Set(),
    warnedSsr: new Set(),
    triggerText,
    speculation,
    speculationHashes: {},
    prefetchURLs,
    deploymentField,
    baseField,
    buildIdField,
    routesField,
    appPathField,
    originField,
    checkPayloadSecrets,
    withGraph,
    minifyBody,
    matchRoute: (url) => matchRoute(matchContext, url),
    findRoute: (url) => findRoute(matchContext, url),
    configsOf,
    siteOf,
    createRequestHead,
    showsError: (head: Head) => errorHeads.get(head)?.(),
    setupApp,
    rewriteOf,
    at,
    sampledTrace,
    answerable,
    redirectResponse,
    loaderContext,
    loaderChain: (chain, layout) => loaderChain(loadersContext, chain, layout),
    loadersOf: (...args) => loadersOf(loadersContext, ...args),
    sharedContext,
    loadFileOf,
    reportPrime,
    maskRendered: (event) => maskRendered(errorsContext, event),
    maskedValue: (raw) => maskedValue(errorsContext, raw),
    normalizeError: (raw) => normalizeError(errorsContext, raw),
    callErrorHook: (error, event) => callErrorHook(errorsContext, error, event),
    report: (...args) => report(errorsContext, ...args),
    checkSecrets,
    ignoredWrite,
    lateSignedCookie,
    writeDecisions,
    ruleHeaders,
    documentMode: (event, cached) => documentMode(documentContext, event, cached),
    documentPolicy: (...args) => documentPolicy(documentContext, ...args),
    documentTags: (...args) => documentTags(documentContext, ...args),
    payloadTag,
    respond: (...args) => respond(documentContext, ...args),
    noPage,
    tracedMiddleware: (trace) => tracedMiddleware(tracingContext, trace),
    tracedLoaders,
    notFailedByRedirect,
  }

  const serverComponentContext: ServerComponentContext = {
    serverComponents,
    serverIslands,
    dev,
    buildId,
    componentCaches: new Map(),
    islandCaches: new Map(),
    skewOf,
    withHeaders,
    renderIsolated: (event, id, module, props) => renderIsolated(standaloneContext, event, id, module, props),
  }

  const cdnContext: CdnContext = {
    runtime,
    cdnCacheHeader,
    cdnTagHeader,
    cdnAnswers,
    pageAsks,
    cutTagRoutes: new Set(),
    log,
    withHeaders,
    routeOf: (request) => routeOf(matchContext, request),
  }

  const errorPageContext: ErrorPageContext = {
    table,
    baseURL,
    dev,
    hooks,
    errorPage,
    loadErrorPage,
    csp,
    cspHeader,
    reportingHeader,
    unmatched,
    pageAsks,
    report: (...args) => report(errorsContext, ...args),
    normalizeError: (raw) => normalizeError(errorsContext, raw),
    standaloneResponse: (url, event, page) => standaloneResponse(standaloneContext, url, event, page),
  }

  const formContext: FormContext = {
    dev,
    routes,
    baseURL,
    serverFunctions,
    get metrics() {
      return setupContext.metrics
    },
    serverFunctionContext,
    documentContext,
    apiErrors,
    matchRoute: (url) => matchRoute(matchContext, url),
    at,
    redirectResponse,
    rendered: (event, page) => rendered(errorsContext, event, page),
    render,
  }

  const errorsContext: ErrorsContext = {
    dev,
    baseURL,
    hooks,
    log,
    errorStack,
    errorLinks,
    renderLinks,
    abortReasons,
    shownErrors,
    reportedErrors,
    apiErrors,
    errorChained,
    maskLogged: new WeakSet(),
    documentContext,
    errorPageContext,
    serverFunctionContext,
    functionIdOf: (pathname) => functionIdOf(matchContext, pathname),
    answersPage: (request, url) => answersPage(matchContext, request, url),
    routeOf: (request) => routeOf(matchContext, request),
  }

  const socketsContext: SocketsContext = {
    baseURL,
    runtime,
    telemetry,
    server,
    get publicOrigin() {
      return setupContext.publicOrigin
    },
    get resolvedConfig() {
      return setupContext.resolvedConfig
    },
    synced,
    serverRoutes,
    serverFunctionContext,
    syncedHooks,
    setup: (env) => setup(setupContext, env),
    ready: () => ready(setupContext),
  }

  const dispatchContext: DispatchContext = {
    dev,
    baseURL,
    routes,
    table,
    runtime,
    lifetime,
    server,
    hooks,
    manifest,
    globalCss,
    htmlLimitedBots,
    mcpMetadata,
    cdnCacheHeader,
    cdnTagHeader,
    devFetchLog,
    rootNotFound,
    redirectPage,
    redirects,
    caseSensitive,
    trailingSlash,
    serverMiddleware,
    webManifest,
    siteDefaults,
    openapi,
    setupContext,
    log,
    telemetry,
    healthPath: server.health ? baseURL.replace(/\/+$/, "") + server.health.path : undefined,
    originCheck,
    rules,
    buildId,
    fileCsp,
    cspHeader,
    reportingHeader,
    devTasks,
    taskEndpoint,
    cronEndpoint,
    revalidate,
    fallbackPrefix,
    maintenance,
    steps,
    serverRoutes,
    graphql,
    synced,
    appFetch,
    askedPages,
    pageAsks,
    sent,
    fallingThrough,
    noStoreAnswers,
    fileAnswers,
    shellAnswers,
    assetAnswers,
    cdnAnswers,
    proxied,
    apiErrors,
    shownErrors,
    targetRules: new WeakMap(),
    rewrittenPaths,
    staticContext,
    accessContext,
    matchContext,
    cacheContext,
    cdnContext,
    responseContext,
    tracingContext,
    documentContext,
    loadersContext,
    errorPageContext,
    standaloneContext,
    serverFunctionContext,
    serverComponentContext,
    formContext,
    errorsContext,
    runsStage,
    siteOf,
    syncedHooks,
    render,
    at,
    redirectAnswer,
    noPage,
  }

  /** The drain runs the `close` hook, then flushes every log sink. */
  async function close(): Promise<void> {
    try {
      try {
        await closeAfterTasks()
        await closeTasks()
        await hooks.callHook("close")
      } finally {
        await disposeStorage()
      }
    } finally {
      await Promise.all([
        setupContext.tracer?.processor.close().then(() => log.logger.flush()),
        setupContext.metrics?.close().then(() => log.logger.flush()),
        log.logger.flush(),
      ])
    }
  }

  /** The page and server-route entries the route rules cached for `url`; true when one is in a `memory` mount, and `remote` clears only those. */
  async function invalidateRoutes(url: URL, remote: boolean): Promise<boolean> {
    const path = stripBase(url.pathname, baseURL)
    if (path === undefined) return false
    const request = new Request(url)
    const caches = new Set<CachedHandler>()
    let match
    try {
      match = serverRouter.match(url.pathname, "GET")
    } catch (error) {
      if (!(error instanceof MalformedPathError)) throw error
    }
    for (const rule of rules.variants(path)) {
      const page = pageCache(cacheContext, rule, request)
      if (!page) continue
      caches.add(page)
      if (!match) continue
      const cached = routeCache(
        cacheContext,
        match.route,
        routeHandler(serverFunctionContext, match.route),
        rule,
        request,
      )
      if ("invalidate" in cached) caches.add(cached as CachedHandler)
    }
    return (await Promise.all([...caches].map((cache) => invalidateCachedHandler(cache, url.href, remote)))).some(
      Boolean,
    )
  }

  setAppFetch(fetch, baseURL, hooks)
  setFetchCache(cacheFetch)
  setFetchLog(devFetchLog)
  if (dev && typeof devSlowWarning === "number")
    setDevWarnings({
      slow: createSlowWatch(devSlowWarning, (message) => log.hamur.warn(diagnostic("HAMUR_W1239", message))),
    })
  else setDevWarnings(undefined)
  setAppRouteRules(rules)
  setFileAccess(createFileAccess(routeRules))
  setServerLogger(log.logger)
  setCacheConfig(server.cache)
  setRouteCacheInvalidator(invalidateRoutes)
  setPageRouteResolver((pattern) => pageRouteOf(matchContext, pattern))
  setTasks(tasks, {
    baseURL,
    runtime: runtime.name,
    queue: taskQueue,
    prerender: prerenderServer,
    ready: () => ready(setupContext),
    inPlugin: () => inPlugin(setupContext),
    hooks,
  })
  const readyWith = (env?: unknown): Promise<void> => {
    if (env !== undefined) setup(setupContext, env)
    return ready(setupContext)
  }

  return {
    fetch,
    hooks,
    ready: readyWith,
    close,
    flush: () => log.logger.flush(),
    socketRoute: socketRoute.bind(undefined, socketsContext),
    socketOptions: () => socketOptions(socketsContext),
    renderPage: (request: Request, options?: RenderPageOptions) => renderPage(dispatchContext, request, options),
  }
}
