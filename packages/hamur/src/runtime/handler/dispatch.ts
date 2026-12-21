import type { Payload } from "../../adapter/types.ts"
import { BUILD_HEADER } from "../../app/app-update.ts"
import { createError, type HamurError } from "../../app/error.ts"
import type { AppHooks } from "../../app/hooks.ts"
import {
  MAX_REWRITES,
  rewriteLoopError,
  rewriteAppPath,
  isRedirect,
  isRewrite,
  type HamurRewrite,
  type HamurRedirect,
} from "../../app/redirect.ts"
import type { LazyRoute, RouteTable } from "../../app/routes.ts"
import type { Manifest } from "../../build/context.ts"
import type { RouteRule } from "../../config/types.ts"
import type { Hooks } from "../../hooks/index.ts"
import { pages, notFound, defaultPipeline, pipeline } from "../../pipeline/index.ts"
import { bindSteps, type StageName, type PipelineFetch } from "../../pipeline/stages.ts"
import { MalformedPathError } from "../../router/index.ts"
import { holdAfterWork } from "../../server/after.ts"
import { withPrincipal } from "../../server/authz/expose.ts"
import { implicitTags } from "../../server/cache-tag.ts"
import { withBypassStatus } from "../../server/cache.ts"
import { currentRequestContext, type RequestStore } from "../../server/context.ts"
import { corsHeaders, answerCors, corsPlan } from "../../server/cors.ts"
import type { createCronEndpoint } from "../../server/cron-endpoint.ts"
import { requestNonce } from "../../server/csp.ts"
import { armDeadline, withinDeadline } from "../../server/deadline.ts"
import { readDraftMode, skipsCaches } from "../../server/draft.ts"
import type { ErrorPhase } from "../../server/error-context.ts"
import {
  createEvent,
  eventInternals,
  eventStage,
  type RuntimeInfo,
  type HamurEvent,
  type EventTelemetry,
} from "../../server/event.ts"
import { hasFetchRecord, type FetchLogOptions } from "../../server/fetch-log.ts"
import { markNetworkAnswer } from "../../server/fetch.ts"
import { runHandler, toResponse } from "../../server/handler.ts"
import { healthResponse, isDraining } from "../../server/health.ts"
import { maintenanceAnswer } from "../../server/maintenance.ts"
import type { McpMetadata } from "../../server/mcp/metadata.ts"
import { originCheck as checkOrigin, SAFE_METHODS } from "../../server/origin.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import { limitByRule } from "../../server/rate-limit.ts"
import type { RevalidateEndpoint } from "../../server/revalidate-endpoint.ts"
import { loadHandler, type LazyServerMiddleware, type LazyServerRoute } from "../../server/routes.ts"
import type { TaskEndpoint } from "../../server/task-endpoint.ts"
import { keepCaller, peekRequestId } from "../../server/telemetry/request-id.ts"
import { startServerTiming, addServerTiming } from "../../server/telemetry/server-timing.ts"
import { startTrace, isStreamBody, inSpan, type TraceState } from "../../server/telemetry/trace.ts"
import { ownRequestURL } from "../../server/utils.ts"
import { clientOf, resolveRequestTenant } from "../../server/tenant-source.ts"
import { upgradeSocket, type WebSocketHooks, type WebSocketOptions } from "../../server/websocket.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2111 } from "../../shared/diagnostics/server/HAMUR_E2111.ts"
import { HAMUR_E2109 } from "../../shared/diagnostics/server/HAMUR_E2109.ts"
import { HAMUR_E2110 } from "../../shared/diagnostics/server/HAMUR_E2110.ts"
import { HAMUR_E2482 } from "../../shared/diagnostics/server/HAMUR_E2482.ts"
import { fillEnvTarget } from "../../shared/env-ref.ts"
import { MANIFEST_FILE, manifestBody, MANIFEST_TYPE, type WebAppManifest } from "../../shared/manifest.ts"
import { isPrerender, hasNonce, carryMarks, isFullRender, markFullRender } from "../../shared/prerender.ts"
import { redirectKey } from "../../shared/redirects.ts"
import { rerouteInput } from "../../shared/reroute.ts"
import {
  cachesAnswers,
  rewriteQuery,
  ruleRedirect,
  ruleRewrite,
  ruleTarget,
  type RouteRuleMatch,
  type RouteRules,
} from "../../shared/route-rules.ts"
import type { SiteBase, SiteConfig } from "../../shared/site.ts"
import { locationHeaders, stripBase, rewriteTarget, type TrailingSlash } from "../../shared/url.ts"
import { isWarmup } from "../../shared/warmup.ts"
import { envValue } from "../env.ts"
import { setFunctionFailure } from "../function.ts"
import type { AppHandlerOptions, GraphQLEndpoint, RenderedPage, RenderPageOptions } from "./options.ts"
import { ruleRequest } from "../rule-request.ts"
import { serverComponentNameOf } from "../server-components.ts"
import { serverIslandNameOf } from "../server-islands.ts"
import { runRequestList, type RequestStep } from "../server-root.ts"
import { accessStep, type AccessContext } from "./access.ts"
import {
  pageCache,
  keptInFunction,
  noteBypass,
  noteIsr,
  withSeedTags,
  askedPath,
  routeName,
  routeCache,
  answersPerCaller,
  type CacheContext,
} from "./cache.ts"
import { cdnCacheControl, cdnMayKeep, isStorable, withCdnTags, type CdnContext } from "./cdn.ts"
import { NOINDEX_VALUE, responseHooks, type DocumentContext } from "./document.ts"
import type { ErrorPageContext } from "./error-page.ts"
import { FALL_THROUGH, withSessionsWritten, report, rendered, failed, type ErrorsContext } from "./errors.ts"
import { post, type FormContext } from "./form.ts"
import type { LoadersContext } from "./loaders.ts"
import {
  actionCallOf,
  runsCode,
  routeOf,
  functionLabelOf,
  functionIdOf,
  matchServerRoute,
  allowedMethods,
  lowerCased,
  withoutTrailingSlash,
  withTrailingSlash,
  concretePageExists,
  findRoute,
  pageMayAnswer,
  type MatchContext,
} from "./match.ts"
import type { FormPost } from "./render.ts"
import {
  withoutBodyForHead,
  prettyJson,
  withHeaders,
  varyAccept,
  withSecurityHeaders,
  mergedVary,
  ruleHeaders,
  withSessionHeaderUse,
  withNoStore,
  withETag,
  timedBody,
  afterSent,
  proxy,
  withAddedHeaders,
  type Platform,
  type ResponseContext,
} from "./response.ts"
import { serverComponentRoute, serverIslandRoute, type ServerComponentContext } from "./server-component.ts"
import {
  failInProcess,
  functionReply,
  routeHandler,
  serverFunction,
  type ServerFunctionContext,
} from "./server-function.ts"
import { ready, setup, type SetupContext, type ServerLog } from "./setup.ts"
import type { StandaloneContext } from "./standalone.ts"
import { staticStep, type StaticContext } from "./static.ts"
import type { StepAnswer, StepInput } from "./step.ts"
import { withServerTiming, endRequestSpan, sampledTrace, timed, type TracingContext } from "./tracing.ts"
import { CDN_CACHE_HEADERS } from "../../shared/shells.ts"

/** The stages `renderPage` runs, the `pages()` stage alone, ending in `notFound()`. */
const PAGES_ALONE = /* @__PURE__ */ pipeline(pages(), notFound())

export interface PageAsk {
  context?: Record<string, unknown>
  payload?: Payload
  error?: { value: unknown }
}

/** What a target pass carries; `entered` holds the request steps and server middleware already run, `bodyLimit` the limit before any rule's. */
interface TargetPass {
  visited: string[]
  entered: Set<object>
  bodyLimit: number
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
  handlerSteps: StepAnswer[]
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
    reportingHeader,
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
    errorsContext,
    sent,
    targetRules,
    cdnContext,
    buildId,
    responseContext,
    fileCsp,
    fileAnswers,
    cspHeader,
    noStoreAnswers,
    runsStage,
    siteOf,
    shellAnswers,
    assetAnswers,
    tracingContext,
    proxied,
    dev,
    server,
    globalCss,
    htmlLimitedBots,
    mcpMetadata,
    cdnCacheHeader,
    cdnTagHeader,
    hooks,
    devFetchLog,
    lifetime,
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
  const { pathname } = requestURL
  const path = stripBase(pathname, baseURL)
  const state: AnswerState = { negotiated: false, matched: matchRules(context, request, requestURL, event) }
  let routed: Response
  try {
    routed = await handle(context, request, requestURL, event, state.matched, state)
  } catch (error) {
    if (error === FALL_THROUGH) {
      counted?.cancel()
      trace?.span?.end()
      return undefined as unknown as Response
    }
    throw error
  }
  const { matched } = state
  const settled = await withPrincipal(event, await withSessionsWritten(errorsContext, routed, request, event, state))
  const written = withoutBodyForHead(request, settled)
  const handled = dev ? await prettyJson(written, request) : written
  sent.add(event)
  const targetRule = targetRules.get(event)
  let response = withBypassStatus(
    cdnCacheControl(cdnContext, handled, event, request, targetRule ?? matched.rule),
    event,
  )
  if (!dev && runsCode(path)) response = withHeaders(response, [[BUILD_HEADER, await buildId]])
  if (state.negotiated) response = withHeaders(response, [["vary", varyAccept(response.headers.get("vary"))]])
  response = withSecurityHeaders(responseContext, response)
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
  if (hasNonce(response)) response = withNoStore(responseContext, response, targetRule ?? matched.rule, pathname)
  if (shellAnswers.has(event))
    response = withHeaders(response, [
      ["cache-control", "private, no-store"],
      ...[...new Set([...CDN_CACHE_HEADERS, ...(cdnCacheHeader ? [cdnCacheHeader.toLowerCase()] : [])])].map(
        (name): [string, false] => [name, false],
      ),
    ])
  const { answer } = eventInternals(event)
  answer.answered = true
  const keptByNone = (given: Response) =>
    withHeaders(given, [
      ["cache-control", "private, no-store"],
      ...[
        ...new Set([
          ...CDN_CACHE_HEADERS,
          ...(cdnCacheHeader ? [cdnCacheHeader.toLowerCase()] : []),
          ...(cdnTagHeader ? [cdnTagHeader] : []),
        ]),
      ].map((name): [string, false] => [name, false]),
    ])
  const mayKeep = cdnMayKeep(cdnContext, event)
  response = mayKeep ? withCdnTags(cdnContext, response, event, request) : keptByNone(response)
  response = await withETag(responseContext, response, event, request)
  await hooks
    .callHook("beforeResponse", event, response)
    .catch((error) => report(errorsContext, error, event, "hook", { handled: false }))
  // A read while the hook ran could still leave the caches, since no header was sent; one after this cannot.
  if (mayKeep && !cdnMayKeep(cdnContext, event)) response = keptByNone(response)
  answer.storable = isStorable(cdnContext, response)
  const { requestLog } = log
  if (!warmup && requestLog?.wants(pathname, assetAnswers.has(event)) && !(devFetchLog && hasFetchRecord(request)))
    requestLog.write(event, response, start, routeOf(matchContext, request), functionLabelOf(matchContext, pathname))
  if (setupContext.serverTiming && response.status !== 101) response = withServerTiming(response, event, start)
  counted?.end(request.method, eventStage(event).route, response.status, (performance.now() - start) / 1000)
  if (counted && lifetime === "request") event.waitUntil(counted.flush())
  if (trace?.span) response = endRequestSpan(tracingContext, trace.span, event, request, response, platform)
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
      .catch((error) => report(errorsContext, error, event, "hook", { handled: false })),
  )
  if (eventInternals(event).deadline) response = timedBody(event, response)
  if (holdAfterWork(event, isStreamBody(response) && response.body !== null))
    response = afterSent(event, request, response, platform)
  if (proxied.has(event)) markNetworkAnswer(response)
  return response
}

/** What the answer of a request is made with beside its event; `matched` is the request's own rule, not a rewrite target's. */
interface AnswerState {
  negotiated: boolean
  matched: RouteRuleMatch
}

/** The route rule of the request by its host as `ownRequestURL` gives it, which the tenant step may change. */
function matchRules(context: DispatchContext, request: Request, url: URL, event: HamurEvent): RouteRuleMatch {
  const { rules, baseURL, dev } = context
  const path = stripBase(url.pathname, baseURL)
  const matched =
    path === undefined
      ? { rule: {}, matches: [] }
      : rules.match(
          path,
          ruleRequest(request, url, () => ownRequestURL(event).hostname),
        )
  Object.assign(eventInternals(event), {
    routeRule: matched.rule,
    frozenRouteRule: undefined,
    cachePattern:
      dev && cachesAnswers(matched.rule)
        ? matched.matches.findLast((entry) => cachesAnswers(entry.rule))?.pattern
        : undefined,
  })
  return matched
}

/** Fills a target's leading `{env:NAME}` from the value `app/env.ts` read at start, for the key whose rule set it. */
const envTarget =
  (matched: RouteRuleMatch, kind: "redirect" | "proxy") =>
  (to: string): string =>
    fillEnvTarget(
      to,
      envValue,
      (name, reason) =>
        new DiagnosticError(HAMUR_E2482, {
          key: JSON.stringify(matched.matches.findLast((entry) => entry.rule[kind] !== undefined)?.pattern ?? ""),
          kind,
          name: JSON.stringify(name),
          reason,
        }),
    )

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

/**
 * The request runs the app's pipeline function, whose stages are the steps below: static files, route rules,
 * request middleware, server routes, pages, the 404. `pass` is set for a **target pass**: the app paths the request
 * was answered for so far and the request steps already entered, which it does not run again.
 */
async function handle(
  context: DispatchContext,
  request: Request,
  url: URL,
  event: HamurEvent,
  matched: RouteRuleMatch,
  state: AnswerState,
  pass?: TargetPass,
): Promise<Response> {
  const {
    setupContext,
    baseURL,
    apiErrors,
    rules,
    targetRules,
    rewrittenPaths,
    at,
    buildId,
    errorsContext,
    documentContext,
    render,
    devTasks,
    taskEndpoint,
    runsStage,
    noStoreAnswers,
    accessContext,
    originCheck,
    revalidate,
    matchContext,
    pageAsks,
    cacheContext,
    fallbackPrefix,
    log,
    assetAnswers,
    fileCsp,
    fileAnswers,
    maintenance,
    shownErrors,
    serverFunctionContext,
    proxied,
    redirectAnswer,
    steps,
    handlerSteps,
    serverRoutes,
    serverComponentContext,
    siteOf,
    graphql,
    synced,
    syncedHooks,
    fallingThrough,
    formContext,
    staticContext,
    appFetch,
    routes,
    dev,
    redirects,
    caseSensitive,
    serverMiddleware,
    webManifest,
    siteDefaults,
    openapi,
    trailingSlash,
  } = context
  let { rule } = matched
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
      throw new DiagnosticError(HAMUR_E2109, { path, baseURL })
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
    keepCaller(request, next)
    event.request = next
    event.url = target
    event.params = {}
    if (status !== undefined) event.response.status = status
    const ruled = rules.match(
      stripBase(target.pathname, baseURL) ?? target.pathname,
      ruleRequest(next, target, () => ownRequestURL(event).hostname),
    )
    Object.assign(eventInternals(event), { routeRule: ruled.rule, frozenRouteRule: undefined })
    targetRules.set(event, ruled.rule)
    rewrittenPaths.set(event, { from: visited[0]!, to: path })
    return handle(context, next, new URL(next.url), event, ruled, state, {
      visited: [...visited, path],
      entered,
      bodyLimit,
    })
  }
  const rewritten = (value: HamurRewrite) => rewriteTo(rewriteAppPath(value, routes), value.status)
  try {
    at(event, "request")
    await ready(setupContext)
    if (!pass)
      try {
        await resolveRequestTenant(setupContext.tenants, event)
      } finally {
        const { admittedHost, ownOrigin } = eventInternals(event)
        if (admittedHost !== undefined || ownOrigin !== undefined) {
          matched = state.matched = matchRules(context, request, url, event)
          rule = matched.rule
        }
        noteIsr(cacheContext, event, rule, request)
      }
    if (!pass && !isPrerender(request)) {
      const gated = await setupContext.tenantSource?.gate?.(event)
      if (gated) return gated
    }
    if (!pass && !isPrerender(request)) await readDraftMode(event, { buildId: await buildId, dev, path: baseURL })
    const input: StepInput = {
      request,
      event,
      url,
      rule,
      pass: pass !== undefined,
      answersApi: (value) => {
        api = value
      },
    }
    for (const step of handlerSteps) {
      const answer = await step(input)
      if (answer) return answer
    }
    const below = stripBase(url.pathname, baseURL)
    const asked = ruleRequest(request, url, () => ownRequestURL(event).hostname)
    const setApi = (value: boolean) => {
      api = value
    }
    const access = accessStep(accessContext, request, event, rule, below, asked, setApi)
    const { files, builtAssets, builtBaseURL } = staticContext
    // Under a base moved at run time the server's own files also answer below the build's base, where the rules hold as well.
    const builtFile =
      files && builtAssets && url.pathname.startsWith(builtAssets)
        ? accessStep(accessContext, request, event, rule, stripBase(url.pathname, builtBaseURL), asked, setApi)
        : undefined
    await builtFile?.check(true)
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
        pass || !runsStage("serverRoutes", event)
          ? undefined
          : revalidate?.(event, below, setupContext.revalidateSecret)
      if (!answer) return undefined
      api = true
      noStoreAnswers.add(event)
      return await answer
    }
    const isData = functionIdOf(matchContext, url.pathname) !== undefined
    const pageAnswer = async (): Promise<Response> => {
      // A nonce page is rendered for its own request and never kept, so it neither reads nor refreshes an entry.
      const cached = requestNonce(event) || pageAsks.has(event) ? undefined : pageCache(cacheContext, rule, request)
      if (!requestNonce(event) && !keptInFunction(cacheContext, rule) && !skipsCaches(event) && !pageAsks.has(event))
        cacheContext.cdnAnswers.add(event)
      if (!cached) noteBypass(cacheContext, event, rule, request)
      if (cached && setupContext.metrics) notePageRoute(context, event, url)
      return await rendered(errorsContext, event, async () =>
        responseHooks(
          documentContext,
          await (cached
            ? runHandler(cached, event)
            : withSeedTags(
                cacheContext,
                event,
                () => render(event, rule),
                () =>
                  implicitTags(askedPath(cacheContext, event), {
                    route: routeName(cacheContext, event),
                    layouts: true,
                  }),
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
            if (functionIdOf(matchContext, url.pathname) !== undefined)
              return withHeaders(
                functionReply(serverFunctionContext, event, "error", { error: answer }, 503, event.response.headers),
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
            const headers = locationHeaders(listed.to, corsHeaders(event.response.headers))
            return new Response(null, { status: listed.status, headers })
          }
          if (rule.redirect && !isData && !pass) {
            const { to, status } = ruleRedirect(matched, url.search, envTarget(matched, "redirect"))!
            return new Response(null, { status, headers: locationHeaders(to, corsHeaders(event.response.headers)) })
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
              await proxy(
                event,
                ruleTarget(rule.proxy, matched, "proxy", envTarget(matched, "proxy")),
                url,
                rule.bodyLimit,
              ),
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
        const middlewareStart = setupContext.serverTiming ? performance.now() : 0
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
            if (setupContext.serverTiming) addServerTiming(event, "mw", performance.now() - middlewareStart)
            return response
          }
        }
        if (setupContext.serverTiming) addServerTiming(event, "mw", performance.now() - middlewareStart)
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
        if (component !== undefined)
          return await serverComponentRoute(serverComponentContext, event, request, component, rule)
        const island = serverIslandNameOf(stripBase(url.pathname, baseURL))
        if (island !== undefined) return await serverIslandRoute(serverComponentContext, event, request, island, rule)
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
        const match = matchServerRoute(matchContext, request, url, state)
        if (match) {
          event.params = match.params
          if (setupContext.metrics || match.route.fn.websocket) eventStage(event).route = match.route.path
          const handler = routeHandler(serverFunctionContext, match.route)
          let cached =
            request.method === "GET" || request.method === "HEAD"
              ? routeCache(cacheContext, match.route, handler, rule, request)
              : handler
          if (cached !== handler && (await answersPerCaller(match.route))) cached = handler
          if (
            cached === handler &&
            (request.method === "GET" || request.method === "HEAD") &&
            !match.route.fn.websocket
          )
            noteBypass(cacheContext, event, rule, request)
          if (
            (request.method === "GET" || request.method === "HEAD") &&
            !keptInFunction(cacheContext, rule) &&
            !skipsCaches(event)
          )
            cacheContext.cdnAnswers.add(event)
          const answer = () =>
            withSeedTags(
              cacheContext,
              event,
              () => runHandler(cached, event),
              () => implicitTags(askedPath(cacheContext, event), { layouts: true }),
            )
          const run = setupContext.serverTiming ? () => timed(event, "handler", answer) : answer
          const answered = trace
            ? await inSpan(trace, `handler ${match.route.path}`, { "http.route": match.route.path }, run)
            : await run()
          return eventInternals(event).passedOn ? await next() : answered
        }
        const allow = allowedMethods(matchContext, request, url, rule, state)
        if (allow) {
          event.response.headers.set("allow", allow)
          if (request.method === "OPTIONS" && !rule.cors)
            return new Response(null, { status: 204, headers: new Headers(event.response.headers) })
          throw createError({ status: 405 })
        }
        api = false
        at(event, "render")
        const functionId = functionIdOf(matchContext, url.pathname)
        if (functionId !== undefined) return await serverFunction(serverFunctionContext, event, functionId)
        return await next()
      },
      pages: async (next) => {
        origin()
        api = false
        at(event, "render")
        const cased = caseSensitive || pass ? undefined : lowerCased(matchContext, url)
        if (cased) {
          return new Response(null, { status: 301, headers: locationHeaders(cased, event.response.headers) })
        }
        const canonical = pass
          ? undefined
          : trailingSlash === "redirect"
            ? withoutTrailingSlash(matchContext, url)
            : trailingSlash === "always"
              ? withTrailingSlash(matchContext, url)
              : undefined
        if (canonical) {
          return new Response(null, { status: 308, headers: locationHeaders(canonical, event.response.headers) })
        }
        if (
          !concretePageExists(matchContext, url) &&
          (fallingThrough.has(event) || (forwards() && !state.negotiated) || !pageMayAnswer(matchContext, request, url))
        )
          return await next()
        if (!findRoute(matchContext, url)) return await next()
        if (request.method !== "GET" && request.method !== "HEAD") return await post(formContext, event, rule)
        return await pageAnswer()
      },
      notFound: async () => {
        origin()
        at(event, "render")
        const concrete = runsStage("pages", event) && concretePageExists(matchContext, url)
        if (forwards() && !concrete && !state.negotiated) {
          api = true
          proxied.add(event)
          return withHeaders(
            await proxy(event, `${fallbackPrefix}${url.pathname}${url.search}`, url, rule.bodyLimit),
            corsHeaders(event.response.headers),
          )
        }
        if (fallingThrough.has(event) && !concrete) throw FALL_THROUGH
        if (!concrete && !pageMayAnswer(matchContext, request, url)) {
          api = true
          throw createError({ status: 404 })
        }
        if (request.method !== "GET" && request.method !== "HEAD") throw createError({ status: 404 })
        if (runsStage("pages", event) || !findRoute(matchContext, url)) return await pageAnswer()
        return await rendered(errorsContext, event, async () =>
          responseHooks(documentContext, await render(event, rule, false, undefined, false, true), event),
        )
      },
    }
    const guardsFile = access.guardsFile || builtFile?.guardsFile === true
    const lookUpFile = () => staticStep(staticContext, request, event, url, rule, pass !== undefined, guardsFile)
    let lookedUp: { file: Response | undefined; taken: boolean } | undefined
    if (access.fileDecides && runsStage("staticFiles", event)) {
      lookedUp = { file: await lookUpFile(), taken: false }
      try {
        await access.check(lookedUp.file !== undefined)
      } catch (error) {
        await lookedUp.file?.body?.cancel()
        throw error
      }
    } else await access.check(false)
    // The default pipeline checks the origin at its place in routeRules(); any other fetch may answer first, so it is checked here.
    const run = pageAsks.has(event) ? PAGES_ALONE : appFetch
    if (run !== defaultPipeline && !SAFE_METHODS.has(request.method)) {
      const endpoint = await revalidated()
      if (endpoint) return endpoint
      origin()
    }
    const ranStages = new Set<StageName>()
    const unbind = bindSteps(event, (name, next) => {
      if (ranStages.has(name)) throw new DiagnosticError(HAMUR_E2110, { stage: name })
      ranStages.add(name)
      return stages[name](next)
    })
    try {
      const answer = await run(request, { event, waitUntil: (promise) => event.waitUntil(promise) })
      if (!(answer instanceof Response))
        throw new DiagnosticError(HAMUR_E2111, { type: answer === null ? "null" : typeof answer })
      return answer
    } finally {
      unbind()
      if (lookedUp && !lookedUp.taken) await lookedUp.file?.body?.cancel().catch(() => {})
    }
  } catch (error) {
    if (error === FALL_THROUGH) throw error
    if (!isRewrite(error)) return failed(errorsContext, error, request, event, url, api, state)
    try {
      return await rewritten(error)
    } catch (refused) {
      return failed(errorsContext, refused, request, event, url, true, state)
    }
  }
}

/** A route-rule cache may answer without rendering, so the page's path is found here for `http.route`. */
function notePageRoute(context: DispatchContext, event: HamurEvent, url: URL, dataPath?: string): void {
  const { baseURL, table } = context
  try {
    const pathname = dataPath === undefined ? url.pathname : `${baseURL.replace(/\/+$/, "")}${dataPath}`
    eventStage(event).route = table.match(pathname)?.chain.at(-1)?.path
  } catch (error) {
    if (!(error instanceof MalformedPathError)) throw error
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
