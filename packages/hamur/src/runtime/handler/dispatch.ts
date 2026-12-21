import type { Payload } from "../../adapter/types.ts"
import type { HamurError } from "../../app/error.ts"
import type { AppHooks } from "../../app/hooks.ts"
import type { HamurRedirect } from "../../app/redirect.ts"
import type { LazyRoute, RouteTable } from "../../app/routes.ts"
import type { Manifest } from "../../build/context.ts"
import type { RouteRule } from "../../config/types.ts"
import type { Hooks } from "../../hooks/index.ts"
import type { StageName, PipelineFetch } from "../../pipeline/stages.ts"
import { currentRequestContext, type RequestStore } from "../../server/context.ts"
import type { createCronEndpoint } from "../../server/cron-endpoint.ts"
import type { ErrorPhase } from "../../server/error-context.ts"
import {
  createEvent,
  eventInternals,
  type RuntimeInfo,
  type HamurEvent,
  type EventTelemetry,
} from "../../server/event.ts"
import type { FetchLogOptions } from "../../server/fetch-log.ts"
import { healthResponse, isDraining } from "../../server/health.ts"
import type { McpMetadata } from "../../server/mcp/metadata.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import type { RevalidateEndpoint } from "../../server/revalidate-endpoint.ts"
import type { LazyServerMiddleware, LazyServerRoute } from "../../server/routes.ts"
import type { TaskEndpoint } from "../../server/task-endpoint.ts"
import { startServerTiming } from "../../server/telemetry/server-timing.ts"
import { startTrace, type TraceState } from "../../server/telemetry/trace.ts"
import { clientOf } from "../../server/tenant-source.ts"
import type { WebSocketHooks, WebSocketOptions } from "../../server/websocket.ts"
import type { WebAppManifest } from "../../shared/manifest.ts"
import { isPrerender, isFullRender, markFullRender } from "../../shared/prerender.ts"
import type { RouteRules } from "../../shared/route-rules.ts"
import type { SiteBase, SiteConfig } from "../../shared/site.ts"
import type { TrailingSlash } from "../../shared/url.ts"
import { isWarmup } from "../../shared/warmup.ts"
import { setFunctionFailure } from "../function.ts"
import type { AppHandlerOptions, GraphQLEndpoint, RenderedPage, RenderPageOptions } from "./options.ts"
import type { RequestStep } from "../server-root.ts"
import type { AccessContext } from "./access.ts"
import type { CacheContext } from "./cache.ts"
import type { CdnContext } from "./cdn.ts"
import type { DocumentContext } from "./document.ts"
import type { ErrorPageContext } from "./error-page.ts"
import { FALL_THROUGH, type ErrorsContext } from "./errors.ts"
import type { FormContext } from "./form.ts"
import type { LoadersContext } from "./loaders.ts"
import { actionCallOf, type MatchContext } from "./match.ts"
import { matchRules, PlanContext, runPass, type AnswerState, type RoutePlan } from "./plan.ts"
import type { FormPost } from "./render.ts"
import type { Platform, ResponseContext } from "./response.ts"
import type { ServerComponentContext } from "./server-component.ts"
import { failInProcess, type ServerFunctionContext } from "./server-function.ts"
import { ready, setup, type SetupContext, type ServerLog } from "./setup.ts"
import type { StandaloneContext } from "./standalone.ts"
import type { StaticContext } from "./static.ts"
import type { TracingContext } from "./tracing.ts"

export interface PageAsk {
  context?: Record<string, unknown>
  payload?: Payload
  error?: { value: unknown }
}

/**
 * What a request reads on its way through the steps: the options, the step contexts, the server start's state, and
 * the per-event marks the answer's headers read once a step answered.
 */
export interface DispatchContext {
  dev: boolean
  baseURL: string
  routes: LazyRoute[]
  table: RouteTable
  runtime: RuntimeInfo
  lifetime: "process" | "request"
  server: NonNullable<AppHandlerOptions["server"]>
  hooks: Hooks<ServerHooks & AppHooks>
  manifest: Manifest
  globalCss: AppHandlerOptions["globalCss"]
  htmlLimitedBots: RegExp | false
  mcpMetadata: McpMetadata | undefined
  cdnCacheHeader: string | undefined
  cdnTagHeader: string | undefined
  devFetchLog: FetchLogOptions | undefined
  rootNotFound: AppHandlerOptions["notFound"]
  redirectPage: unknown
  redirects: AppHandlerOptions["redirects"]
  caseSensitive: boolean
  trailingSlash: TrailingSlash
  serverMiddleware: LazyServerMiddleware[]
  webManifest: WebAppManifest | undefined
  siteDefaults: SiteBase
  openapi: AppHandlerOptions["openapi"]
  setupContext: SetupContext
  log: ServerLog
  telemetry: EventTelemetry
  healthPath: string | undefined
  originCheck: false | { allow: string[] }
  rules: RouteRules
  buildId: Promise<string>
  fileCsp: string | undefined
  cspHeader: string | undefined
  reportingHeader: Array<[string, string]>
  devTasks: boolean
  taskEndpoint: TaskEndpoint
  cronEndpoint: ReturnType<typeof createCronEndpoint> | undefined
  revalidate: RevalidateEndpoint | undefined
  fallbackPrefix: string | undefined
  maintenance: { storage: string } | undefined
  steps: RequestStep[]
  plan: RoutePlan
  serverRoutes: LazyServerRoute[]
  graphql: GraphQLEndpoint | undefined
  synced: { path: string } | undefined
  appFetch: PipelineFetch
  askedPages: WeakMap<Request, PageAsk>
  pageAsks: WeakMap<HamurEvent, PageAsk>
  sent: WeakSet<HamurEvent>
  fallingThrough: WeakSet<HamurEvent>
  noStoreAnswers: WeakSet<HamurEvent>
  fileAnswers: WeakSet<HamurEvent>
  shellAnswers: WeakSet<HamurEvent>
  assetAnswers: WeakSet<HamurEvent>
  proxied: WeakSet<HamurEvent>
  apiErrors: WeakSet<object>
  shownErrors: WeakSet<object>
  targetRules: WeakMap<HamurEvent, RouteRule>
  rewrittenPaths: WeakMap<HamurEvent, { from: string; to: string }>
  staticContext: StaticContext
  accessContext: AccessContext
  matchContext: MatchContext
  cacheContext: CacheContext
  cdnContext: CdnContext
  responseContext: ResponseContext
  tracingContext: TracingContext
  documentContext: DocumentContext
  loadersContext: LoadersContext
  errorPageContext: ErrorPageContext
  standaloneContext: StandaloneContext
  serverFunctionContext: ServerFunctionContext
  serverComponentContext: ServerComponentContext
  formContext: FormContext
  errorsContext: ErrorsContext
  runsStage: (name: StageName, event?: HamurEvent) => boolean
  siteOf: (event: HamurEvent) => SiteConfig | undefined
  syncedHooks: () => WebSocketHooks & WebSocketOptions
  render: (
    event: HamurEvent,
    rule?: RouteRule,
    cached?: boolean,
    formPost?: FormPost,
    marked?: boolean,
    lostOnly?: boolean,
  ) => Promise<Response>
  at: (event: HamurEvent, phase: ErrorPhase) => void
  redirectAnswer: (redirect: HamurRedirect, event: HamurEvent, url: URL) => Response
  noPage: () => HamurError
}

/** `AppHandler.fetch` with `fallthrough` resolves `undefined` where nothing matched; the type stays `Response` so no other caller changes. */
export async function dispatch(context: DispatchContext, request: Request, platform: Platform = {}): Promise<Response> {
  const { setupContext, askedPages, healthPath, runsStage, dev } = context
  setup(setupContext, platform.env)
  const asked = askedPages.has(request)
  if (healthPath !== undefined && !asked && !isPrerender(request) && new URL(request.url).pathname === healthPath) {
    void ready(setupContext).catch(() => {})
    return healthResponse(request.method, isDraining() ? "draining" : setupContext.pluginsDone ? "ok" : "starting")
  }
  if (setupContext.metrics?.matches(request.url) && !asked) return setupContext.metrics.scrape(request)
  if (setupContext.reports?.matches(request.url) && !isPrerender(request) && !asked && runsStage("serverRoutes")) {
    await ready(setupContext)
    return setupContext.reports.handle(request, platform.env)
  }
  const trace =
    setupContext.tracer && !isPrerender(request) && !(dev && isWarmup(request))
      ? startTrace(setupContext.tracer, request)
      : undefined
  if (!setupContext.requestContext) {
    const shared = currentRequestContext()
    return shared
      ? shared.run({ reason: setupContext.noContext } as RequestStore, () =>
          serve(context, request, platform, trace, undefined),
        )
      : serve(context, request, platform, trace, undefined)
  }
  const store = (trace ? { trace } : {}) as RequestStore
  return setupContext.requestContext.run(store, () => serve(context, request, platform, trace, store))
}

async function serve(
  context: DispatchContext,
  request: Request,
  platform: Platform,
  trace: TraceState | undefined,
  store: RequestStore | undefined,
): Promise<Response> {
  const {
    setupContext,
    log,
    telemetry,
    originCheck,
    baseURL,
    manifest,
    askedPages,
    pageAsks,
    fallingThrough,
    matchContext,
    serverFunctionContext,
    dev,
    server,
    globalCss,
    htmlLimitedBots,
    plan,
  } = context
  const warmup = dev && isWarmup(request)
  const counted = warmup ? undefined : setupContext.metrics
  const start = log.requestLog || setupContext.serverTiming || setupContext.metrics ? performance.now() : 0
  counted?.begin()
  const event = createEvent(request, {
    telemetry,
    runtime: platformRuntime(context, platform),
    trustProxy: server.trustProxy,
    requestIP: server.requestIP,
    allowedHosts: server.allowedHosts,
    origin: setupContext.publicOrigin,
    maxBodySize: server.maxBodySize,
    originAllow: originCheck ? originCheck.allow : undefined,
    upgrade: platform.upgrade,
    runtimeConfig: setupContext.resolvedConfig,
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
  eventInternals(event).actionCall = () => actionCallOf(matchContext, request)
  eventInternals(event).client = clientOf(request)
  setFunctionFailure(event, failInProcess(serverFunctionContext, event))
  if (setupContext.serverTiming) startServerTiming(event)
  const requestURL = new URL(request.url)
  const found = matchContext.find(requestURL.pathname, request.method)
  const state: AnswerState = {
    negotiated: false,
    matched: matchRules(context, request, requestURL, event),
    platform,
    trace,
    warmup,
    counted,
    start,
    mayKeep: false,
  }
  const ctx = new PlanContext(context, request, requestURL, event, state, state.matched, found)
  let routed: Response
  try {
    routed = await runPass(ctx)
  } catch (error) {
    if (error === FALL_THROUGH) {
      counted?.cancel()
      trace?.span?.end()
      return undefined as unknown as Response
    }
    throw error
  }
  const answered = await plan.answer(ctx, routed)
  // In the tick serve returns in, so after work and the afterResponse hook start only once the answer is handed back.
  return plan.finish(ctx, answered)
}

function platformRuntime(context: DispatchContext, platform: Pick<Platform, "env" | "ctx" | "caches">): RuntimeInfo {
  const { runtime } = context
  if (platform.env === undefined) return runtime
  return {
    ...runtime,
    env: platform.env as RuntimeInfo["env"],
    ...(platform.ctx ? { ctx: platform.ctx } : {}),
    ...(platform.caches ? { caches: platform.caches } : {}),
  }
}

/** The `pages()` stage alone for a `GET` of `request`, its HTML read whole and the payload object the render built. */
export async function renderPage(
  context: DispatchContext,
  request: Request,
  options: RenderPageOptions = {},
): Promise<RenderedPage> {
  const { askedPages } = context
  const headers = new Headers(request.headers)
  headers.set("accept", "text/html")
  for (const name of ["if-none-match", "if-modified-since"]) headers.delete(name)
  const asked = new Request(request.url, { method: "GET", headers, signal: request.signal })
  if (isFullRender(request)) markFullRender(asked)
  const ask: PageAsk = options.context ? { context: options.context } : {}
  askedPages.set(asked, ask)
  const response = await dispatch(context, asked, options.address === undefined ? {} : { address: options.address })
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
