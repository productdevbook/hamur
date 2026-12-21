import type { Payload } from "../../adapter/types.ts"
import type { HamurError } from "../../app/error.ts"
import type { AppHooks } from "../../app/hooks.ts"
import type { HamurRedirect } from "../../app/redirect.ts"
import type { LazyRoute } from "../../app/routes.ts"
import type { Manifest } from "../../build/context.ts"
import type { RouteRule } from "../../config/types.ts"
import { watchHooks, type Hooks } from "../../hooks/index.ts"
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
import { isFullRender, isMarkedNotFound, isPrerender, markFullRender } from "../../shared/prerender.ts"
import type { RouteRules } from "../../shared/route-rules.ts"
import type { ShellTable } from "../../shared/shells.ts"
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
import {
  makeFacts,
  matchRules,
  MODES,
  PlanContext,
  runAnswer,
  runFinish,
  runPass,
  type AnswerState,
  type MaybePromise,
  type Mode,
  type PlanFacts,
} from "./plan.ts"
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
  serverRoutes: LazyServerRoute[]
  graphql: GraphQLEndpoint | undefined
  synced: { path: string } | undefined
  appFetch: PipelineFetch
  shells: ShellTable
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

type Serve = (request: Request, platform: Platform, mode: Mode, ask?: PageAsk) => Promise<Response>

/** The handler as its start left it: `serve` is replaced when the start is done, so a request then waits for nothing. */
export interface Serving {
  serve: Serve
  /** `undefined` until the start is done. */
  readonly facts: PlanFacts | undefined
}

/** A request the prerender marked runs its plans, and so does one marked for the 404 page alone. */
const modeOf = (request: Request): Mode =>
  isPrerender(request) || isMarkedNotFound(request) ? MODES.prerender.first : MODES.request.first

/** `AppHandler.fetch` with `fallthrough` resolves `undefined` where nothing matched; the type stays `Response` so no other caller changes. */
export const dispatch = (serving: Serving, request: Request, platform: Platform = {}): Promise<Response> =>
  serving.serve(request, platform, modeOf(request))

export function createServing(context: DispatchContext): Serving {
  const { setupContext, hooks } = context
  let facts: PlanFacts | undefined
  let build = ""
  const latest = () => facts!
  const serving: Serving = {
    serve: starting,
    get facts() {
      return facts
    },
  }

  /** The env a request brings may still set what the start could not read: until then each request makes the facts again. */
  async function starting(request: Request, platform: Platform, mode: Mode, ask?: PageAsk): Promise<Response> {
    setup(setupContext, platform.env)
    const health = healthOf(context, request, mode)
    if (health) {
      void ready(setupContext).catch(() => {})
      return health
    }
    const metrics = scraped(context, request, mode)
    if (metrics) return metrics
    await ready(setupContext).catch(() => {})
    if (serving.serve === starting) {
      build = await context.buildId
      facts = makeFacts(context, build, latest)
      if (setupContext.originRead && !setupContext.log.pending) serving.serve = started
    }
    return started(request, platform, mode, ask)
  }

  async function started(request: Request, platform: Platform, mode: Mode, ask?: PageAsk): Promise<Response> {
    const beside = healthOf(context, request, mode) ?? scraped(context, request, mode)
    return beside ?? answered(facts!, request, platform, mode, ask)
  }

  watchHooks(hooks, (name) => {
    if (facts && name in facts.hooked) facts = makeFacts(context, build, latest)
  })
  return serving
}

function healthOf({ healthPath, setupContext }: DispatchContext, request: Request, mode: Mode): Response | undefined {
  if (healthPath === undefined || mode.from !== "request" || new URL(request.url).pathname !== healthPath)
    return undefined
  return healthResponse(request.method, isDraining() ? "draining" : setupContext.pluginsDone ? "ok" : "starting")
}

const scraped = (
  { setupContext: { metrics } }: DispatchContext,
  request: Request,
  mode: Mode,
): MaybePromise<Response> | undefined =>
  metrics?.matches(request.url) && mode.from !== "renderPage" ? metrics.scrape(request) : undefined

function answered(
  facts: PlanFacts,
  request: Request,
  platform: Platform,
  mode: Mode,
  ask: PageAsk | undefined,
): Promise<Response> {
  const { setupContext, runsStage, startError, dev } = facts
  const { reports, tracer, requestContext } = setupContext
  if (reports?.matches(request.url) && mode.from === "request" && !startError && runsStage("serverRoutes"))
    return reports.handle(request, platform.env)
  const trace =
    tracer && mode.from !== "prerender" && !(dev && isWarmup(request)) ? startTrace(tracer, request) : undefined
  if (!requestContext) {
    const shared = currentRequestContext()
    return shared
      ? shared.run({ reason: setupContext.noContext } as RequestStore, () =>
          serve(facts, request, platform, mode, ask, trace, undefined),
        )
      : serve(facts, request, platform, mode, ask, trace, undefined)
  }
  const store = (trace ? { trace } : {}) as RequestStore
  return requestContext.run(store, () => serve(facts, request, platform, mode, ask, trace, store))
}

async function serve(
  facts: PlanFacts,
  request: Request,
  platform: Platform,
  mode: Mode,
  pageAsk: PageAsk | undefined,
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
    pageAsks,
    fallingThrough,
    matchContext,
    serverFunctionContext,
    dev,
    server,
    globalCss,
    htmlLimitedBots,
  } = facts
  const warmup = dev && isWarmup(request)
  const counted = warmup ? undefined : setupContext.metrics
  const start = log.requestLog || setupContext.serverTiming || setupContext.metrics ? performance.now() : 0
  counted?.begin()
  const event = createEvent(request, {
    telemetry,
    runtime: platformRuntime(facts, platform),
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
  if (pageAsk) {
    pageAsks.set(event, pageAsk)
    Object.assign(event.context, pageAsk.context)
  }
  if (platform.fallthrough) fallingThrough.add(event)
  const internals = eventInternals(event)
  if (trace) internals.trace = trace
  if (platform.disableTimeout) internals.disableTimeout = platform.disableTimeout
  if (platform.earlyHints) internals.earlyHints = platform.earlyHints
  if (setupContext.tenants) internals.tenantResolver = setupContext.tenants
  if (mode.from !== "prerender") internals.draftBuild = facts.draftBuild
  internals.actionCall = () => actionCallOf(matchContext, request)
  internals.client = clientOf(request)
  setFunctionFailure(event, failInProcess(serverFunctionContext, event))
  if (setupContext.serverTiming) startServerTiming(event)
  const requestURL = new URL(request.url)
  const found = matchContext.find(requestURL.pathname, request.method)
  const state: AnswerState = {
    negotiated: false,
    matched: matchRules(facts, request, requestURL, event),
    platform,
    trace,
    warmup,
    counted,
    start,
    mayKeep: false,
    closed: false,
    answer: 0,
    finish: 0,
  }
  const ctx = new PlanContext(facts, mode, request, requestURL, event, state, state.matched, found)
  let routed: Response
  try {
    const answer = runPass(ctx)
    routed = answer instanceof Promise ? await answer : answer
  } catch (error) {
    if (error === FALL_THROUGH) {
      counted?.cancel()
      trace?.span?.end()
      return undefined as unknown as Response
    }
    throw error
  }
  const dressed = runAnswer(ctx, routed)
  const response = dressed instanceof Promise ? await dressed : dressed
  // In the tick serve returns in, so after work and the afterResponse hook start only once the answer is handed back.
  return runFinish(ctx, response)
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
  serving: Serving,
  request: Request,
  options: RenderPageOptions = {},
): Promise<RenderedPage> {
  const headers = new Headers(request.headers)
  headers.set("accept", "text/html")
  for (const name of ["if-none-match", "if-modified-since"]) headers.delete(name)
  const asked = new Request(request.url, { method: "GET", headers, signal: request.signal })
  if (isFullRender(request)) markFullRender(asked)
  const ask: PageAsk = options.context ? { context: options.context } : {}
  const platform = options.address === undefined ? {} : { address: options.address }
  const response = await serving.serve(asked, platform, MODES.renderPage.first, ask)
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
