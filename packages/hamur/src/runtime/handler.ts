import type { AdapterServerEntry, Payload, RenderResult, RenderTree, ResolvedRoute } from "../adapter/types.ts"
import { markKeepAlive, type KeepAliveOption } from "../app/keepalive-key.ts"
import { takeCaughtRenderError, takeClientFallbacks, takeLateRenderErrors } from "../adapter/boundary.ts"
import type { Manifest } from "../build/context.ts"
import type { HeadInput, RouteRule, SpeculationRules } from "../config/types.ts"
import { emptyClientPaths, type ClientPaths } from "../app/client-paths.ts"
import { createHooks, hasHook, hookEach, hookResults, type Hooks } from "../hooks/index.ts"
import {
  boundaryCatch,
  boundaryTree,
  createNotFoundTable,
  createRouteTable,
  setRouteMatching,
  errorRoute,
  errorTree,
  failureId,
  layoutName,
  loadBoundaries,
  loadNotFound,
  loadTemplates,
  matchedRouteName,
  metaHeads,
  appRootOf,
  loadAppRoot,
  loadLayout,
  loadModules,
  loadPending,
  dataOnlyTree,
  pageNameOf,
  notFoundTree,
  renderTree,
  ROOT_NOT_FOUND_ID,
  toResolvedRoute,
  resolveSearch,
  refuseUnlisted,
  emptySlots,
  loadSlots,
  slotInput,
  slotLoads,
  slotEntryNames,
  withOutlets,
  type AppRootLoader,
  type LayoutMap,
  type LayoutModule,
  type LazyRoute,
  type NotFoundMatch,
  type FixedSource,
  type RouteTable,
  type TableMatch,
} from "../app/routes.ts"
import { createAppContext, normalizeRuntimeApp, runtimeConfigOf, type AppConfigs, type AppContext } from "../app/app.ts"
import { createServerCookieJar } from "./cookie.ts"
import {
  answerError,
  answeredError,
  createError,
  foreignStatus,
  isHamurError,
  isLocalFetchError,
  markForeign,
  type ErrorPageProps,
  type HamurError,
} from "../app/error.ts"
import {
  createHead,
  fixedHead,
  inlineScriptsOf,
  inlineStylesOf,
  scriptDigestsOf,
  withoutPrehydrate,
  type Head,
  type HeadRender,
} from "../app/head.ts"
import { placePrehydrate, placePrehydrateHtml } from "./prehydrate.ts"
import type { AppHooks } from "../app/hooks.ts"
import {
  primedEntries,
  runLoaders,
  type BaseLoaderContext,
  type DetachedLoad,
  type LoaderContext,
  type LoaderModule,
  type LoaderRoute,
  type RunLoadersOptions,
} from "../app/loader.ts"
import { fetchDependency } from "../app/fetch-dependency.ts"
import type { UrlReads } from "../app/url-reads.ts"
export { fetchDependency }
import {
  assertNotSelf,
  assertSameOrigin,
  isRedirect,
  isRewrite,
  MAX_REWRITES,
  redirectFlags,
  resolveRedirect,
  rewriteAppPath,
  rewriteLoopError,
  type HamurRedirect,
  type HamurRewrite,
} from "../app/redirect.ts"
import { createHref } from "../app/location.ts"
import { abortedError, runMiddleware, type MiddlewareRecord } from "../app/middleware.ts"
import { createRouteContextValues, type RouteContext } from "../app/route-context.ts"
import { runAppPlugins, type AppPluginRecord } from "../app/plugin.ts"
import { setDevWarnings } from "../app/dev-warn.ts"
import { missingOutlets } from "../adapter/outlet.ts"
import { createSlowWatch, outletMessage } from "../shared/dev-warnings.ts"
import { sealResponse, unsealResponse } from "../app/response.ts"
import { createAsyncData } from "../app/async-data.ts"
import { createState } from "../app/state.ts"
import { startPreviewMode } from "../app/preview.ts"
import { onceKeys } from "../app/once.ts"
import { MalformedPathError } from "../router/index.ts"
import {
  currentRequestContext,
  noteNoContext,
  requestStore,
  sharedRequestContext,
  withEvent,
  type NoContextReason,
  type RequestStore,
} from "../server/context.ts"
import { once } from "../server/in-flight.ts"
import { taintCheck } from "../server/taint.ts"
import { healthResponse, isDraining } from "../server/health.ts"
import {
  createEvent,
  eventInternals,
  eventStage,
  reportError,
  runtimeInfo,
  setServerLogger,
  type HamurEvent,
  type RuntimeInfo,
  type CreateEventOptions,
  type EventTelemetry,
  type RequestIPOptions,
} from "../server/event.ts"
import {
  freezeRuntimeConfig,
  setServerRuntimeConfig,
  tenantRequestHost,
  useRuntimeConfig,
  type ServerRuntimeConfig,
} from "../server/config.ts"
import { configureAppKey, DEV_KEY_ENV } from "../server/crypto/app-key.ts"
import { createPayloadSecretCheck } from "../shared/payload-secrets.ts"
import { chunkPrefix, DEFAULT_APP_ID, graphSpecifier, scopedApp } from "../shared/app-id.ts"
import { resolveRuntimeConfig, stringEnv } from "./config.ts"
import { rereadEnv } from "./env.ts"
import { siteHeadInput } from "../app/head-defaults.ts"
import { MANIFEST_FILE, MANIFEST_TYPE, manifestBody, type WebAppManifest } from "../shared/manifest.ts"
import {
  bindSite,
  payloadSite,
  resolveSite,
  siteBase,
  siteOfConfig,
  tenantSites,
  type SiteBase,
  type SiteConfig,
} from "../shared/site.ts"
import type { ErrorContext, ErrorPhase, ErrorReporter } from "../server/error-context.ts"
import { createSinkSwitch } from "../log/sink.ts"
import {
  createConsoleSink,
  createLogger,
  createRedactor,
  formatRecord,
  readLogEnv,
  useColor,
  type LogFormat,
  type LogLevel,
  type LogSink,
  type LogSinkFactory,
} from "../log/index.ts"
import { DEFAULT_REQUEST_ID_HEADER, callerOf, getRequestId, peekRequestId } from "../server/telemetry/request-id.ts"
import {
  createRequestLog,
  resolveRequestLog,
  type RequestLog,
  type RequestLogSetting,
} from "../server/telemetry/request-log.ts"
import { createOtlpExporter, OTLP_ENV } from "../server/telemetry/otlp.ts"
import { createBatchProcessor, FLUSH_INTERVAL } from "../server/telemetry/processor.ts"
import {
  enableTracing,
  eventTrace,
  inSpan,
  isStreamBody,
  markStreamBody,
  startTrace,
  tracingOptions,
  type AsyncContext,
  createResource,
  type RecordingSpan,
  type ResourceInfo,
  type SpanExporter,
  type TraceState,
  type Tracer,
  type TracingSetting,
} from "../server/telemetry/trace.ts"
import { formatTraceparent } from "../server/telemetry/traceparent.ts"
import {
  addServerTiming,
  resolveServerTiming,
  serverTimingValue,
  startServerTiming,
} from "../server/telemetry/server-timing.ts"
import type { createClientReports, ClientReports, ClientReportsSetting } from "../server/telemetry/client-reports.ts"
import type { createOtlpLogSink, OtlpLogsOptions } from "../server/telemetry/otlp-logs.ts"
import type { createServerMetrics, MetricExporter, MetricsSetting, ServerMetrics } from "../server/telemetry/metrics.ts"
import { declaresMore, isIncompleteBody, requestBody, tooLarge } from "../server/body.ts"
import { cacheHooks, cacheVariantOf, keyAllow, variantKey } from "../server/cache-key.ts"
import {
  answerLife,
  answerRescued,
  answerSendControl,
  answeredByCache,
  answerWasChecked,
  calledNoStore,
  markNoStore,
  answeredNotModified,
  bodyETag,
  markCacheBypass,
  notModifiedResponse,
  statusHeaderName,
  withBypassStatus,
  withCacheStatus,
  validatorsMatch,
  withValidators,
  answerTags,
  appPath,
  cacheFork,
  cachedHandler,
  cacheSettings,
  createCache,
  invalidateCachedHandler,
  isCacheFork,
  setCacheConfig,
  setPageRouteResolver,
  setAnswerTags,
  setRouteCacheInvalidator,
  sha256,
  type CacheConfig,
  type CacheFill,
  type CacheStatus,
  type CacheLife,
  type CacheSeed,
} from "../server/cache.ts"
import { cdnTagValue, implicitTags } from "../server/cache-tag.ts"
import { answerCors, corsHeaders, corsPlan, isCorsPreflight } from "../server/cors.ts"
import { requireBasicAuth } from "../server/crypto/basic-auth.ts"
import { createNonce, requestNonce } from "../server/csp.ts"
import { cspHash, type CrossOrigin } from "../shared/csp.ts"
import type { PubsubConfig, ResolvedCsp } from "../config/types.ts"
import {
  cspHeaderName,
  cspMetaTag,
  cspPolicy,
  hasUnrecordedScript,
  headerOnlyPolicy,
  reportingEndpoints,
  withCspMeta,
} from "./csp.ts"
import { originCheck as checkOrigin, SAFE_METHODS } from "../server/origin.ts"
import { appendLinks, preloadLinks, sendEarlyHints } from "../server/early-hints.ts"
import { setAppRouteRules } from "../server/route-rules.ts"
import { createFileAccess, setFileAccess } from "../server/file-access.ts"
import { createFetch, markNetworkAnswer, setAppFetch, setFetchCache } from "../server/fetch.ts"
import { hasFetchRecord, noteCacheState, setFetchLog, type FetchLogOptions } from "../server/fetch-log.ts"
import { FetchError } from "../shared/fetch.ts"
import { cacheFetch } from "../server/fetch-cache.ts"
import "../server/app-side.ts"
import { createForwardedCookies, flushSignedCookies, type ForwardedCookies } from "../server/cookie.ts"
import { isDraftRequest, readDraftMode } from "../server/draft.ts"
import { FILE_ONLY } from "../shared/file-only.ts"
import { useRuntimeEnv } from "../server/runtime-env.ts"
import { isHtmlString } from "../server/html.ts"
import {
  acceptsHtml,
  drainIfReady,
  eventHandler,
  errorJson,
  isBufferedBody,
  isReadyBody,
  isSerializedJson,
  markBufferedBody,
  markReadyBody,
  markSerializedJson,
  prefersHtml,
  runHandler,
  toResponse,
  wireStatusText,
  type EventHandler,
} from "../server/handler.ts"
import type { HamurServer, ServerHooks } from "../server/plugin.ts"
import { disposeStorage } from "../server/storage/index.ts"
import { maintenanceAnswer, setMaintenanceStorage } from "../server/maintenance.ts"
import { closeTasks, setTasks, type TaskEntry, type TaskQueueOptions } from "../server/task.ts"
import { closeAfterTasks, endRequest, holdAfterWork, watchedBody } from "../server/after.ts"
import { createCronEndpoint, type CronEndpointOptions } from "../server/cron-endpoint.ts"
import { createTaskEndpoint, type TaskEndpointOptions } from "../server/task-endpoint.ts"
import { createRevalidateEndpoint, revalidateToken, type RevalidateOptions } from "../server/revalidate-endpoint.ts"
import { restrictByRule } from "../server/ip-restriction.ts"
import { limitByRule } from "../server/rate-limit.ts"
import {
  armDeadline,
  clearDeadline,
  deadlineBody,
  handlerSignal,
  isDeadlineError,
  withinDeadline,
} from "../server/deadline.ts"
import { getRequestIP, getRequestURL } from "../server/utils.ts"
import { staticReadMessage, watchRequest } from "../server/static-guard.ts"
import {
  queryProps,
  recordingHead,
  serverComponentBody,
  serverComponentInput,
  serverComponentNameOf,
  type ServerComponentModule,
  type ServerComponentTable,
} from "./server-components.ts"
import {
  sealedPropsOpen,
  sealedServerIslandProps,
  sealServerIslandProps,
  serverIslandCacheText,
  serverIslandInput,
  serverIslandNameOf,
  type ServerIslandTable,
} from "./server-islands.ts"
import { fromOtherBuild, skewAnswer } from "./skew.ts"
import { beginServerIslands, renderedServerIslands, serverIslandHoles } from "../app/server-island.ts"
import { CDN_CACHE_HEADERS, shellKey, type Shell, type ShellHole, type ShellTable } from "../shared/shells.ts"
import { holdDeferred, limitSettled, serverIslandHole } from "./shells.ts"
import { beginIslandPage, renderedIslands } from "../app/island.ts"
import { repeatedPartialNames, repeatedPartialWarning } from "../app/partial.ts"
import {
  checkHandlerRoute,
  createServerRouter,
  loadHandler,
  sameShape,
  type LazyServerMiddleware,
  type LazyServerRoute,
} from "../server/routes.ts"
import type { McpMetadata } from "../server/mcp/metadata.ts"
import { adoptSessionHeaderUse, flushSessions, sessionHeaderUse, withSessionHeaders } from "../server/session.ts"
import {
  appRules,
  cachesAnswers,
  createAccessRules,
  createRouteRules,
  isrSeconds,
  matchAppRule,
  rewriteQuery,
  ruleCache,
  ruleRedirect,
  ruleRewrite,
  ruleTarget,
  type RouteRuleMatch,
  type RouteRuleTable,
} from "../shared/route-rules.ts"
import { keepsImports, memoImport } from "../shared/memo-import.ts"
import type { FixedParamsTable } from "../shared/fixed-params.ts"
import { redirectKey, type ListedRedirect } from "../shared/redirects.ts"
import { ruleRequest } from "./rule-request.ts"
import { isWarmup } from "../shared/warmup.ts"
import {
  PRERENDER_INPUTS_HEADER,
  addError,
  addServerIslands,
  addStaticRead,
  cacheTagsOf,
  carryMarks,
  entriesAsk,
  shellBuildOf,
  hasNonce,
  isFullPayload,
  isFullRender,
  isMarkedNotFound,
  isMiddlewareRedirect,
  isPrerender,
  isPrerenderServer,
  markedErrorPage,
  markedRedirectPage,
  markMiddlewareRedirect,
  markNonce,
  sharedPrerenderRun,
  type EntriesAsk,
  type RedirectPageProps,
} from "../shared/prerender.ts"
import { payloadTypesOf } from "../app/payload.ts"
import { dumpHydration } from "../app/hydration.ts"
import { formatPath, stringify, type DeferredWrite, type PayloadTypes } from "../shared/serialize.ts"
import { deferredEntries, settledOf } from "../shared/deferred.ts"
import { deferValues, settleWithin, type DeferredValues, type SettlingValues } from "./deferred.ts"
import { resolveStaticPath, servePublic, staticCandidates, type StaticOptions } from "../shared/static.ts"
import { rerouteInput } from "../shared/reroute.ts"
import { redirectTarget, rewriteTarget, setLinkProtocols, slashForm, stripBase } from "../shared/url.ts"
import { SECURITY_HEADERS } from "../config/defaults.ts"
import { errorDocument } from "./error-page.ts"
import { primedReads } from "./refresh.ts"
import { clearMemo, requestMemo } from "../server/memo.ts"
import { routeInput, routeJson, type InputSource } from "./function-route.ts"
import {
  errorChain,
  renderChain,
  requestSteps,
  runErrorChain,
  runRenderChain,
  runRequestList,
  type ServerRootEntry,
} from "./server-root.ts"
import { defaultPipeline, notFound, pages, pipeline } from "../pipeline/index.ts"
import { bindSteps, composedStages, type PipelineFetch, type StageName } from "../pipeline/stages.ts"
import { restoreFormValues } from "./form-restore.ts"
import { isActionFailure } from "../app/action.ts"
import { FORM_KEY, withoutFormKey } from "../app/form.ts"
import { pathSegment } from "../app/route-manifest.ts"
import { buildIdOf } from "./build-id.ts"
import { chunkClosure } from "./chunk-closure.ts"
import { BUILD_HEADER } from "../app/app-update.ts"
import { exposedDecisions, payloadDecisions, withPrincipal } from "../server/authz/expose.ts"
import type { AuthzDecisions } from "../shared/authz.ts"
import {
  pinManifest,
  relocateManifest,
  startBaseURL,
  startOrigin,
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
import {
  FORM_TYPES,
  abortCalls,
  assertBodyType,
  fileAnswer,
  functionInternals,
  getCallContext,
  isServerFunction,
  jsonRpcMethodName,
  isStreamResult,
  readClientContext,
  readFormInput,
  readFunctionInput,
  runBatchFunction,
  runServerFunction,
  runsPerCaller,
  setFunctionFailure,
  streamAnswer,
  wrapsStream,
  type HandlerCache,
  type ServerFunctionEntry,
} from "./function.ts"
import {
  MAX_SYNCED_KEYS,
  MAX_SYNCED_SUBSCRIPTIONS,
  memoryStorage,
  SYNCED_PATH,
  syncedSocket,
  syncedStore,
  type SyncedStore,
} from "../server/synced-state.ts"
import {
  socketBinding,
  upgradeSocket,
  type SocketBinding,
  type WebSocketHooks,
  type WebSocketOptions,
} from "../server/websocket.ts"
import { BATCH_HEADER, CONTEXT_HEADER, MAX_BATCH, type Handler } from "../app/server-function.ts"
import { chainSsr, type SsrMode } from "./ssr-mode.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostic-link.ts"
import {
  assetTags,
  documentClose,
  documentEnd,
  lateModules,
  moduleEntries,
  modulesScript,
  documentStart,
  type RootElement,
  type TeleportElement,
  DEFAULT_ROOT,
  DEFAULT_TELEPORT,
  embeddedPayload,
  entryScript,
  envScript,
  startTriggerScript,
  startTriggerText,
  earlyImportText,
  importMapTag,
  importMapText,
  nonceMeta,
  payloadScript,
  replaceDeferred,
  resolveScript,
  speculationRulesTag,
  speculationRulesText,
  stylePreloads,
  swapScript,
  withImportMap,
  type RenderHtmlParts,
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

/** The stages `renderPage` runs, the `pages()` stage alone, ending in `notFound()`. */
const PAGES_ALONE = pipeline(pages(), notFound())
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
  /** The minified `earlyImport` of a resumed build: every document that runs scripts defines the chunk importer with it, after the import map, so a chunk that runs before the entry imports another. */
  earlyImport?: string
  /** The app's `package.json` name and version and Hamur's version, from the build. */
  resourceInfo?: ResourceInfo
  /** `hamur dev` only: exporters added to the tracer when tracing is on. */
  spanExporters?: SpanExporter[]
  trailingSlash?: "ignore" | "redirect" | "always" | "strict"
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

export type WriteLine = (level: LogLevel, line: string) => void

type Env = Record<string, string | undefined>

/** Thrown for a request asked to fall through, and caught in `serve`. */
const FALL_THROUGH = Object.freeze({})
/** What a pipeline without `routeRules()` skips; cache, `swr`, `isr`, `ssr` and the other rules are still read by the stages that use them. */
const ROUTE_RULES_IGNORED =
  "redirects, rewrites, proxies, CORS, rate limits, body limits, timeouts and headers from route rules are ignored"
/** Presets whose CDN keeps an `isr` answer, so the function keeps no page cache of its own for it. */
const CDN_ISR = new Set(["vercel", "netlify"])
const LOG_ENV = [
  "HAMUR_LOG_LEVEL",
  "HAMUR_LOG_FORMAT",
  "HAMUR_REQUEST_LOG",
  "HAMUR_TRACING",
  "HAMUR_SERVER_TIMING",
  "HAMUR_METRICS_TOKEN",
  ...OTLP_ENV,
]

function logEnvOf(source: unknown): Env {
  const env: Env = {}
  if (typeof source !== "object" || source === null) return env
  for (const name of LOG_ENV) {
    const value = (source as Record<string, unknown>)[name]
    if (typeof value === "string") env[name] = value
  }
  return env
}

type RuntimeProcess = { env?: Env; stdout?: { isTTY?: boolean }; stderr?: { isTTY?: boolean } }

/** The server logger and its default sink, configured from the env once (at start, or at the first request on cloudflare). */
function createServerLog(
  server: NonNullable<AppHandlerOptions["server"]>,
  options: {
    dev: boolean
    runtime: string
    lifetime: "process" | "request"
    baseURL: string
    writeLine?: WriteLine
    logSink?: { factory: LogSinkFactory; src: string }
  },
) {
  const proc = (globalThis as unknown as { process?: RuntimeProcess }).process
  let format: LogFormat | false = false
  let color = { out: false, err: false }
  const consoleSinks: Partial<Record<LogFormat, LogSink>> = {}
  const toStderr = (level: LogLevel) => level === "warn" || level === "error" || level === "fatal"
  const sink: LogSink = {
    write(record) {
      if (format === false) return
      if (options.writeLine)
        return options.writeLine(
          record.level,
          formatRecord(record, format, toStderr(record.level) ? color.err : color.out),
        )
      ;(consoleSinks[format] ??= createConsoleSink(format, color, options.runtime === "cloudflare")).write(record)
    },
  }
  const route = createSinkSwitch(() => sink)
  let customMade = false
  const logger = createLogger({ level: server.logLevel ?? "info", sink: route.sink, redact: server.logRedact })
  const own = createLogger({ level: server.logLevel ?? "info", sink: route.sink, bindings: { name: "hamur" } })
  const redactor = createRedactor(server.logRedact)
  const log = {
    logger,
    hamur: logger.child({ name: "hamur" }),
    /** Writes to the default sink only, for the failures of a log sink that must not be queued again. */
    own,
    requestLog: undefined as RequestLog | undefined,
    /** The names of `LOG_ENV` as `configure` read them. */
    env: {} as Env,
    /** Set by a record on a preset that flushes after each request. */
    dirty: false,
    /** Cloudflare's vars arrive with the first request's `env`. */
    pending: options.runtime === "cloudflare",
    configure(source: unknown) {
      log.pending = false
      const env = logEnvOf(source)
      log.env = env
      const read = readLogEnv(env)
      logger.setLevel(read.level ?? server.logLevel ?? "info")
      own.setLevel(logger.level)
      format = read.format !== undefined ? read.format : (server.logFormat ?? (options.dev ? "pretty" : "json"))
      const processEnv = proc?.env ?? {}
      color = { out: useColor(proc?.stdout?.isTTY, processEnv), err: useColor(proc?.stderr?.isTTY, processEnv) }
      if (options.logSink && !customMade) {
        customMade = true
        const { factory, src } = options.logSink
        if (typeof factory !== "function")
          throw new DiagnosticError("HAMUR_E1297", `${src} must default-export defineLogSink(…)`)
        route.set(factory({ level: logger.level, format, defaultSink: format === false ? undefined : sink }))
      }
      const requestLog = resolveRequestLog(server.requestLog ?? options.dev, env.HAMUR_REQUEST_LOG)
      log.requestLog = requestLog ? createRequestLog(requestLog, redactor, options.baseURL) : undefined
      for (const warning of read.warnings) log.hamur.warn(warning)
    },
  }
  if (options.lifetime === "request") logger.addSink({ write: () => void (log.dirty = true) })
  if (!log.pending) log.configure(proc?.env)
  return log
}

export interface GraphQLEndpoint {
  path: string
  serve(event: HamurEvent): Promise<Response>
}

/** The largest body `server.etag` hashes. */
const MAX_ETAG_BODY = 1024 * 1024

const HTML_HEADERS = { "content-type": "text/html; charset=utf-8" }
const JSON_TYPE = "application/json; charset=utf-8"
const FUNCTION_PREFIX = "/_hamur/fn/"
const DEFAULT_PRERENDER_CACHE: HandlerCache = { maxAge: 31536000 }
/** The handler results that answer as `x-hamur-fn: value`. */
const isValueResult = (value: unknown) =>
  !isRedirect(value) &&
  !isActionFailure(value) &&
  !(value instanceof Response) &&
  !isStreamResult(value) &&
  !(value instanceof Blob)
const EMPTY_MANIFEST: Manifest = { entry: "", css: [], routes: {} }
const PAYLOAD_FILE = /\/_payload\.json(?:\.(?:br|zst|gz))?$/

type CachedHandler = ReturnType<typeof cachedHandler>

const encoder = new TextEncoder()

/**
 * `start`, the body, `end()`, then each text `rest` gives until it gives `undefined` (the resolve scripts and the
 * document's close). `handle.cancel` stops the source and calls `done` even while the stream is locked.
 */
function relay(
  source: ReadableStream<Uint8Array>,
  start: string,
  end: () => string,
  done?: () => void,
  rest?: () => Promise<string | undefined>,
  handle?: { cancel?: (reason: unknown) => void },
): ReadableStream<Uint8Array> {
  const reader = source.getReader()
  let started = false
  let reading = true
  let cancelled = false
  if (handle) {
    handle.cancel = (reason) => {
      if (cancelled) return
      cancelled = true
      done?.()
      void reader.cancel(reason).catch(() => {})
    }
  }
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!started) {
        started = true
        if (start) return controller.enqueue(encoder.encode(start))
      }
      if (reading) {
        let chunk
        try {
          chunk = await reader.read()
        } catch (error) {
          done?.()
          throw error
        }
        if (cancelled) return
        if (!chunk.done) return controller.enqueue(chunk.value)
        reading = false
        const tail = end()
        if (tail) controller.enqueue(encoder.encode(tail))
        if (tail && rest) return
      }
      let text: string | undefined
      try {
        text = await rest?.()
      } catch (error) {
        done?.()
        throw error
      }
      if (cancelled) return
      if (text !== undefined) return controller.enqueue(encoder.encode(text))
      done?.()
      controller.close()
    },
    cancel(reason) {
      cancelled = true
      done?.()
      return reader.cancel(reason)
    },
  })
}

/** Reads every one of `sources` at once and gives each text as it comes, `undefined` once every source ended. */
function inSettleOrder(sources: Array<() => Promise<string | undefined>>): () => Promise<string | undefined> {
  const waiting = new Map<number, Promise<{ index: number; text: string | undefined }>>()
  const live = new Set(sources.keys())
  return async () => {
    while (live.size) {
      for (const index of live) {
        if (waiting.has(index)) continue
        const read = sources[index]!().then((text) => ({ index, text }))
        read.catch(() => {})
        waiting.set(index, read)
      }
      const { index, text } = await Promise.race(waiting.values())
      waiting.delete(index)
      if (text !== undefined) return text
      live.delete(index)
    }
    return undefined
  }
}

function oneChunk(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      if (text) controller.enqueue(encoder.encode(text))
      controller.close()
    },
  })
}

/** `add` appended to a `Vary` value, each name once, and nothing after `*`. */
function varyWith(existing: string | null, add: string[]): string {
  const names = (existing ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
  if (names.includes("*")) return names.join(", ")
  for (const name of add) if (!names.some((have) => have.toLowerCase() === name)) names.push(name)
  return names.join(", ")
}

const varyAccept = (existing: string | null): string => varyWith(existing, ["accept"])

const HOP_BY_HOP = [
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]

/** What a document of a site that is not indexable says in the header and in the head. */
const NOINDEX_VALUE = "noindex, nofollow"
const NOINDEX_META = `<meta name="robots" content="${NOINDEX_VALUE}">`
const ROBOTS_META = /^<meta\s(?=[^>]*\bname="robots")/i

function fallbackTarget(fallbackProxy: string): string {
  const { origin, pathname } = new URL(fallbackProxy)
  return `${origin}${pathname.replace(/\/+$/, "")}`
}

/** README glossary: the fixed hop-by-hop names and those the message's own `Connection` lists, plus `extra`. */
function withoutHopByHop(source: Headers, extra: string[]): Headers {
  const headers = new Headers(source)
  const listed = (source.get("connection") ?? "")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean)
  for (const name of [...HOP_BY_HOP, ...listed, ...extra]) headers.delete(name)
  return headers
}

/** `lost`: the URL matches no page, so the not-found component in the `Outlet` of the chain's last route, or the root one, shows too. `slots`: what the slots render. */
/** What a resumable adapter's client reads of the route before its modules load: the `meta` keys the payload can carry, and the validated `params` and `search`. */
function resumedRoute(
  route: ResolvedRoute,
  types: PayloadTypes | undefined,
): Pick<ResolvedRoute, "meta" | "search"> & Partial<Pick<ResolvedRoute, "params">> {
  const meta = Object.fromEntries(Object.entries(route.meta).filter(([, value]) => carried(value, types)))
  return { meta, ...(carried(route.params, types) ? { params: route.params } : {}), search: route.search }
}

function carried(value: unknown, types: PayloadTypes | undefined): boolean {
  try {
    stringify(value, "meta", undefined, types)
    return true
  } catch {
    return false
  }
}

function routeAssets(manifest: Manifest, chain: LazyRoute[], layout?: string, lost = false, slots: string[] = []) {
  const shown = lost
    ? [chain.length ? manifest.outletNotFound?.[chain.at(-1)!.name] : manifest.notFound?.[ROOT_NOT_FOUND_ID]]
    : []
  const entries = [
    ...(manifest.root ? [manifest.root] : []),
    ...(layout ? [manifest.layouts?.[layout], manifest.loaders?.[`layout:${layout}`]] : []),
    ...[...chain.map((route) => route.name), ...slots].flatMap((name) => [
      manifest.routes[name],
      manifest.loaders?.[name],
      manifest.boundaries?.[name],
      manifest.notFound?.[name],
      manifest.templates?.[name],
      manifest.folderConfig?.[name],
      manifest.pending?.[name],
    ]),
    ...shown,
  ]
  return {
    entry: manifest.entry,
    js: chunkClosure(manifest, [
      ...(manifest.app?.js ?? []),
      ...(manifest.plugins?.js ?? []),
      ...entries.flatMap((entry) => entry?.js ?? []),
    ]),
    css: manifest.css,
    routeCss: entries.flatMap((entry) => entry?.css ?? []),
  }
}

/** The islands runtime and the chunks an island page rendered, by chunk key; the JS of a `lazy` key waits for its directive. */
function islandAssets(manifest: Manifest, islands: NonNullable<Manifest["islands"]>, keys: string[], lazy: string[]) {
  const chunks = keys.flatMap((key) => islands.chunks[key] ?? [])
  const eager = keys.filter((key) => !lazy.includes(key)).flatMap((key) => islands.chunks[key] ?? [])
  const { runtime = "" } = islands
  return {
    entry: runtime,
    js: chunkClosure(manifest, [runtime, ...islands.js, ...eager.flatMap((chunk) => chunk.js)]).filter(
      (url) => url !== runtime,
    ),
    css: chunks.flatMap((chunk) => chunk.css),
  }
}

/** An island page's island chunk table: the specifier of each chunk of `keys` and of `swap`, and the URL of its file; `undefined` when none has one. */
function islandChunkTable(
  islands: NonNullable<Manifest["islands"]>,
  keys: string[],
  appId: string,
): Record<string, string> | undefined {
  const prefix = chunkPrefix(appId)
  const table: Record<string, string> = {}
  for (const key of [...keys, "swap"]) {
    const url = islands.chunks[key]?.js[0]
    if (url) table[`${prefix}${key}`] = url
  }
  return Object.keys(table).length ? table : undefined
}

/** The islands runtime of a fully hydrated page, `islands-runtime`, and the chunks of the foreign islands it rendered: preloads only, as the page's own entry runs. */
function foreignIslandAssets(
  manifest: Manifest,
  islands: NonNullable<Manifest["islands"]>,
  keys: string[],
  lazy: string[],
) {
  const runtime = islands.chunks[FOREIGN_RUNTIME]
  const eager = keys.filter((key) => !lazy.includes(key)).flatMap((key) => islands.chunks[key] ?? [])
  return {
    entry: "",
    js: chunkClosure(manifest, [...(runtime?.js ?? []), ...eager.flatMap((chunk) => chunk.js)]),
    css: keys.flatMap((key) => islands.chunks[key]?.css ?? []),
  }
}

const FOREIGN_RUNTIME = "islands-runtime"

/** The render of a page's island children when the page's adapter has no `renderComponent`. */
const noRender = (): Promise<{ html: string }> => {
  throw new DiagnosticError(
    "HAMUR_E2106",
    "The app's adapter exports no renderComponent from its server entry, which an island's children need",
  )
}

/** A page's stylesheet preloads, for before the import map, and its asset tags. */
interface RouteTags {
  styles: string[]
  assets: string[]
}

/** The route every island reads, on the server and in the browser: `meta` and `matched` stay on the server and the server never sees the hash. */
const islandRoute = ({ name, path, fullPath, params, query, search }: ResolvedRoute): ResolvedRoute =>
  ({ name, path, fullPath, params, query, search, hash: "", meta: {}, matched: [] }) as ResolvedRoute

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
  const graphql = graphqlOption?.({ onError: (error, event) => report(error, event, "graphql") })
  const log = createServerLog(server, { dev, runtime: runtime.name, lifetime, baseURL, writeLine, logSink })
  const taskEndpoint = createTaskEndpoint(taskEndpointOptions ?? {}, () => log.hamur)
  const cronEndpoint = cronEndpointOptions && createCronEndpoint(cronEndpointOptions, () => log.hamur)
  /** The cron and revalidation answers keep their own `cache-control: no-store`: a route rule must not let a CDN answer the next call. */
  const noStoreAnswers = new WeakSet<HamurEvent>()
  const revalidate = server.revalidate ? createRevalidateEndpoint(server.revalidate) : undefined
  let revalidateSecret: string | undefined
  let revalidateEnv: unknown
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
    report,
  }
  let resolvedConfig =
    startup === "request" && lifetime === "request" && !envAtLoad
      ? undefined
      : (freezeRuntimeConfig(runtimeConfig) as ServerRuntimeConfig)
  setServerRuntimeConfig(resolvedConfig, runtime.name)
  /** The site resolved with the run-time env, tied to `resolvedConfig` so `useSiteConfig(event)` finds it. */
  let resolvedSite: SiteConfig | undefined
  function resolveSiteFrom(source: Record<string, string | undefined>): void {
    resolvedSite = resolveSite(siteDefaults, source, runtime.name)
    bindSite(resolvedConfig!, resolvedSite, tenantSites(resolvedSite, siteDefaults.tenants))
  }
  /** The request's site, the tenant its host names or the base. */
  const siteOf = (event: HamurEvent): SiteConfig | undefined =>
    resolvedSite && siteOfConfig(resolvedConfig!, () => tenantRequestHost(event))
  /** A tenant's request never takes a prerendered file, payload or `isr` seed, which the build rendered with the base site. */
  const forTenant = (event: HamurEvent): boolean => siteOf(event) !== resolvedSite
  if (resolvedConfig) resolveSiteFrom(stringEnv(siteEnv ?? globalThis.process?.env))
  /** `HAMUR_KEY` is read at start; on cloudflare from the first request's env, as the runtime config is. */
  let appKeyRead = false
  function readAppKey(env?: unknown): void {
    const source =
      runtime.name === "cloudflare" && typeof env === "object" && env !== null ? env : globalThis.process?.env
    const { HAMUR_KEY: value, [DEV_KEY_ENV]: devKey } = (source ?? {}) as Record<string, unknown>
    configureAppKey(typeof value === "string" ? value : undefined, {
      dev,
      devKey: typeof devKey === "string" ? devKey : undefined,
      warn: (message) => log.hamur.warn(diagnostic("HAMUR_W2008", message)),
    })
    appKeyRead = true
  }
  if (runtime.name !== "cloudflare") readAppKey()
  /** The public origin, read once at start; on cloudflare from the first request's env. */
  let publicOrigin: string | undefined
  let originRead = false
  function readOrigin(env?: unknown): void {
    const platform = runtime.name === "cloudflare" && typeof env === "object" && env !== null
    publicOrigin = startOrigin(configOrigin, stringEnv(platform ? env : (siteEnv ?? globalThis.process?.env)))
    originRead = runtime.name !== "cloudflare" || platform
  }
  if (runtime.name !== "cloudflare") readOrigin()
  /** The payload carries the public origin, so `useRequestURL()` in the browser agrees with the server. */
  const originField = () => (publicOrigin ? { origin: publicOrigin } : {})

  /** Resolved once; on cloudflare from the first request's env, on vercel and netlify from the process env. */
  function resolveConfig(env?: unknown): ServerRuntimeConfig {
    if (resolvedConfig) return resolvedConfig
    const platform = runtime.name === "cloudflare" && typeof env === "object" && env !== null
    const source = stringEnv(platform ? env : globalThis.process?.env)
    if (platform && runtimeDefaults) {
      rereadEnv({ ...stringEnv(globalThis.process?.env), ...source })
      runtimeConfig = resolveRuntimeConfig(runtimeDefaults)
    }
    resolvedConfig = freezeRuntimeConfig({ public: {}, ...runtimeConfig }) as ServerRuntimeConfig
    config.public = appConfigs.public = resolvedConfig.public as Record<string, unknown>
    resolveSiteFrom(source)
    setPayloadSite(resolvedSite!)
    setServerRuntimeConfig(resolvedConfig, runtime.name)
    return resolvedConfig
  }
  let tracer: Tracer | undefined
  let requestContext: AsyncContext<RequestStore> | undefined
  const contextOn = server.asyncContext ?? true
  let serverTiming = false
  let metrics: ServerMetrics | undefined
  const prerenderServer = isPrerenderServer()

  const noContext: NoContextReason = contextOn ? "missing" : "off"

  /** The module's request context, shared by every handler, made when it is first needed. */
  function setupContext(): void {
    requestContext ??= asyncContext && sharedRequestContext(asyncContext)
    if (!requestContext) noteNoContext(noContext)
  }
  if (contextOn) setupContext()
  else noteNoContext(noContext)
  /** Runs `fn` outside any request, so what it starts never sees one request's event or trace. */
  const detach = <R>(fn: () => R): R => (requestContext ? requestContext.run(undefined as never, fn) : fn())

  /** Set up once with the env; off, nothing of it exists, and the build-time server never traces. */
  function setupTracing(): void {
    const options = prerenderServer ? undefined : tracingOptions(server.tracing, log.env.HAMUR_TRACING)
    if (!options) return
    const resource = createResource(options.serviceName, resourceInfo, log.env)
    const processor = createBatchProcessor({
      resource,
      log: log.hamur,
      interval: lifetime === "request" ? false : FLUSH_INTERVAL,
      detach,
    })
    const otlp = createOtlpExporter(
      typeof server.tracing === "object" ? server.tracing.otlp : undefined,
      log.env,
      log.hamur,
    )
    if (otlp) processor.addExporter(otlp)
    for (const exporter of spanExporters) processor.addExporter(exporter)
    tracer = { options, processor }
    setupContext()
    enableTracing()
  }
  /** Off, no `performance.now()` call is added anywhere. */
  function setupServerTiming(): void {
    serverTiming = !prerenderServer && resolveServerTiming(server.serverTiming ?? dev, log.env.HAMUR_SERVER_TIMING)
  }
  /** The registry, the request instruments and the Prometheus endpoint; set up once, never on the build-time server. */
  function setupMetrics(): void {
    if (metrics || !createMetrics || !server.metrics || prerenderServer) return
    const serviceName = typeof server.tracing === "object" ? server.tracing.serviceName : undefined
    metrics = createMetrics(server.metrics, {
      baseURL,
      env: log.env,
      log: log.hamur,
      detach,
      resource: createResource(serviceName, resourceInfo, log.env),
      delta: lifetime === "request",
    })
  }
  let logOtlp = false
  /** The sink is added once with the env; records written before it are not sent. */
  function setupLogOtlp(): void {
    if (logOtlp || !createLogOtlp || !server.logOtlp || prerenderServer) return
    logOtlp = true
    const serviceName = typeof server.tracing === "object" ? server.tracing.serviceName : undefined
    const sink = createLogOtlp(server.logOtlp, log.env, log.own, {
      resource: createResource(serviceName, resourceInfo, log.env),
      detach,
      timer: lifetime !== "request",
    })
    if (sink) log.logger.addSink(sink)
  }
  if (!log.pending) {
    setupTracing()
    setupServerTiming()
    setupMetrics()
    setupLogOtlp()
  }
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
  const checkedRoutes = new WeakSet<LazyServerRoute>()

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
  let earlyHash: Promise<string> | undefined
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
  let importMapHash: Promise<string> | undefined
  const prefetchURLs =
    link?.prefetch === false
      ? []
      : [
          ...new Set([
            manifest.entry,
            ...entryImports.flatMap((specifier) => manifest.importMap?.[specifier] ?? []),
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
    )
  let triggerHash: Promise<string> | undefined
  const speculation = speculationRules
    ? {
        client: speculationRulesText(speculationRules, true, { baseURL, paths, routeRules }),
        bare: speculationRulesText(speculationRules, false, { baseURL, paths, routeRules }),
      }
    : undefined
  const speculationHashes: { client?: Promise<string>; bare?: Promise<string> } = {}
  let devScriptHashes: Promise<string[]> | undefined
  const scannedPaths = new Set<string>()
  const originCheck = server.originCheck ?? { allow: [] }
  const appConfigs: AppConfigs = {
    ...config,
    runtimeApp: normalizeRuntimeApp({ baseURL, buildAssetsDir }),
    ...(pendingWhenIdle ? { pendingWhenIdle } : {}),
    ...(routeAnnouncer !== undefined ? { routeAnnouncer } : {}),
    ...(link !== undefined ? { link } : {}),
  }
  if (resolvedSite) setPayloadSite(resolvedSite)
  function setPayloadSite(site: SiteConfig): void {
    const compact = payloadSite(site)
    if (compact) config.site = appConfigs.site = compact
  }
  const baseConfigs = { config, app: appConfigs }
  const tenantConfigs = new WeakMap<SiteConfig, typeof baseConfigs>()
  /** The payload config and the app context's config of the request's site, one pair per tenant. */
  function configsOf(event: HamurEvent): typeof baseConfigs {
    const site = siteOf(event)
    if (!site || site === resolvedSite) return baseConfigs
    let found = tenantConfigs.get(site)
    if (!found)
      tenantConfigs.set(
        site,
        (found = { config: { ...config, site: payloadSite(site) }, app: { ...appConfigs, site: payloadSite(site) } }),
      )
    return found
  }
  const rules = createRouteRules(routeRules)
  const ipRestrictionRules = createAccessRules(routeRules, "ipRestriction")
  const basicAuthRules = createAccessRules(routeRules, "basicAuth")
  const restricts = !ipRestrictionRules.empty
  const guards = !basicAuthRules.empty
  const serverRoutes = builtServerRoutes.map((route) => ({ ...route, handler: memoImport(route.handler) }))
  const serverRouter = createServerRouter(serverRoutes, baseURL)
  const configHead = fixedHead(withHeadBase(head, builtBaseURL, baseURL))
  const createRequestHead = (site: SiteConfig | undefined, nonce?: string, error?: HamurError, url?: URL) => {
    const manager = createHead({
      nonce,
      ...(headSubresource ? { subresource: headSubresource } : {}),
      ...(site ? { site, baseURL } : {}),
    })
    const siteHead =
      site &&
      url &&
      siteHeadInput(site, {
        baseURL,
        trailingSlash,
        pathname: url.pathname,
        search: url.search,
        error: error !== undefined,
      })
    if (siteHead) manager.push(siteHead, { layer: "base" })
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
  interface PageAsk {
    context?: Record<string, unknown>
    payload?: Payload
    error?: { value: unknown }
  }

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
      mask: maskRendered(event),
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
    app.maskError = maskRendered(event)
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
        resolvedConfig ??
        runtimeConfig) as unknown as BaseLoaderContext["runtimeConfig"],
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

  function findRoute(url: URL): TableMatch | undefined {
    try {
      return table.match(url.pathname)
    } catch (error) {
      if (error instanceof MalformedPathError) throw createError({ status: 400 })
      throw error
    }
  }

  function matchRoute(url: URL): TableMatch {
    const match = findRoute(url)
    if (!match) throw createError({ status: 404 })
    return match
  }

  const assetTagCache = new WeakMap<LazyRoute, Map<string, RouteTags>>()
  /** The empty-slot lines `hamur dev` logged, once per slot and URL. */
  const warnedSlots = new Set<string>()
  const warnedSsr = new Set<string>()

  /** A page's asset tags depend only on its route chain and layout unless they carry the request's nonce. */
  function routeAssetTags(
    chain: LazyRoute[],
    layout: string | undefined,
    nonce: string | undefined,
    bare: boolean,
    lost = false,
    slots: string[] = [],
  ): RouteTags {
    const leaf = chain.at(-1)
    const tagsOf = (): RouteTags => {
      const assets = withGraph(routeAssets(manifest, chain, layout, lost, slots))
      return {
        styles: importMap ? stylePreloads(assets, nonce, subresources) : [],
        assets: assetTags(assets, nonce, bare, subresources),
      }
    }
    if (nonce || !leaf) return tagsOf()
    let byLayout = assetTagCache.get(leaf)
    if (!byLayout) assetTagCache.set(leaf, (byLayout = new Map()))
    const key = `${bare ? "bare" : "full"}:${lost ? "lost:" : ""}${layout ?? ""}${slots.length ? `\0${slots.join("\0")}` : ""}`
    let tags = byLayout.get(key)
    if (!tags) byLayout.set(key, (tags = tagsOf()))
    return tags
  }

  /** Errors a page path answers as an API does, JSON unless the request prefers HTML. */
  const apiErrors = new WeakSet<object>()

  /** What a handler's form post leaves for the render of the page. */
  type FormPost = {
    called: string
    state: {
      id: string
      instance?: string
      value?: unknown
      failure?: { status: number; data: unknown }
      error?: HamurError
    }
    status: number
    values: unknown
  }

  /** A page path answers `GET` and `HEAD` by rendering, a `POST` with `_fn` by running that handler, anything else with 405. */
  async function post(event: HamurEvent, rule: RouteRule): Promise<Response> {
    const url = new URL(event.request.url)
    const called = event.request.method === "POST" ? url.searchParams.get(FORM_KEY) : null
    if (called !== null) return formCall(event, rule, url, called)
    matchRoute(url)
    event.response.headers.set("allow", "GET, HEAD")
    throw createError({ status: 405 })
  }

  /** `POST <page>?_fn=<id>`: the handler runs and the page renders in one answer; a `Response`, file, stream or redirect answers instead of the page. */
  async function formCall(event: HamurEvent, rule: RouteRule, url: URL, called: string): Promise<Response> {
    const match = matchRoute(url)
    if (metrics) eventStage(event).route = match.chain[match.chain.length - 1]!.path
    const colon = called.indexOf(":")
    const id = colon === -1 ? called : called.slice(0, colon)
    const entry = serverFunctions.get(id)
    if (!entry) throw createError({ status: 404 })
    if (entry.method !== "POST") {
      event.response.headers.set("allow", "GET, HEAD")
      throw createError({ status: 405 })
    }
    at(event, "function")
    const fn = await entry.load()
    if (!isServerFunction(fn))
      throw new DiagnosticError("HAMUR_E2105", `${entry.label} is not defined with defineHandler`)
    const { options } = functionInternals(fn)
    try {
      assertBodyType(event, FORM_TYPES)
    } catch (error) {
      apiErrors.add(error as object)
      throw error
    }
    if (options.timeout !== undefined) armDeadline(event, options.timeout)
    const body = await withinDeadline(event, readFormInput(event, eventInternals(event).maxBodySize, options.form))
    const failed = functionFailure(event, id, entry.name)
    const keyed = { id, ...(colon === -1 ? {} : { instance: called.slice(colon + 1) }) }
    let formPost: FormPost
    try {
      const value = await withinDeadline(
        event,
        measuredRun(event, entry.label, () =>
          callFunction(fn, options.batch === true, body.input, event, {}, body.values),
        ),
      )
      if (isRedirect(value))
        return redirectResponse(
          {
            to: assertSameOrigin(resolveRedirect(value, routes, baseURL), getRequestURL(event).origin).to,
            status: 303,
          },
          new Headers(event.response.headers),
        )
      const direct = directAnswer(event, value, event.response.status, event.response.headers, failed)
      if (direct) return direct
      stringify(isActionFailure(value) ? value.data : value, "function", undefined, undefined, taintCheck(event, dev))
      formPost = isActionFailure(value)
        ? {
            called,
            state: { ...keyed, failure: { status: value.status, data: value.data } },
            status: value.status,
            values: (value.data as { values?: unknown } | null | undefined)?.values,
          }
        : { called, state: { ...keyed, value }, status: event.response.status, values: undefined }
    } catch (raw) {
      if (isDeadlineError(event, raw)) throw raw
      const error = await failed(raw, true)
      formPost = {
        called,
        state: { ...keyed, error },
        status: error.status,
        values: (error.data as { values?: unknown } | null | undefined)?.values,
      }
    }
    clearMemo(event)
    await exposedDecisions(event)
    return rendered(event, async () => responseHooks(await render(event, rule, false, formPost), event))
  }

  /** What answers a URL no page matches; a marked request (the static 404 page) gets the root not-found component. */
  function notFoundMatch(url: URL, marked: boolean): NotFoundMatch | undefined {
    if (marked)
      return (
        rootNotFound && {
          match: { chain: [], params: {}, path: stripBase(url.pathname, baseURL) ?? url.pathname },
          component: rootNotFound,
        }
      )
    return notFoundTable.match(url.pathname)
  }

  /** A file-only page whose URL reached the server: the file a request from outside gets for the page's canonical path, else a 500 that names the missing file. */
  async function fileOnlyAnswer(event: HamurEvent, url: URL, page: TableMatch): Promise<Response> {
    const asked = new URL(url)
    asked.search = ""
    if (page.canonical) asked.pathname = `${baseURL.replace(/\/+$/, "")}${page.canonical}`
    const request = new Request(asked, {
      method: event.method === "HEAD" ? "HEAD" : "GET",
      headers: event.request.headers,
    })
    let answer: Response | undefined
    if (files) answer = await servePublic(request, { ...files, baseURL })
    else if (runtime.name === "cloudflare") {
      // An in-process $fetch has no env of its own; the platform's env holds the binding.
      const binding = (runtimeInfo(event).env?.ASSETS ??
        (useRuntimeEnv() as unknown as Record<string, unknown>).ASSETS) as
        { fetch(request: Request): Promise<Response> } | undefined
      if (typeof binding?.fetch === "function") {
        answer = await binding.fetch(request)
        if (answer.status === 404) {
          await answer.body?.cancel().catch(() => {})
          answer = undefined
        }
      }
    }
    if (answer) return answer
    throw new DiagnosticError(
      "HAMUR_E2122",
      `${asked.pathname} is a prerendered page whose file this server could not read; its code is not in this server bundle. Deploy .output/public with .output/server`,
    )
  }

  /**
   * `cached`: a route rule caches the document, so it carries no `traceparent` meta. `formPost`: the handler of a form
   * post already ran. `marked`: the request is the static 404 page, which shows the root not-found component. `lostOnly`:
   * the not-found component even where a page matches, for a pipeline without `pages()`.
   */
  async function render(
    event: HamurEvent,
    rule: RouteRule = {},
    cached = false,
    formPost?: FormPost,
    marked = false,
    lostOnly = false,
  ): Promise<Response> {
    const url = withoutFormKey(new URL(event.request.url))
    const page = marked || lostOnly ? undefined : formPost ? matchRoute(url) : findRoute(url)
    const lost = page ? undefined : notFoundMatch(url, marked)
    if (!page && !lost) throw noPage()
    const match = page ?? lost!.match
    const { chain } = match
    const modules = await loadModules(chain)
    const leaf = chain.at(-1)
    if (metrics && leaf) eventStage(event).route = leaf.path
    if (dev) {
      for (const line of emptySlots(match)) {
        if (warnedSlots.has(line)) continue
        warnedSlots.add(line)
        log.hamur.warn(diagnostic("HAMUR_W2014", line))
      }
    }
    const resolved = lost && !leaf ? errorRoute(url) : toResolvedRoute(url, match, modules)
    if (!scripts) resolved.meta.scripts = false
    const chosen = chainSsr(rule.ssr ?? (ssr || isFullRender(event.request)), modules, resolved)
    if (dev) {
      for (const line of chosen.warnings) {
        if (warnedSsr.has(line)) continue
        warnedSsr.add(line)
        log.hamur.warn(diagnostic("HAMUR_W2015", line))
      }
    }
    const serverRendered = chosen.mode !== false
    const caught = serverRendered ? boundaryCatch(chain, normalizeError) : undefined
    if (page) await refuseUnlisted(page, fixedSource, caught)
    if (page && !caught?.failure && modules.at(-1)?.default === FILE_ONLY) return fileOnlyAnswer(event, url, page)
    const route = await resolveSearch(resolved, modules, caught)
    const rewritten = rewriteOf(event)
    if (rewritten) route.mask = rewritten.from
    const meta = route.meta
    const islandPage = serverRendered ? chain.findLast((entry) => entry.islands) : undefined
    const building = shellBuildOf(event.request)
    if (building && (!scripts || meta.scripts === false)) {
      building.refused = `${url.pathname} is script-free, and the holes of a shell are filled by scripts`
      return new Response(null, { status: 500 })
    }
    const stored =
      building ||
      cached ||
      formPost ||
      pageAsks.has(event) ||
      isPrerender(event.request) ||
      rule.prerender !== "shell" ||
      event.context.htmlLimitedBot === true ||
      (event.method !== "GET" && event.method !== "HEAD") ||
      url.search !== ""
        ? undefined
        : storedShell(url)

    const full = isFullPayload(event.request)
    const mode = documentMode(event, cached)
    const nonce = requestNonce(event)
    const scriptHashes: string[] | undefined = mode === "hash" ? [] : undefined
    const requestHead = createRequestHead(siteOf(event), nonce, undefined, url)
    if (leaf?.files) requestHead.push(leaf.files, { layer: "files" })
    for (const input of metaHeads(route)) requestHead.push(input, { layer: "route" })
    at(event, "middleware")
    const trace = sampledTrace(event)
    const app = serverRendered || full ? await setupApp(event, requestHead) : undefined
    const context = createRouteContextValues()
    const metaLayout = meta.layout
    if (app && leaf) {
      const target = await runMiddleware(
        tracedMiddleware(trace),
        modules,
        route,
        undefined,
        { state: app.state, app, event, context },
        caught,
      )
      await app.cookies?.flush?.()
      if (target === false) throw abortedError(url.pathname)
      if (isRewrite(target)) throw target
      if (target)
        return markMiddlewareRedirect(
          redirectResponse(answerable(target, event, url), new Headers(event.response.headers)),
        )
    }
    const layout = layoutName(meta, layouts)
    const template = documentTemplateOf(meta.document)
    if (building && template && !/^\s*<\/body\s*>/i.test(template.end)) {
      building.refused = `${url.pathname} uses document "${String(meta.document)}", whose body marker is not followed by </body>; the holes of a shell stream after it, as children of <body>`
      return new Response(null, { status: 500 })
    }
    if (building && app) limitSettled(app.asyncData, building, streamTimeout)
    const ctx = loaderContext(event, url, route, context)
    if (stored && app) return shellAnswer(event, url, stored, match, chain, layout, ctx, app)
    const hints =
      server.earlyHints &&
      page &&
      !cached &&
      !full &&
      !building &&
      !formPost &&
      !islandPage &&
      !isPrerender(event.request) &&
      event.method === "GET"
        ? preloadLinks(
            withGraph(routeAssets(manifest, chain, layout, false, slotEntryNames(match))),
            !scripts || meta.scripts === false,
            crossOrigin,
            manifest.inline,
          )
        : []
    if (hints.length) sendEarlyHints(event, hints)
    const data: Record<string, unknown> = {}
    const deps: Record<string, string[]> = {}
    const urlReads: Record<string, UrlReads> = {}
    const modes = new Map<string, "never" | "auto">()
    at(event, "loader")
    const loadedAt = Date.now()
    const loaded = caught?.failure ? chain.slice(0, caught.failure.index) : chain
    const loading = serverRendered || full
    const slotRuns = Promise.all(
      slotLoads(match, loading ? caught?.failure?.index : -1).map(async (slot) => ({
        owner: slot.owner,
        outcomes: await loadersOf(
          event,
          tracedLoaders(trace, loaderChain(slot.match.chain, undefined)),
          { ...ctx, ...(await slotInput(url, slot.match)) },
          app ? { shared: sharedContext(app, event) } : {},
        ),
      })),
    )
    slotRuns.catch(() => {})
    const ran = loading
      ? await loadersOf(
          event,
          tracedLoaders(trace, loaderChain(loaded, layout)),
          ctx,
          app ? { shared: sharedContext(app, event) } : {},
        )
      : []
    const outcomes: typeof ran = []
    const keep = (outcome: (typeof ran)[number]) => {
      outcomes.push(outcome)
      if (outcome.type !== "data") return
      data[outcome.name] = outcome.data
      if (outcome.serialization === "never" || outcome.serialization === "auto")
        modes.set(outcome.name, outcome.serialization)
      if (outcome.deps) deps[outcome.name] = outcome.deps
    }
    for (const outcome of ran) {
      if (outcome.type === "redirect")
        return redirectResponse(answerable(outcome.redirect, event, url), ctx.event.response.headers)
      if (outcome.type === "rewrite") throw outcome.rewrite
      if (outcome.type === "error") {
        if (
          caught?.take(
            chain.findIndex((entry) => entry.name === outcome.name),
            outcome.error,
          )
        )
          break
        throw outcome.error
      }
      keep(outcome)
      if (outcome.type === "data" && outcome.urlReads) urlReads[outcome.name] = outcome.urlReads
    }
    for (const run of await slotRuns) {
      if (caught?.failure && run.owner >= caught.failure.index) continue
      for (const outcome of run.outcomes) {
        if (outcome.type === "redirect")
          return redirectResponse(answerable(outcome.redirect, event, url), ctx.event.response.headers)
        if (outcome.type === "rewrite") throw outcome.rewrite
        if (outcome.type === "error") throw outcome.error
        keep(outcome)
      }
    }
    if (building && loading) holdDeferred(data)
    const holeKeys =
      building && loading
        ? deferredEntries(data).map(({ route, key }) => ({ route, ...(key === undefined ? {} : { key }) }))
        : []
    const deferred = loading
      ? deferValues(data, { timeout: streamTimeout, mask: maskRendered(event), signal: event.request.signal })
      : undefined
    let owned = false
    let unsettled: Set<number> | undefined
    try {
      for (const outcome of outcomes)
        if (outcome.type === "data" && outcome.head) requestHead.push(outcome.head, { layer: "route" })
      const nothingThrown = lost && caught && !caught.failure
      if (lost && caught && !caught.failure)
        caught.failure = { index: chain.length, error: createError({ status: 404 }) }
      if (lost && !caught) {
        const missing = createError({ status: 404 })
        await callErrorHook(missing, event)
        event.response.status = 404
        event.response.statusText = wireStatusText(missing)
        await hooks
          .callHook("page:error", missing)
          .catch((hookError) => report(hookError, event, "hook", { handled: false }))
        if (app)
          await app.hooks
            .callHook("page:error", missing)
            .catch((hookError) => report(hookError, event, "hook", { handled: false }))
      }
      const failure = caught?.failure
      const outlet = lost !== undefined && failure?.index === chain.length
      let boundary: { id: string; error: ErrorPageProps } | undefined
      if (failure) {
        const error = normalizeError(failure.error)
        await callErrorHook(failure.error, event)
        const stack = dev ? (failure.error instanceof Error ? failure.error.stack : error.stack) : undefined
        boundary = {
          id: failureId(chain, failure.index, error.status),
          error: {
            ...error.toJSON(),
            url: stripBase(url.pathname, baseURL) ?? url.pathname,
            ...(lost ? {} : { route: leaf!.name }),
            ...(stack ? { stack } : {}),
          },
        }
        event.response.status = error.status
        event.response.statusText = wireStatusText(error)
        await hooks
          .callHook("page:error", error)
          .catch((hookError) => report(hookError, event, "hook", { handled: false }))
        await app!.hooks
          .callHook("page:error", error)
          .catch((hookError) => report(hookError, event, "hook", { handled: false }))
      }
      if (formPost && !failure) event.response.status = formPost.status
      await applyRouteHeaders(
        loaderChain(failure && !lost ? chain.slice(0, failure.index + 1) : chain, layout),
        outcomes,
        route.params,
        failure && !lost ? boundary!.error : undefined,
        ctx.event.response.headers,
      )
      at(event, "render")
      if (app) {
        const serialized = outcomes.filter((outcome) => outcome.type !== "data" || outcome.serialization !== "never")
        for (const [key, { data: value }] of Object.entries(primedEntries(serialized, reportPrime))) {
          if (value === undefined) app.asyncData.fetch(key, () => value)
          else app.asyncData.fetch(key, () => value, { cached: value })
        }
      }

      const payload: Payload = {
        route: resumes && serverRendered ? resumedRoute(route, app && payloadTypesOf(app)) : route.name,
        data,
        state: {},
        config: configsOf(event).config,
        serverRendered,
        ...(Object.keys(data).length ? { loadedAt } : {}),
        ...(Object.keys(deps).length ? { deps } : {}),
        ...(Object.keys(urlReads).length ? { urlReads } : {}),
        ...(isPrerender(event.request) ? { prerendered: true } : {}),
        ...(isDraftRequest(event) ? { draft: true } : {}),
        ...(await buildIdField()),
        ...deploymentField,
        ...routesField(url),
        ...appPathField(url),
        ...baseField,
        ...originField(),
        ...(formPost ? { handlerState: formPost.state } : {}),
        ...(rewritten ? { rewrite: rewritten.to } : {}),
      }
      if (event.response.status !== 200) payload.status = event.response.status
      const asked = pageAsks.get(event)
      if (asked) {
        asked.payload = payload
        if (failure && !nothingThrown) asked.error = { value: failure.error }
      }
      if (boundary) payload.boundary = boundary
      if (meta.layout !== metaLayout) payload.layout = meta.layout
      let result: RenderResult = { body: "" }
      let renderedTree: RenderTree | undefined
      const restorable = typeof formPost?.values === "object" && formPost.values !== null ? formPost.values : undefined
      const bare = !scripts || meta.scripts === false
      // An island page's runtime script, stylesheets and payload depend on the islands its whole render wrote.
      // A shell's held values never settle, so its render streams and is read until the adapter waits on them.
      // A page holding a foreign island is sent whole, as its islands' heads, stylesheets and chunks are known only at the end.
      const missed = lost !== undefined || failure !== undefined
      const foreign =
        !islandPage &&
        serverRendered &&
        (manifest.foreignIslands ?? []).some(
          (key) =>
            key === "root" ||
            key === `layout:${layout}` ||
            (missed && key === ":not-found") ||
            chain.some((entry) => entry.name === key || (missed && key === `${entry.name}:not-found`)),
        )
      const streaming =
        building !== undefined ||
        (restorable === undefined && !scriptHashes && !bare && !islandPage && !foreign && (rule.stream ?? stream))
      if (deferred && !building && !(app && serverRendered && streaming && !sentWhole(event, rule, cached))) {
        await deferred.all()
        event.request.signal.throwIfAborted()
      }
      if (app && serverRendered) {
        const cut = chosen.at !== undefined && (!failure || chosen.at < failure.index) ? chosen.at : undefined
        const dataOnlyAt = bare ? undefined : cut
        if (dev && bare && cut !== undefined) {
          const line = diagnostic(
            "HAMUR_W2016",
            `${pageNameOf(modules[cut]!) ?? chain[cut]!.name} is "data-only" on the script-free page ${url.pathname}, where no client renders it; it renders in full`,
          )
          if (!warnedSsr.has(line)) {
            warnedSsr.add(line)
            log.hamur.warn(line)
          }
        }
        const [layout, root, boundaries, templates, slots, placeholder] = await Promise.all([
          loadLayout(meta, layouts),
          loadAppRoot(appRootOf(appRoot, meta)),
          loadBoundaries(chain),
          loadTemplates(chain),
          loadSlots(match),
          dataOnlyAt === undefined ? undefined : loadPending(chain[dataOnlyAt]!),
        ])
        if (dataOnlyAt !== undefined) payload.dataOnly = chain[dataOnlyAt]!.name
        const tree = withOutlets(
          markKeepAlive(
            dataOnlyAt !== undefined
              ? dataOnlyTree(match, modules, layout, root, boundaries, templates, route, dataOnlyAt, placeholder)
              : outlet
                ? notFoundTree(
                    match,
                    modules,
                    layout,
                    root,
                    boundaries,
                    await loadNotFound(lost!),
                    boundary!.error,
                    async () => {},
                  )
                : failure
                  ? boundaryTree(
                      match,
                      modules,
                      layout,
                      root,
                      boundaries,
                      failure.index,
                      boundary!.error,
                      async () => {},
                    )
                  : renderTree(match, modules, layout, root, boundaries, templates, route),
            route,
            keepalive,
          ),
          match,
          slots,
          route,
        )
        if (dev) renderedTree = tree
        await app.hooks.callHook("page:data", { route, data })
        await app.hooks.callHook("page:start", route)
        const renderContext = {
          url,
          route,
          tree,
          payload,
          head: requestHead,
          app,
          stream: streaming,
          baseURL: renderBase,
          href,
          ...(nonce ? { nonce } : {}),
          ...(scriptHashes ? { scriptHashes } : {}),
        }
        if (foreign)
          beginIslandPage(app, {
            file: "",
            library: adapterName ?? "",
            render: adapter.renderComponent?.bind(adapter) ?? noRender,
            context: {
              app,
              url,
              route: islandRoute(route),
              baseURL: renderBase,
              ...(nonce ? { nonce } : {}),
              ...(scriptHashes ? { scriptHashes } : {}),
            },
            taint: taintCheck(event, dev),
            directives: islandDirectives,
            full: true,
            ...(checkPayloadSecrets ? { checkText: (text: string) => checkSecrets(event, url, text) } : {}),
          })
        if (islandPage) {
          if (!adapter.renderComponent)
            throw new DiagnosticError(
              "HAMUR_E2106",
              `The ${adapterName ?? "app's"} adapter exports no renderComponent from its server entry, which island pages need`,
            )
          const file = typeof islandPage.file === "string" ? islandPage.file : islandPage.name
          beginIslandPage(app, {
            file: file.slice(file.lastIndexOf("/app/") + 1),
            library: adapterName ?? "",
            render: adapter.renderComponent.bind(adapter),
            context: {
              app,
              url,
              route: islandRoute(route),
              baseURL: renderBase,
              ...(nonce ? { nonce } : {}),
              ...(scriptHashes ? { scriptHashes } : {}),
            },
            taint: taintCheck(event, dev),
            directives: islandDirectives,
            ...(checkPayloadSecrets ? { checkText: (text: string) => checkSecrets(event, url, text) } : {}),
          })
        }
        const renderStart = serverTiming ? performance.now() : 0
        try {
          result = trace
            ? await inSpan(
                trace,
                `render ${route.name}`,
                { "hamur.route.name": route.name, ...(adapterName ? { "hamur.adapter": adapterName } : {}) },
                (span) =>
                  notFailedByRedirect(span, async () => {
                    const rendered = await adapter.render(renderContext)
                    span.setAttribute("hamur.render.stream", typeof rendered.body !== "string")
                    return rendered
                  }),
              )
            : await adapter.render(renderContext)
        } catch (error) {
          if (!isRedirect(error)) throw error
          await app.cookies?.flush?.()
          return redirectResponse(answerable(error, event, url), ctx.event.response.headers)
        }
        unsettled = deferred?.unsettled()
        const caughtInRender = takeCaughtRenderError(app)
        if (caughtInRender) {
          if (asked) asked.error = { value: caughtInRender.error }
          await reportCaughtRender(caughtInRender.error, event, app)
        }
        const fallbacks = takeClientFallbacks(app)
        if (fallbacks.ids.length) payload.clientFallback = fallbacks.ids
        for (const error of fallbacks.errors)
          await report(error, event, "render", {
            masked: { status: event.response.status, message: "rendered on the client" },
          })
        const whole = !renderContext.stream || sentWhole(event, rule, cached)
        if ((whole || building) && typeof result.body !== "string")
          result = { ...result, body: await new Response(result.body).text() }
        if (building && result.deferred) {
          const kept = { ...result }
          delete kept.deferred
          result = kept
        }
        if (whole && result.deferred?.length) {
          const { deferred: held, ...rest } = result
          result = { ...rest, body: await inPlace(event, rest.body as string, held) }
        }
        if (!bare) result = await placePrehydrate(result, app, nonce, scriptHashes)
        if (dev && islandPage && typeof result.body === "string") {
          for (const message of repeatedPartialNames(result.body).map((name) =>
            diagnostic("HAMUR_W2017", repeatedPartialWarning(name)),
          )) {
            if (warnedSsr.has(message)) continue
            warnedSsr.add(message)
            log.hamur.warn(message)
          }
        }
        if (serverTiming) addServerTiming(event, "render", performance.now() - renderStart)
        try {
          await app.cookies?.flush?.()
          const shellRedirect = app.asyncData.redirected() !== undefined
          sealResponse(app, ignoredWrite(url))
          if (restorable && typeof result.body === "string")
            result = { ...result, body: restoreFormValues(result.body, restorable, { url, fn: formPost!.called }) }
          await app.hooks.callHook("page:finish", route)
          await app.asyncData.settled()
          const redirected = app.asyncData.redirected()
          if (redirected) {
            if (typeof result.body === "string" || shellRedirect || isPrerender(event.request)) {
              if (typeof result.body !== "string") void result.body.cancel().catch(() => {})
              return redirectResponse(redirected, ctx.event.response.headers)
            }
            if (dev)
              log.hamur.warn(
                diagnostic(
                  "HAMUR_W2018",
                  `redirect(${JSON.stringify(redirected.to)}) from useAsyncData after the response started streaming on ${url.pathname}; the browser follows it after hydration`,
                ),
              )
          }
          payload.state = app.state.dump()
          const signedCookies = app.cookies?.signedValues?.(lateSignedCookie(url)) ?? {}
          if (Object.keys(signedCookies).length) payload.signedCookies = signedCookies
          writeDecisions(app, event)
          if (Object.keys(app.modulePayload).length) payload.modules = app.modulePayload
          const once = onceKeys(app)
          if (once.length) payload.once = once
          const hydration = dumpHydration(app)
          if (hydration) payload.hydration = hydration
          const asyncData = app.asyncData.dump()
          for (const [key, entry] of Object.entries(asyncData))
            if ("error" in entry) asyncData[key] = { error: maskedValue(entry.error) }
          if (Object.keys(asyncData).length) data.$async = asyncData
          if (app.asyncData.hasDeferred()) data.$deferred = true
          await app.hooks.callHook("app:rendered", {
            ...(typeof result.body === "string" ? { html: result.body } : {}),
            payload,
            route,
          })
        } catch (error) {
          if (typeof result.body !== "string") void result.body.cancel(error).catch(() => {})
          throw error
        }
      }

      const documentHead = bare ? withoutPrehydrate(requestHead.render()) : requestHead.render()
      const slotAssets = slotEntryNames(match)
      const islands = islandPage && app ? renderedIslands(app) : undefined
      const foreignRendered = foreign && app ? renderedIslands(app) : undefined
      const foreignAssets =
        foreignRendered?.keys.length && manifest.islands
          ? foreignIslandAssets(manifest, manifest.islands, foreignRendered.keys, foreignRendered.lazy)
          : undefined
      const usedServerIslands = app ? renderedServerIslands(app) : []
      const shipped =
        islands && (islands.keys.length > 0 || usedServerIslands.length > 0) && manifest.islands
          ? islandAssets(manifest, manifest.islands, islands.keys, islands.lazy)
          : undefined
      const islandChunks =
        shipped && islands && manifest.islands ? islandChunkTable(manifest.islands, islands.keys, appId) : undefined
      const devIslands =
        dev && islands && islands.keys.length > 0 && !manifest.islands
          ? diagnostic(
              "HAMUR_W2019",
              `island pages do not hydrate under hamur dev yet; ${url.pathname} shows its islands' server HTML`,
            )
          : undefined
      if (devIslands && !warnedSsr.has(devIslands)) {
        warnedSsr.add(devIslands)
        log.hamur.warn(devIslands)
      }
      const unscripted = bare || (islandPage !== undefined && !shipped)
      const triggered =
        triggerText &&
        serverRendered &&
        !unscripted &&
        islandPage === undefined &&
        payload.dataOnly === undefined &&
        app?.asyncData.redirected() === undefined
          ? triggerText
          : ""
      const kind = bare || islandPage ? "bare" : "client"
      const rulesText = speculation && rule.speculation !== false ? speculation[kind] : ""
      if (rulesText && scriptHashes) scriptHashes.push(await (speculationHashes[kind] ??= cspHash(rulesText)))
      if (triggered && scriptHashes) scriptHashes.push(await (triggerHash ??= cspHash(triggered)))
      const policy =
        mode &&
        (await documentPolicy(
          event,
          mode,
          nonce,
          documentHead,
          scriptHashes ?? [],
          unscripted,
          url.pathname,
          islandPage
            ? (shipped ?? { entry: "", js: [] })
            : withGraph(routeAssets(manifest, chain, layout, outlet, slotAssets)),
        ))
      const routeTags = routeAssetTags(
        chain,
        layout,
        nonce,
        bare || islandPage !== undefined || triggered !== "",
        outlet,
        slotAssets,
      )
      let headTags = withImportMap(
        documentTags(event, documentHead.head, nonce, unscripted, speculationRulesTag(rulesText, nonce)),
        ...(unscripted ? [] : routeTags.styles),
        trace && !cached && !bare ? traceMeta(trace) : "",
      )
      if (policy && policy.meta) headTags = withCspMeta(headTags, policy.meta)
      if (result.head) headTags.push(result.head)
      for (const tag of islands?.head ?? foreignRendered?.head ?? []) headTags.push(tag)
      if (foreignAssets) for (const tag of assetTags(foreignAssets, nonce, false, subresources)) headTags.push(tag)
      for (const tag of routeTags.assets) headTags.push(tag)
      if (shipped) for (const tag of assetTags(shipped, nonce, false, subresources)) headTags.push(tag)
      const written: DeferredWrite | undefined = deferred && {
        ids: deferred.ids,
        pending: [],
        ...(unsettled ? { unsettled } : {}),
      }
      const loader = !serverRendered && !unscripted && spaLoader?.html ? spaLoader : undefined
      const parts: RenderHtmlParts = {
        htmlAttrs: documentHead.htmlAttrs,
        head: headTags,
        bodyAttrs: documentHead.bodyAttrs,
        bodyPrepend: documentHead.bodyOpen,
        body:
          loader?.location === "within" ? loader.html : typeof result.body === "string" ? minifyBody(result.body) : "",
        bodyAppend: unscripted
          ? documentHead.bodyClose
          : shipped
            ? [
                payloadTag(
                  event,
                  url,
                  {
                    route: islandRoute(route),
                    state: payload.state,
                    config: payload.config,
                    islands: true,
                    ...(islandChunks ? { islandChunks } : {}),
                    ...(app?.modulePayload.authz ? { modules: { authz: app.modulePayload.authz } } : {}),
                    ...baseField,
                    ...originField(),
                  },
                  nonce,
                  app,
                ),
                envScript(env, nonce, taintCheck(event, dev), appId),
                entryScript(shipped.entry, nonce, subresources),
                ...documentHead.bodyClose,
              ]
            : [
                payloadTag(
                  event,
                  url,
                  embeddedPayload(payload, full ? new Map() : modes, app, written),
                  nonce,
                  app,
                  payloadScript,
                  written,
                ),
                envScript(env, nonce, taintCheck(event, dev), appId),
                triggered ? startTriggerScript(triggered, nonce) : entryScript(manifest.entry, nonce, subresources),
                ...documentHead.bodyClose,
              ],
        ...(nonce ? { nonce } : {}),
      }
      if (loader?.location === "body") parts.bodyAppend.unshift(loader.html)
      const seen = app && !bare ? moduleEntries(app.modulePayload) : undefined
      const tail = () => {
        if (app) for (const error of takeLateRenderErrors(app)) void reportCaughtRender(error, event, app)
        if (renderedTree) {
          for (const { parent, child } of missingOutlets(renderedTree, route)) {
            const line = diagnostic("HAMUR_W1238", outletMessage(parent, child))
            if (warnedSsr.has(line)) continue
            warnedSsr.add(line)
            log.hamur.warn(line)
          }
        }
        if (seen && !keptByHeaders(event, rule)) writeDecisions(app!, event)
        const late = seen && lateModules(app!.modulePayload, seen)
        return late
          ? payloadTag(event, url, late, nonce, app, (modules, tagNonce, tagApp, taint) =>
              modulesScript(modules, tagNonce, tagApp, taint, appId),
            )
          : ""
      }
      await hooks.callHook("render:html", parts)
      const { status, statusText, headers } = ctx.event.response
      if (
        hints.length &&
        !calledNoStore(event) &&
        !/(^|[\s,])no-store([\s,=]|$)/i.test(headers.get("cache-control") ?? "")
      )
        appendLinks(headers, hints)
      sent.add(event)
      const pending = written?.pending ?? []
      const transform =
        app && serverRendered && streaming && hasHook(hooks, "render:stream")
          ? (stream: ReadableStream<Uint8Array>) => streamHooks(stream, event, route)
          : undefined
      const held = result.deferred ?? []
      if (building) {
        const late = tail()
        const html = `${documentStart(parts, rootId, root, template)}${parts.body}${documentEnd(late ? { ...parts, bodyAppend: [...parts.bodyAppend, late] } : parts, result.teleports, teleport, root, template, false)}`
        const end = documentClose(template)
        building.shell = {
          html,
          end,
          holes: [
            ...pending.map((id): ShellHole => ({ kind: "deferred", id, ...holeKeys[id]! })),
            ...(app ? await serverIslandHoles(app) : []),
          ],
        }
        const answer = new Headers(headers)
        answer.set("content-type", HTML_HEADERS["content-type"])
        return new Response(`${html}${end}`, { status, ...(statusText ? { statusText } : {}), headers: answer })
      }
      if (!pending.length && !held.length)
        return respond(
          result,
          parts,
          status,
          headers,
          statusText,
          tail,
          policy,
          template,
          undefined,
          undefined,
          transform,
        )
      owned = true
      const swaps = held.length
        ? settleWithin(
            held.map((part) => part.value),
            { timeout: streamTimeout, mask: maskRendered(event), signal: event.request.signal },
          )
        : undefined
      const stop = () => {
        deferred?.stop()
        swaps?.stop()
      }
      try {
        const sources = [
          ...(pending.length ? [resolveScripts(event, app, nonce, deferred!, pending)] : []),
          ...(swaps ? [swapScripts(event, app, held, swaps, nonce)] : []),
        ]
        return await respond(
          result,
          parts,
          status,
          headers,
          statusText,
          tail,
          policy,
          template,
          sources.length === 1 ? sources[0]! : inSettleOrder(sources),
          stop,
          transform,
        )
      } catch (error) {
        stop()
        throw error
      }
    } finally {
      if (!owned) deferred?.stop()
    }
  }

  /** The shell the build stored for the path of `url`. */
  function storedShell(url: URL): Shell | undefined {
    if (baseMoved) return undefined
    const path = stripBase(url.pathname, baseURL)
    const key = path === undefined ? undefined : shellKey(path)
    return key !== undefined && Object.hasOwn(shells, key) ? shells[key] : undefined
  }

  /**
   * The answer of a path whose shell the build stored, once server and route middleware ran: the shell at once, then, as
   * each settles, the resolve script of a deferred hole from this request's loads and the HTML of a server island rendered for
   * this request, then the close. Nothing else the loads give is sent: the shell outside its holes is the build's, and its status
   * and headers are those middleware left, but for `cache-control`: the answer holds the visitor's holes, so it is always
   * `private, no-store`, whatever middleware or a rule set.
   */
  function shellAnswer(
    event: HamurEvent,
    url: URL,
    shell: Shell,
    match: TableMatch,
    chain: LazyRoute[],
    layout: string | undefined,
    ctx: BaseLoaderContext,
    app: AppContext,
  ): Response {
    const headers = new Headers(event.response.headers)
    headers.set("content-type", HTML_HEADERS["content-type"])
    headers.set("cache-control", "private, no-store")
    shellAnswers.add(event)
    const init = {
      status: event.response.status,
      ...(event.response.statusText ? { statusText: event.response.statusText } : {}),
      headers,
    }
    sent.add(event)
    sealResponse(app, ignoredWrite(url))
    if (event.method === "HEAD") return new Response(null, init)
    const nonce = requestNonce(event)
    const deferredHoles = shell.holes.filter(
      (hole): hole is Extract<ShellHole, { kind: "deferred" }> => hole.kind === "deferred",
    )
    const islandHoles = shell.holes.filter(
      (hole): hole is Extract<ShellHole, { kind: "server-island" }> => hole.kind === "server-island",
    )
    const stops: Array<() => void> = []
    let halted = false
    const stop = () => {
      halted = true
      for (const halt of stops) halt()
    }
    const sources: Array<() => Promise<string | undefined>> = []
    if (deferredHoles.length) {
      const resolves = holeValues(event, url, match, chain, layout, ctx, app).then(({ values, errors, failure }) => {
        const entries = deferredEntries(values)
        const size = Math.max(...deferredHoles.map((hole) => hole.id)) + 1
        const raws: Promise<unknown>[] = Array.from({ length: size }, () => Promise.resolve(undefined))
        const roots: string[] = Array.from({ length: size }, () => "payload.data")
        for (const hole of deferredHoles) {
          const found = entries.find((entry) => entry.route === hole.route && entry.key === hole.key)
          const plain = found ? undefined : plainHoleValue(values, hole)
          raws[hole.id] =
            found?.promise ??
            (plain
              ? Promise.resolve(plain.value)
              : Promise.reject(
                  errors.get(hole.route) ??
                    failure ??
                    createError({
                      status: 500,
                      message: `The load of ${hole.route} gave no deferred value${hole.key === undefined ? "" : ` ${hole.key}`} for its shell`,
                    }),
                ))
          roots[hole.id] = formatPath("payload.data", hole.key === undefined ? [hole.route] : [hole.route, hole.key])
        }
        const settling = settleWithin(raws, {
          timeout: streamTimeout,
          mask: maskRendered(event),
          signal: event.request.signal,
        })
        stops.push(settling.stop)
        if (halted) settling.stop()
        return resolveScripts(
          event,
          app,
          nonce,
          { ...settling, ids: new Map(), roots },
          deferredHoles.map((hole) => hole.id),
        )
      })
      let read: (() => Promise<string | undefined>) | undefined
      sources.push(async () => (read ??= await resolves)())
    }
    if (islandHoles.length) {
      let previous: Promise<unknown> = Promise.resolve()
      const renders = islandHoles.map((hole) => {
        const html = previous.then(() => islandHoleHtml(event, hole))
        previous = html.catch(() => {})
        return html
      })
      const islands = settleWithin(renders, {
        timeout: streamTimeout,
        mask: maskRendered(event),
        signal: event.request.signal,
      })
      stops.push(islands.stop)
      const next = islands.settling(islandHoles.map((_, index) => index))
      sources.push(async () => {
        for (let index = await next(); index !== undefined; index = await next()) {
          const settled = settledOf(islands.promises[index]!)
          if (settled?.status === "fulfilled")
            return serverIslandHole(islandHoles[index]!.name, islandHoles[index]!.uid, settled.value as string)
        }
        return undefined
      })
    }
    const read =
      sources.length === 0 ? async () => undefined : sources.length === 1 ? sources[0]! : inSettleOrder(sources)
    let closed = false
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(shell.html))
      },
      async pull(controller) {
        if (closed) return
        let text: string | undefined
        try {
          text = await read()
        } catch (error) {
          stop()
          throw error
        }
        if (closed) return
        if (text !== undefined) return controller.enqueue(encoder.encode(text))
        closed = true
        stop()
        controller.enqueue(encoder.encode(shell.end))
        controller.close()
      },
      cancel() {
        closed = true
        stop()
      },
    })
    return markStreamBody(new Response(body, init))
  }

  /** The value a load gave this request where the build saw a promise, which the hole takes as settled. */
  function plainHoleValue(
    values: Record<string, unknown>,
    hole: { route: string; key?: string },
  ): { value: unknown } | undefined {
    if (!Object.hasOwn(values, hole.route)) return undefined
    const data = values[hole.route]
    if (hole.key === undefined) return { value: data }
    return typeof data === "object" && data !== null && Object.hasOwn(data, hole.key)
      ? { value: (data as Record<string, unknown>)[hole.key] }
      : undefined
  }

  /** This request's data of the chain's and the slots' loads, the error of each route whose load failed, and what stopped the run when it threw. */
  async function holeValues(
    event: HamurEvent,
    url: URL,
    match: TableMatch,
    chain: LazyRoute[],
    layout: string | undefined,
    ctx: BaseLoaderContext,
    app: AppContext,
  ): Promise<{ values: Record<string, unknown>; errors: Map<string, unknown>; failure?: unknown }> {
    const values: Record<string, unknown> = {}
    const errors = new Map<string, unknown>()
    const shared = { shared: sharedContext(app, event) }
    try {
      const runs = await Promise.all([
        loadersOf(event, loaderChain(chain, layout), ctx, shared),
        ...slotLoads(match).map(async (slot) =>
          loadersOf(
            event,
            loaderChain(slot.match.chain, undefined),
            { ...ctx, ...(await slotInput(url, slot.match)) },
            shared,
          ),
        ),
      ])
      for (const outcome of runs.flat()) {
        if (outcome.type === "data") values[outcome.name] = outcome.data
        else if (outcome.type === "error") errors.set(outcome.name, outcome.error)
      }
      return { values, errors }
    } catch (failure) {
      return { values, errors, failure }
    }
  }

  /** The HTML of a shell's server island for this request, from the props the build sealed; it renders as the island endpoint renders it. */
  async function islandHoleHtml(event: HamurEvent, hole: { name: string; p?: string }): Promise<string> {
    const load = serverIslands.get(hole.name)
    if (!load) throw createError({ status: 404, message: `Unknown server island ${hole.name}` })
    const module = await load()
    const props = await sealedServerIslandProps(hole.name, module, await buildId, hole.p, dev)
    return (await renderIsolated(event, `island:${hole.name}`, module, props)).html
  }

  /** The resolve script of each of `pending` as its value settles; a value the serializer refuses is sent as its masked error. */
  function resolveScripts(
    event: HamurEvent,
    app: AppContext | undefined,
    nonce: string | undefined,
    deferred: DeferredValues,
    pending: number[],
  ): () => Promise<string | undefined> {
    const next = deferred.settling(pending)
    const types = app && payloadTypesOf(app)
    const taint = taintCheck(event, dev)
    return async () => {
      const id = await next()
      if (id === undefined) return undefined
      const settled = settledOf(deferred.promises[id]!)!
      const root = deferred.roots[id]!
      try {
        return resolveScript(
          id,
          settled.status === "fulfilled" ? 0 : 1,
          stringify(settled.status === "fulfilled" ? settled.value : settled.reason, root, undefined, types, taint),
          nonce,
          appId,
        )
      } catch (error) {
        return resolveScript(id, 1, stringify(maskRendered(event)(error), root, undefined, types), nonce, appId)
      }
    }
  }

  /** The template and swap script of each deferred part as its value settles; a part whose render throws keeps its fallback. */
  function swapScripts(
    event: HamurEvent,
    app: AppContext | undefined,
    held: NonNullable<RenderResult["deferred"]>,
    swaps: SettlingValues,
    nonce: string | undefined,
  ): () => Promise<string | undefined> {
    const next = swaps.settling(held.map((_, index) => index))
    let defined = false
    return async () => {
      for (let index = await next(); index !== undefined; index = await next()) {
        const html = renderPart(event, held[index]!, swaps.promises[index]!)
        if (html === undefined) continue
        const script = swapScript(
          held[index]!.id,
          app ? placePrehydrateHtml(html, app, nonce) : html,
          nonce,
          !defined,
          appId,
        )
        defined = true
        return script
      }
      return undefined
    }
  }

  /** A deferred part's HTML for its settled value; a throw is masked (and logged) and gives `undefined`. */
  function renderPart(
    event: HamurEvent,
    part: NonNullable<RenderResult["deferred"]>[number],
    promise: Promise<unknown>,
  ): string | undefined {
    const settled = settledOf(promise)!
    try {
      return part.render(settled.status === "fulfilled" ? { value: settled.value } : { error: settled.reason })
    } catch (error) {
      maskRendered(event)(error)
      return undefined
    }
  }

  /** The parts of an answer sent whole, each value awaited within `app.streamTimeout` and rendered in place of its placeholder. */
  async function inPlace(
    event: HamurEvent,
    body: string,
    held: NonNullable<RenderResult["deferred"]>,
  ): Promise<string> {
    const waits = settleWithin(
      held.map((part) => part.value),
      { timeout: streamTimeout, mask: maskRendered(event), signal: event.request.signal },
    )
    try {
      await waits.all()
    } finally {
      waits.stop()
    }
    event.request.signal.throwIfAborted()
    let html = body
    held.forEach((part, index) => {
      const value = renderPart(event, part, waits.promises[index]!)
      if (value !== undefined) html = replaceDeferred(html, part.id, value, appId)
    })
    return html
  }

  /** The decisions made so far as `app.modulePayload.authz`; none without a request context, where the render's `can` answered `false`. */
  function writeDecisions(app: AppContext, event: HamurEvent): void {
    const found = requestContext && payloadDecisions(event)
    const written = app.modulePayload.authz as AuthzDecisions | undefined
    if (found && (!written || written.principal === found.principal)) app.modulePayload.authz = found
  }

  /** Whether the headers of a streamed page, which left before its late decisions were made, let a cache keep it. */
  function keptByHeaders(event: HamurEvent, rule: RouteRule): boolean {
    if (calledNoStore(event)) return false
    const cdn = [...CDN_CACHE_HEADERS, cdnCacheHeader?.toLowerCase()]
    return [...event.response.headers, ...ruleHeaders(rule)].some(
      ([name, value]) =>
        value !== false &&
        (cdn.includes(name.toLowerCase()) ||
          (name.toLowerCase() === "cache-control" && /public|s-maxage|max-age=[1-9]/i.test(value))),
    )
  }

  /** The answers sent whole although the adapter streams: the adapter renders as it would stream and the core reads it to the end, so the document is the streamed one. */
  function sentWhole(event: HamurEvent, rule: RouteRule, cached: boolean): boolean {
    return (
      cached ||
      pageAsks.has(event) ||
      event.request.method === "HEAD" ||
      event.context.htmlLimitedBot === true ||
      rule.prerender === true ||
      isPrerender(event.request) ||
      cachesAnswers(rule)
    )
  }

  /** The template `meta.document` names, none without the key; an unknown name answers 500 as an unknown layout does. */
  function documentTemplateOf(name: unknown): DocumentTemplate | undefined {
    if (name === undefined) return undefined
    const template = typeof name === "string" ? documentTemplates.get(name) : undefined
    if (!template) throw createError({ status: 500, message: `Unknown document "${String(name)}"` })
    return template
  }

  const keptLoaderRoutes = new WeakMap<LazyRoute, LazyRoute>()

  /** The chain's loaders, as one `loader` entry with the names of the routes whose loader ran. */
  /** The layout's loader runs first in the chain, so `parent()` of a page loader with no loader above it gets the layout's data. */
  function loaderChain(chain: LazyRoute[], layout: string | undefined): LoaderRoute[] {
    const route = layout === undefined ? undefined : layoutRoutes.get(layout)
    const kept = keepsImports() ? chain.map((entry) => keptLoaders(entry)) : chain
    return route ? [route, ...kept] : kept
  }

  /** The build's records are shared with the prerender and the dev server, so a kept loader goes on a copy of its route. */
  function keptLoaders(route: LazyRoute): LazyRoute {
    if (!route.loader) return route
    let kept = keptLoaderRoutes.get(route)
    if (!kept) {
      kept = {
        ...route,
        loader: memoImport(route.loader),
        ...(route.sharedLoader ? { sharedLoader: memoImport(route.sharedLoader) } : {}),
      }
      keptLoaderRoutes.set(route, kept)
    }
    return kept
  }

  /** The build asks a page's `x.load.ts` for its `entries`; the answer is `{ entries }` or `{ threw }` in the payload format. */
  async function entriesAnswer(ask: EntriesAsk): Promise<Response> {
    const find = (list: LazyRoute[]): LazyRoute | undefined => {
      for (const route of list) {
        const found = route.name === ask.route ? route : find(route.children)
        if (found) return found
      }
      return undefined
    }
    const headers = { "content-type": "application/json" }
    try {
      const mod = await find(routes)?.loader?.()
      if (typeof mod?.entries !== "function")
        return new Response(stringify({ threw: `route ${ask.route} has no entries` }, "payload"), {
          status: 500,
          headers,
        })
      return new Response(stringify({ entries: await mod.entries({ parent: ask.parent }) }, "payload"), { headers })
    } catch (error) {
      return new Response(stringify({ threw: error instanceof Error ? error.message : String(error) }, "payload"), {
        status: 500,
        headers,
      })
    }
  }

  /** The `headers` exports of the chain's load files, outermost first; the last result sets the answer's names. */
  async function applyRouteHeaders(
    routes: LoaderRoute[],
    outcomes: Array<{ name: string; type: string; data?: unknown }>,
    params: Record<string, string | string[]>,
    error: ErrorPageProps | undefined,
    target: Headers,
  ): Promise<void> {
    let parentHeaders = new Headers()
    for (const [index, route] of routes.entries()) {
      if (!route.sharedLoader || !route.loader) continue
      const mod = await route.loader()
      if (typeof mod.headers !== "function") continue
      const outcome = outcomes.find((entry) => entry.name === route.name && entry.type === "data")
      const last = error !== undefined && index === routes.length - 1
      const result = new Headers(
        await mod.headers({
          data: last ? undefined : outcome?.data,
          parentHeaders,
          ...(last ? { error } : {}),
          params,
        }),
      )
      if (result.has("set-cookie"))
        throw new DiagnosticError(
          "HAMUR_E2107",
          `headers() of ${loadFileOf(route)} returned set-cookie; set a cookie with setCookie in the handler`,
        )
      for (const [name, value] of result) target.set(name, value)
      parentHeaders = result
    }
  }

  /** The load file of `route` from `app/` on, its name when the record has none. */
  function loadFileOf(route: LoaderRoute): string {
    const file = (route as LazyRoute).loaderFile
    return file ? file.slice(file.lastIndexOf("/app/") + 1) : route.name
  }

  /**
   * A `blocking = false` load runs on a view of the request's event with a response of its own, so a status or a
   * header it or a handler it calls writes never reaches the answer; such a write, or its redirect, logs the dev line.
   */
  const detachedLoad =
    (event: HamurEvent) =>
    (route: LoaderRoute): DetachedLoad => {
      const response: HamurEvent["response"] = { status: 200, headers: new Headers() }
      const view = Object.create(event, { response: { value: response, enumerable: true } }) as HamurEvent
      requestMemo(event)
      Object.assign(eventInternals(view), eventInternals(event))
      setFunctionFailure(view, failInProcess(event))
      return {
        context: {
          event: view,
          fetch: requestFetch(view),
          setHeaders(values) {
            for (const [name, value] of Object.entries(values)) response.headers.set(name, value)
          },
        },
        run: (start) => withEvent(view, start),
        end(redirected) {
          const wrote = response.status !== 200 || response.statusText !== undefined || [...response.headers].length > 0
          if (dev && (redirected || wrote))
            log.hamur.warn(
              diagnostic(
                "HAMUR_W2020",
                `load of ${loadFileOf(route)} has blocking = false and cannot redirect or set the status`,
              ),
            )
        },
      }
    }

  const warnedStatic = new Set<string>()
  const staticWindows = new WeakMap<HamurEvent, StaticWindow>()

  interface StaticWindow {
    loads: number
    views: Set<HamurEvent>
    files: Set<string>
    guard: (what: string, stack: string | undefined) => void
    before: ((what: string, stack: string | undefined) => void) | undefined
    unwatch: () => void
  }

  /**
   * The static guard of an `ensureStatic` page's request: a read of the request throws on the prerender and warns once in dev.
   * The page chain and its slots load at once on one request, so it guards the event until the last of them ends; a pending
   * `blocking = false` load keeps only its own view guarded, and a direct read of the request counts only inside that load's context.
   */
  function staticWindow(event: HamurEvent): StaticWindow | undefined {
    const state = eventInternals(event)
    if (state.routeRule?.ensureStatic !== true || !(isPrerender(event.request) || dev)) return undefined
    const open = staticWindows.get(event)
    if (open) return open
    const building = isPrerender(event.request)
    const files = new Set<string>()
    const guard = (what: string, stack: string | undefined) => {
      const message = staticReadMessage([...files], what, stack)
      if (building) {
        addStaticRead(event.request, message)
        throw new DiagnosticError("HAMUR_E2108", message)
      }
      if (warnedStatic.has(message)) return
      warnedStatic.add(message)
      log.hamur.warn(diagnostic("HAMUR_W2021", message))
    }
    const window: StaticWindow = {
      loads: 0,
      views: new Set(),
      files,
      guard,
      before: state.staticGuard,
      unwatch: () => {},
    }
    window.unwatch = watchRequest(event.request, (what, stack) => {
      if (window.loads > 0 || pendingView(window)) guard(what, stack)
    })
    staticWindows.set(event, window)
    return window
  }

  /** Inside a pending `blocking = false` load; without an async context nothing tells it from the render, so any read while one is pending. */
  function pendingView(window: StaticWindow): boolean {
    if (window.views.size === 0) return false
    if (!requestContext) return true
    const current = requestStore()?.event
    return current !== undefined && window.views.has(current)
  }

  function settleStatic(event: HamurEvent, window: StaticWindow): void {
    if (window.loads > 0) return
    const state = eventInternals(event)
    if (state.staticGuard === window.guard) state.staticGuard = window.before
    if (window.views.size > 0) return
    staticWindows.delete(event)
    window.unwatch()
  }

  function guardStatic(event: HamurEvent, chain: LoaderRoute[]): () => void {
    const window = staticWindow(event)
    if (!window) return () => {}
    for (const route of chain) if ((route as LazyRoute).loaderFile) window.files.add(loadFileOf(route))
    if (window.loads++ === 0) eventInternals(event).staticGuard = window.guard
    let closed = false
    return () => {
      if (closed) return
      closed = true
      window.loads--
      settleStatic(event, window)
    }
  }

  /** `detachedLoad`, whose view stays guarded until the `blocking = false` load settles. */
  const guardedDetachedLoad =
    (event: HamurEvent) =>
    (route: LoaderRoute): DetachedLoad => {
      const job = detachedLoad(event)(route)
      const window = staticWindow(event)
      if (!window) return job
      const view = job.context.event!
      if ((route as LazyRoute).loaderFile) window.files.add(loadFileOf(route))
      eventInternals(view).staticGuard = window.guard
      window.views.add(view)
      return {
        ...job,
        end(redirected) {
          window.views.delete(view)
          settleStatic(event, window)
          job.end(redirected)
        },
      }
    }

  async function loadersOf(
    event: HamurEvent,
    chain: LoaderRoute[],
    ctx: BaseLoaderContext,
    extra: Pick<RunLoadersOptions, "shared"> = {},
  ) {
    const options = { fetchDependency, detached: guardedDetachedLoad(event), ...extra }
    const release = guardStatic(event, chain)
    try {
      if (!serverTiming) return await runLoaders(chain, ctx, options)
      const begin = performance.now()
      const outcomes = await runLoaders(chain, ctx, options)
      if (outcomes.length)
        addServerTiming(event, "loader", performance.now() - begin, outcomes.map((outcome) => outcome.name).join(","))
      return outcomes
    } finally {
      release()
    }
  }

  async function timed<T>(event: HamurEvent, name: string, work: () => Promise<T>): Promise<T> {
    const begin = performance.now()
    try {
      return await work()
    } finally {
      addServerTiming(event, name, performance.now() - begin)
    }
  }

  /** `total` last, after an answer's own `Server-Timing` value. */
  function withServerTiming(response: Response, event: HamurEvent, start: number): Response {
    addServerTiming(event, "total", performance.now() - start)
    return withHeaders(response, [["server-timing", serverTimingValue(event, response.headers.get("server-timing"))!]])
  }

  /** The trace of a sampled request, else `undefined`: every span call site checks this one value. */
  const sampledTrace = (event: HamurEvent): TraceState | undefined => {
    const trace = eventTrace(event)
    return trace?.span ? trace : undefined
  }

  const traceMeta = (trace: TraceState) =>
    `<meta name="traceparent" content="${formatTraceparent(trace.traceId!, trace.span!.spanId, true)}">`

  /** A thrown redirect or rewrite is navigation, not a failure: the span ends before it, so it records no exception. */
  async function notFailedByRedirect<T>(span: RecordingSpan, work: () => T | Promise<T>): Promise<T> {
    try {
      return await work()
    } catch (error) {
      if (isRedirect(error) || isRewrite(error)) span.end()
      throw error
    }
  }

  /** `route middleware <name>` spans around the modules' middleware records. */
  function tracedMiddleware(trace: TraceState | undefined): MiddlewareRecord[] {
    if (!trace) return middleware
    return middleware.map((record) => {
      const { load } = record
      return {
        ...record,
        load: async () => {
          const mod = await load()
          const fn = mod.default
          if (typeof fn !== "function") return mod
          const attributes = { "hamur.middleware": record.name }
          return {
            ...mod,
            default: (...args: unknown[]) =>
              inSpan(trace, `route middleware ${record.name}`, attributes, (span) =>
                notFailedByRedirect(span, () => fn(...args)),
              ),
          }
        },
      }
    })
  }

  /** `loader <route name>` spans around each loader of the chain. */
  function tracedLoaders(trace: TraceState | undefined, chain: LoaderRoute[]): LoaderRoute[] {
    if (!trace) return chain
    return chain.map((route) => {
      const { loader } = route
      if (!loader) return route
      return {
        ...route,
        loader: async () => {
          const mod = await loader()
          const load = mod.load
          if (typeof load !== "function") return mod
          return {
            ...mod,
            load: (ctx: LoaderContext) =>
              inSpan(trace, `loader ${route.name}`, { "hamur.route.name": route.name }, (span) =>
                notFailedByRedirect(span, () => load(ctx)),
              ),
          }
        },
      }
    })
  }

  /** The head with the `csp-nonce` meta, the import map, the early importer and the speculation rules after its leading charset and viewport metas. */
  function documentTags(
    event: HamurEvent,
    head: string[],
    nonce: string | undefined,
    bare = !scripts,
    speculationTag = "",
  ): string[] {
    const tags =
      siteOf(event)?.indexable === false ? [...head.filter((tag) => !ROBOTS_META.test(tag)), NOINDEX_META] : head
    if (bare) return withImportMap(tags, speculationTag)
    return nonce
      ? withImportMap(
          tags,
          nonceMeta(nonce),
          importMapTag(importMapSource, nonce),
          earlyText ? startTriggerScript(earlyText, nonce) : "",
          speculationTag,
        )
      : withImportMap(tags, importMap, earlyTag, speculationTag)
  }

  type DocumentPolicy = { header?: [string, string]; meta?: string; recorded?: ReadonlySet<string>; path: string }

  /** How a document's inline scripts are allowed under `server.csp`; a nonce the app set wins, and `nonce` makes one when there is none. */
  function documentMode(event: HamurEvent, cached: boolean): "nonce" | "hash" | undefined {
    if (!csp) return undefined
    if (requestNonce(event)) return "nonce"
    const mode = csp.mode === "auto" ? (cached || isPrerender(event.request) ? "hash" : "nonce") : csp.mode
    if (mode === "nonce") event.context.nonce = createNonce()
    return mode
  }

  /**
   * A hash document lists the import map, the `useHead` scripts and the adapter's, each recorded where it is written; a
   * prerendered one carries a `<meta>`. With `build.sri` the digests of the entry and its `modulepreload` links join them.
   */
  async function documentPolicy(
    event: HamurEvent,
    mode: "nonce" | "hash",
    nonce: string | undefined,
    head: HeadRender,
    adapterHashes: readonly string[],
    bare: boolean,
    path: string,
    assets: { entry: string; js: string[] },
  ): Promise<DocumentPolicy> {
    if (mode === "nonce") return { header: [cspHeader!, cspPolicy(csp!, { nonce })], path }
    const integrity = [
      ...new Set([
        ...(bare ? [] : [assets.entry, ...assets.js]).flatMap((url) =>
          manifest.integrity?.[url] ? [`'${manifest.integrity[url]}'`] : [],
        ),
        ...scriptDigestsOf(head),
      ]),
    ]
    const hashes = new Set<string>()
    if (importMapSource && !bare) hashes.add(await (importMapHash ??= cspHash(importMapSource)))
    if (earlyText && !bare) hashes.add(await (earlyHash ??= cspHash(earlyText)))
    for (const text of inlineScriptsOf(head)) hashes.add(await cspHash(text))
    for (const hash of adapterHashes) hashes.add(hash)
    const listed = [...hashes]
    const styleHashes = await Promise.all([...new Set(inlineStylesOf(head))].map((text) => cspHash(text)))
    if (isPrerender(event.request))
      return csp!.reportOnly
        ? { path }
        : { meta: cspMetaTag(cspPolicy(csp!, { hashes: listed, styleHashes, integrity }, true)), path }
    const recorded = dev
      ? new Set([...listed, ...(await (devScriptHashes ??= Promise.all(devScripts.map(cspHash))))])
      : undefined
    return {
      header: [cspHeader!, cspPolicy(csp!, { hashes: listed, styleHashes, integrity })],
      ...(recorded ? { recorded } : {}),
      path,
    }
  }

  /** `hamur dev`: one warning per path for an inline script of a hash document that Hamur and the adapter did not write. */
  async function warnUnrecorded(html: string, policy: DocumentPolicy): Promise<void> {
    if (!policy.recorded || scannedPaths.has(policy.path)) return
    if (!(await hasUnrecordedScript(html, policy.recorded))) return
    scannedPaths.add(policy.path)
    log.hamur.warn(
      diagnostic(
        "HAMUR_W2022",
        `${policy.path} has an inline <script> that the hash policy does not allow (Hamur and the adapter did not write it); move it to a file or into useHead`,
      ),
    )
  }

  /** `transform`: the `render:stream` hooks; a document sent whole is read through them to its end. */
  async function respond(
    result: RenderResult,
    parts: RenderHtmlParts,
    status: number,
    extra?: Headers,
    text?: string,
    tail?: () => string,
    policy?: DocumentPolicy,
    template?: DocumentTemplate,
    scripts?: () => Promise<string | undefined>,
    stop?: () => void,
    transform?: (stream: ReadableStream<Uint8Array>) => Promise<ReadableStream<Uint8Array>>,
  ): Promise<Response> {
    const headers = new Headers(extra)
    headers.set("content-type", HTML_HEADERS["content-type"])
    if (parts.nonce) headers.set("cache-control", "no-store")
    if (policy?.header && !headers.has("content-security-policy") && !headers.has(policy.header[0]))
      for (const [name, value] of [policy.header, ...reportingHeader]) headers.set(name, value)
    const start = documentStart(parts, rootId, root, template)
    const end = (close = true) => {
      const late = tail?.()
      return documentEnd(
        late ? { ...parts, bodyAppend: [...parts.bodyAppend, late] } : parts,
        result.teleports,
        teleport,
        root,
        template,
        close,
      )
    }
    const mark = (response: Response) => (parts.nonce ? markNonce(response) : response)
    const init = { status, ...(text ? { statusText: text } : {}), headers }
    if (typeof result.body === "string" && !scripts) {
      const html = `${start}${parts.body}${end()}`
      if (policy?.recorded) await warnUnrecorded(html, policy)
      return mark(
        markReadyBody(
          new Response(transform ? await new Response(await transform(oneChunk(html))).text() : html, init),
        ),
      )
    }
    let body = typeof result.body === "string" ? oneChunk(parts.body) : result.body
    if (typeof result.body !== "string" && !scripts && !transform && typeof setImmediate === "function") {
      const drained = await drainIfReady(result.body)
      if ("stream" in drained) body = drained.stream
      else {
        const html = new Blob([start, ...(drained.chunks as BlobPart[]), end()])
        if (policy?.recorded) await warnUnrecorded(await html.text(), policy)
        return mark(markReadyBody(new Response(html, init)))
      }
    }
    const source: { cancel?: (reason: unknown) => void } = {}
    const answer = async (stream: ReadableStream<Uint8Array>) => {
      let piped = stream
      if (transform) {
        try {
          piped = await transform(stream)
        } catch (error) {
          source.cancel?.(error)
          stop?.()
          throw error
        }
      }
      const response = markStreamBody(mark(new Response(piped, init)))
      answerSources.set(response, source.cancel!)
      return response
    }
    if (!scripts) return answer(relay(body, start, end, undefined, undefined, source))
    let closed = false
    const rest = async () => {
      if (closed) return undefined
      const script = await scripts()
      if (script !== undefined) return script
      closed = true
      return documentClose(template)
    }
    return answer(relay(body, start, () => end(false), stop, rest, source))
  }

  /** What stops a streamed document's source and deferred values, for a `render:response` hook that locked its body and threw. */
  const answerSources = new WeakMap<Response, (reason: unknown) => void>()

  /** The document through each `render:stream` hook in order; a stream a hook left unread is cancelled. */
  async function streamHooks(
    source: ReadableStream<Uint8Array>,
    event: HamurEvent,
    route: ResolvedRoute,
  ): Promise<ReadableStream<Uint8Array>> {
    let stream = source
    try {
      await hookEach(hooks, "render:stream", async (hook) => {
        const next = await hook(stream, { event, route })
        if (!next || next === stream) return
        if (!stream.locked) void stream.cancel().catch(() => {})
        stream = next
      })
    } catch (error) {
      if (!stream.locked) void stream.cancel(error).catch(() => {})
      throw error
    }
    return stream
  }

  /**
   * A page's document or error page through each `render:response` hook. A throw is reported and leaves the answer as
   * it was, unless the hook read or locked its body: then it is rethrown and the error page answers.
   */
  async function responseHooks(response: Response, event: HamurEvent): Promise<Response> {
    if ((response.status >= 300 && response.status < 400) || !hasHook(hooks, "render:response")) return response
    let answer = response
    await hookEach(hooks, "render:response", async (hook) => {
      let next: Response | void
      try {
        next = await hook(answer, { event })
      } catch (error) {
        if (answer.bodyUsed || answer.body?.locked) {
          answerSources.get(answer)?.(error)
          throw error
        }
        await report(error, event, "hook", { handled: false })
        return
      }
      if (!next || next === answer) return
      if (answer.body && next.body !== answer.body && !answer.bodyUsed && !answer.body.locked)
        void answer.body.cancel().catch(() => {})
      if (isStreamBody(answer) && next.body) markStreamBody(next)
      if (hasNonce(answer)) markNonce(next)
      answer = next
    })
    return answer
  }

  /** An error page answers a page request, not a server route, a handler call or a `/_hamur/*` endpoint. */
  function answersPage(request: Request, url: URL): boolean {
    const path = stripBase(url.pathname, baseURL)
    if (path === undefined || path.startsWith("/_hamur/")) return false
    try {
      return !matchServerRoute(request, url, { negotiated: false })
    } catch {
      return false
    }
  }

  /** `getCallContext`: from the URL and the id table alone, so server middleware can read it. */
  function actionCallOf(request: Request): ReturnType<typeof getCallContext> {
    try {
      const url = new URL(request.url)
      const id = functionIdOf(url.pathname)
      if (id !== undefined) {
        const entry = serverFunctions.get(id)
        return entry && { name: entry.name, calledFrom: "fetch" }
      }
      const routed = serverRouter.match(url.pathname, request.method)?.route.fn
      if (routed) return { name: routed.name, calledFrom: "route" }
      const called = request.method === "POST" ? url.searchParams.get(FORM_KEY) : null
      if (called === null || serverRouter.match(url.pathname, request.method)) return undefined
      const entry = serverFunctions.get(called.split(":", 1)[0]!)
      return entry && table.match(url.pathname) ? { name: entry.name, calledFrom: "form" } : undefined
    } catch {
      return undefined
    }
  }

  /** The function label the request log writes for a call. */
  function functionLabelOf(pathname: string): string | undefined {
    const id = functionIdOf(pathname)
    return id === undefined ? undefined : serverFunctions.get(id)?.label
  }

  /** The endpoints that run code by id, whose every answer carries the build id. */
  function runsCode(path: string | undefined): boolean {
    return (
      path !== undefined &&
      (path.startsWith(FUNCTION_PREFIX) ||
        serverComponentNameOf(path) !== undefined ||
        serverIslandNameOf(path) !== undefined)
    )
  }

  function functionIdOf(pathname: string): string | undefined {
    const path = stripBase(pathname, baseURL)
    return path?.startsWith(FUNCTION_PREFIX) ? path.slice(FUNCTION_PREFIX.length) : undefined
  }

  /** The `function:error` hooks may choose what the caller sees; then the error is logged and reported once. */
  function functionFailure(event: HamurEvent, id: string, name: string | undefined) {
    return async (raw: unknown, handled: boolean): Promise<HamurError> => {
      if (shownErrors.has(raw as object)) return raw as HamurError
      let shown: HamurError | undefined
      if (name !== undefined && !leftOut(raw, event)) {
        try {
          shown = (await hookResults(hooks, "function:error", raw, { id, name, event })).find((result) =>
            isHamurError(result),
          )
        } catch (hookError) {
          await report(hookError, event, "hook", { handled: false })
        }
      }
      const error = shown
        ? createError({ status: shown.status, statusText: shown.statusText, message: shown.message, data: shown.data })
        : shownError(raw)
      await report(raw, event, "function", { handled, masked: { status: error.status, message: error.message } })
      shownErrors.add(error)
      return error
    }
  }

  /** A handler's throw in process fails as at the endpoint. */
  function failInProcess(event: HamurEvent): Parameters<typeof setFunctionFailure>[1] {
    return (raw, fn) =>
      functionFailure(event, fn.id, serverFunctions.get(fn.id)?.name ?? jsonRpcMethodName(fn))(raw, true)
  }

  /** The run of a handler with its `function` timing and span. */
  function measuredRun<T>(event: HamurEvent, label: string, work: () => Promise<T>): Promise<T> {
    const timedWork = serverTiming ? () => timed(event, "function", work) : work
    const trace = sampledTrace(event)
    return trace ? inSpan(trace, `function ${label}`, { "hamur.function": label }, timedWork) : timedWork()
  }

  /** One call of a handler; a redirect or `fail()`, thrown or returned, comes back as a value. */
  async function callFunction(
    fn: Handler<unknown, unknown>,
    batch: boolean,
    input: unknown,
    on: HamurEvent,
    clientContext: Record<string, unknown>,
    values?: Record<string, unknown>,
    source?: InputSource,
  ): Promise<unknown> {
    try {
      if (!batch) return await runServerFunction(fn, input, on, clientContext, values, source)
      const [outcome] = await runBatchFunction(fn, [input], on, clientContext, values)
      if ("error" in outcome!) throw outcome.error
      return outcome!.value
    } catch (error) {
      if (!isRedirect(error) && !isActionFailure(error)) throw error
      return error
    }
  }

  /** A `Response`, stream or file answers for itself, at the endpoint and on a form post. */
  function directAnswer(
    event: HamurEvent,
    value: unknown,
    status: number,
    init: Headers,
    failed: ReturnType<typeof functionFailure>,
  ): Response | undefined {
    if (value instanceof Response) {
      const headers = new Headers(value.headers)
      headers.set("x-hamur-fn", "response")
      return new Response(value.body, { status: value.status, statusText: value.statusText, headers })
    }
    if (isStreamResult(value)) {
      const taint = taintCheck(event, dev)
      const answer = streamAnswer(event, value, {
        fail: (raw) => failed(raw, false),
        encode: (item, root) => stringify(item, root, undefined, undefined, taint),
      })
      const headers = new Headers(init)
      for (const [name, field] of answer.headers) headers.set(name, field)
      headers.set("x-hamur-fn", "stream")
      return markStreamBody(new Response(answer.body, { status: 200, headers }))
    }
    return value instanceof Blob ? fileAnswer(value, status, init) : undefined
  }

  /** The errors `functionRoute` already reported, each with what its handler threw, so the catch of `handle` only answers them, with the handler's stack in dev. */
  const reportedErrors = new WeakMap<object, unknown>()
  const routeHandlers = new WeakMap<LazyServerRoute, EventHandler>()

  /** A `route`'s record as a handler, the id path's steps with the route's input and answer. */
  function routeHandler(route: LazyServerRoute): EventHandler {
    let handler = routeHandlers.get(route)
    if (!handler) routeHandlers.set(route, (handler = eventHandler((event) => functionRoute(event, route, route.fn))))
    return handler
  }

  async function functionRoute(
    event: HamurEvent,
    route: LazyServerRoute,
    info: NonNullable<LazyServerRoute["fn"]>,
  ): Promise<Response> {
    const failed = functionFailure(event, info.id, info.name)
    const url = new URL(event.request.url)
    try {
      at(event, "function")
      const fn = (await route.handler()).default
      if (!isServerFunction(fn))
        throw new DiagnosticError("HAMUR_E2105", `${route.file ?? route.path} is not defined with defineHandler`)
      const { options, meta } = functionInternals(fn)
      if (dev && !checkedRoutes.has(route)) {
        checkHandlerRoute(route, options.input)
        checkedRoutes.add(route)
      }
      const label = meta?.label ?? info.name
      const answered = async (): Promise<Response> => {
        const { input, source } = await routeInput(event, event.params ?? {}, info.raw, route.path)
        const run = (on: HamurEvent) =>
          measuredRun(on, label, () => callFunction(fn, false, input, on, {}, undefined, source))
        const answerOf = (value: unknown, status: number, init: Headers): Response => {
          if (isRedirect(value)) return redirectResponse(answerable(value, event, url), new Headers(init))
          if (isActionFailure(value)) return answerOf(value.data, value.status, init)
          if (value instanceof Response) return toResponse(value, event)
          if (isHtmlString(value)) {
            event.response.status = status
            return toResponse(value, event)
          }
          if (value === null || value === undefined)
            return new Response(null, { status: status === (info.status ?? 200) ? 204 : status, headers: init })
          if (isStreamResult(value)) {
            const taint = taintCheck(event, dev)
            const answer = streamAnswer(event, value, {
              fail: (raw) => failed(raw, false),
              encode: (item, root) => (root === "chunk" ? routeJson(item, label, taint) : JSON.stringify(item)),
            })
            const headers = new Headers(init)
            for (const [name, field] of answer.headers) headers.set(name, field)
            return markStreamBody(new Response(answer.body, { status, headers }))
          }
          if (value instanceof Blob) {
            const answer = fileAnswer(value, status, init)
            answer.headers.delete("x-hamur-fn")
            return answer
          }
          const headers = new Headers(init)
          headers.set("content-type", JSON_TYPE)
          return markSerializedJson(
            new Response(event.request.method === "HEAD" ? null : routeJson(value, label, taintCheck(event, dev)), {
              status,
              headers,
            }),
          )
        }
        const statusOf = (current: number) => (current === 200 ? (info.status ?? 200) : current)
        const routeCache = options.method === "GET" && "cache" in options && options.cache ? options.cache : undefined
        const bypass =
          routeCache !== undefined &&
          (isDraftRequest(event) || (await cacheHooks(routeCache, "defineHandler cache").bypass([input, event])))
        if (bypass && routeCache) markCacheBypass(event, routeCache.statusHeader)
        if (routeCache && !bypass) {
          return await cachedFunction(
            event,
            info.id,
            { name: info.name },
            fn,
            input,
            routeCache,
            run,
            answerOf,
            false,
            { encode: (value, on) => routeJson(value, label, taintCheck(on, dev)), status: statusOf },
          )
        }
        const value = await run(event)
        if (!info.raw) return answerOf(value, statusOf(event.response.status), event.response.headers)
        if (isRedirect(value) || isActionFailure(value)) return answerOf(value, 302, event.response.headers)
        event.response.status = statusOf(event.response.status)
        return toResponse(value, event)
      }
      if (options.timeout !== undefined) armDeadline(event, options.timeout)
      return await withinDeadline(event, answered())
    } catch (raw) {
      if (isDeadlineError(event, raw)) throw raw
      const error = await failed(raw, true)
      reportedErrors.set(error, raw)
      throw error
    }
  }

  /** The 409 on the event's response headers; route rules do not replace its `no-store`. */
  function skewOf(event: HamurEvent, extra: Record<string, string> = {}): Response {
    noStoreAnswers.add(event)
    const headers = new Headers(event.response.headers)
    for (const [name, value] of Object.entries(extra)) headers.set(name, value)
    return skewAnswer(headers)
  }

  type FunctionReply = "value" | "redirect" | "error" | "batch" | "failure"

  function functionReply(
    event: HamurEvent,
    kind: FunctionReply,
    body: Record<string, unknown>,
    status: number,
    init: Headers,
  ): Response {
    const headers = new Headers(init)
    headers.set("content-type", JSON_TYPE)
    headers.set("x-hamur-fn", kind)
    return new Response(stringify(body, "function", undefined, undefined, taintCheck(event, dev)), { status, headers })
  }

  /** `<baseURL>_hamur/fn/<id>`; every answer carries `x-hamur-fn`, and an unknown id asked by a client of another build the 409. */
  async function serverFunction(event: HamurEvent, id: string): Promise<Response> {
    const { request } = event
    const reply = (
      kind: FunctionReply,
      body: Record<string, unknown>,
      status: number,
      init: Headers = event.response.headers,
    ) => functionReply(event, kind, body, status, init)
    const entry = serverFunctions.get(id)
    const failed = functionFailure(event, id, entry?.name)
    try {
      at(event, "function")
      if (!entry) {
        if (fromOtherBuild(request, await buildId, dev)) return skewOf(event, { "x-hamur-fn": "reload" })
        throw createError({ status: 404 })
      }
      const methods = entry.method === "GET" ? ["GET", "HEAD"] : ["POST"]
      if (!methods.includes(request.method)) {
        event.response.headers.set("allow", methods.join(", "))
        throw createError({ status: 405 })
      }
      const fn = await entry.load()
      if (!isServerFunction(fn))
        throw new DiagnosticError("HAMUR_E2105", `${entry.label} is not defined with defineHandler`)
      const { options } = functionInternals(fn)
      const answered = async (): Promise<Response> => {
        if (
          isPrerender(request) &&
          request.headers.get(PRERENDER_INPUTS_HEADER) === "inputs" &&
          "prerender" in options
        ) {
          const listed = typeof options.prerender === "object" ? await options.prerender.inputs?.() : undefined
          return reply("value", { value: listed ?? [] }, 200)
        }
        const input = await readFunctionInput(event, eventInternals(event).maxBodySize, options.form)
        const clientContext = readClientContext(event)
        const batchSize = request.headers.get(BATCH_HEADER)
        if (
          batchSize !== null &&
          (!options.batch ||
            !/^[1-9]\d{0,2}$/.test(batchSize) ||
            Number(batchSize) > MAX_BATCH ||
            !Array.isArray(input) ||
            input.length !== Number(batchSize))
        ) {
          throw createError({ status: 400, message: "Invalid function input" })
        }
        const measured = <T>(work: () => Promise<T>) => measuredRun(event, entry.label, work)
        const run = (on: HamurEvent) =>
          measured(() => callFunction(fn, options.batch === true, input, on, clientContext))
        if (batchSize !== null) {
          const outcomes = await measured(() => runBatchFunction(fn, input as unknown[], event, clientContext))
          const seen = new Map<unknown, Promise<HamurError>>()
          const failedOnce = (raw: unknown) => {
            let shown = seen.get(raw)
            if (!shown) seen.set(raw, (shown = failed(raw, true)))
            return shown
          }
          const results = await Promise.all(
            outcomes.map(async (outcome) => {
              const result = "value" in outcome ? outcome.value : outcome.error
              if (isActionFailure(result)) return { failure: result.data, status: result.status }
              if ("value" in outcome) return { value: outcome.value }
              if (isRedirect(outcome.error)) {
                try {
                  const answered = answerable(outcome.error, event, new URL(request.url))
                  return { redirect: answered.to, ...redirectFlags(answered) }
                } catch (error) {
                  return { error: await failedOnce(error) }
                }
              }
              return { error: await failedOnce(outcome.error) }
            }),
          )
          return reply("batch", { results, ...(await exposedDecisions(event)) }, 200)
        }
        const answerOf = (value: unknown, status: number, init: Headers): Response => {
          if (isRedirect(value)) {
            const answered = answerable(value, event, new URL(request.url))
            return reply("redirect", { redirect: answered.to, ...redirectFlags(answered) }, 200, init)
          }
          if (isActionFailure(value)) return reply("failure", { failure: value.data }, value.status, init)
          return directAnswer(event, value, status, init, failed) ?? reply("value", { value }, status, init)
        }
        const cacheOptions =
          "cache" in options && options.cache
            ? options.cache
            : "prerender" in options && options.prerender
              ? DEFAULT_PRERENDER_CACHE
              : undefined
        const bypass =
          !options.batch &&
          cacheOptions !== undefined &&
          (isDraftRequest(event) || (await cacheHooks(cacheOptions, "defineHandler cache").bypass([input, event])))
        if (bypass && cacheOptions && (request.method === "GET" || request.method === "HEAD"))
          markCacheBypass(event, cacheOptions.statusHeader)
        if (!options.batch && cacheOptions && !bypass)
          return await cachedFunction(
            event,
            id,
            entry,
            fn,
            input,
            cacheOptions,
            run,
            answerOf,
            !("cache" in options && options.cache),
          )
        const value = await run(event)
        const status = event.response.status
        if ("live" in options && options.live && isStreamResult(value)) {
          const response = answerOf(untilFirstValue(event, value), status, event.response.headers)
          response.headers.set("cache-control", "no-store")
          return response
        }
        if (isValueResult(value)) {
          const extra = { ...(await readsOf(event)), ...(await exposedDecisions(event)) }
          if (Object.keys(extra).length)
            return reply("value", { value, ...extra }, status, refreshedHeaders(event.response.headers))
        }
        return answerOf(value, status, event.response.headers)
      }
      if (options.timeout !== undefined) armDeadline(event, options.timeout)
      return await withinDeadline(event, answered())
    } catch (raw) {
      if (isDeadlineError(event, raw)) throw raw
      return await errorReply(raw)
    }

    /** A throw while writing the error itself (a tainted value in its data) answers the error made from that throw. */
    async function errorReply(raw: unknown, last = false): Promise<Response> {
      const error = await failed(raw, true)
      try {
        return reply("error", { error }, error.status)
      } catch (again) {
        return last ? reply("error", { error: createError({ status: 500 }) }, 500) : errorReply(again, true)
      }
    }
  }

  /** A live handler's `timeout` bounds the time to its first value; the stream after it runs on, and its end aborts the call's `ctx.signal`. */
  function untilFirstValue(
    event: HamurEvent,
    source: ReadableStream<unknown> | AsyncIterable<unknown>,
  ): AsyncIterable<unknown> {
    const bounded: AsyncIterable<unknown> = {
      [Symbol.asyncIterator]() {
        const iterator = (source as AsyncIterable<unknown>)[Symbol.asyncIterator]()
        let first = true
        return {
          async next() {
            try {
              const step = await (first ? withinDeadline(event, iterator.next()) : iterator.next())
              if (first) clearDeadline(event)
              first = false
              if (step.done) abortCalls(source)
              return step
            } catch (error) {
              abortCalls(source)
              throw error
            }
          },
          return(value?: unknown) {
            abortCalls(source)
            return iterator.return?.(value) ?? Promise.resolve({ done: true as const, value })
          },
        }
      },
    }
    return wrapsStream(bounded, source)
  }

  type FilledAnswer = { status: number; headers: [string, string][]; body: string }
  type LiveAnswer = { live: unknown; status: number; headers: Headers }
  const isLiveAnswer = (value: FilledAnswer | LiveAnswer): value is LiveAnswer => "live" in value
  const isFilledAnswer = (value: unknown): value is FilledAnswer => {
    if (typeof value !== "object" || value === null) return false
    const { status, headers, body } = value as FilledAnswer
    return (
      Number.isInteger(status) &&
      typeof body === "string" &&
      Array.isArray(headers) &&
      headers.every(
        (pair) =>
          Array.isArray(pair) && pair.length === 2 && typeof pair[0] === "string" && typeof pair[1] === "string",
      )
    )
  }
  const functionCaches = new WeakMap<object, ReturnType<typeof createCache<FilledAnswer | LiveAnswer>>>()
  const liveOwners = new WeakMap<LiveAnswer, HamurEvent>()

  /**
   * A cached `GET` function. The middleware and the handler run on a cache fork that carries only the
   * `varies` headers, keyed by `<id>:<stringify(input)>`, the `varies` values and `x-hamur-context`; a value answer
   * with a 2xx status and no cookie is stored, any other answer goes to the caller that ran it.
   */
  async function cachedFunction(
    event: HamurEvent,
    id: string,
    entry: Pick<ServerFunctionEntry, "name">,
    fn: Handler<unknown, unknown>,
    input: unknown,
    options: HandlerCache,
    run: (on: HamurEvent) => Promise<unknown>,
    answerOf: (value: unknown, status: number, init: Headers) => Response,
    byBuild = false,
    route?: { encode(value: unknown, on: HamurEvent): string; status(current: number): number },
  ): Promise<Response> {
    const { request } = event
    const varies = (options.varies ?? []).map((name) => name.toLowerCase()).sort()
    const allow = keyAllow(options, "defineHandler cache")
    const swr = options.swr ?? false
    let cache = functionCaches.get(fn)
    if (!cache)
      functionCaches.set(
        fn,
        (cache = createCache<FilledAnswer | LiveAnswer>(
          "functions",
          functionInternals(fn).options.handler,
          { ...options, swr },
          isFilledAnswer,
          entry.name,
          "defineHandler cache",
        )),
      )
    const produce = async (signal?: AbortSignal, fill?: CacheFill): Promise<FilledAnswer | LiveAnswer> => {
      const fork = cacheFork(event, varies, signal, fill, undefined, allow)
      eventInternals(fork).actionCall = eventInternals(event).actionCall
      setFunctionFailure(fork, failInProcess(fork))
      const value = await withEvent(fork, () => run(fork))
      adoptSessionHeaderUse(event, fork)
      if (fill?.noStore) markNoStore(event)
      const { status, headers } = fork.response
      const answered = route ? route.status(status) : status
      const plain =
        !isRedirect(value) &&
        !isActionFailure(value) &&
        !(value instanceof Response) &&
        !(value instanceof Blob) &&
        !isStreamResult(value) &&
        !(route && (value === null || value === undefined))
      if (
        plain &&
        !fill?.noStore &&
        status >= 200 &&
        status < 300 &&
        !headers.has("set-cookie") &&
        !sessionHeaderUse(fork).sent.length
      ) {
        const body = route
          ? route.encode(value, fork)
          : stringify({ value }, "function", undefined, undefined, taintCheck(fork, dev))
        return {
          status: answered,
          headers: await withValidators([...headers], new TextEncoder().encode(body), Date.now()),
          body,
        }
      }
      const live: LiveAnswer = { live: value, status: answered, headers }
      liveOwners.set(live, event)
      return live
    }
    const release = (value: FilledAnswer | LiveAnswer) => {
      if (!isLiveAnswer(value)) return
      const { live } = value
      if (live instanceof Response) void live.body?.cancel().catch(() => {})
      else if (live instanceof ReadableStream) void live.cancel().catch(() => {})
      else if (isStreamResult(live)) void Promise.resolve(live[Symbol.asyncIterator]().return?.()).catch(() => {})
    }
    const keyFork = cacheFork(event, varies, undefined, undefined, undefined, allow)
    const inputKey = options.getKey ? await options.getKey(input, keyFork) : stringify(input, "input")
    const tags = [...(await cache.tags([input, keyFork])), ...implicitTags(appPath(event))]
    const key = [
      `${route ? "route:" : ""}${getRequestURL(event).host}\n${byBuild ? `${await buildId}:` : ""}${id}:${inputKey}`,
      varies.map((name) => `\n${name}: ${request.headers.get(name) ?? ""}`).join("") +
        (allow?.cookies ? `\ncookie: ${keyFork.request.headers.get("cookie") ?? ""}` : "") +
        variantKey(event.context),
      route ? "" : (request.headers.get(CONTEXT_HEADER) ?? ""),
    ]
    if (await cacheHooks(options, "defineHandler cache").invalidate([input, event])) await cache.remove(key)
    const answer: { life?: CacheLife; tags?: string[]; rescued?: boolean } = {}
    let status: CacheStatus = "MISS"
    const statusName = statusHeaderName(options.statusHeader)
    let filled = await cache.get(
      key,
      produce,
      (promise) => event.waitUntil(promise),
      (error) => void reportError(event, error, "cache", { handled: false }),
      (value) => !isLiveAnswer(value),
      release,
      serverTiming ? (stale) => addServerTiming(event, "cache", undefined, stale ? "stale" : "hit") : undefined,
      tags,
      (life, tags, answeredStatus, _entry, rescued) => {
        Object.assign(answer, { life, tags, rescued })
        status = answeredStatus
      },
    )
    if (isLiveAnswer(filled) && liveOwners.get(filled) !== event) filled = await produce()
    if (isLiveAnswer(filled)) status = "MISS"
    noteCacheState(request, status === "MISS" ? "miss" : status === "STALE" ? "stale" : "hit")
    const headers = new Headers(event.response.headers)
    for (const [name, value] of filled.headers)
      name === "set-cookie" ? headers.append(name, value) : headers.set(name, value)
    if (isLiveAnswer(filled)) return withCacheStatus(answerOf(filled.live, filled.status, headers), statusName, status)
    setAnswerTags(event, answer.tags ?? [])
    headers.delete("set-cookie")
    headers.set("content-type", JSON_TYPE)
    if (!route) headers.set("x-hamur-fn", "value")
    const settled = cache.settings()
    const personal = varies.includes("cookie") || varies.includes("authorization")
    headers.set(
      "cache-control",
      dev && byBuild
        ? "no-store"
        : `${personal ? "private" : "public"}, max-age=${answer.rescued ? 0 : (answer.life?.[0] ?? settled.maxAge)}${swr ? `, stale-while-revalidate=${answer.life?.[1] ?? settled.staleMaxAge ?? 31536000}` : ""}${settled.staleIfError === undefined ? "" : `, stale-if-error=${settled.staleIfError}`}`,
    )
    const vary = [...(route ? [] : [CONTEXT_HEADER]), ...varies, ...(allow?.cookies ? ["Cookie"] : [])]
    if (vary.length) headers.set("vary", vary.join(", "))
    if (!headers.has("etag")) headers.set("etag", await bodyETag(new TextEncoder().encode(filled.body)))
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      filled.status === 200 &&
      validatorsMatch(request.headers, headers)
    )
      return withCacheStatus(notModifiedResponse(headers, event), statusName, "REVALIDATED")
    return withCacheStatus(new Response(filled.body, { status: filled.status, headers }), statusName, status)
  }

  /** What the caller of a server function sees for an error: the masked error without its cause. */
  function shownError(raw: unknown): HamurError {
    const error = normalizeError(raw)
    return createError({ status: error.status, statusText: error.statusText, message: error.message, data: error.data })
  }

  /** An answer that carries primed reads is that caller's alone, whatever cache headers the handler set. */
  function refreshedHeaders(init: Headers): Headers {
    const headers = new Headers(init)
    headers.set("cache-control", "private, no-store")
    return headers
  }

  /** The reads a mutation primed, run after its handler; one that does not end in a value adds nothing and the client reads it itself. */
  async function readsOf(event: HamurEvent): Promise<{ reads?: Array<[string, unknown]> }> {
    const primed = primedReads(event)
    if (primed.length) clearMemo(event)
    const answered = await Promise.all(
      primed.map(async ([key, { fn, input }]): Promise<Array<[string, unknown]>> => {
        try {
          const value = await fn(input as never, { event })
          if (!isValueResult(value)) return []
          stringify(value, "function", undefined, undefined, taintCheck(event, dev))
          return [[key, value]]
        } catch (raw) {
          if (!isRedirect(raw) && !isActionFailure(raw))
            await functionFailure(event, fn.id, serverFunctions.get(fn.id)?.name)(raw, true)
          return []
        }
      }),
    )
    const reads = answered.flat()
    return reads.length ? { reads } : {}
  }

  /** `negotiated` is set when a page of the same shape made the answer depend on `Accept`. */
  function matchServerRoute(request: Request, url: URL, state: { negotiated: boolean }) {
    let match
    try {
      match = serverRouter.match(url.pathname, request.method)
    } catch (error) {
      if (error instanceof MalformedPathError) throw createError({ status: 400 })
      throw error
    }
    if (!match) return undefined
    if ((request.method === "GET" || request.method === "HEAD") && pageHasPath(url, match.route.path)) {
      state.negotiated = true
      if (acceptsHtml(request)) return undefined
    }
    return match
  }

  /** The `Allow` value (405): when the path has server routes but none for this method and no page serves the request. */
  function allowedMethods(
    request: Request,
    url: URL,
    rule: RouteRule,
    state: { negotiated: boolean },
  ): string | undefined {
    let found
    try {
      found = serverRouter.methods(url.pathname)
    } catch (error) {
      if (error instanceof MalformedPathError) return undefined
      throw error
    }
    if (!found || found.methods.includes("*")) return undefined
    if ((request.method === "GET" || request.method === "HEAD") && pageHasPath(url, found.path)) {
      state.negotiated = true
      if (acceptsHtml(request)) return undefined
    }
    const allowed = new Set(found.methods)
    if (allowed.has("GET")) allowed.add("HEAD")
    if (rule.cors || request.method === "OPTIONS") allowed.add("OPTIONS")
    return [...allowed].sort().join(", ")
  }

  /** Whether any page matches the path, a catch-all included. */
  function pageMatches(url: URL): boolean {
    try {
      return table.match(url.pathname) !== undefined
    } catch (error) {
      if (error instanceof MalformedPathError) return false
      throw error
    }
  }

  /**
   * The static step. For a draft request an HTML file at a path a page matches is a prerendered page, which renders on demand
   * instead; a probe without the conditional headers tells it apart, since a 304 carries no content type. Other files are served as they are.
   */
  async function staticAnswer(
    request: Request,
    event: HamurEvent,
    url: URL,
    options: StaticOptions,
  ): Promise<Response | undefined> {
    if (isPrerender(request)) options = withoutHtmlSibling(url, options)
    const tenant = forTenant(event)
    if (!isDraftRequest(event) && !baseMoved && !tenant) return servePublic(request, options)
    if (PAYLOAD_FILE.test(url.pathname)) return undefined
    const headers = new Headers(request.headers)
    for (const name of ["if-none-match", "if-modified-since", "if-range", "range"]) headers.delete(name)
    const probe = await servePublic(new Request(request.url, { method: "HEAD", headers }), options)
    if (probe && /^text\/html/i.test(probe.headers.get("content-type") ?? "") && pageMatches(url)) return undefined
    return probe ? servePublic(request, options) : undefined
  }

  /** A prerender never answers `<path>` with a public `<path>.html`; the page renders, and the keep rule decides its own file. */
  function withoutHtmlSibling(url: URL, options: StaticOptions): StaticOptions {
    const below = stripBase(url.pathname, options.baseURL ?? "/")
    const path = below === undefined || below === "/" ? undefined : resolveStaticPath(below.replace(/\/$/, ""))
    if (path === undefined) return options
    const sibling = `${path}.html`
    return { ...options, read: (name) => (name === sibling ? Promise.resolve(undefined) : options.read(name)) }
  }

  /** The static step on a Worker whose `assets.run_worker_first` sent the request here: the binding's answer, a miss left to the next step, with the rule's CORS headers added. */
  async function bindingAnswer(
    request: Request,
    event: HamurEvent,
    url: URL,
    rule: RouteRule,
    pass: boolean,
  ): Promise<Response | undefined> {
    if (request.method !== "GET" && request.method !== "HEAD") return undefined
    const below = stripBase(url.pathname, baseURL)
    // 404.html is the platform's answer to a miss, not a page
    if (below === undefined || /^\/404\/?$/.test(below) || !staticCandidates(below).length) return undefined
    const binding = runtimeInfo(event).env?.ASSETS as { fetch(request: Request): Promise<Response> } | undefined
    if (typeof binding?.fetch !== "function") return undefined
    const draft = isDraftRequest(event) || forTenant(event)
    if (draft && PAYLOAD_FILE.test(url.pathname)) return undefined
    let asked = request
    if (draft) {
      const headers = new Headers(request.headers)
      for (const name of ["if-none-match", "if-modified-since", "if-range", "range"]) headers.delete(name)
      asked = new Request(request, { headers })
    }
    const answer = await binding.fetch(asked)
    if (
      answer.status === 404 ||
      (draft && /^text\/html/i.test(answer.headers.get("content-type") ?? "") && pageMatches(url))
    ) {
      await answer.body?.cancel().catch(() => {})
      return undefined
    }
    if (!rule.cors || pass) return answer
    answerCors(event, corsPlan(rule.cors === true ? {} : rule.cors))
    const headers = new Headers(answer.headers)
    for (const [name, value] of corsHeaders(event.response.headers)) {
      if (name === "vary") headers.append(name, value)
      else headers.set(name, value)
    }
    return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers })
  }

  /** A catch-all page answers only a request that prefers HTML; `/favicon.ico` or `GET /api/nope` from a client gets the JSON 404. */
  function concretePageExists(url: URL): boolean {
    try {
      const match = table.match(url.pathname)
      return match !== undefined && !match.chain[match.chain.length - 1]!.path.includes("**")
    } catch (error) {
      if (error instanceof MalformedPathError) return true
      throw error
    }
  }

  /** The path without its one trailing slash (query kept) when a page matches that form. */
  function withTrailingSlash(url: URL): string | undefined {
    const slashed = slashForm(url.pathname, baseURL)
    if (slashed === undefined) return undefined
    try {
      if (!table.match(slashed)) return undefined
    } catch (error) {
      if (error instanceof MalformedPathError) return undefined
      throw error
    }
    return redirectTarget(`${slashed}${url.search}`)
  }

  /** The page path with its static text lower-cased (query kept) when the request has a capital there. */
  function lowerCased(url: URL): string | undefined {
    let canonical: string | undefined
    try {
      canonical = table.match(url.pathname)?.canonical
    } catch (error) {
      if (error instanceof MalformedPathError) return undefined
      throw error
    }
    return canonical && redirectTarget(`${baseURL.replace(/\/+$/, "")}${canonical}${url.search}`)
  }

  function withoutTrailingSlash(url: URL): string | undefined {
    const path = stripBase(url.pathname, baseURL)
    if (path === undefined || path.length < 2 || !path.endsWith("/")) return undefined
    const canonical = url.pathname.slice(0, -1)
    try {
      if (!table.match(canonical)) return undefined
    } catch (error) {
      if (error instanceof MalformedPathError) return undefined
      throw error
    }
    return redirectTarget(`${canonical}${url.search}`)
  }

  function pageHasPath(url: URL, path: string): boolean {
    const page = table.match(url.pathname)
    return page !== undefined && sameShape(page.chain[page.chain.length - 1]!.path, path)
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
      tracer: () => tracer,
      hook: (clientReport, event) => hooks.callHook("client:report", clientReport, event),
      onHookError: (error, event) => void report(error, event, "hook", { handled: false }),
      event: (request, env) =>
        createEvent(request, {
          telemetry,
          runtime: env === undefined ? runtime : { ...runtime, env: env as RuntimeInfo["env"] },
          trustProxy: server.trustProxy,
          requestIP: server.requestIP,
          allowedHosts: server.allowedHosts,
          origin: publicOrigin,
          maxBodySize: server.maxBodySize,
          runtimeConfig: resolvedConfig,
          baseURL,
        }),
    })
  }

  const plugins: HamurServer = {
    hooks,
    get runtimeConfig() {
      return resolveConfig()
    },
    log: log.logger,
    addLogSink: (sink) => log.logger.addSink(sink),
    addSpanExporter: (exporter: SpanExporter) => (tracer ? tracer.processor.addExporter(exporter) : () => {}),
    addMetricExporter: (exporter: MetricExporter) => (metrics ? metrics.addExporter(exporter) : () => {}),
  }
  /** A failed start stays failed, so every later request gets its error. */
  let startFailure: { error: unknown } | undefined
  const healthPath = server.health ? baseURL.replace(/\/+$/, "") + server.health.path : undefined

  /** Runs the `plugins` of `defineServer` once, in order; `fetch` waits for it. */
  let pluginsRunning = false
  let pluginsDone = false
  const startPlugins = once(async () => {
    const run = async () => {
      resolveConfig()
      if (server.revalidate && !prerenderServer) {
        const source =
          runtime.name === "cloudflare" && typeof revalidateEnv === "object" && revalidateEnv !== null
            ? revalidateEnv
            : globalThis.process?.env
        revalidateSecret = revalidateToken(server.revalidate, source as Record<string, unknown> | undefined)
      }
      pluginsRunning = true
      try {
        for (const { server: root } of serverRoot) for (const plugin of root.plugins ?? []) await plugin(plugins)
      } finally {
        pluginsRunning = false
      }
      pluginsDone = true
      for (const line of unusedStages()) log.hamur.warn(diagnostic("HAMUR_W2023", line))
    }
    try {
      await (requestContext ? requestContext.run({ plugins: true } as RequestStore, run) : run())
    } catch (error) {
      startFailure = { error }
    }
  })
  function ready(): Promise<void> {
    return startPlugins().then(() => {
      if (startFailure) throw startFailure.error
    })
  }
  /** One line per configured feature whose stage the composed `fetch` lacks; a `fetch` written by hand is not read. */
  function unusedStages(): string[] {
    const held = appStages
    if (!held) return []
    const features: Array<[StageName, boolean, string]> = [
      ["staticFiles", files !== undefined || assetsBinding, "public files are ignored"],
      ["routeRules", Object.keys(routeRules).length > 0 || (redirects?.size ?? 0) > 0, ROUTE_RULES_IGNORED],
      ["middleware", steps.length > 0 || serverMiddleware.length > 0, "defineServer middleware is ignored"],
      [
        "serverRoutes",
        serverRoutes.length > 0 ||
          serverFunctions.size > 0 ||
          openapi !== undefined ||
          graphql !== undefined ||
          cronEndpoint !== undefined ||
          reports !== undefined ||
          synced !== undefined ||
          webManifest !== undefined,
        "handlers, the /_hamur/ endpoints and the web manifest are ignored",
      ],
      ["pages", routes.length > 0, "pages are ignored"],
    ]
    return features
      .filter(([name, configured]) => configured && !held.has(name))
      .map(([name, , ignored]) => `defineServer fetch never calls ${name}(); ${ignored}`)
  }
  /** A plugin that awaits a task would wait for itself; a timer a plugin set inherits the mark, so the flag bounds it. */
  const inPlugin = () => pluginsRunning && (requestContext ? requestContext.getStore()?.plugins === true : true)

  const pageCaches = new Map<string, CachedHandler>()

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
  const siteKey = (event: HamurEvent) => `${getRequestURL(event).host}${event.url.pathname}${event.url.search}`

  function cacheOptions(rule: RouteRule, request: Request) {
    const cache = ruleCache(rule)
    if (!cache) return undefined
    if (request.headers.get("upgrade")?.toLowerCase() === "websocket") return undefined
    if (request.headers.has("range")) return undefined
    const { profile, ...given } = cache
    const settings = cacheSettings({ ...given, profile })
    const options = { ...given, ...settings, maxAge: settings.maxAge ?? 1 }
    if (request.headers.has("authorization") && !options.varies?.some((name) => name.toLowerCase() === "authorization"))
      return undefined
    return options
  }

  /** Whether the function keeps the rule's answers itself; an `isr` answer on vercel and netlify is kept by their CDN alone. */
  const keptInFunction = (rule: RouteRule) => isrSeconds(rule) === undefined || !CDN_ISR.has(runtime.name)
  /** The `isr` page and `GET` route answers that run through no page cache because only the CDN keeps them. */
  const cdnAnswers = new WeakSet<HamurEvent>()

  /**
   * The build's stored answer of a prerendered `isr` path, for a request without a query that carries none of the headers the
   * rule varies on (a `when` condition's headers among them): the build rendered it with no cookie and no such header.
   */
  function seedOf(rule: RouteRule): ((fork: HamurEvent) => Promise<CacheSeed | undefined>) | undefined {
    if (!isrSeeds || baseMoved || isrSeconds(rule) === undefined) return undefined
    const { varies = [], allowCookies } = ruleCache(rule) ?? {}
    return async (fork) =>
      forTenant(fork) ||
      fork.url.search ||
      variantKey(fork.context) ||
      varies.some((name) => fork.request.headers.has(name)) ||
      (allowCookies && fork.request.headers.has("cookie"))
        ? undefined
        : isrSeeds(askedPath(fork).replace(/(.)\/+$/, "$1"))
  }

  /**
   * The prerender of an `isr` seed, and an `isr` answer only Netlify's CDN keeps, render on a fill that only
   * gathers tags, so the seed and the answer's tag header carry the tags its loads and cached reads added; `implicit` gives the
   * answer's `path:`, `route:` and `layout:` tags.
   */
  async function withSeedTags(
    event: HamurEvent,
    run: () => Promise<Response>,
    implicit: () => string[],
  ): Promise<Response> {
    const collected = cacheTagsOf(event.request)
    // Vercel reads no headers of an ISR function's answer
    const tagged = cdnTagHeader !== undefined && cdnAnswers.has(event) && runtime.name !== "vercel"
    if (!collected && !tagged) return run()
    const fill: CacheFill = { tags: new Map(), start: 0, tagsOnly: true }
    eventInternals(event).cacheFill = fill
    let response: Response
    try {
      response = await run()
    } finally {
      eventInternals(event).cacheFill = undefined
      collected?.push(...fill.tags.keys())
    }
    if (tagged) setAnswerTags(event, [...implicit(), ...fill.tags.keys()])
    return response
  }

  /** A `GET`/`HEAD` request a caching rule would have taken but `cacheOptions` or the nonce refused answers `BYPASS`. */
  function noteBypass(event: HamurEvent, rule: RouteRule, request: Request): void {
    const cache = ruleCache(rule)
    if (
      !cache ||
      isPrerender(request) ||
      !keptInFunction(rule) ||
      request.headers.get("upgrade")?.toLowerCase() === "websocket"
    )
      return
    markCacheBypass(event, cache.statusHeader)
  }

  /** `swr` / `cache` / `isr`: one cached page handler per distinct cache setting. */
  function pageCache(rule: RouteRule, request: Request): CachedHandler | undefined {
    if (isPrerender(request) || !keptInFunction(rule)) return undefined
    const options = cacheOptions(rule, request)
    if (!options) return undefined
    const seed = seedOf(rule)
    const id = JSON.stringify([options, rule.ssr, seed !== undefined])
    let cached = pageCaches.get(id)
    // every page cache shares one storage, so a rule's ssr mode must be part of the key
    const mode = rule.ssr === undefined ? "" : ` ssr:${rule.ssr}`
    if (!cached)
      pageCaches.set(
        id,
        (cached = cachedHandler(
          (event) => render(event, rule, true),
          {
            ...options,
            getKey: async (event) =>
              `page:${await buildId}:${siteKey(event)}${mode}${rewriteOf(event) ? ` ${rewriteOf(event)!.from}` : ""}`,
          },
          (fork) => implicitTags(askedPath(fork), { route: routeName(fork), layouts: true }),
          seed,
          "cache:pages",
        )),
      )
    return cached
  }

  /** The app path the visitor asked for, before a rewrite, without its query. */
  const askedPath = (fork: HamurEvent) => rewriteOf(fork)?.from.replace(/\?.*$/s, "") ?? appPath(fork)

  function routeName(fork: HamurEvent): string | undefined {
    try {
      return table.match(fork.url.pathname)?.chain.at(-1)?.name
    } catch (error) {
      if (error instanceof MalformedPathError) return undefined
      throw error
    }
  }

  const routeCaches = new WeakMap<object, Map<string, CachedHandler>>()
  const componentCaches = new Map<string, CachedHandler>()

  /**
   * `/_hamur/components/<Name>`, public like a server route: route rules and server middleware have run; a name outside the
   * build's table answers 404, or the 409 to a client of another build, and a `GET` under `swr`/`cache` is kept by its URL, so the props are part of the key.
   */
  async function serverComponentRoute(
    event: HamurEvent,
    request: Request,
    name: string,
    rule: RouteRule,
  ): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "POST") {
      event.response.headers.set("allow", "GET, HEAD, POST")
      throw createError({ status: 405 })
    }
    const load = serverComponents.get(name)
    if (!load) {
      if (fromOtherBuild(request, await buildId, dev)) return skewOf(event)
      throw createError({ status: 404, message: `Unknown server-only component ${name}` })
    }
    const limit = eventInternals(event).maxBodySize
    if (request.method !== "POST") queryProps(event, limit)
    const answer = async (on: HamurEvent) => {
      const module = await load()
      return renderAlone(on, `component:${name}`, module, await serverComponentInput(on, name, module, dev, limit))
    }
    const options = request.method === "POST" || isPrerender(request) ? undefined : cacheOptions(rule, request)
    if (!options) return await answer(event)
    const id = JSON.stringify(options)
    let cached = componentCaches.get(id)
    if (!cached)
      componentCaches.set(
        id,
        (cached = cachedHandler(
          answer,
          { ...options, getKey: async (fork) => `component:${await buildId}:${siteKey(fork)}` },
          undefined,
          undefined,
          "cache:pages",
        )),
      )
    return await runHandler(cached, event)
  }

  const islandCaches = new Map<string, CachedHandler>()

  /**
   * `/_hamur/islands/<Name>`, public like a server route: route rules and server middleware have run, page and route middleware
   * do not. A name outside the build's table answers 404, and to a client of another build that name or sealed props that do
   * not open answer 409. A `GET` under `swr`/`cache` is kept by its URL, so by its sealed props, and
   * renders on the cache's fork without the request's cookies; any other answer without a `cache-control` of its own is `private, no-store`.
   */
  async function serverIslandRoute(
    event: HamurEvent,
    request: Request,
    name: string,
    rule: RouteRule,
  ): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "POST") {
      event.response.headers.set("allow", "GET, HEAD, POST")
      throw createError({ status: 405 })
    }
    const load = serverIslands.get(name)
    if (!load) {
      if (fromOtherBuild(request, await buildId, dev)) return skewOf(event)
      throw createError({ status: 404, message: `Unknown server island ${name}` })
    }
    const limit = eventInternals(event).maxBodySize
    if (request.method !== "POST") {
      queryProps(event, limit, "p")
      queryProps(event, limit)
    }
    if (fromOtherBuild(request, await buildId, dev) && !(await sealedPropsOpen(event, name, await buildId, limit)))
      return skewOf(event)
    const answer = async (on: HamurEvent) => {
      const module = await load()
      return renderAlone(
        on,
        `island:${name}`,
        module,
        await serverIslandInput(on, name, module, await buildId, dev, limit),
      )
    }
    const options = request.method === "POST" || isPrerender(request) ? undefined : cacheOptions(rule, request)
    if (!options) {
      const response = await answer(event)
      return response.headers.has("cache-control")
        ? response
        : withHeaders(response, [["cache-control", "private, no-store"]])
    }
    const id = JSON.stringify(options)
    let cached = islandCaches.get(id)
    if (!cached)
      islandCaches.set(
        id,
        (cached = cachedHandler(
          answer,
          {
            ...options,
            getKey: async (fork) =>
              `island:${await buildId}:${getRequestURL(fork).host}:${name}:${await sha256(await serverIslandCacheText(fork, name, await buildId))}`,
          },
          undefined,
          undefined,
          "cache:pages",
        )),
      )
    return await runHandler(cached, event)
  }

  /** A server-only component or a server island alone, rendered by the adapter as a one-entry tree with no nonce, since its HTML goes into another document. */
  async function renderAlone(
    event: HamurEvent,
    id: string,
    module: ServerComponentModule,
    props: Record<string, unknown>,
  ): Promise<Response> {
    const { html, head } = await renderIsolated(event, id, module, props)
    const headers = new Headers(event.response.headers)
    headers.set("content-type", "application/json; charset=utf-8")
    return new Response(event.method === "HEAD" ? null : serverComponentBody(html, [], head), {
      status: event.response.status,
      headers,
    })
  }

  /** The HTML and head of a server-only component or a server island rendered alone. */
  async function renderIsolated(
    event: HamurEvent,
    id: string,
    module: ServerComponentModule,
    props: Record<string, unknown>,
  ) {
    const url = new URL(event.request.url)
    const route = errorRoute(url)
    route.meta.scripts = false
    const recorded = recordingHead(createHead())
    const app = apps.get(event) ?? (await setupApp(event, createHead()))
    app.head = recorded.head
    unsealResponse(app)
    const result = await adapter.render({
      url,
      route,
      tree: { components: [{ id, component: module.default, props }] },
      payload: { route: route.name, data: {}, state: {}, config: configsOf(event).config, serverRendered: true },
      head: recorded.head,
      app,
      stream: false,
      baseURL: renderBase,
      href,
    })
    await app.cookies?.flush?.()
    sealResponse(app, ignoredWrite(url))
    const html = typeof result.body === "string" ? result.body : await new Response(result.body).text()
    return { html, head: recorded.input() }
  }

  /** A `GET`/`HEAD` server route under a caching rule runs through one cached handler per route file and setting. */
  function routeCache(route: LazyServerRoute, handler: EventHandler, rule: RouteRule, request: Request): EventHandler {
    if (isPrerender(request) || !keptInFunction(rule)) return handler
    const options = cacheOptions(rule, request)
    if (!options || route.fn.websocket || route.fn.authorize) return handler
    let byOptions = routeCaches.get(route)
    if (!byOptions) routeCaches.set(route, (byOptions = new Map()))
    const seed = seedOf(rule)
    const id = JSON.stringify([options, seed !== undefined])
    let cached = byOptions.get(id)
    if (!cached)
      byOptions.set(
        id,
        (cached = cachedHandler(handler, options, (fork) => implicitTags(askedPath(fork), { layouts: true }), seed)),
      )
    return cached
  }

  /** A route whose middleware identifies every caller runs on each request, as one with `authorize` does. */
  async function answersPerCaller(route: LazyServerRoute): Promise<boolean> {
    if (!route.fn.middleware) return false
    try {
      const { default: fn } = await route.handler()
      return isServerFunction(fn) && (await runsPerCaller(fn))
    } catch {
      // the handler reports a module that does not load when it runs
      return false
    }
  }

  /** The options of a cached handler with `sendCacheControl` that answered, for the same writer a rule uses. */
  function sentControl(event: HamurEvent, request: Request) {
    return request.headers.get("upgrade")?.toLowerCase() === "websocket" ? undefined : answerSendControl(event)
  }

  /**
   * A CDN answers without the check, so a checked answer it could keep is personal: one under an `isr` it holds, or one a cache
   * entry gave after the request's middleware ran a check.
   */
  const keptFromCdn = (event: HamurEvent): boolean =>
    answerWasChecked(event) && (cdnAnswers.has(event) || answeredByCache(event) || answerTags(event) !== undefined)

  /** `Cache-Control: public, s-maxage=…` for a cached 2xx answer that sets no cookie and has no `cache-control` of its own. */
  function cdnCacheControl(response: Response, event: HamurEvent, request: Request, rule: RouteRule): Response {
    // a renderPage answer may hold the caller's context, so no shared cache may keep it
    if (pageAsks.has(event)) return response
    const cdnOnly = cdnAnswers.has(event)
    if (!cdnOnly && !answeredByCache(event)) return response
    if (request.method !== "GET" && request.method !== "HEAD") return response
    const options = cacheOptions(rule, request) ?? sentControl(event, request)
    if (!options || request.headers.has("authorization")) return response
    if (response.status !== 304 || !answeredNotModified(event)) {
      if (response.status < 200 || response.status > 299 || response.status === 206) return response
    }
    if (
      response.headers.has("set-cookie") ||
      response.headers.has("cache-control") ||
      sessionHeaderUse(event).sent.length
    )
      return response
    if (/^\s*text\/event-stream/i.test(response.headers.get("content-type") ?? "")) return response
    // A CDN cannot see the key part a cacheVariant adds, and some ignore Vary on HTML
    if (cacheVariantOf(event.context) !== undefined) return withHeaders(response, [["cache-control", "private"]])
    const added: Array<[string, string]> = []
    if (cdnOnly && runtime.name === "netlify") {
      added.push(
        ["cache-control", "public, max-age=0, must-revalidate"],
        [
          cdnCacheHeader ?? "netlify-cdn-cache-control",
          `public, durable, s-maxage=${options.maxAge}, stale-while-revalidate=31536000`,
        ],
      )
    } else {
      const swr = options.swr ?? true
      const life: CacheLife | undefined = answerLife(event)
      const clientMaxAge = life ? life[2] : options.clientMaxAge
      const staleMaxAge = life?.[1] ?? options.staleMaxAge ?? 31536000
      const rescued = answerRescued(event)
      const value = `public, ${clientMaxAge === null || clientMaxAge === undefined ? "" : `max-age=${rescued ? 0 : clientMaxAge}, `}s-maxage=${rescued ? 0 : (life?.[0] ?? options.maxAge)}${swr ? `, stale-while-revalidate=${staleMaxAge}` : ""}${options.staleIfError === undefined ? "" : `, stale-if-error=${options.staleIfError}`}`
      added.push(["cache-control", value])
      if (cdnCacheHeader) added.push([cdnCacheHeader, value])
    }
    const { varies, allowCookies } = options as { varies?: string[]; allowCookies?: string[] }
    const vary = [...(varies ?? []), ...(allowCookies ? ["Cookie"] : [])]
    if (vary.length) {
      const existing = response.headers.get("vary")
      added.push(["vary", [...(existing ? [existing] : []), ...vary].join(", ")])
    }
    return withHeaders(response, added)
  }

  const cutTagRoutes = new Set<string>()

  /** A shared cached answer carries its entry's tags in the CDN tag header; a `private` or `no-store` one carries none. */
  function withCdnTags(response: Response, event: HamurEvent, request: Request): Response {
    if (!cdnTagHeader) return response
    const tags = answerTags(event)
    if (!tags?.length || /(^|[\s,])(private|no-store)([\s,=]|$)/i.test(response.headers.get("cache-control") ?? ""))
      return response
    const { value, cut, limit } = cdnTagValue(tags, runtime.name)
    if (cut) {
      const route = routeOf(request) ?? appPath(event)
      if (!cutTagRoutes.has(route)) {
        cutTagRoutes.add(route)
        log.hamur.warn(
          diagnostic(
            "HAMUR_W2024",
            `Cache tags of ${appPath(event)} pass the ${runtime.name} limit of ${limit}; the last ${cut} are not sent`,
          ),
        )
      }
    }
    return value ? withHeaders(response, [[cdnTagHeader, value]]) : response
  }

  /** An answer that carries a session header is personal (`private, no-store`), and one that read a header session varies on that header. */
  function withSessionHeaderUse(response: Response, event: HamurEvent): Response {
    const { read, sent } = sessionHeaderUse(event)
    if (!read.length && !sent.length) return response
    const added: Array<[string, string]> = []
    if (sent.length) added.push(["cache-control", "private, no-store"])
    if (read.length) added.push(["vary", varyWith(response.headers.get("vary"), read)])
    return withHeaders(response, added)
  }

  /**
   * A `GET` or `HEAD` `200` answer that carries its own validator, or gets one from `server.etag`, answers `304` for a
   * matching `if-none-match` or `if-modified-since`. An answer that sets a cookie keeps its body.
   */
  async function withETag(response: Response, event: HamurEvent, request: Request): Promise<Response> {
    if (
      (request.method !== "GET" && request.method !== "HEAD") ||
      response.status !== 200 ||
      response.headers.has("set-cookie")
    )
      return response
    let answer = response
    if (!response.headers.has("etag") && !response.headers.has("last-modified")) {
      if (
        !server.etag ||
        !isBufferedBody(response) ||
        response.body === null ||
        /(^|[\s,])no-store([\s,=]|$)/i.test(response.headers.get("cache-control") ?? "") ||
        isDraftRequest(event)
      )
        return response
      const bytes = new Uint8Array(await response.arrayBuffer())
      const headers = new Headers(response.headers)
      if (bytes.length <= MAX_ETAG_BODY) headers.set("etag", await bodyETag(bytes, server.etag === "strong"))
      answer = markBufferedBody(
        new Response(bytes, { status: response.status, statusText: response.statusText, headers }),
      )
    }
    if (!validatorsMatch(request.headers, answer.headers)) return answer
    void answer.body?.cancel().catch(() => {})
    const notModified = notModifiedResponse(answer.headers, event)
    for (const [name, value] of answer.headers)
      if (!notModified.headers.has(name) && !/^(content-|accept-ranges$|transfer-encoding$)/.test(name))
        notModified.headers.set(name, value)
    return notModified
  }

  function ruleHeaders(rule: RouteRule): Array<[string, string | false]> {
    return [
      ...Object.entries(rule.headers ?? {}),
      ...(rule.noindex ? ([["x-robots-tag", "noindex"]] as Array<[string, string]>) : []),
    ]
  }

  /** A rule's `vary` comes first, as when it replaced the header, and the names the answer already had (a module's door) follow, each once. */
  function mergedVary(response: Response, added: Array<[string, string | false]>): Array<[string, string | false]> {
    let vary = response.headers.get("vary")
    const split = (text: string | null) =>
      (text ?? "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
    return added.map(([name, value]): [string, string | false] => {
      if (name.toLowerCase() !== "vary" || value === false) return [name, value]
      const names: string[] = []
      for (const part of [...split(value), ...split(vary)])
        if (!names.some((have) => have.toLowerCase() === part.toLowerCase())) names.push(part)
      vary = names.includes("*") ? "*" : names.join(", ")
      return [name, vary]
    })
  }

  /** `false` removes the header. */
  function withHeaders(response: Response, added: Array<[string, string | false]>): Response {
    if (!added.length) return response
    const apply = (headers: Headers) => {
      for (const [name, value] of added) {
        if (value === false) headers.delete(name)
        else headers.set(name, value)
      }
    }
    try {
      apply(response.headers)
      return response
    } catch {
      const copy = new Response(response.body, response)
      apply(copy.headers)
      if (isSerializedJson(response)) markSerializedJson(copy)
      if (isReadyBody(response)) markReadyBody(copy)
      return isStreamBody(response) ? markStreamBody(copy) : copy
    }
  }

  /** What a request step set on the event after `next`, on the answer `next` gave. */
  function withAddedHeaders(response: Response, event: HamurEvent, before: ReadonlyArray<[string, string]>): Response {
    const added = [...event.response.headers].filter(
      ([name, value]) => !before.some((pair) => pair[0] === name && pair[1] === value),
    )
    const cookies = added.filter(([name]) => name === "set-cookie").map(([, value]) => value)
    const answer = withHeaders(
      response,
      added.filter(([name]) => name !== "set-cookie"),
    )
    if (!cookies.length) return answer
    const copy = new Response(answer.body, answer)
    for (const cookie of cookies) copy.headers.append("set-cookie", cookie)
    if (isSerializedJson(answer)) markSerializedJson(copy)
    if (isReadyBody(answer)) markReadyBody(copy)
    return isStreamBody(answer) ? markStreamBody(copy) : copy
  }

  /** Each security header the answer does not already carry. */
  function withSecurityHeaders(response: Response): Response {
    return withHeaders(
      response,
      securityHeaders.filter(([name]) => !response.headers.has(name)),
    )
  }

  let warnedNonceCache = false

  /** A nonce document stays `no-store` over a rule's `headers`, so no shared cache hands one nonce to everyone. */
  function withNoStore(response: Response, rule: RouteRule, pathname: string): Response {
    if (dev && !warnedNonceCache && typeof rule.headers?.["cache-control"] === "string") {
      warnedNonceCache = true
      log.hamur.warn(
        diagnostic(
          "HAMUR_W2025",
          `Route rule headers.cache-control is ignored on ${pathname}: the page carries a CSP nonce and answers cache-control: no-store`,
        ),
      )
    }
    return markNonce(
      withHeaders(response, [
        ["cache-control", "no-store"],
        ...(cdnCacheHeader ? ([[cdnCacheHeader, false]] as Array<[string, false]>) : []),
      ]),
    )
  }

  /** The body goes upstream under a `bodyLimit` rule's limit (`server.maxBodySize` limits reads, not a forwarded body) and the call under the deadline. */
  async function proxy(event: HamurEvent, target: string, url: URL, limit = Infinity): Promise<Response> {
    const { request } = event
    const to = new URL(target, url)
    if (!target.includes("?")) to.search = url.search
    const headers = withoutHopByHop(request.headers, ["host", "accept-encoding"])
    const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null
    if (hasBody && declaresMore(event, limit)) throw tooLarge()
    const signal = handlerSignal(event)
    let upstream: Response
    try {
      upstream = await globalThis.fetch(
        new Request(to, {
          method: request.method,
          headers,
          redirect: "manual",
          signal,
          ...(hasBody ? { body: requestBody(event, limit), duplex: "half" } : {}),
        } as RequestInit),
      )
    } catch (error) {
      // bun rejects with the body's own error, node's fetch with it as the cause
      const cause = isHamurError(error)
        ? error
        : isHamurError((error as { cause?: unknown } | null)?.cause)
          ? (error as { cause: HamurError }).cause
          : undefined
      if (cause) throw cause
      if (signal.aborted) throw signal.reason
      throw createError({ status: 502, cause: error })
    }
    // fetch already decoded the body, so the upstream encoding and length no longer describe it
    const answer = withoutHopByHop(upstream.headers, ["content-encoding", "content-length"])
    return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: answer })
  }

  /** `afterSend`: a preset that writes the answer itself (node) calls `end` once it is sent, and the request span ends then. */
  type Platform = Pick<CreateEventOptions, "upgrade" | "waitUntil" | "address"> & {
    env?: unknown
    ctx?: HamurEvent["runtime"]["ctx"]
    caches?: HamurEvent["runtime"]["caches"]
    afterSend?: (end: () => void) => void
    disableTimeout?: () => void
    earlyHints?: (link: string[]) => void
    fallthrough?: boolean
  }

  function platformRuntime(platform: Pick<Platform, "env" | "ctx" | "caches">): RuntimeInfo {
    if (platform.env === undefined) return runtime
    return {
      ...runtime,
      env: platform.env as RuntimeInfo["env"],
      ...(platform.ctx ? { ctx: platform.ctx } : {}),
      ...(platform.caches ? { caches: platform.caches } : {}),
    }
  }

  function setup(env: unknown): void {
    if (!appKeyRead) readAppKey(env)
    if (!originRead) readOrigin(env)
    revalidateEnv ??= env
    resolveConfig(env)
    if (log.pending) {
      log.configure(env)
      setupTracing()
      setupServerTiming()
      setupMetrics()
      setupLogOtlp()
    }
  }

  /** A `HEAD` answer has `GET`'s status and headers and no body; a streamed body is cancelled, not read. */
  function withoutBodyForHead(request: Request, response: Response): Response {
    if (request.method !== "HEAD" || response.body === null) return response
    void response.body.cancel().catch(() => {})
    return new Response(null, { status: response.status, statusText: response.statusText, headers: response.headers })
  }

  /** In `hamur dev`, a JSON answer to `?pretty` or an `Accept` naming `text/html` is indented 2 spaces; text that is not JSON is left as it is. */
  async function prettyJson(response: Response, request: Request): Promise<Response> {
    if (
      response.body === null ||
      !isSerializedJson(response) ||
      !/^application\/json\b/i.test(response.headers.get("content-type") ?? "")
    )
      return response
    if (!new URL(request.url).searchParams.has("pretty") && !acceptsHtml(request)) return response
    const text = await response.text()
    const headers = new Headers(response.headers)
    headers.delete("content-length")
    let body = text
    try {
      body = JSON.stringify(JSON.parse(text), null, 2)
    } catch {}
    return new Response(body, { status: response.status, statusText: response.statusText, headers })
  }

  /** `AppHandler.fetch` with `fallthrough` resolves `undefined` where nothing matched; the type stays `Response` so no other caller changes. */
  async function fetch(request: Request, platform: Platform = {}): Promise<Response> {
    setup(platform.env)
    const asked = askedPages.has(request)
    if (healthPath !== undefined && !asked && !isPrerender(request) && new URL(request.url).pathname === healthPath) {
      void ready().catch(() => {})
      return healthResponse(request.method, isDraining() ? "draining" : pluginsDone ? "ok" : "starting")
    }
    if (metrics?.matches(request.url) && !asked) return metrics.scrape(request)
    if (reports?.matches(request.url) && !isPrerender(request) && !asked && runsStage("serverRoutes")) {
      await ready()
      return reports.handle(request, platform.env)
    }
    const trace =
      tracer && !isPrerender(request) && !(dev && isWarmup(request)) ? startTrace(tracer, request) : undefined
    if (!requestContext) {
      const shared = currentRequestContext()
      return shared
        ? shared.run({ reason: noContext } as RequestStore, () => serve(request, platform, trace, undefined))
        : serve(request, platform, trace, undefined)
    }
    const store = (trace ? { trace } : {}) as RequestStore
    return requestContext.run(store, () => serve(request, platform, trace, store))
  }

  async function serve(
    request: Request,
    platform: Platform,
    trace: TraceState | undefined,
    store: RequestStore | undefined,
  ): Promise<Response> {
    const warmup = dev && isWarmup(request)
    const counted = warmup ? undefined : metrics
    const start = log.requestLog || serverTiming || metrics ? performance.now() : 0
    counted?.begin()
    const event = createEvent(request, {
      telemetry,
      runtime: platformRuntime(platform),
      trustProxy: server.trustProxy,
      requestIP: server.requestIP,
      allowedHosts: server.allowedHosts,
      origin: publicOrigin,
      maxBodySize: server.maxBodySize,
      originAllow: originCheck ? originCheck.allow : undefined,
      upgrade: platform.upgrade,
      runtimeConfig: resolvedConfig,
      baseURL,
      waitUntil: platform.waitUntil,
      address: platform.address,
      globalCss: globalCss ?? (() => manifest.css),
    })
    if (store) store.event = event
    if (htmlLimitedBots && htmlLimitedBots.test(request.headers.get("user-agent") ?? ""))
      event.context.htmlLimitedBot = true
    const pageAsk = askedPages.get(request)
    if (pageAsk) {
      pageAsks.set(event, pageAsk)
      Object.assign(event.context, pageAsk.context)
    }
    if (platform.fallthrough) fallingThrough.add(event)
    if (trace) eventInternals(event).trace = trace
    if (platform.disableTimeout) eventInternals(event).disableTimeout = platform.disableTimeout
    if (platform.earlyHints) eventInternals(event).earlyHints = platform.earlyHints
    eventInternals(event).actionCall = () => actionCallOf(request)
    setFunctionFailure(event, failInProcess(event))
    if (serverTiming) startServerTiming(event)
    const requestURL = new URL(request.url)
    const { pathname } = requestURL
    const path = stripBase(pathname, baseURL)
    const matched =
      path === undefined
        ? { rule: {}, matches: [] }
        : rules.match(
            path,
            ruleRequest(request, requestURL, () => getRequestURL(event).hostname),
          )
    eventInternals(event).routeRule = matched.rule
    if (dev && cachesAnswers(matched.rule))
      eventInternals(event).cachePattern = matched.matches.findLast((entry) => cachesAnswers(entry.rule))?.pattern
    const state = { negotiated: false }
    let routed: Response
    try {
      routed = await handle(request, event, matched, state)
    } catch (error) {
      if (error === FALL_THROUGH) {
        counted?.cancel()
        trace?.span?.end()
        return undefined as unknown as Response
      }
      throw error
    }
    const settled = await withPrincipal(event, await withSessionsWritten(routed, request, event, state))
    const written = withoutBodyForHead(request, settled)
    const handled = dev ? await prettyJson(written, request) : written
    sent.add(event)
    const targetRule = targetRules.get(event)
    let response = withBypassStatus(cdnCacheControl(handled, event, request, targetRule ?? matched.rule), event)
    if (!dev && runsCode(path)) response = withHeaders(response, [[BUILD_HEADER, await buildId]])
    if (state.negotiated) response = withHeaders(response, [["vary", varyAccept(response.headers.get("vary"))]])
    response = withSecurityHeaders(response)
    if (mcpMetadata && response.status === 401 && !response.headers.has("www-authenticate")) {
      const challenge = mcpMetadata.challenge(event, pathname, baseURL)
      if (challenge) response = withHeaders(response, [["www-authenticate", challenge]])
    }
    if (
      fileCsp &&
      fileAnswers.has(event) &&
      !response.headers.has("content-security-policy") &&
      !response.headers.has(cspHeader!)
    )
      response = withHeaders(response, [[cspHeader!, fileCsp], ...reportingHeader])
    if (!noStoreAnswers.has(event) && runsStage("routeRules", event))
      response = withHeaders(
        response,
        mergedVary(response, [...ruleHeaders(matched.rule), ...(targetRule ? ruleHeaders(targetRule) : [])]),
      )
    if (siteOf(event)?.indexable === false && /^text\/html/i.test(response.headers.get("content-type") ?? ""))
      response = withHeaders(response, [["x-robots-tag", NOINDEX_VALUE]])
    response = withSessionHeaderUse(response, event)
    if (hasNonce(response)) response = withNoStore(response, targetRule ?? matched.rule, pathname)
    if (shellAnswers.has(event))
      response = withHeaders(response, [
        ["cache-control", "private, no-store"],
        ...[...new Set([...CDN_CACHE_HEADERS, ...(cdnCacheHeader ? [cdnCacheHeader.toLowerCase()] : [])])].map(
          (name): [string, false] => [name, false],
        ),
      ])
    if (isDraftRequest(event) || calledNoStore(event) || keptFromCdn(event))
      response = withHeaders(response, [
        ["cache-control", "private, no-store"],
        ...[
          ...new Set([
            ...CDN_CACHE_HEADERS,
            ...(cdnCacheHeader ? [cdnCacheHeader.toLowerCase()] : []),
            ...(cdnTagHeader ? [cdnTagHeader] : []),
          ]),
        ].map((name): [string, false] => [name, false]),
      ])
    else response = withCdnTags(response, event, request)
    response = await withETag(response, event, request)
    await hooks
      .callHook("beforeResponse", event, response)
      .catch((error) => report(error, event, "hook", { handled: false }))
    const { requestLog } = log
    if (!warmup && requestLog?.wants(pathname, assetAnswers.has(event)) && !(devFetchLog && hasFetchRecord(request)))
      requestLog.write(event, response, start, routeOf(request), functionLabelOf(pathname))
    if (serverTiming && response.status !== 101) response = withServerTiming(response, event, start)
    counted?.end(request.method, eventStage(event).route, response.status, (performance.now() - start) / 1000)
    if (counted && lifetime === "request") event.waitUntil(counted.flush())
    if (trace?.span) response = endRequestSpan(trace.span, event, request, response, platform)
    const id = peekRequestId(event)
    if (id !== undefined && response.status !== 101 && !response.headers.has(telemetry.requestIdHeader))
      response = withHeaders(response, [[telemetry.requestIdHeader, id]])
    if (log.dirty) {
      log.dirty = false
      event.waitUntil(log.logger.flush())
    }
    const answered = response
    event.waitUntil(
      Promise.resolve()
        .then(() => hooks.callHook("afterResponse", event, answered))
        .catch((error) => report(error, event, "hook", { handled: false })),
    )
    if (eventInternals(event).deadline) response = timedBody(event, response)
    if (holdAfterWork(event, response.body !== null && isStreamBody(response)))
      response = afterSent(event, request, response, platform)
    if (proxied.has(event)) markNetworkAnswer(response)
    return response
  }

  /**
   * Reports the end of the request to its after tasks and disposers: the client leaving (`signal`), node's `afterSend`,
   * the last chunk of a stream body, else a macrotask after the answer, whose body is sent as it is.
   */
  function afterSent(event: HamurEvent, request: Request, response: Response, platform: Platform): Response {
    const { signal } = request
    const abort = () => left()
    const finish = (reason?: unknown) => {
      signal.removeEventListener("abort", abort)
      endRequest(event, reason)
    }
    const left = (reason?: unknown) => finish(signal.aborted ? signal.reason : (reason ?? AbortSignal.abort().reason))
    const ended = () => (signal.aborted ? left() : finish())
    if (signal.aborted) {
      left()
      return response
    }
    signal.addEventListener("abort", abort, { once: true })
    if (platform.afterSend) {
      platform.afterSend(ended)
      return response
    }
    if (response.body !== null && response.status !== 101 && isStreamBody(response))
      return rebodied(response, watchedBody(response.body, ended, left))
    setTimeout(ended, 0)
    return response
  }

  /**
   * The request span's name and attributes. It ends now, when the answer's headers are ready; on node when the
   * preset has sent it; with `bodyTiming` when a streamed body is done. On cloudflare, vercel and netlify the queue is
   * flushed after that through `waitUntil`, a macrotask later, so the answer goes first.
   */
  function endRequestSpan(
    span: RecordingSpan,
    event: HamurEvent,
    request: Request,
    response: Response,
    platform: Platform,
  ): Response {
    const route = routeOf(request)
    const url = getRequestURL(event)
    span.name = route ? `${request.method} ${route}` : request.method
    span.setAttributes({
      "http.request.method": request.method,
      "url.path": url.pathname,
      "url.scheme": url.protocol.slice(0, -1),
      ...(route ? { "http.route": route } : {}),
      "http.response.status_code": response.status,
      "server.address": url.hostname,
      "hamur.request.id": getRequestId(event),
    })
    const agent = request.headers.get("user-agent")
    if (agent) span.setAttribute("user_agent.original", agent)
    const address = getRequestIP(event)
    if (address) span.setAttribute("client.address", address)
    if (runtime.name === "cloudflare") {
      span.setAttribute("cloud.provider", "cloudflare")
      const ray = request.headers.get("cf-ray")
      if (ray) span.setAttribute("cloudflare.ray", ray)
    }
    if (response.status >= 500) span.setStatus("error")
    let done!: () => void
    const ended = new Promise<void>((resolve) => (done = resolve))
    if (lifetime === "request")
      event.waitUntil(
        ended.then(() => new Promise((resolve) => setTimeout(resolve, 0))).then(() => tracer!.processor.flush()),
      )
    const end = () => {
      span.end()
      done()
    }
    // a server may never read the body of a HEAD answer, so its span would never end
    if (tracer!.options.bodyTiming && request.method !== "HEAD" && isStreamBody(response))
      return pipedBody(response, end)
    if (platform.afterSend) platform.afterSend(end)
    else end()
    return response
  }

  /** The answer with a body that calls `end` once it is closed, errored or cancelled; at once for no body. */
  function pipedBody(response: Response, end: () => void): Response {
    if (response.body === null || response.status === 101) {
      end()
      return response
    }
    return rebodied(
      response,
      relay(response.body, "", () => "", end),
    )
  }

  /** The answer with `body` in place of its own, keeping its marks. */
  function rebodied(response: Response, body: ReadableStream<Uint8Array>): Response {
    const copy = new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    })
    if (isStreamBody(response)) markStreamBody(copy)
    if (hasNonce(response)) markNonce(copy)
    if (isMiddlewareRedirect(response)) markMiddlewareRedirect(copy)
    return copy
  }

  /** A body still sending at the deadline is errored and closed; an answer without one ends the deadline. */
  function timedBody(event: HamurEvent, response: Response): Response {
    if (
      response.body === null ||
      response.status === 101 ||
      eventInternals(event).deadline!.controller.signal.aborted
    ) {
      clearDeadline(event)
      return response
    }
    return rebodied(response, deadlineBody(event, response.body))
  }

  /** The matched server route pattern or page route path, for the request log only. */
  function routeOf(request: Request): string | undefined {
    try {
      const url = new URL(request.url)
      const serverMatch = matchServerRoute(request, url, { negotiated: false })
      if (serverMatch) return serverMatch.route.path
      return table.match(url.pathname)?.chain.at(-1)?.path
    } catch {
      return undefined
    }
  }

  /**
   * The request runs the app's pipeline function, whose stages are the steps below: static files, route rules,
   * request middleware, server routes, pages, the 404. `pass` is set for a **target pass**: the app paths the request
   * was answered for so far and the request steps already entered, which it does not run again.
   */
  async function handle(
    request: Request,
    event: HamurEvent,
    matched: RouteRuleMatch,
    state: { negotiated: boolean },
    pass?: TargetPass,
  ): Promise<Response> {
    const url = new URL(request.url)
    const { rule } = matched
    const entered = pass?.entered ?? new Set<object>()
    const bodyLimit = pass?.bodyLimit ?? eventInternals(event).maxBodySize
    let api = false
    const rewriteTo = (to: string, status?: number): Promise<Response> => {
      const visited = pass?.visited ?? [`${stripBase(url.pathname, baseURL) ?? url.pathname}${url.search}`]
      const path = rewriteQuery(rewriteTarget(to), url.search)
      if (visited.includes(path) || visited.length > MAX_REWRITES) {
        const loop = rewriteLoopError([...visited, path], 508)
        apiErrors.add(loop)
        throw loop
      }
      const target = new URL(`${url.origin}${baseURL.replace(/\/+$/, "")}${path}`)
      if (target.origin !== url.origin || stripBase(target.pathname, baseURL) === undefined)
        throw new DiagnosticError("HAMUR_E2109", `rewrite target ${path} resolves outside app.baseURL ${baseURL}`)
      const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null
      const next = carryMarks(
        request,
        new Request(target, {
          method: request.method,
          headers: request.headers,
          signal: request.signal,
          ...(hasBody ? { body: request.body, duplex: "half" } : {}),
        } as RequestInit),
      )
      event.request = next
      event.url = target
      event.params = {}
      if (status !== undefined) event.response.status = status
      const ruled = rules.match(
        stripBase(target.pathname, baseURL) ?? target.pathname,
        ruleRequest(next, target, () => getRequestURL(event).hostname),
      )
      Object.assign(eventInternals(event), { routeRule: ruled.rule, frozenRouteRule: undefined })
      targetRules.set(event, ruled.rule)
      rewrittenPaths.set(event, { from: visited[0]!, to: path })
      return handle(next, event, ruled, state, { visited: [...visited, path], entered, bodyLimit })
    }
    const rewritten = (value: HamurRewrite) => rewriteTo(rewriteAppPath(value, routes), value.status)
    try {
      at(event, "request")
      await ready()
      if (!pass && !isPrerender(request)) await readDraftMode(event, { buildId: await buildId, dev, path: baseURL })
      const entriesAsked = entriesAsk(request)
      if (entriesAsked) return await entriesAnswer(entriesAsked)
      if (isMarkedNotFound(request)) {
        if (!rootNotFound) throw noPage()
        at(event, "render")
        return await rendered(event, async () =>
          responseHooks(await render(event, rule, false, undefined, true), event),
        )
      }
      const errorStatus = markedErrorPage(request)
      if (errorStatus !== undefined)
        return await rendered(event, async () =>
          responseHooks(await errorResponse(url, createError({ status: errorStatus }), event, false), event),
        )
      const redirecting = markedRedirectPage(request)
      if (redirecting && redirectPage !== undefined)
        return await rendered(event, async () =>
          responseHooks(await redirectPageResponse(url, event, redirecting), event),
        )
      // `hamur task run` reaches the dev endpoints, so no app middleware, hook or origin rule may refuse them.
      const devTask = devTasks && !pass ? taskEndpoint(event, stripBase(url.pathname, baseURL) ?? "") : undefined
      if (devTask) {
        api = true
        return await devTask
      }
      const cron =
        pass || !runsStage("serverRoutes", event)
          ? undefined
          : cronEndpoint?.(event, stripBase(url.pathname, baseURL) ?? "")
      if (cron) {
        api = true
        noStoreAnswers.add(event)
        return await cron
      }
      // Discovery must reach a client that has no token yet, so no request step may refuse it.
      if (mcpMetadata && !pass && runsStage("serverRoutes", event)) {
        api = true
        const metadata = mcpMetadata.serve(event, url.pathname, baseURL)
        if (metadata) return metadata
        api = false
      }
      if (!pass) await hooks.callHook("request", event)
      const below = stripBase(url.pathname, baseURL)
      const asked = ruleRequest(request, url, () => getRequestURL(event).hostname)
      const restriction = below === undefined || !restricts ? undefined : ipRestrictionRules.match(below, asked)
      const guard = below === undefined || !guards ? undefined : basicAuthRules.match(below, asked)
      const checkAccess = async (served: boolean) => {
        if (isPrerender(request)) return
        const met = <T>(found: { files: T[]; route: T | false | undefined } | undefined): T[] =>
          !found ? [] : served ? found.files : found.route ? [found.route] : []
        for (const ip of met(restriction)) {
          api = true
          restrictByRule(event, ip)
          api = false
        }
        if (rule.cors && isCorsPreflight(event)) return
        for (const auth of met(guard)) {
          api = true
          await requireBasicAuth(event, auth)
          api = false
        }
      }
      let originChecked = false
      let revalidateTried = false
      const origin = () => {
        if (originChecked) return
        originChecked = true
        if (originCheck) {
          api = true
          checkOrigin(event, rule, originCheck)
          api = false
        }
      }
      // Before the origin check, which it is exempt from: it reads no cookie
      const revalidated = async (): Promise<Response | undefined> => {
        if (revalidateTried) return undefined
        revalidateTried = true
        const answer =
          pass || !runsStage("serverRoutes", event) ? undefined : revalidate?.(event, below, revalidateSecret)
        if (!answer) return undefined
        api = true
        noStoreAnswers.add(event)
        return await answer
      }
      const isData = functionIdOf(url.pathname) !== undefined
      const pageAnswer = async (): Promise<Response> => {
        // A nonce page is rendered for its own request and never kept, so it neither reads nor refreshes an entry.
        const cached = requestNonce(event) || pageAsks.has(event) ? undefined : pageCache(rule, request)
        if (!requestNonce(event) && !keptInFunction(rule) && !isDraftRequest(event) && !pageAsks.has(event))
          cdnAnswers.add(event)
        if (!cached) noteBypass(event, rule, request)
        if (cached && metrics) notePageRoute(event, url)
        return await rendered(event, async () =>
          responseHooks(
            await (cached
              ? runHandler(cached, event)
              : withSeedTags(
                  event,
                  () => render(event, rule),
                  () => implicitTags(askedPath(event), { route: routeName(event), layouts: true }),
                )),
            event,
          ),
        )
      }
      // A rewrite's target pass, the prerender and renderPage answer here
      const forwards = () => fallbackPrefix !== undefined && !pass && !isPrerender(request) && !pageAsks.has(event)
      const stages: Record<StageName, (next: () => Promise<Response>) => Promise<Response>> = {
        staticFiles: async (next) => {
          const file = lookedUp ? lookedUp.file : await lookUpFile()
          if (lookedUp) lookedUp.taken = true
          if (file) {
            if (log.requestLog) assetAnswers.add(event)
            if (fileCsp) fileAnswers.add(event)
            return file
          }
          return next()
        },
        routeRules: async (next) => {
          if (maintenance && !pass && !isPrerender(request) && !pageAsks.has(event)) {
            const answer = await maintenanceAnswer(event, below, baseURL)
            if (answer) noStoreAnswers.add(event)
            if (answer instanceof Response) return answer
            if (answer) {
              shownErrors.add(answer)
              if (functionIdOf(url.pathname) !== undefined)
                return withHeaders(
                  functionReply(event, "error", { error: answer }, 503, event.response.headers),
                  corsHeaders(event.response.headers),
                )
              api = true
              throw answer
            }
          }
          if (rule.cors && !pass) {
            const preflight = answerCors(event, corsPlan(rule.cors === true ? {} : rule.cors))
            if (preflight) return preflight
          }
          if (rule.rateLimit && !pass && !isPrerender(request)) {
            api = true
            await limitByRule(
              event,
              rule.rateLimit,
              matched.matches.findLast((entry) => entry.rule.rateLimit !== undefined)!.pattern,
            )
            api = false
          }
          if (rule.bodyLimit !== undefined) eventInternals(event).maxBodySize = rule.bodyLimit
          else if (pass) eventInternals(event).maxBodySize = bodyLimit
          if (rule.timeout !== undefined && !pass) armDeadline(event, rule.timeout)
          const routed = async (): Promise<Response> => {
            const endpoint = await revalidated()
            if (endpoint) return endpoint
            origin()
            const listed =
              redirects?.size && below !== undefined && !isData && !pass
                ? redirects.get(redirectKey(below, caseSensitive))
                : undefined
            if (listed) {
              const headers = new Headers(corsHeaders(event.response.headers))
              headers.set("location", listed.to)
              return new Response(null, { status: listed.status, headers })
            }
            if (rule.redirect && !isData && !pass) {
              const { to, status } = ruleRedirect(matched, url.search)!
              const headers = new Headers(corsHeaders(event.response.headers))
              headers.set("location", to)
              return new Response(null, { status, headers })
            }
            if (!pass && !isData) {
              const mapped = await rerouteInput(url, baseURL)
              if (
                mapped !== undefined &&
                rewriteQuery(rewriteTarget(mapped), url.search) !== `${stripBase(url.pathname, baseURL)}${url.search}`
              )
                return await rewriteTo(mapped)
            }
            if (rule.rewrite && !isData) return await rewriteTo(ruleRewrite(matched)!)
            if (rule.proxy && !isData) {
              api = true
              proxied.add(event)
              return withHeaders(
                await proxy(event, ruleTarget(rule.proxy, matched, "proxy"), url, rule.bodyLimit),
                corsHeaders(event.response.headers),
              )
            }
            return await next()
          }
          return await withinDeadline(event, routed())
        },
        middleware: async (next) => {
          origin()
          api = true
          at(event, "middleware")
          const trace = sampledTrace(event)
          const middlewareStart = serverTiming ? performance.now() : 0
          for (const entry of serverMiddleware) {
            if (entered.has(entry)) continue
            entered.add(entry)
            const run = async () => {
              try {
                return await runHandler(await loadHandler(entry), event, "next")
              } catch (error) {
                if (isRedirect(error)) return redirectAnswer(error, event, url)
                throw error
              }
            }
            const response = trace
              ? await inSpan(trace, `middleware ${entry.name}`, { "hamur.middleware": entry.name }, run)
              : await run()
            if (response) {
              if (serverTiming) addServerTiming(event, "mw", performance.now() - middlewareStart)
              return response
            }
          }
          if (serverTiming) addServerTiming(event, "mw", performance.now() - middlewareStart)
          if (!steps.length) return await next()
          return await runRequestList(event, {
            steps,
            pathname: url.pathname,
            baseURL,
            entered,
            rest: next,
            answer: (value) =>
              isRewrite(value)
                ? rewritten(value)
                : isRedirect(value)
                  ? redirectAnswer(value, event, url)
                  : toResponse(value, event),
            after: (response, before) => withAddedHeaders(response, event, before),
            run: (step, work) =>
              trace
                ? inSpan(trace, `middleware ${step.name}`, { "hamur.middleware": step.name }, work)
                : Promise.resolve().then(work),
          })
        },
        serverRoutes: async (next) => {
          const endpoint = await revalidated()
          if (endpoint) return endpoint
          origin()
          api = true
          at(event, "route")
          const trace = sampledTrace(event)
          const component = serverComponentNameOf(stripBase(url.pathname, baseURL))
          if (component !== undefined) return await serverComponentRoute(event, request, component, rule)
          const island = serverIslandNameOf(stripBase(url.pathname, baseURL))
          if (island !== undefined) return await serverIslandRoute(event, request, island, rule)
          if (
            webManifest &&
            (request.method === "GET" || request.method === "HEAD") &&
            stripBase(url.pathname, baseURL) === `/${MANIFEST_FILE}`
          ) {
            const body = manifestBody(webManifest, siteOf(event) ?? siteDefaults, baseURL)
            return new Response(request.method === "HEAD" ? null : body, { headers: { "content-type": MANIFEST_TYPE } })
          }
          if (
            openapi &&
            (request.method === "GET" || request.method === "HEAD") &&
            stripBase(url.pathname, baseURL) === openapi.path
          ) {
            return await openapi.serve(event, serverRoutes, baseURL)
          }
          if (
            openapi?.ui &&
            (request.method === "GET" || request.method === "HEAD") &&
            stripBase(url.pathname, baseURL) === openapi.ui.path
          )
            return openapi.ui.serve(event, baseURL)
          if (graphql && stripBase(url.pathname, baseURL) === graphql.path) return await graphql.serve(event)
          if (synced && request.method === "GET" && stripBase(url.pathname, baseURL) === synced.path) {
            eventStage(event).route = synced.path
            return await upgradeSocket(event, syncedHooks(), "same")
          }
          const taskAnswer = devTasks ? undefined : taskEndpoint(event, stripBase(url.pathname, baseURL) ?? "")
          if (taskAnswer) return await taskAnswer
          const match = matchServerRoute(request, url, state)
          if (match) {
            event.params = match.params
            if (metrics || match.route.fn.websocket) eventStage(event).route = match.route.path
            const handler = routeHandler(match.route)
            let cached =
              request.method === "GET" || request.method === "HEAD"
                ? routeCache(match.route, handler, rule, request)
                : handler
            if (cached !== handler && (await answersPerCaller(match.route))) cached = handler
            if (
              cached === handler &&
              (request.method === "GET" || request.method === "HEAD") &&
              !match.route.fn.websocket
            )
              noteBypass(event, rule, request)
            if (
              (request.method === "GET" || request.method === "HEAD") &&
              !keptInFunction(rule) &&
              !isDraftRequest(event)
            )
              cdnAnswers.add(event)
            const answer = () =>
              withSeedTags(
                event,
                () => runHandler(cached, event),
                () => implicitTags(askedPath(event), { layouts: true }),
              )
            const run = serverTiming ? () => timed(event, "handler", answer) : answer
            const answered = trace
              ? await inSpan(trace, `handler ${match.route.path}`, { "http.route": match.route.path }, run)
              : await run()
            return eventInternals(event).passedOn ? await next() : answered
          }
          const allow = allowedMethods(request, url, rule, state)
          if (allow) {
            event.response.headers.set("allow", allow)
            if (request.method === "OPTIONS" && !rule.cors)
              return new Response(null, { status: 204, headers: new Headers(event.response.headers) })
            throw createError({ status: 405 })
          }
          api = false
          at(event, "render")
          const functionId = functionIdOf(url.pathname)
          if (functionId !== undefined) return await serverFunction(event, functionId)
          return await next()
        },
        pages: async (next) => {
          origin()
          api = false
          at(event, "render")
          const cased = caseSensitive || pass ? undefined : lowerCased(url)
          if (cased) {
            const headers = new Headers(event.response.headers)
            headers.set("location", cased)
            return new Response(null, { status: 301, headers })
          }
          const canonical = pass
            ? undefined
            : trailingSlash === "redirect"
              ? withoutTrailingSlash(url)
              : trailingSlash === "always"
                ? withTrailingSlash(url)
                : undefined
          if (canonical) {
            const headers = new Headers(event.response.headers)
            headers.set("location", canonical)
            return new Response(null, { status: 308, headers })
          }
          if (
            !concretePageExists(url) &&
            (fallingThrough.has(event) || (forwards() && !state.negotiated) || !prefersHtml(request))
          )
            return await next()
          if (!findRoute(url)) return await next()
          if (request.method !== "GET" && request.method !== "HEAD") return await post(event, rule)
          return await pageAnswer()
        },
        notFound: async () => {
          origin()
          at(event, "render")
          const concrete = runsStage("pages", event) && concretePageExists(url)
          if (forwards() && !concrete && !state.negotiated) {
            api = true
            proxied.add(event)
            return withHeaders(
              await proxy(event, `${fallbackPrefix}${url.pathname}${url.search}`, url, rule.bodyLimit),
              corsHeaders(event.response.headers),
            )
          }
          if (fallingThrough.has(event) && !concrete) throw FALL_THROUGH
          if (!prefersHtml(request) && !concrete) {
            api = true
            throw createError({ status: 404 })
          }
          if (request.method !== "GET" && request.method !== "HEAD") throw createError({ status: 404 })
          if (runsStage("pages", event) || !findRoute(url)) return await pageAnswer()
          return await rendered(event, async () =>
            responseHooks(await render(event, rule, false, undefined, false, true), event),
          )
        },
      }
      const lookUpFile = async () =>
        files
          ? ((await staticAnswer(request, event, url, { ...files, baseURL })) ??
            (builtAssets && url.pathname.startsWith(builtAssets)
              ? await staticAnswer(request, event, url, { ...files, baseURL: builtBaseURL })
              : undefined))
          : assetsBinding
            ? await bindingAnswer(request, event, url, rule, pass !== undefined)
            : undefined
      // The access rules of a path apply whoever answers it; a file name stands for its route only when that file answers, so the rule is known once the file is looked up.
      const decides = (found: { files: unknown[]; route: unknown } | undefined) =>
        found !== undefined && JSON.stringify(found.files) !== JSON.stringify(found.route ? [found.route] : [])
      const fileDecides = decides(restriction) || decides(guard)
      let lookedUp: { file: Response | undefined; taken: boolean } | undefined
      if (fileDecides && runsStage("staticFiles", event)) {
        lookedUp = { file: await lookUpFile(), taken: false }
        try {
          await checkAccess(lookedUp.file !== undefined)
        } catch (error) {
          await lookedUp.file?.body?.cancel()
          throw error
        }
      } else await checkAccess(false)
      // The default pipeline checks the origin at its place in routeRules(); any other fetch may answer first, so it is checked here.
      const run = pageAsks.has(event) ? PAGES_ALONE : appFetch
      if (run !== defaultPipeline && !SAFE_METHODS.has(request.method)) {
        const endpoint = await revalidated()
        if (endpoint) return endpoint
        origin()
      }
      const ranStages = new Set<StageName>()
      const unbind = bindSteps(event, (name, next) => {
        if (ranStages.has(name)) throw new DiagnosticError("HAMUR_E2110", `${name}() ran twice for one request`)
        ranStages.add(name)
        return stages[name](next)
      })
      try {
        const answer = await run(request, { event, waitUntil: (promise) => event.waitUntil(promise) })
        if (!(answer instanceof Response))
          throw new DiagnosticError(
            "HAMUR_E2111",
            `defineServer fetch must answer a Response (got ${answer === null ? "null" : typeof answer})`,
          )
        return answer
      } finally {
        unbind()
        if (lookedUp && !lookedUp.taken) await lookedUp.file?.body?.cancel().catch(() => {})
      }
    } catch (error) {
      if (error === FALL_THROUGH) throw error
      if (!isRewrite(error)) return failed(error, request, event, url, api, state)
      try {
        return await rewritten(error)
      } catch (refused) {
        return failed(refused, request, event, url, true, state)
      }
    }
  }

  /** What a target pass carries; `entered` holds the request steps and server middleware already run, `bodyLimit` the limit before any rule's. */
  interface TargetPass {
    visited: string[]
    entered: Set<object>
    bodyLimit: number
  }
  /** The merged rule of the last target pass: its `headers` go on after those of the URL asked for, its `swr`/`cache` stand. */
  const targetRules = new WeakMap<HamurEvent, RouteRule>()
  /** The app path, with its query, asked for (`useRoute().mask`) and the one a rewrite rendered for (`payload.rewrite`). */
  const rewrittenPaths = new WeakMap<HamurEvent, { from: string; to: string }>()
  /** A route-rule cache renders on a fork of the event, so the mask and the key's source path come from the event it was made for. */
  const rewriteOf = (event: HamurEvent) => {
    const caller = isCacheFork(event) ? callerOf(event.request) : undefined
    return rewrittenPaths.get(event) ?? (caller ? rewrittenPaths.get(caller) : undefined)
  }

  async function failed(
    error: unknown,
    request: Request,
    event: HamurEvent,
    url: URL,
    api: boolean,
    state: { negotiated: boolean },
  ): Promise<Response> {
    state.negotiated = true
    if (typeof error !== "object" || error === null || !reportedErrors.has(error)) await callErrorHook(error, event)
    const expired = isDeadlineError(event, error)
    if (expired && functionIdOf(url.pathname) !== undefined)
      return withHeaders(
        functionReply(event, "error", { error }, 504, event.response.headers),
        corsHeaders(event.response.headers),
      )
    const page = async (raw: unknown) => {
      const answer = () => errorResponse(url, raw, event, !isMarkedNotFound(request))
      if (!answersPage(request, url)) return answer()
      return rendered(event, async () => {
        const first = await answer()
        try {
          return await responseHooks(first, event)
        } catch (hookError) {
          await report(hookError, event, "hook", { handled: false })
          return answer()
        }
      })
    }
    const own = async (raw: unknown) => {
      const json =
        (api || isDeadlineError(event, raw) || (typeof raw === "object" && raw !== null && apiErrors.has(raw))) &&
        !prefersHtml(request)
      return json
        ? errorJson(
            normalizeError(raw),
            event.response.headers,
            dev && errorStack
              ? await errorStack(
                  typeof raw === "object" && raw !== null && reportedErrors.has(raw) ? reportedErrors.get(raw) : raw,
                ).catch(() => undefined)
              : undefined,
          )
        : await page(raw)
    }
    const below = stripBase(url.pathname, baseURL)
    const internal = below === undefined || below.startsWith("/_hamur/") || url.pathname.includes("/_hamur/")
    const fallback = async (failure: unknown) => {
      await report(failure, event, "error-page", { handled: false })
      const masked = maskedOf(normalizeError(error))
      return new Response(masked.message, {
        status: masked.status,
        headers: { "content-type": "text/plain; charset=utf-8" },
      })
    }
    const last = (raw: unknown) => own(raw).catch(fallback)
    if (errorLinks.length === 0 || internal || errorChained.has(event))
      return withHeaders(await last(error), corsHeaders(event.response.headers))
    errorChained.add(event)
    try {
      const response = await runErrorChain(error, event, {
        links: errorLinks,
        last,
        mask: (raw) => maskedOf(normalizeError(raw)),
        fault: (thrown) => report(thrown, event, "hook", { handled: false }),
      }).catch(fallback)
      return withHeaders(response, corsHeaders(event.response.headers))
    } finally {
      errorChained.delete(event)
    }
  }

  const maskedOf = (error: HamurError) => ({ status: error.status, message: error.message })

  /** A handler's own answer keeps what Hamur marked on the page answer it replaces. */
  function carryAnswerMarks(page: Response, answer: Response): Response {
    if (isStreamBody(page) && answer.body) markStreamBody(answer)
    if (hasNonce(page)) markNonce(answer)
    if (isMiddlewareRedirect(page)) markMiddlewareRedirect(answer)
    return answer
  }

  /** A page answer, through the render handlers when a door sets one. */
  function rendered(event: HamurEvent, page: () => Promise<Response>): Promise<Response> {
    if (!renderLinks.length) return page()
    return runRenderChain(event, {
      links: renderLinks,
      last: page,
      fault: (thrown) => report(thrown, event, "hook", { handled: false }),
      hidden: (raw) => report(raw, event, eventStage(event).phase ?? "render", { handled: false }),
      steers: (thrown) => thrown === FALL_THROUGH || isRewrite(thrown),
      carry: carryAnswerMarks,
    })
  }

  /** The storage sessions' write lands before the answer leaves and their cookies join it then; a failed write answers as an error without them. */
  async function withSessionsWritten(
    response: Response,
    request: Request,
    event: HamurEvent,
    state: { negotiated: boolean },
  ): Promise<Response> {
    try {
      return withSessionHeaders(response, [...(await flushSignedCookies(event)), ...(await flushSessions(event))])
    } catch (error) {
      await response.body?.cancel().catch(() => {})
      return failed(error, request, event, new URL(request.url), true, state)
    }
  }

  const at = (event: HamurEvent, phase: ErrorPhase) => void (eventStage(event).phase = phase)

  /** A route-rule cache may answer without rendering, so the page's path is found here for `http.route`. */
  function notePageRoute(event: HamurEvent, url: URL, dataPath?: string): void {
    try {
      const pathname = dataPath === undefined ? url.pathname : `${baseURL.replace(/\/+$/, "")}${dataPath}`
      eventStage(event).route = table.match(pathname)?.chain.at(-1)?.path
    } catch (error) {
      if (!(error instanceof MalformedPathError)) throw error
    }
  }

  /** A client that left: an incomplete body or an abort reason. */
  function leftOut(raw: unknown, event: HamurEvent): boolean {
    if (isIncompleteBody(raw)) return true
    if (typeof raw === "object" && raw !== null && abortReasons.has(raw)) return true
    const { signal } = event.request
    return signal.aborted && raw === signal.reason
  }

  /** One log record for the error, then the `error` hooks; the hooks are awaited for an answered error and run through `waitUntil` for one no answer carries. */
  async function report(
    raw: unknown,
    event: HamurEvent,
    phase: ErrorPhase,
    { handled = true, masked: answered, tags }: Parameters<ErrorReporter>[3] = {},
  ): Promise<void> {
    if (leftOut(raw, event) || shownErrors.has(raw as object)) return
    const error = normalizeError(raw)
    const masked = answered ?? { status: error.status, message: error.message }
    const route = routeOf(event.request)
    const span = eventTrace(event)?.span
    const context: ErrorContext = {
      phase,
      ...(route ? { route } : {}),
      ...(span ? { traceId: span.traceId, spanId: span.spanId } : {}),
      get requestId() {
        return getRequestId(event)
      },
      masked,
      handled,
      ...(tags ? { tags } : {}),
    }
    const fields = { phase, ...(route ? { route } : {}), status: masked.status, ...(tags ? { tags } : {}) }
    const alreadyLogged =
      typeof raw === "object" &&
      raw !== null &&
      (maskLogged.has(raw) ||
        (isHamurError(raw) && typeof raw.cause === "object" && raw.cause !== null && maskLogged.has(raw.cause)))
    const level = handled && masked.status < 500 && (isHamurError(raw) || isLocalAnswer(raw)) ? "debug" : "error"
    // event.log reads the request id, so a record that the level filters out must not touch it
    const logger = (log.logger.enabled(level) ? event.log : log.logger).child({ name: "hamur" })
    if (!alreadyLogged) logger[level](raw, undefined, fields)
    if (level === "error") addError(event.request, raw)
    const run = async () => {
      try {
        await hooks.callHook("error", raw, event, context)
      } catch (hookError) {
        logger.error(hookError, undefined, { phase: "hook", status: 500 })
      }
    }
    if (handled) await run()
    else event.waitUntil(run())
  }

  const callErrorHook = (error: unknown, event: HamurEvent) =>
    report(error, event, eventStage(event).phase ?? "request")

  /** A same-origin 4xx of an in-process call, which keeps its message and data. */
  function isLocalAnswer(raw: unknown): raw is FetchError {
    return raw instanceof FetchError && isLocalFetchError(raw) && raw.status >= 400 && raw.status <= 499
  }

  /** The masked error an answer takes its status from. */
  function normalizeError(raw: unknown): HamurError {
    return answerError(maskedValue(raw), raw)
  }

  /** The masked error a component reads, with the status of a foreign error. */
  function maskedValue(raw: unknown): HamurError {
    if (isHamurError(raw)) return raw
    if (isLocalAnswer(raw))
      return createError({ status: raw.status, ...answeredError(raw.status, raw.data), cause: raw })
    const message = dev ? (raw instanceof Error ? raw.message : String(raw)) : undefined
    const error = createError({ status: foreignStatus(raw) ?? 500, message, cause: raw })
    return isLocalFetchError(raw) ? error : markForeign(error)
  }

  const maskLogged = new WeakSet<object>()

  /** What a route boundary caught while rendering runs the `error` hooks, the request log and `page:error` once. */
  async function reportCaughtRender(raw: unknown, event: HamurEvent, app: AppContext): Promise<void> {
    const error = normalizeError(raw)
    await callErrorHook(raw, event)
    await hooks.callHook("page:error", error).catch((hookError) => report(hookError, event, "hook", { handled: false }))
    await app.hooks
      .callHook("page:error", error)
      .catch((hookError) => report(hookError, event, "hook", { handled: false }))
  }

  /** What the app masks while it renders (`useAsyncData` failures, error boundaries) never reaches the `error` hook, so the original is logged here. */
  const maskRendered = (event: HamurEvent) => (raw: unknown) => {
    const error = maskedValue(raw)
    if (
      !isHamurError(raw) &&
      !isLocalAnswer(raw) &&
      !leftOut(raw, event) &&
      !(typeof raw === "object" && raw !== null && maskLogged.has(raw))
    ) {
      event.log.child({ name: "hamur" }).error(raw, undefined, { phase: "render", status: error.status })
      if (typeof raw === "object" && raw !== null) maskLogged.add(raw)
    }
    return error
  }

  /** Adapters read `tree.error` itself, so in production it must not carry the throw's stack. */
  function withoutStack(error: HamurError): HamurError {
    const copy = createError({
      status: error.status,
      statusText: error.statusText,
      message: error.message,
      data: error.data,
      fatal: error.fatal,
    })
    delete copy.stack
    return copy
  }

  let loadedErrorPage: Promise<unknown> | undefined
  const errorPageOf = (): Promise<unknown> =>
    loadErrorPage ? (loadedErrorPage ??= loadErrorPage().then((module) => module.default)) : Promise.resolve(errorPage)

  async function errorResponse(url: URL, raw: unknown, event: HamurEvent, routed: boolean): Promise<Response> {
    const asked = pageAsks.get(event)
    if (asked) {
      asked.payload = undefined
      if (typeof raw !== "object" || raw === null || !unmatched.has(raw)) asked.error = { value: raw }
    }
    const error = normalizeError(raw)
    const stack = dev ? (raw instanceof Error ? raw.stack : error.stack) : undefined
    const matched = routed ? matchedRouteName(table, url.pathname) : undefined
    const props: ErrorPageProps = {
      ...error.toJSON(),
      url: stripBase(url.pathname, baseURL) ?? url.pathname,
      ...(matched === undefined ? {} : { route: matched }),
      ...(stack ? { stack } : {}),
    }
    await hooks.callHook("page:error", error).catch((hookError) => report(hookError, event, "hook", { handled: false }))
    if (errorPage !== undefined || loadErrorPage) {
      try {
        const page = await errorPageOf()
        if (page !== undefined)
          return await standaloneResponse(url, event, {
            tree: errorTree(page, dev ? error : withoutStack(error), props, async () => {}),
            error,
            props,
            status: error.status,
            statusText: wireStatusText(error),
          })
      } catch (renderError) {
        await report(renderError, event, "error-page", { masked: { status: error.status, message: error.message } })
      }
    }
    const headers = new Headers(event.response.headers)
    headers.set("content-type", HTML_HEADERS["content-type"])
    if (cspHeader && !isPrerender(event.request) && !headers.has("content-security-policy") && !headers.has(cspHeader))
      for (const [name, value] of [[cspHeader, cspPolicy(csp!, {})] as [string, string], ...reportingHeader])
        headers.set(name, value)
    return new Response(errorDocument(props, stack), {
      status: error.status,
      statusText: wireStatusText(error),
      headers,
    })
  }

  interface StandalonePage {
    tree: RenderTree
    /** The error the page shows: its title and site head. */
    error?: HamurError
    /** `payload.error`. */
    props?: ErrorPageProps
    status: number
    statusText?: string
    /** No payload, no environment and no entry script: the page never hydrates. */
    bare?: boolean
  }

  /** A page that is one component, no layout and no app root; the error page and `app/redirect.<ext>`. */
  async function standaloneResponse(url: URL, event: HamurEvent, page: StandalonePage): Promise<Response> {
    const { error } = page
    const scripted = scripts && !page.bare
    const route = errorRoute(url)
    if (!scripted) route.meta.scripts = false
    const payload: Payload = {
      route: route.name,
      data: {},
      state: {},
      config: configsOf(event).config,
      serverRendered: true,
      ...(page.props ? { error: page.props } : {}),
      ...(isPrerender(event.request) ? { prerendered: true } : {}),
      ...(isDraftRequest(event) ? { draft: true } : {}),
      ...(await buildIdField()),
      ...deploymentField,
      ...routesField(url),
      ...appPathField(url),
      ...baseField,
      ...originField(),
    }
    const asked = pageAsks.get(event)
    if (asked) asked.payload = payload
    const mode = documentMode(event, false)
    const nonce = requestNonce(event)
    const scriptHashes: string[] | undefined = mode === "hash" ? [] : undefined
    const requestHead = createRequestHead(siteOf(event), nonce, error, url)
    const app = apps.get(event) ?? (await setupApp(event, requestHead))
    app.head = requestHead
    if (error)
      await app.hooks
        .callHook("page:error", error)
        .catch((hookError) => report(hookError, event, "hook", { handled: false }))
    unsealResponse(app)
    const rendered = await adapter.render({
      url,
      route,
      tree: page.tree,
      payload,
      head: requestHead,
      app,
      stream: false,
      baseURL: renderBase,
      href,
      ...(nonce ? { nonce } : {}),
      ...(scriptHashes ? { scriptHashes } : {}),
    })
    const result = scripted ? await placePrehydrate(rendered, app, nonce, scriptHashes) : rendered
    sealResponse(app, ignoredWrite(url))
    const signedCookies = app.cookies?.signedValues?.(lateSignedCookie(url)) ?? {}
    if (Object.keys(signedCookies).length) payload.signedCookies = signedCookies
    writeDecisions(app, event)
    if (Object.keys(app.modulePayload).length) payload.modules = app.modulePayload
    await app.hooks.callHook("app:rendered", {
      ...(typeof result.body === "string" ? { html: result.body } : {}),
      payload,
      route,
    })
    const documentHead = scripted ? requestHead.render() : withoutPrehydrate(requestHead.render())
    const assets = withGraph({
      entry: manifest.entry,
      js: chunkClosure(manifest, manifest.app?.js ?? []),
      css: manifest.css,
    })
    const policy =
      mode &&
      (await documentPolicy(event, mode, nonce, documentHead, scriptHashes ?? [], !scripted, url.pathname, assets))
    const head = [
      ...withImportMap(
        documentTags(event, documentHead.head, nonce, !scripted),
        ...(scripted && importMap ? stylePreloads(assets, nonce, subresources) : []),
      ),
      ...(result.head ? [result.head] : []),
      ...assetTags(assets, nonce, !scripted, subresources),
    ]
    const parts: RenderHtmlParts = {
      htmlAttrs: documentHead.htmlAttrs,
      head: policy && policy.meta ? withCspMeta(head, policy.meta) : head,
      bodyAttrs: documentHead.bodyAttrs,
      bodyPrepend: documentHead.bodyOpen,
      body: typeof result.body === "string" ? minifyBody(result.body) : "",
      bodyAppend: scripted
        ? [
            payloadTag(event, url, payload, nonce, app),
            envScript(env, nonce, taintCheck(event, dev), appId),
            entryScript(manifest.entry, nonce, subresources),
            ...documentHead.bodyClose,
          ]
        : documentHead.bodyClose,
      ...(nonce ? { nonce } : {}),
    }
    await hooks.callHook("render:html", parts)
    sent.add(event)
    const body =
      typeof result.body === "string" || !scriptHashes
        ? result
        : { ...result, body: await new Response(result.body).text() }
    return await respond(body, parts, page.status, event.response.headers, page.statusText, undefined, policy)
  }

  /** `app/redirect.<ext>` as the whole page of a redirect page, with `{ from, to, status }`. */
  async function redirectPageResponse(url: URL, event: HamurEvent, props: RedirectPageProps): Promise<Response> {
    return standaloneResponse(url, event, {
      tree: { components: [{ id: "redirect", component: redirectPage, props: { ...props } }] },
      status: 200,
      bare: true,
    })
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
        tracer?.processor.close().then(() => log.logger.flush()),
        metrics?.close().then(() => log.logger.flush()),
        log.logger.flush(),
      ])
    }
  }

  /** The route name of the page whose file path below `app/pages` is `pattern` (`/blog/[slug]`, `/blog` for `blog/index`). */
  function pageRouteOf(pattern: string): string | undefined {
    const wanted = pattern.length > 1 && pattern.endsWith("/") ? pattern.slice(0, -1) : pattern
    const find = (list: LazyRoute[]): string | undefined => {
      for (const route of list) {
        const file = `/${route.file ?? ""}`
        const at = file.lastIndexOf("/app/pages/")
        if (at !== -1) {
          const key =
            `/${file.slice(at + "/app/pages/".length).replace(/\.[^./]+$/, "")}`.replace(/\/index$/, "") || "/"
          if (key === wanted) return route.name
        }
        const nested = find(route.children)
        if (nested !== undefined) return nested
      }
      return undefined
    }
    return find(routes)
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
      const page = pageCache(rule, request)
      if (!page) continue
      caches.add(page)
      if (!match) continue
      const cached = routeCache(match.route, routeHandler(match.route), rule, request)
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
  setPageRouteResolver(pageRouteOf)
  setTasks(tasks, {
    baseURL,
    runtime: runtime.name,
    queue: taskQueue,
    prerender: prerenderServer,
    ready,
    inPlugin,
    hooks,
  })
  const readyWith = (env?: unknown): Promise<void> => {
    if (env !== undefined) setup(env)
    return ready()
  }

  /** The hooks of the socket route `path` with an event of `request`, `params` and `context`, for the cloudflare socket object, which runs no request step. */
  async function socketRoute(
    path: string,
    request: Request,
    params: Record<string, string | string[]>,
    context: Record<string, unknown>,
    platform: Pick<Platform, "waitUntil"> & { env?: unknown; synced?: SyncedStore } = {},
  ): Promise<SocketBinding | undefined> {
    setup(platform.env)
    await ready()
    const hooks = synced && path === synced.path ? syncedHooks(platform.synced) : await routeSocket(path)
    if (!hooks) return undefined
    const event = createEvent(request, {
      params,
      telemetry,
      runtime: platform.env === undefined ? runtime : { ...runtime, env: platform.env as RuntimeInfo["env"] },
      trustProxy: server.trustProxy,
      requestIP: server.requestIP,
      allowedHosts: server.allowedHosts,
      origin: publicOrigin,
      maxBodySize: server.maxBodySize,
      runtimeConfig: resolvedConfig,
      baseURL,
      waitUntil: platform.waitUntil,
    })
    Object.assign(event.context, context)
    setFunctionFailure(event, failInProcess(event))
    eventStage(event).route = path
    return socketBinding(hooks, event, path)
  }

  async function routeSocket(path: string): Promise<(WebSocketHooks & WebSocketOptions) | undefined> {
    const route = serverRoutes.find((entry) => entry.path === path && entry.fn.websocket)
    const fn = route && (await route.handler()).default
    if (!isServerFunction(fn)) return undefined
    return (functionInternals(fn).options as { websocket?: WebSocketHooks & WebSocketOptions }).websocket
  }

  /** The checked `websocket` options of every socket route, for the per-server settings of the bun preset. */
  async function socketOptions(): Promise<WebSocketOptions[]> {
    const found: WebSocketOptions[] = []
    for (const route of serverRoutes) {
      if (!route.fn.websocket) continue
      const fn = (await route.handler()).default
      const options = isServerFunction(fn)
        ? (functionInternals(fn).options as { websocket?: WebSocketOptions }).websocket
        : undefined
      if (options) found.push(options)
    }
    return found
  }

  /** The `pages()` stage alone for a `GET` of `request`, its HTML read whole and the payload object the render built. */
  async function renderPage(request: Request, options: RenderPageOptions = {}): Promise<RenderedPage> {
    const headers = new Headers(request.headers)
    headers.set("accept", "text/html")
    for (const name of ["if-none-match", "if-modified-since"]) headers.delete(name)
    const asked = new Request(request.url, { method: "GET", headers, signal: request.signal })
    const ask: PageAsk = options.context ? { context: options.context } : {}
    askedPages.set(asked, ask)
    const response = await fetch(asked, options.address === undefined ? {} : { address: options.address })
    const location = response.headers.get("location")
    if (response.status >= 300 && response.status < 400 && location !== null) {
      await response.body?.cancel().catch(() => {})
      return { status: response.status, headers: response.headers, html: "", payload: undefined, redirect: location }
    }
    const html = await response.text()
    return {
      status: response.status,
      headers: response.headers,
      html,
      payload: ask.payload,
      ...(ask.error ? { error: ask.error.value } : {}),
    }
  }

  return {
    fetch,
    hooks,
    ready: readyWith,
    close,
    flush: () => log.logger.flush(),
    socketRoute,
    socketOptions,
    renderPage,
  }
}
