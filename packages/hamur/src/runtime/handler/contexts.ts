import { requestOf } from "../../shared/request-input.ts"
import type { RouteRule } from "../../config/types.ts"
import { createAppContext, runtimeConfigOf, type AppContext } from "../../app/app.ts"
import { createServerCookieJar } from "../cookie.ts"
import { createError, type HamurError } from "../../app/error.ts"
import { createHead, fixedHead, type Head, type HeadInput } from "../../app/head.ts"
import type { BaseLoaderContext, LoaderContext } from "../../app/loader.ts"
import {
  assertNotSelf,
  assertSameOrigin,
  isRedirect,
  isRewrite,
  resolveRedirect,
  type HamurRedirect,
} from "../../app/redirect.ts"
import type { RouteContext } from "../../app/route-context.ts"
import type { LazyRoute } from "../../app/routes.ts"
import { runAppPlugins } from "../../app/plugin.ts"
import { createAsyncData } from "../../app/async-data.ts"
import { createState } from "../../app/state.ts"
import { startPreviewMode } from "../../app/preview.ts"
import { once } from "../../server/in-flight.ts"
import { taintCheck } from "../../server/taint.ts"
import {
  inputOf,
  eventInternals,
  eventSettings,
  eventStage,
  requestEvent,
  type EventSettings,
  type HamurEvent,
  type RuntimeInfo,
  type EventTelemetry,
} from "../../server/event.ts"
import { freezeRuntimeConfig, useRuntimeConfig, type ServerRuntimeConfig } from "../../server/config.ts"
import { createPayloadSecretCheck } from "../../shared/payload-secrets.ts"
import { siteHeadInput, type SiteHeadPage } from "../../app/head-defaults.ts"
import { payloadSite, type SiteConfig } from "../../shared/site.ts"
import type { ErrorPhase } from "../../server/error-context.ts"
import { DEFAULT_REQUEST_ID_HEADER, callerOf } from "../../server/telemetry/request-id.ts"
import type { ClientReports } from "../../server/telemetry/client-reports.ts"
import { isCacheFork, refuseKeptRead } from "../../server/cache.ts"
import { createFetch } from "../../server/fetch.ts"
import { createForwardedCookies, type ForwardedCookies } from "../../server/cookie.ts"
import { isDraftRequest } from "../../server/draft.ts"
import { setMaintenanceStorage } from "../../server/maintenance.ts"
import { createCronEndpoint } from "../../server/cron-endpoint.ts"
import { createTaskEndpoint } from "../../server/task-endpoint.ts"
import { createRevalidateEndpoint } from "../../server/revalidate-endpoint.ts"
import { getRequestURL, requestTenant } from "../../server/utils.ts"
import { sealServerIslandProps } from "../server-islands.ts"
import { skewAnswer } from "../skew.ts"
import { beginServerIslands } from "../../app/server-island.ts"
import "../../app/head-noindex.ts"
import { accessRuleOf, createAccessRules } from "../../shared/route-rules.ts"
import { stripBase } from "../../shared/url.ts"
import {
  addServerIslands,
  isMarkedNotFound,
  isPrerender,
  markedErrorPage,
  markMiddlewareRedirect,
  sharedPrerenderRun,
} from "../../shared/prerender.ts"
import type { DeferredWrite } from "../../shared/serialize.ts"
import { fileNames, type StaticContext } from "./static.ts"
import type { AccessContext } from "./access.ts"
import type { ShellContext } from "./shell.ts"
import type { CdnContext } from "./cdn.ts"
import type { ServerComponentContext } from "./server-component.ts"
import type { ErrorPageContext } from "./error-page.ts"
import { renderIsolated, standaloneResponse, type StandaloneContext } from "./standalone.ts"
import { createFinder } from "./find.ts"
import { pageResponse, resolveScripts, type FormPost, type PageRenderContext } from "./render.ts"
import { documentMode, documentPolicy, documentTags, respond, type DocumentContext } from "./document.ts"
import { loadFileOf, loaderChain, loadersOf, type LoadersContext } from "./loaders.ts"
import { readsOf } from "./reads.ts"
import type { ServerFunctionContext } from "./server-function.ts"
import type { CacheContext, InvalidateContext } from "./cache.ts"
import type { FormContext } from "./form.ts"
import {
  answersPage,
  findRoute,
  functionIdOf,
  matchRoute,
  routeOf,
  serverPrefixesOf,
  type MatchContext,
} from "./match.ts"
import { ruleHeaders, withHeaders, type Platform, type ResponseContext } from "./response.ts"
import {
  notFailedByRedirect,
  sampledTrace,
  timed,
  tracedLoaders,
  tracedMiddleware,
  tracedRead,
  type TracingContext,
} from "./tracing.ts"
import {
  callErrorHook,
  FALL_THROUGH,
  leftOut,
  maskedValue,
  maskRendered,
  normalizeError,
  rendered,
  report,
  type ErrorsContext,
} from "./errors.ts"
import type { SocketsContext } from "./sockets.ts"
import { createServing } from "./serving.ts"
import { notesOf } from "./notes.ts"
import { createServerLog, ready, setPayloadSite, setup, startPlugins, startSetup, type SetupContext } from "./setup.ts"
import type { StageName } from "../../pipeline/stages.ts"
import { payloadDecisions } from "../../server/authz/expose.ts"
import type { AuthzDecisions } from "../../shared/authz.ts"
import { withOrigin } from "../../shared/public-url.ts"
import { documentHeaders } from "../../shared/document-headers.ts"
import { locationHeaders } from "../../shared/url.ts"
import { memoryStorage, syncedSocket, syncedStore, type SyncedStore } from "../../server/synced-state.ts"
import type { WebSocketHooks, WebSocketOptions } from "../../server/websocket.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { HAMUR_W2009 } from "../../shared/diagnostics/server/HAMUR_W2009.ts"
import { HAMUR_W2012 } from "../../shared/diagnostics/server/HAMUR_W2012.ts"
import { HAMUR_W2013 } from "../../shared/diagnostics/server/HAMUR_W2013.ts"
import { payloadScript } from "../document.ts"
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

export function buildContexts(values: HandlerValues) {
  const {
    routes,
    layouts,
    appRoot,
    rootNotFound,
    notFoundHydrate,
    middleware,
    appPlugins,
    adapter,
    rootId,
    appId,
    builtBaseURL,
    keepalive,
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
    serverComponents,
    serverIslands,
    islandDirectives,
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
    spaLoader,
    scripts,
    crossOrigin,
    paths,
    routeRules,
    redirects,
    shells,
    cdnCacheHeader,
    cdnTagHeader,
    isrSeeds,
    dev,
    devLinkCheck,
    devFetchLog,
    devReads,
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
    renderPreload,
    resourceInfo,
    spanExporters,
    createMetrics,
    createLogOtlp,
    makeClientReports,
    baseURL,
    manifest,
    baseMoved,
    baseField,
    builtAssets,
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
  const errorHeads = new WeakMap<Head, () => void>()
  const siteHeads = new WeakMap<SiteConfig, HeadInput | undefined>()
  /** A site without `url` gives every page the same defaults, so its entry is one fixed object. */
  const siteHeadOf = (site: SiteConfig, page: SiteHeadPage): HeadInput | undefined => {
    if (site.url !== undefined) return siteHeadInput(site, page)
    if (!siteHeads.has(site)) {
      const input = siteHeadInput(site, page)
      siteHeads.set(site, input && fixedHead(input))
    }
    return siteHeads.get(site)
  }
  const createRequestHead = (
    site: SiteConfig | undefined,
    nonce?: string,
    error?: HamurError,
    url?: URL,
    noindex?: boolean,
  ) => {
    const manager = createHead({
      nonce,
      ...(headSubresource ? { subresource: headSubresource } : {}),
      ...(site ? { site, baseURL } : {}),
      ...(noindex ? { noindex } : {}),
    })
    const page = url && { baseURL, trailingSlash, pathname: url.pathname, search: url.search }
    const siteHead = site && page && siteHeadOf(site, { ...page, error: error !== undefined })
    if (siteHead) {
      const entry = manager.push(siteHead, { layer: "base" })
      if (!error) errorHeads.set(manager, () => entry.patch(siteHeadOf(site, { ...page, error: true })!))
    }
    if (error) manager.push({ title: `${error.status} ${error.message}` }, { layer: "base" })
    manager.push(configHead, { layer: "config" })
    return manager
  }

  /** One per request, shared by `AppContext.fetch` and the loader's `ctx.fetch`. */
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
    notesOf(event).app = app
    if (serverIslands.size) {
      const prerendered = isPrerender(inputOf(event))
      beginServerIslands(app, {
        names: serverIslandNames,
        seal: async (name, text) => sealServerIslandProps(name, await buildId, text),
        ...(prerendered ? { onRender: (name: string) => addServerIslands(event.request, [name]) } : {}),
      })
    }
    await runAppPlugins(appPlugins, app).catch(async (error: unknown) => {
      if (isRedirect(error)) await cookies.flush?.()
      throw error
    })
    return app
  }
  const serverIslandNames: ReadonlySet<string> = new Set(serverIslands.keys())

  /** Two loaders that primed one key, logged in dev. */
  const reportPrime = (message: string) => {
    if (dev) log.hamur.warn(diagnostic("HAMUR_W2010", message))
  }

  /** `payloadScript`, and in dev a warning for each private runtime config value its text holds. */
  const checkPayloadSecrets = dev ? createPayloadSecretCheck((message) => log.hamur.warn(message)) : undefined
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
    if (dev) log.hamur.warn(diagnostic(HAMUR_W2012, { name: JSON.stringify(name), path: url.pathname }))
  }

  /** What a component's `setResponseStatus` or `useResponseHeader().set` after the document's headers are final does. */
  const ignoredWrite = (url: URL) => (message: string) => {
    if (dev) log.hamur.warn(diagnostic(HAMUR_W2013, { message, path: url.pathname }))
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
        for (const [name, value] of Object.entries(values)) documentHeaders(headers).set(name, value)
      },
      runtimeConfig: (eventInternals(event).settings.runtimeConfig ??
        setupContext.resolvedConfig ??
        setupContext.runtimeConfig) as unknown as BaseLoaderContext["runtimeConfig"],
      context,
      draft: isDraftRequest(event),
    }
  }

  /** A shared `load` sees the client runtime config on both sides, and the request's signal. */
  const withSignal = <T>(event: HamurEvent, runtimeConfig: T) => {
    const input = inputOf(event)
    return {
      runtimeConfig,
      get signal() {
        return requestOf(input).signal
      },
    }
  }

  const sharedContext = (app: AppContext, event: HamurEvent) =>
    withSignal(event, runtimeConfigOf(app) as unknown as BaseLoaderContext["runtimeConfig"])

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
      withOrigin(new URL(url), origin),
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
      answer = await pageResponse(pageRenderContext, event, rule, cached, formPost, marked, lostOnly)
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

  /** The decisions made so far as `app.modulePayload.authz`; none without a request context, where the render's `can` answered `false`. */
  function writeDecisions(app: AppContext, event: HamurEvent): void {
    const found = setupContext.requestContext && payloadDecisions(event)
    const written = app.modulePayload.authz as AuthzDecisions | undefined
    if (found && (!written || written.principal === found.principal)) app.modulePayload.authz = found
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
    serverFunctions,
    hooks,
    dev,
    buildId,
    get serverTiming() {
      return setupContext.serverTiming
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
    requestFetch,
    devReads,
    readContext: (event) =>
      withSignal(event, runtimeConfigOf(notesOf(event).app ?? ({ config: configsOf(event).app } as AppContext))),
    tracedRead,
  }

  const standaloneContext: StandaloneContext = {
    scripts,
    resumes,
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
    adapter,
    adapterName,
    islandDirectives,
    checkSecrets,
    renderBase,
    hrefOf,
    configsOf,
    buildIdField,
    routesField,
    pathField,
    originField,
    siteOf,
    createRequestHead,
    setupApp,
    report: (...args) => report(errorsContext, ...args),
    documentMode: (event, cached) => documentMode(documentContext, event, cached),
    documentPolicy: (...args) => documentPolicy(documentContext, ...args),
    documentTags: (event, head, nonce, bare) => documentTags(documentContext, event, head, nonce, bare),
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
    serverStyles: manifest.serverStyles,
    ignoredWrite,
    maskRendered: (event) => maskRendered(errorsContext, event),
    resolveScripts: (event, app, nonce, deferred, pending) =>
      resolveScripts(pageRenderContext, event, app, nonce, deferred, pending),
    loaderChain: (chain, layout) => loaderChain(loadersContext, chain, layout),
    loadersOf: (...args) => loadersOf(loadersContext, ...args),
    layouts,
    readsOf: (...args) => readsOf(loadersContext, ...args),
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
    notFoundHydrate,
    keepalive,
    islandDirectives,
    spaLoader,
    env,
    runtime,
    files,
    guardedFiles,
    server,
    cdnCacheHeader,
    hooks,
    manifest,
    baseURL,
    renderBase,
    hrefOf,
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
    pathField,
    originField,
    checkPayloadSecrets,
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
    readsOf: shellContext.readsOf,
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
    serverStyles: manifest.serverStyles,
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
    shownURL,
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
    maskLogged: new WeakSet(),
    documentContext,
    errorPageContext,
    serverFunctionContext,
    functionIdOf: (pathname) => functionIdOf(matchContext, pathname),
    answersPage: (request, url) => answersPage(matchContext, request, url),
    routeOf: (request) => routeOf(matchContext, request),
  }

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
