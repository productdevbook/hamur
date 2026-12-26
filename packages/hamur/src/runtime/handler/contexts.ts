import type { AdapterServerEntry } from "../../adapter/types.ts"
import type { createPages, PageInstallers } from "./pages.ts"
import type { RenderServices, createRendering } from "./rendering.ts"
import type { RouteRule } from "../../config/types.ts"
import { createError, type HamurError } from "../../app/error.ts"
import {
  assertNotSelf,
  assertSameOrigin,
  isRedirect,
  isRewrite,
  resolveRedirect,
  type HamurRedirect,
} from "../../app/redirect.ts"
import type { LazyRoute } from "../../app/routes.ts"
import { once } from "../../server/in-flight.ts"
import {
  inputOf,
  eventSettings,
  eventStage,
  requestEvent,
  type EventSettings,
  type HamurEvent,
  type RuntimeInfo,
  type EventTelemetry,
} from "../../server/event.ts"
import { freezeRuntimeConfig, type ServerRuntimeConfig } from "../../server/config.ts"
import { payloadSite, type SiteConfig } from "../../shared/site.ts"
import type { ErrorPhase } from "../../server/error-context.ts"
import { DEFAULT_REQUEST_ID_HEADER, callerOf } from "../../server/telemetry/request-id.ts"
import type { ClientReports } from "../../server/telemetry/client-reports.ts"
import { isCacheFork, refuseKeptRead } from "../../server/cache.ts"
import { createFetch } from "../../server/fetch.ts"
import { createForwardedCookies, type ForwardedCookies } from "../../server/cookie.ts"
import { setMaintenanceStorage } from "../../server/maintenance.ts"
import { createCronEndpoint } from "../../server/cron-endpoint.ts"
import { createTaskEndpoint } from "../../server/task-endpoint.ts"
import { createRevalidateEndpoint } from "../../server/revalidate-endpoint.ts"
import { getRequestURL, requestTenant } from "../../server/utils.ts"
import { skewAnswer } from "../skew.ts"
import { accessRuleOf, createAccessRules } from "../../shared/route-rules.ts"
import { stripBase } from "../../shared/url.ts"
import { isMarkedNotFound, isPrerender, markedErrorPage, markMiddlewareRedirect } from "../../shared/prerender.ts"
import { fileNames, type StaticContext } from "./static.ts"
import type { AccessContext } from "./access.ts"
import type { CdnContext } from "./cdn.ts"
import type { ServerComponentContext, componentHandlers } from "./server-component.ts"
import type { ErrorPageContext } from "./error-page.ts"
import { createFinder } from "./find.ts"
import type { FormPost } from "./render.ts"
import type { DocumentContext } from "./document.ts"
import { failInProcess, type ServerFunctionContext, type FunctionInstallers } from "./server-function.ts"
import type { CacheContext, InvalidateContext } from "./cache.ts"
import { answersPage, findRoute, functionIdOf, routeOf, serverPrefixesOf, type MatchContext } from "./match.ts"
import { withHeaders, type Platform, type ResponseContext } from "./response.ts"
import { sampledTrace, timed, type TracingContext } from "./tracing.ts"
import { FALL_THROUGH, leftOut, normalizeError, report, type ErrorsContext } from "./errors.ts"
import type { SocketsContext } from "./sockets.ts"
import { createServing } from "./serving.ts"
import { notesOf } from "./notes.ts"
import { createServerLog, ready, setPayloadSite, setup, startPlugins, startSetup, type SetupContext } from "./setup.ts"
import type { StageName } from "../../pipeline/stages.ts"
import { withOrigin } from "../../shared/public-url.ts"
import { locationHeaders } from "../../shared/url.ts"
import { memoryStorage, syncedSocket, syncedStore, type SyncedStore } from "../../server/synced-state.ts"
import type { WebSocketHooks, WebSocketOptions } from "../../server/websocket.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { HAMUR_W2009 } from "../../shared/diagnostics/server/HAMUR_W2009.ts"
import type { HandlerValues } from "./options.ts"
const PAGE_STAGES: ReadonlySet<StageName> = /* @__PURE__ */ new Set(["pages", "notFound"])
/** The 404s the handler makes for a path no page matches: an answer nothing threw, so `renderPage` gives no `error` for them. */
const unmatched = /* @__PURE__ */ new WeakSet<object>()
const noPage = (): HamurError => {
  const error = createError({ status: 404 })
  unmatched.add(error)
  return error
}

/** Whether a page of `routes`, or a slot page of one, has reads. */
const hasReads = (routes: LazyRoute[]): boolean =>
  routes.some(
    ({ reads, children, slots }) =>
      reads !== undefined ||
      hasReads(children) ||
      Object.values(slots ?? {}).some((slot) => hasReads([...slot.routes, ...(slot.intercepts ?? [])])),
  )

export type HandlerInstallers = FunctionInstallers & { componentHandlers?: typeof componentHandlers } & (
    | (PageInstallers & { createPages: typeof createPages })
    | {
        loadErrorRenderer: () => Promise<{ adapter: AdapterServerEntry; createRendering: typeof createRendering }>
      }
  )

export function buildContexts(values: HandlerValues, installers: HandlerInstallers) {
  const {
    routes,
    layouts,
    rootNotFound,
    notFoundMode,
    middleware,
    rootId,
    builtBaseURL,
    config,
    runtimeConfig,
    runtimeDefaults,
    envAtLoad,
    siteDefaults,
    siteEnv,
    runtime,
    lifetime,
    startup,
    htmlLimitedBots,
    hooks,
    files,
    guardedFiles,
    assetsBinding,
    errorPage,
    errorPageMeta,
    loadErrorPage,
    redirectPage,
    serverComponents,
    serverIslands,
    serverFunctions,
    serverMiddleware,
    serverRoot,
    taskEndpointOptions,
    cronEndpointOptions,
    server,
    trailingSlash,
    configOrigin,
    caseSensitive,
    teleport,
    root,
    scripts,
    paths,
    routeRules,
    redirects,
    cdnCacheHeader,
    cdnTagHeader,
    isrSeeds,
    dev,
    devLinkCheck,
    devFetchLog,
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
    resourceInfo,
    spanExporters,
    createMetrics,
    createLogOtlp,
    makeClientReports,
    baseURL,
    manifest,
    baseMoved,
    builtAssets,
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
    importMapSource,
    importMap,
    earlyText,
    earlyTag,
    securityHeaders,
    csp,
    cspHeader,
    fileCsp,
    reportingHeader,
    originCheck,
    appConfigs,
    baseConfigs,
    rules,
    serverRoutes,
    serverRouter,
    fallbackPrefix,
    buildId,
  } = values
  const graphql = graphqlOption?.({ onError: (error, event) => report(errorsContext, error, event, "graphql") })
  const log = createServerLog(server, {
    dev,
    runtime: runtime.name,
    lifetime,
    baseURL,
    caseSensitive,
    writeLine,
    logSink,
  })
  const taskEndpoint = createTaskEndpoint(taskEndpointOptions ?? {}, () => log.hamur)
  const cronEndpoint = cronEndpointOptions && createCronEndpoint(cronEndpointOptions, () => log.hamur)
  const revalidate = server.revalidate ? createRevalidateEndpoint(server.revalidate) : undefined
  if (maintenance) setMaintenanceStorage(maintenance.storage)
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
    tenantSource,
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
    guardedFiles,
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
    tenants: undefined,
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
  const pageReads = Object.values(layouts).some(({ reads }) => reads) || hasReads(routes)
  let made: EventSettings | undefined
  /** What the events of this handler share, made at the first one; anew where a later `env` of cloudflare gave the public origin. */
  const settings = (): EventSettings => {
    if (!made || made.origin !== setupContext.publicOrigin)
      made = eventSettings({
        telemetry,
        trustProxy: server.trustProxy,
        requestIP: server.requestIP,
        allowedHosts: server.allowedHosts,
        origin: setupContext.publicOrigin,
        maxBodySize: server.maxBodySize,
        originAllow: originCheck ? originCheck.allow : undefined,
        runtimeConfig: setupContext.resolvedConfig,
        baseURL,
        globalCss: globalCss ?? (() => manifest.css),
        htmlLimitedBots: htmlLimitedBots || undefined,
        cdnCacheHeader,
        pageReads,
      })
    return made
  }
  /** The request's site, its tenant or the base. */
  const siteOf = (event: HamurEvent): SiteConfig | undefined =>
    setupContext.resolvedSite && (requestTenant(event, setupContext.resolvedConfig) ?? setupContext.resolvedSite)
  /** A tenant's request never takes a prerendered file, payload or `isr` seed, which the build rendered with the base site. */
  const forTenant = (event: HamurEvent): boolean => siteOf(event) !== setupContext.resolvedSite
  /** The payload carries the public origin, a tenant's own for its request, so `useRequestURL()` in the browser agrees with the server. */
  const originField = (event: HamurEvent) => (setupContext.publicOrigin ? { origin: getRequestURL(event).origin } : {})

  const runsStage = (name: StageName, event?: HamurEvent) => {
    const held = event && notesOf(event).pageAsk ? PAGE_STAGES : appStages
    return held === undefined || held.has(name)
  }

  if (dev) devLinkCheck?.(table, paths, baseURL, (message) => log.hamur.warn(message))
  let reports: ClientReports | undefined
  if (setupContext.resolvedSite) setPayloadSite(setupContext, setupContext.resolvedSite)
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
  let ruleOf: ReturnType<typeof accessRuleOf> | undefined
  const accessContext: AccessContext = {
    ipRestrictionRules: createAccessRules(routeRules, "ipRestriction", caseSensitive),
    basicAuthRules: createAccessRules(routeRules, "basicAuth", caseSensitive),
    accessRule: (path) => (ruleOf ??= accessRuleOf(routeRules, caseSensitive))(path),
  }
  /** One per request, shared by every `$fetch` of it. */
  function cookiesOf(event: HamurEvent): ForwardedCookies {
    const notes = notesOf(event)
    return (notes.cookies ??= createForwardedCookies(event, (url, method) => {
      if (!notes.sent) return true
      if (dev) log.hamur.warn(diagnostic(HAMUR_W2009, { method, url }))
      return false
    }))
  }

  /** The reason a client abort gave an in-process call, so its rejection adds no log line. */
  const abortReasons = new WeakSet<object>()
  /** The errors a handler call was shown as: reported once, so a rethrow is not reported again. */
  const shownErrors = new WeakSet<object>()
  const notedSignals = new WeakSet<AbortSignal>()
  function noteAbort(event: HamurEvent): void {
    const { signal } = inputOf(event)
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

  /** `url`, or the one the request asked for when a rewrite answers it with the page of `url`. */
  const shownURL = (event: HamurEvent, url: URL): URL => {
    const from = rewriteOf(event)?.from
    return from === undefined ? url : new URL(`${url.origin}${baseURL.replace(/\/+$/, "")}${from}`)
  }

  /**
   * The loop guard compares the answered URL on the origin `assertSameOrigin` uses, so an absolute target on the public origin is
   * caught too. With `called`, a function call's answer, a `{ query }` target stays relative: the page that called resolves it.
   */
  const answerable = (redirect: HamurRedirect, event: HamurEvent, url: URL, called = false) => {
    const { origin } = getRequestURL(event)
    const shown = called ? undefined : shownURL(event, url)
    return assertNotSelf(
      assertSameOrigin(resolveRedirect(redirect, routes, baseURL, shown), origin),
      withOrigin(new URL(shown ?? url), origin),
    )
  }

  function redirectResponse({ to, status }: { to: string; status: number }, headers: Headers): Response {
    return new Response(null, { status, headers: locationHeaders(to, headers) })
  }

  /** A redirect of a request step answers before any render, on the document. */
  const redirectAnswer = (redirect: HamurRedirect, event: HamurEvent, url: URL) =>
    markMiddlewareRedirect(redirectResponse(answerable(redirect, event, url), new Headers(event.response.headers)))

  /** Errors a page path answers as an API does, JSON unless the request prefers HTML. */
  const apiErrors = new WeakSet<object>()

  /** Every answer of a page, a redirect and an error too, passes the check for a read that took it out of the caches. */
  async function render(
    event: HamurEvent,
    rule?: RouteRule,
    cached?: boolean,
    formPost?: FormPost,
    marked?: boolean,
    lostOnly?: boolean,
  ): Promise<Response> {
    let answer: Response
    try {
      if (!pages) {
        if (!marked && !lostOnly) findRoute(matchContext, new URL(inputOf(event).url))
        throw noPage()
      }
      answer = await pages.render(event, rule, cached, formPost, marked, lostOnly)
    } catch (error) {
      try {
        refuseKeptRead(event)
      } catch (refused) {
        if (!isRedirect(error) && !isRewrite(error) && error !== FALL_THROUGH)
          await report(errorsContext, error, event, eventStage(event).phase ?? "render")
        throw refused
      }
      throw error
    }
    refuseKeptRead(event)
    return answer
  }

  /** The 409 on the event's response headers; route rules do not replace its `no-store`. */
  function skewOf(event: HamurEvent, extra: Record<string, string> = {}): Response {
    notesOf(event).ownCacheControl = true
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
    guardedFiles,
    assetsBinding,
    forTenant,
    trailingSlash,
  }

  const matchContext: MatchContext = {
    routes,
    table,
    baseURL,
    serverRouter,
    serverFunctions,
    serverPrefixes: serverPrefixesOf(
      serverRoutes.map((route) => route.path),
      routes,
    ),
    find: createFinder({
      routes,
      table,
      serverRoutes,
      serverRouter,
      baseURL,
      caseSensitive,
      trailingSlash,
      servesFile: fileNames(staticContext),
    }),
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
        requestEvent(request, settings(), {
          runtime: env === undefined ? runtime : { ...runtime, env: env as RuntimeInfo["env"] },
        }),
    })
  }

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

  /** What an in-process request goes through: the app without the steps of the platform. */
  const fetch = async (request: Request, platform: Platform = {}): Promise<Response> =>
    serving.answer(request, platform)

  /** A route-rule cache renders on a fork of the event, so the mask and the key's source path come from the event it was made for. */
  const rewriteOf = (event: HamurEvent) => {
    const caller = isCacheFork(event) ? callerOf(event.request) : undefined
    return notesOf(event).rewritten ?? (caller ? notesOf(caller).rewritten : undefined)
  }

  /**
   * The app path and query the browser asked for, with a `?` at its end when it had no query; the path alone of an answer that serves
   * several queries (`stored`), and none for a fallback's HTML, which answers any URL.
   */
  const pathField = (event: HamurEvent, stored = isCacheFork(event)): { path?: string } => {
    const request = inputOf(event)
    if (isMarkedNotFound(request) || markedErrorPage(request) !== undefined) return {}
    const url = new URL(request.url)
    const asked = rewriteOf(event)?.from ?? `${stripBase(url.pathname, baseURL) ?? url.pathname}${url.search}`
    if (stored || isPrerender(request)) return { path: asked.replace(/\?.*$/s, "") }
    return { path: asked.includes("?") ? asked : `${asked}?` }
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
    forTenant,
    rewriteOf,
    render,
  }

  const serverFunctionContext: ServerFunctionContext = {
    failInProcess: (event, raw, fn) => failInProcess(serverFunctionContext, event, raw, fn),
    composeEndpoint: installers.composeEndpoint,
    createRoute: installers.createRoute,
    queryRecord: installers.queryRecord,
    serverFunctions,
    hooks,
    dev,
    buildId,
    get serverTiming() {
      return setupContext.serverTiming
    },
    get tracing() {
      return setupContext.tracer !== undefined
    },
    shownErrors,
    reportedErrors,
    functionTerminals: new WeakMap(),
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

  const serverComponentContext: ServerComponentContext = {
    handlers: installers.componentHandlers,
    serverComponents,
    serverIslands,
    serverStyles: manifest.serverStyles,
    dev,
    buildId,
    componentCaches: new Map(),
    islandCaches: new Map(),
    skewOf,
    withHeaders,
    renderIsolated: (event, id, module, props) => pages!.renderIsolated(event, id, module, props),
  }

  const cdnContext: CdnContext = {
    runtime,
    cdnCacheHeader,
    cdnTagHeader,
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
    errorPageMeta,
    loadErrorPage,
    csp,
    cspHeader,
    reportingHeader,
    unmatched,
    report: (...args) => report(errorsContext, ...args),
    normalizeError: (raw) => normalizeError(errorsContext, raw),
    standaloneResponse: async (url, event, page) => {
      if (pages) return pages.error(url, event, page)
      if (!errorRenderer && "loadErrorRenderer" in installers) {
        const { adapter, createRendering } = await installers.loadErrorRenderer()
        errorRenderer ??= createRendering(values, services, adapter).error
      }
      return errorRenderer!(url, event, page)
    },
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
    maskLogged: new WeakSet(),
    documentContext,
    errorPageContext,
    serverFunctionContext,
    functionIdOf: (pathname) => functionIdOf(matchContext, pathname),
    answersPage: (request, url) => answersPage(matchContext, request, url),
    routeOf: (request) => routeOf(matchContext, request),
  }

  const services: RenderServices = {
    siteOf,
    setupContext,
    errorsContext,
    documentContext,
    configsOf,
    requestFetch,
    answerable,
    pathField,
    originField,
    rewriteOf,
    at,
    redirectResponse,
    noPage,
    matchContext,
    tracingContext,
    serverFunctionContext,
    shownURL,
    render,
    apiErrors,
  }
  let errorRenderer: ErrorPageContext["standaloneResponse"] | undefined
  const pages = "createPages" in installers ? installers.createPages(values, services, installers) : undefined
  const socketsContext: SocketsContext = {
    runtime,
    settings,
    get tenants() {
      return setupContext.tenants
    },
    synced,
    serverRoutes,
    serverFunctionContext,
    syncedHooks,
    setup: (env) => setup(setupContext, env),
    ready: () => ready(setupContext),
  }

  const serving = createServing({
    dev,
    baseURL,
    routes,
    runtime,
    lifetime,
    server,
    hooks,
    settings,
    mcpMetadata,
    cdnCacheHeader,
    cdnTagHeader,
    devFetchLog,
    rootNotFound,
    notFoundMode,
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
    apiErrors,
    shownErrors,
    staticContext,
    accessContext,
    matchContext,
    cacheContext,
    cdnContext,
    responseContext,
    tracingContext,
    documentContext,
    errorPageContext,
    pages,
    serverFunctionContext,
    serverComponentContext,

    errorsContext,
    runsStage,
    siteOf,
    syncedHooks,
    render,
    at,
    redirectAnswer,
    noPage,
  })

  const invalidateContext: InvalidateContext = {
    baseURL,
    get tenants() {
      return setupContext.tenants
    },
    serverRouter,
    rules,
    accessRule: accessContext.accessRule,
    cacheContext,
    serverFunctionContext,
  }

  return {
    setupContext,
    log,
    fetch,
    matchContext,
    socketsContext,
    serving,
    invalidateContext,
  }
}
