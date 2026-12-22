import type {
  AdapterServerEntry,
  Payload,
  RenderContext,
  RenderResult,
  RenderTree,
  ResolvedRoute,
} from "../../adapter/types.ts"
import type { RouteRule } from "../../config/types.ts"
import type { UrlReads } from "../../app/url-reads.ts"
import type { AppConfigs, AppContext } from "../../app/app.ts"
import type { DocumentTemplate } from "../../shared/document-template.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import { pluginsRan } from "../../app/plugin.ts"
import type { AppHooks } from "../../app/hooks.ts"
import type { Manifest } from "../../build/context.ts"
import type { Logger } from "../../log/logger.ts"
import type { ServerMetrics } from "../../server/telemetry/metrics.ts"
import type { SiteConfig } from "../../shared/site.ts"
import type { ErrorPhase, ErrorReporter } from "../../server/error-context.ts"
import type { DocumentPolicy, StandaloneContext } from "./standalone.ts"
import type { createPayloadSecretCheck } from "../../shared/payload-secrets.ts"
import { type DeferredWrite, type PayloadTypes, stringify } from "../../shared/serialize.ts"
import { diagnostic, DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2106 } from "../../shared/diagnostics/server/HAMUR_E2106.ts"
import { HAMUR_E2122 } from "../../shared/diagnostics/server/HAMUR_E2122.ts"
import { HAMUR_W2016 } from "../../shared/diagnostics/server/HAMUR_W2016.ts"
import { HAMUR_W2018 } from "../../shared/diagnostics/server/HAMUR_W2018.ts"
import { HAMUR_E2107 } from "../../shared/diagnostics/server/HAMUR_E2107.ts"
import {
  type AppRootLoader,
  appRootOf,
  boundaryCatch,
  boundaryTree,
  type createNotFoundTable,
  dataOnlyTree,
  emptySlots,
  errorRoute,
  failureId,
  type FixedSource,
  type LayoutMap,
  layoutName,
  type LazyRoute,
  loadAppRoot,
  loadBoundaries,
  loadLayout,
  loadModules,
  loadNotFound,
  loadPending,
  loadSlots,
  loadTemplates,
  metaHeads,
  type NotFoundLoader,
  type NotFoundMatch,
  notFoundMeta,
  notFoundTree,
  pageNameOf,
  refuseUnlisted,
  renderTree,
  resolveSearch,
  type RouteFailure,
  type ShownFailure,
  slotEntryNames,
  type SlotErrors,
  slotInput,
  slotKey,
  type SlotLoad,
  slotLoads,
  type TableMatch,
  toResolvedRoute,
  withOutlets,
} from "../../app/routes.ts"
import { readPlace } from "../../app/read-place.ts"
import {
  assetTags,
  documentClose,
  documentEnd,
  documentStart,
  embeddedPayload,
  entryScript,
  envScript,
  importMapTag,
  lateModules,
  moduleEntries,
  modulesScript,
  payloadScript,
  type RenderHtmlParts,
  replaceDeferred,
  resolveScript,
  type RootElement,
  type SpeculationKind,
  speculationRulesTag,
  startTriggerScript,
  stylePreloads,
  type Subresources,
  swapScript,
  type TeleportElement,
  withImportMap,
} from "../document.ts"
import { createError, type ErrorPageProps, type HamurError } from "../../app/error.ts"
import { stripBase } from "../../shared/url.ts"
import { eventStage, type HamurEvent, runtimeInfo, type RuntimeInfo } from "../../server/event.ts"
import { servePublic, type StaticOptions } from "../../shared/static.ts"
import { useRuntimeEnv } from "../../server/runtime-env.ts"
import { withoutFormKey } from "../../app/form.ts"
import { chainSsr, type ChainSsr, knownShell, type SsrMode } from "../ssr-mode.ts"
import {
  addIslandKeys,
  isFullPayload,
  isFullRender,
  isPrerender,
  markMiddlewareRedirect,
  shellBuildOf,
} from "../../shared/prerender.ts"
import { scopedApp } from "../../shared/app-id.ts"
import { scrollRestoreHash, scrollRestoreScript, scrollRestoreText } from "../scroll-restore.ts"
import { FILE_ONLY } from "../../shared/file-only.ts"
import { notesOf } from "./notes.ts"
import {
  byLevel,
  createReadClock,
  pickReads,
  type ReadOutcome,
  type ReadOwner,
  readOwners,
  type ReadRuns,
} from "./reads.ts"
import { inSettleOrder, type ShellContext, shellStep, storedShell } from "./shell.ts"
import { requestNonce } from "../../server/csp.ts"
import { createRouteContextValues, type RouteContext } from "../../app/route-context.ts"
import { abortedError, type MiddlewareRecord, runMiddleware } from "../../app/middleware.ts"
import { type HamurRedirect, isRedirect, isRewrite } from "../../app/redirect.ts"
import { holdDeferred, limitSettled } from "../shells.ts"
import { appendLinks, preloadLinks, sendEarlyHints } from "../../server/early-hints.ts"
import { deferredEntries, heldPromise, settledOf } from "../../shared/deferred.ts"
import { type DeferredValues, deferValues, settleWithin, type SettlingValues } from "../deferred.ts"
import { wireStatusText } from "../../server/handler.ts"
import {
  type BaseLoaderContext,
  type LoaderContext,
  type LoaderOutcome,
  type LoaderRoute,
  primedEntries,
} from "../../app/loader.ts"
import { payloadTypesOf } from "../../app/payload.ts"
import { isDraftRequest } from "../../server/draft.ts"
import { type KeepAliveOption, markKeepAlive } from "../../app/keepalive-key.ts"
import { beginIslandPage, renderedIslands } from "../../app/island.ts"
import { taintCheck } from "../../server/taint.ts"
import { inSpan, type RecordingSpan, type TraceState } from "../../server/telemetry/trace.ts"
import { takeCaughtRenderError, takeClientFallbacks, takeLateRenderErrors } from "../../adapter/boundary.ts"
import { placePrehydrate, placePrehydrateHtml } from "../prehydrate.ts"
import { repeatedPartialNames, repeatedPartialWarning } from "../../app/partial.ts"
import { addServerTiming } from "../../server/telemetry/server-timing.ts"
import { sealResponse } from "../../app/response.ts"
import { restoreFormValues } from "../form-restore.ts"
import { onceKeys } from "../../app/once.ts"
import { dumpHydration } from "../../app/hydration.ts"
import { type Head, preloadPageScripts } from "../../app/head.ts"
import { renderedServerIslands, serverIslandHoles } from "../../app/server-island.ts"
import { type CrossOrigin, cspHash } from "../../shared/csp.ts"
import { withCspMeta } from "../csp.ts"
import { renderKeys } from "../../shared/render-keys.ts"
import { missingOutlets } from "../../adapter/outlet.ts"
import { HAMUR_W1238 } from "../../shared/diagnostics/build/HAMUR_W1238.ts"
import { calledNoStore, markNoStore, refuseReadPage } from "../../server/cache.ts"
import { documentHeaders } from "../../shared/document-headers.ts"
import { requireFileAccess } from "../../server/file-access.ts"
import { hasHook, hookEach, type Hooks } from "../../hooks/index.ts"
import { CDN_CACHE_HEADERS, type ShellHole } from "../../shared/shells.ts"
import { cachesAnswers, ruleNoindex } from "../../shared/route-rules.ts"
import { formatTraceparent } from "../../server/telemetry/traceparent.ts"
import { documentsSettled, renderedDocumentComponents } from "../../app/document-names.ts"
import {
  chunkTable,
  clientDocumentComponents,
  documentComponentAssets,
  type DocumentComponentAssets,
  foreignIslandAssets,
  islandAssets,
  islandModules,
  islandPageRender,
  islandPayloadKeys,
  islandPluginJs,
  islandPluginsOf,
  islandRoute,
  registrationOf,
  routeAssets,
  routeChunkTable,
  routeRoots,
  tableIslandKeys,
} from "./assets.ts"

export const HTML_HEADERS = { "content-type": "text/html; charset=utf-8" }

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

/** The render of a page's island children when the page's adapter has no `renderComponent`. */
const noRender = (): Promise<{ html: string }> => {
  throw new DiagnosticError(HAMUR_E2106, { adapter: "app's", needs: "an island's children" })
}

/** A page's stylesheet preloads, for before the import map, and its asset tags. */
interface RouteTags {
  styles: string[]
  assets: string[]
}

/** What a handler's form post leaves for the render of the page. */
export type FormPost = {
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

/**
 * What the render of a page reads: the app's options, the build's tables and the closure helpers it calls. It sets
 * `triggerHash` and `restoreText` once, fills `assetTagCache`, `speculationHashes` and the warned sets.
 */
export interface PageRenderContext {
  dev: boolean
  scripts: boolean
  ssr: SsrMode
  stream: boolean
  resumes: boolean
  renderPreload: boolean
  streamTimeout: number
  appId: string
  rootId: string
  root: RootElement
  teleport: TeleportElement
  crossOrigin: CrossOrigin | false
  adapter: AdapterServerEntry
  adapterName: string | undefined
  layouts: LayoutMap
  appRoot: AppRootLoader | undefined
  rootNotFound: NotFoundLoader | undefined
  notFoundHydrate: "full" | "islands" | undefined
  keepalive: KeepAliveOption | undefined
  islandDirectives: readonly string[]
  spaLoader: { html: string; location: "body" | "within" } | undefined
  env: Record<string, unknown> | undefined
  runtime: RuntimeInfo
  files: Pick<StaticOptions, "read" | "assetsPath"> | undefined
  guardedFiles: Pick<StaticOptions, "read" | "assetsPath"> | undefined
  server: { earlyHints?: boolean }
  cdnCacheHeader: string | undefined
  hooks: Hooks<ServerHooks & AppHooks>
  manifest: Manifest
  baseURL: string
  renderBase: string
  hrefOf: (event: HamurEvent) => RenderContext["href"]
  importMap: string
  subresources: Subresources
  fixedSource: FixedSource | undefined
  notFoundTable: ReturnType<typeof createNotFoundTable>
  documentTemplates: Map<string, DocumentTemplate>
  log: { hamur: Pick<Logger, "warn"> }
  readonly metrics: ServerMetrics | undefined
  readonly serverTiming: boolean
  shellContext: ShellContext
  assetTagCache: WeakMap<LazyRoute, Map<string, RouteTags>>
  /** The empty-slot lines `hamur dev` logged, once per slot and URL. */
  warnedSlots: Set<string>
  warnedSsr: Set<string>
  triggerText: string | undefined
  triggerHash?: Promise<string>
  restoreText?: string
  speculation: Record<SpeculationKind, string> | undefined
  speculationHashes: Partial<Record<SpeculationKind, Promise<string>>>
  prefetchURLs: string[]
  deploymentField: { deploymentId?: string }
  baseField: { baseURL?: string }
  buildIdField: () => Promise<{ buildId?: string }>
  routesField: (url: URL) => { routes?: unknown[] }
  /** `payload.path`; `stored`: one answer serves several queries. */
  pathField: (event: HamurEvent, stored?: boolean) => { path?: string }
  originField: (event: HamurEvent) => { origin?: string }
  checkPayloadSecrets: ReturnType<typeof createPayloadSecretCheck> | undefined
  minifyBody: (html: string) => string
  matchRoute: (url: URL) => TableMatch
  findRoute: (url: URL) => TableMatch | undefined
  configsOf: (event: HamurEvent) => { config: AppConfigs }
  siteOf: (event: HamurEvent) => SiteConfig | undefined
  createRequestHead: (
    site: SiteConfig | undefined,
    nonce?: string,
    error?: HamurError,
    url?: URL,
    noindex?: boolean,
  ) => Head
  /** The render shows an error page: the site head of `head` drops its canonical link and `og:url`. */
  showsError: (head: Head) => void
  setupApp: (event: HamurEvent, head?: Head) => Promise<AppContext>
  rewriteOf: (event: HamurEvent) => { from: string; to: string } | undefined
  at: (event: HamurEvent, phase: ErrorPhase) => void
  sampledTrace: (event: HamurEvent) => TraceState | undefined
  answerable: (redirect: HamurRedirect, event: HamurEvent, url: URL) => HamurRedirect
  redirectResponse: (redirect: { to: string; status: number }, headers: Headers) => Response
  loaderContext: (
    event: HamurEvent,
    url: URL,
    route: LoaderContext["route"],
    context: RouteContext,
  ) => BaseLoaderContext
  loaderChain: ShellContext["loaderChain"]
  loadersOf: ShellContext["loadersOf"]
  readsOf: ShellContext["readsOf"]
  sharedContext: ShellContext["sharedContext"]
  loadFileOf: (route: LoaderRoute) => string
  reportPrime: (message: string) => void
  maskRendered: ShellContext["maskRendered"]
  maskedValue: (raw: unknown) => HamurError
  normalizeError: (raw: unknown) => HamurError
  callErrorHook: (error: unknown, event: HamurEvent) => Promise<void>
  report: (raw: unknown, event: HamurEvent, phase: ErrorPhase, options?: Parameters<ErrorReporter>[3]) => Promise<void>
  checkSecrets: (event: HamurEvent, url: URL, text: string) => void
  ignoredWrite: (url: URL) => (message: string) => void
  lateSignedCookie: (url: URL) => (name: string) => void
  writeDecisions: (app: AppContext, event: HamurEvent) => void
  ruleHeaders: (rule: RouteRule) => Array<[string, string | false]>
  documentMode: (event: HamurEvent, cached: boolean) => "nonce" | "hash" | undefined
  documentPolicy: StandaloneContext["documentPolicy"]
  documentTags: (
    event: HamurEvent,
    head: string[],
    nonce: string | undefined,
    bare?: boolean,
    speculationTag?: string,
  ) => string[]
  payloadTag: (
    event: HamurEvent,
    url: URL,
    payload: unknown,
    nonce: string | undefined,
    app?: AppContext,
    script?: typeof payloadScript,
    deferred?: DeferredWrite,
  ) => string
  respond: (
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
  ) => Promise<Response>
  noPage: () => HamurError
  tracedMiddleware: (trace: TraceState | undefined) => MiddlewareRecord[]
  tracedLoaders: (trace: TraceState | undefined, chain: LoaderRoute[]) => LoaderRoute[]
  notFailedByRedirect: <T>(span: RecordingSpan, work: () => T | Promise<T>) => Promise<T>
}

const traceMeta = (trace: TraceState) =>
  `<meta name="traceparent" content="${formatTraceparent(trace.traceId!, trace.span!.spanId, true)}">`

/** A page's asset tags depend only on its route chain, layout and rendered islands unless they carry the request's nonce. */
function routeAssetTags(
  context: PageRenderContext,
  chain: LazyRoute[],
  layout: string | undefined,
  nonce: string | undefined,
  bare: boolean,
  lost = false,
  slots: string[] = [],
  islandCss: string[] = [],
  components?: DocumentComponentAssets,
): RouteTags {
  const { manifest, importMap, subresources, assetTagCache } = context
  const leaf = chain.at(-1)
  const tagsOf = (): RouteTags => {
    const assets = routeAssets(manifest, chain, layout, lost, slots, components)
    return {
      styles: importMap ? stylePreloads(assets, nonce, subresources) : [],
      assets: assetTags({ ...assets, islandCss }, nonce, bare, subresources),
    }
  }
  if (nonce || !leaf) return tagsOf()
  let byLayout = assetTagCache.get(leaf)
  if (!byLayout) assetTagCache.set(leaf, (byLayout = new Map()))
  const key = `${bare ? "bare" : "full"}:${lost ? "lost:" : ""}${layout ?? ""}${slots.length ? `\0${slots.join("\0")}` : ""}${islandCss.length ? `\0css:${islandCss.join("\0")}` : ""}${components ? `\0components:${[...components.js, ...components.css].join("\0")}` : ""}`
  let tags = byLayout.get(key)
  if (!tags) byLayout.set(key, (tags = tagsOf()))
  return tags
}

/** What answers a URL no page matches; a marked request (the static 404 page) gets the root not-found component. */
function notFoundMatch(context: PageRenderContext, url: URL, marked: boolean): NotFoundMatch | undefined {
  const { rootNotFound, baseURL, notFoundTable } = context
  if (marked)
    return (
      rootNotFound && {
        match: {
          chain: [],
          params: {},
          path: stripBase(url.pathname, baseURL) ?? url.pathname,
          readParams: rootNotFound.readParams,
        },
        component: rootNotFound,
      }
    )
  return notFoundTable.match(url.pathname)
}

/** A file-only page whose URL reached the server: the file a request from outside gets for the page's canonical path, else a 500 that names the missing file. */
async function fileOnlyAnswer(
  context: PageRenderContext,
  event: HamurEvent,
  url: URL,
  page: TableMatch,
): Promise<Response> {
  const { baseURL, files, guardedFiles, runtime } = context
  const asked = new URL(url)
  asked.search = ""
  if (page.canonical) asked.pathname = `${baseURL.replace(/\/+$/, "")}${page.canonical}`
  const request = new Request(asked, {
    method: event.method === "HEAD" ? "HEAD" : "GET",
    headers: event.request.headers,
  })
  // the request met the rules of the path it wrote, not those of the canonical one
  if (guardedFiles && page.canonical) await requireFileAccess(event, page.canonical)
  let answer = guardedFiles ? await servePublic(request, { ...guardedFiles, baseURL, guarded: true }) : undefined
  if (answer) return answer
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
  throw new DiagnosticError(HAMUR_E2122, { path: asked.pathname })
}

/**
 * `cached`: a route rule caches the document, so it carries no `traceparent` meta. `formPost`: the handler of a form
 * post already ran. `marked`: the request is the static 404 page, which shows the root not-found component. `lostOnly`:
 * the not-found component even where a page matches, for a pipeline without `pages()`.
 */
export async function pageResponse(
  pageContext: PageRenderContext,
  event: HamurEvent,
  rule: RouteRule = {},
  cached = false,
  formPost?: FormPost,
  marked = false,
  lostOnly = false,
): Promise<Response> {
  const {
    matchRoute,
    findRoute,
    metrics,
    dev,
    warnedSlots,
    log,
    scripts,
    ssr,
    warnedSsr,
    normalizeError,
    fixedSource,
    rewriteOf,
    shellContext,
    documentMode,
    createRequestHead,
    showsError,
    siteOf,
    at,
    sampledTrace,
    setupApp,
    tracedMiddleware,
    redirectResponse,
    answerable,
    layouts,
    streamTimeout,
    loaderContext,
    server,
    manifest,
    notFoundHydrate,
    crossOrigin,
    loadersOf,
    readsOf,
    tracedLoaders,
    loaderChain,
    sharedContext,
    maskRendered,
    callErrorHook,
    hooks,
    report,
    baseURL,
    reportPrime,
    resumes,
    configsOf,
    buildIdField,
    deploymentField,
    routesField,
    pathField,
    baseField,
    originField,
    stream,
    appRoot,
    keepalive,
    renderBase,
    hrefOf,
    adapterName,
    adapter,
    islandDirectives,
    checkPayloadSecrets,
    checkSecrets,
    serverTiming,
    notFailedByRedirect,
    ignoredWrite,
    lateSignedCookie,
    writeDecisions,
    maskedValue,
    appId,
    triggerText,
    speculation,
    speculationHashes,
    documentPolicy,
    documentTags,
    subresources,
    spaLoader,
    minifyBody,
    payloadTag,
    env,
    renderPreload,
    prefetchURLs,
    rootId,
    root,
    teleport,
    respond,
    noPage,
  } = pageContext
  const url = withoutFormKey(new URL(event.request.url))
  const href = hrefOf(event)
  const page = marked || lostOnly ? undefined : formPost ? matchRoute(url) : findRoute(url)
  const lost = page ? undefined : notFoundMatch(pageContext, url, marked)
  if (!page && !lost) throw noPage()
  const match = page ?? lost!.match
  const { chain } = match
  const leaf = chain.at(-1)
  const island = leaf ? leaf.islands === true : notFoundHydrate === "islands"
  const full = isFullPayload(event.request)
  const base = rule.ssr ?? (ssr || isFullRender(event.request))
  const shell = island || full ? undefined : knownShell(base, chain)
  const modules = shell ?? (await loadModules(chain))
  if (metrics && leaf) eventStage(event).route = leaf.path
  if (dev) {
    for (const line of emptySlots(match)) {
      if (warnedSlots.has(line)) continue
      warnedSlots.add(line)
      log.hamur.warn(line)
    }
  }
  const resolved = lost && !leaf ? errorRoute(url) : toResolvedRoute(url, match, modules)
  if (lost && !leaf) {
    const own = (shell && lost.component.shellMeta) ?? (await notFoundMeta(lost).catch(() => undefined))
    if (own?.scripts === false) resolved.meta.scripts = false
    if (notFoundHydrate === "islands") resolved.meta.hydrate = "islands"
  }
  if (!scripts) resolved.meta.scripts = false
  const chosen: ChainSsr = island ? { mode: true, warnings: [] } : chainSsr(base, modules, resolved)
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
  if (page && !caught?.failure && (leaf?.fileOnly || modules.at(-1)?.default === FILE_ONLY))
    return fileOnlyAnswer(pageContext, event, url, page)
  const route = serverRendered || full ? await resolveSearch(resolved, modules, caught) : resolved
  const rewritten = rewriteOf(event)
  if (rewritten) route.mask = rewritten.from
  const meta = route.meta
  const islandPage = island ? { file: typeof leaf?.file === "string" ? leaf.file : (leaf?.name ?? "") } : undefined
  const building = shellBuildOf(event.request)
  if (building && (!scripts || meta.scripts === false)) {
    building.refused = `${url.pathname} is script-free, and the holes of a shell are filled by scripts`
    return new Response(null, { status: 500 })
  }
  const stored =
    building ||
    cached ||
    formPost ||
    notesOf(event).pageAsk ||
    isPrerender(event.request) ||
    rule.prerender !== "shell" ||
    cachesAnswers(rule) ||
    event.context.htmlLimitedBot === true ||
    (event.method !== "GET" && event.method !== "HEAD") ||
    url.search !== ""
      ? undefined
      : storedShell(shellContext, url)

  const mode = documentMode(event, cached)
  const nonce = requestNonce(event)
  const scriptHashes: string[] | undefined = mode === "hash" ? [] : undefined
  const requestHead = createRequestHead(siteOf(event), nonce, undefined, url, ruleNoindex(rule))
  if (leaf?.files) requestHead.push(leaf.files, { layer: "files" })
  for (const input of metaHeads(route)) requestHead.push(input, { layer: "route" })
  at(event, "middleware")
  const trace = sampledTrace(event)
  const answerRedirect = (target: HamurRedirect) =>
    markMiddlewareRedirect(redirectResponse(answerable(target, event, url), new Headers(event.response.headers)))
  const started =
    serverRendered || full
      ? await setupApp(event, requestHead).catch((error: unknown) => {
          if (isRedirect(error)) return error
          throw error
        })
      : undefined
  if (isRedirect(started)) return answerRedirect(started)
  const app = started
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
    if (target) return answerRedirect(target)
  }
  const layout = layoutName(meta, layouts)
  const template = documentTemplateOf(pageContext, meta.document)
  if (building && template && !/^\s*<\/body\s*>/i.test(template.end)) {
    building.refused = `${url.pathname} uses document "${String(meta.document)}", whose body marker is not followed by </body>; the holes of a shell stream after it, as children of <body>`
    return new Response(null, { status: 500 })
  }
  if (building && app) limitSettled(app.asyncData, building, streamTimeout)
  const ctx = loaderContext(event, url, route, context)
  if (stored && app) return shellStep(shellContext, event, url, stored, match, chain, layout, ctx, app)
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
          routeAssets(manifest, chain, layout, false, slotEntryNames(match)),
          !scripts || meta.scripts === false,
          crossOrigin,
          manifest.inline,
        )
      : []
  if (hints.length) sendEarlyHints(event, hints)
  const data: Record<string, unknown> = {}
  const readData: Record<string, Record<string, unknown>> = {}
  const deps: Record<string, string[]> = {}
  const urlReads: Record<string, UrlReads> = {}
  const modes = new Map<string, "never" | "auto">()
  at(event, "read")
  const loadedAt = Date.now()
  const loaded = caught?.failure ? chain.slice(0, caught.failure.index) : chain
  const loading = serverRendered || full
  const runs: ReadRuns = new Map()
  const heldReads = new Map<string, Record<string, unknown>>()
  // A shell's lazy reads are each request's own: at the build none runs, so nothing one writes is in the shell.
  const readsNow = (all: ReadOwner[]): ReadOwner[] => {
    if (!building || building.settlesReads) return all
    const holding = pickReads(all, (_owner, _name, { lazy }) => !lazy)
    all.forEach(({ name, calls }, index) => {
      const held = Object.keys(calls).filter((read) => !Object.hasOwn(holding[index]!.calls, read))
      if (held.length) heldReads.set(name, Object.fromEntries(held.map((read) => [read, heldPromise()])))
    })
    return holding
  }
  const readClock = serverTiming ? createReadClock() : undefined
  const waitFor: typeof readsOf = readClock
    ? (event, owners, ...rest) => readClock.wait(owners, () => readsOf(event, owners, ...rest))
    : readsOf
  const owners = loading ? readsNow(readOwners(loaded, layout, layouts)) : []
  const reading = owners.length
    ? waitFor(event, owners, { ...readPlace(match, route), path: route.path, lost: lost !== undefined }, runs)
    : undefined
  const slotPages = slotLoads(match, loading ? caught?.failure?.index : -1, loading).map((slot) => ({
    slot,
    slotOwners: readsNow(readOwners(slot.match.chain, undefined, layouts)),
  }))
  const eachSlot = slotPages.map(async ({ slot, slotOwners }) => {
    const input = await slotInput(url, slot.match)
    const { chain: slotChain } = slot.match
    const [loads, reads] = await Promise.all([
      loadersOf(
        event,
        tracedLoaders(trace, loaderChain(slotChain, undefined)),
        { ...ctx, ...input },
        app ? { shared: sharedContext(app, event) } : {},
      ),
      slotOwners.length ? waitFor(event, slotOwners, { ...readPlace(slot.match, input), path: route.path }, runs) : [],
    ])
    return {
      slot,
      outcomes: byLevel(
        slotChain.map(({ name }) => name),
        loads,
        reads,
      ),
    }
  })
  const slotRuns = Promise.all(eachSlot)
  slotRuns.catch(() => {})
  const loads = loading
    ? await loadersOf(
        event,
        tracedLoaders(trace, loaderChain(loaded, layout)),
        ctx,
        app ? { shared: sharedContext(app, event) } : {},
      )
    : []
  const reads = reading ? await reading : []
  // The answer of a redirect or an error carries the headers every read set.
  const slotsEnded =
    reading || slotPages.some(({ slotOwners }) => slotOwners.length) ? await Promise.allSettled(eachSlot) : []
  const ran = byLevel([`layout:${layout}`, ...loaded.map(({ name }) => name)], loads, reads)
  if (readClock) {
    const ended = slotsEnded.flatMap((slot) => (slot.status === "fulfilled" ? slot.value.outcomes : []))
    const deciding = [...ran, ...ended].find(({ type }) => type !== "data" && type !== "reads")
    // The page a rewrite leads to is rendered on the same event, and its reads are those of the document.
    if (deciding?.type !== "rewrite") readClock.add(event, [...owners, ...slotPages.flatMap((page) => page.slotOwners)])
  }
  const outcomes: LoaderOutcome[] = []
  const keep = (outcome: LoaderOutcome | ReadOutcome) => {
    if (outcome.type === "reads") {
      readData[outcome.name] = { ...outcome.data, ...heldReads.get(outcome.name) }
      return
    }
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
  const failedSlots: Array<{ slot: SlotLoad; failure: RouteFailure }> = []
  for (const { slot, outcomes: slotOutcomes } of await slotRuns) {
    if (caught?.failure && slot.owner >= caught.failure.index) continue
    const slotCaught = boundaryCatch(slot.match.chain, normalizeError)
    for (const outcome of slotOutcomes) {
      if (outcome.type === "redirect")
        return redirectResponse(answerable(outcome.redirect, event, url), ctx.event.response.headers)
      if (outcome.type === "rewrite") throw outcome.rewrite
      if (outcome.type === "error") {
        const index = slot.match.chain.findIndex((entry) => entry.name === outcome.name)
        // A file or a cached answer would keep the failure until the next build or fill.
        if (!serverRendered || isPrerender(event.request) || !slotCaught.take(index, outcome.error)) throw outcome.error
        markNoStore(event)
        failedSlots.push({ slot, failure: { index, error: outcome.error } })
        break
      }
      keep(outcome)
    }
  }
  if (building && loading) holdDeferred(data)
  const readEntries = deferredEntries(readData)
  const holeKeys = building
    ? [
        ...deferredEntries(data).map(({ route, key }) => ({ route, ...(key === undefined ? {} : { key }) })),
        ...readEntries.map(({ route, key }) => ({ route, key: key!, read: true as const })),
      ]
    : []
  const runningReads = new Set(readEntries.map(({ promise }) => promise))
  for (const promise of runningReads) {
    const done = () => void runningReads.delete(promise)
    promise.then(done, done)
  }
  const deferred = loading
    ? deferValues(data, { timeout: streamTimeout, mask: maskRendered(event), signal: event.request.signal }, readData)
    : undefined
  let owned = false
  let unsettled: Set<number> | undefined
  try {
    for (const outcome of outcomes)
      if (outcome.type === "data" && outcome.head) requestHead.push(outcome.head, { layer: "route" })
    const nothingThrown = lost && caught && !caught.failure
    if (lost && caught && !caught.failure) caught.failure = { index: chain.length, error: createError({ status: 404 }) }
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
    if (failure || (lost && !caught)) showsError(requestHead)
    const outlet = lost !== undefined && failure?.index === chain.length
    const caughtBy = async (
      routes: LazyRoute[],
      { index, error: raw }: RouteFailure,
      route: string | undefined,
      answers: boolean,
    ): Promise<ShownFailure> => {
      const error = normalizeError(raw)
      await callErrorHook(raw, event)
      const stack = dev ? (raw instanceof Error ? raw.stack : error.stack) : undefined
      if (answers) {
        event.response.status = error.status
        event.response.statusText = wireStatusText(error)
      }
      await hooks
        .callHook("page:error", error)
        .catch((hookError) => report(hookError, event, "hook", { handled: false }))
      await app!.hooks
        .callHook("page:error", error)
        .catch((hookError) => report(hookError, event, "hook", { handled: false }))
      return {
        id: failureId(routes, index, error.status),
        error: {
          ...error.toJSON(),
          url: stripBase(url.pathname, baseURL) ?? url.pathname,
          ...(route === undefined ? {} : { route }),
          ...(stack ? { stack } : {}),
        },
      }
    }
    const boundary = failure && (await caughtBy(chain, failure, lost ? undefined : leaf!.name, true))
    const slotErrors: SlotErrors = {}
    for (const { slot, failure: failed } of failedSlots) {
      const routes = slot.match.chain
      slotErrors[slotKey(match, slot)] = await caughtBy(routes, failed, routes.at(-1)!.name, false)
    }
    if (formPost && !failure) event.response.status = formPost.status
    await applyRouteHeaders(
      pageContext,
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

    const path = pathField(event, cached || cachesAnswers(rule) || undefined)
    const payload: Payload = {
      route: resumes && serverRendered ? resumedRoute(route, app && payloadTypesOf(app)) : route.name,
      data,
      ...(Object.keys(readData).length ? { reads: readData } : {}),
      state: {},
      config: configsOf(event).config,
      serverRendered,
      ...(Object.keys(data).length || Object.keys(readData).length ? { loadedAt } : {}),
      ...(Object.keys(deps).length ? { deps } : {}),
      ...(Object.keys(urlReads).length ? { urlReads } : {}),
      ...(isPrerender(event.request) ? { prerendered: true } : {}),
      ...(isDraftRequest(event) ? { draft: true } : {}),
      ...(await buildIdField()),
      ...deploymentField,
      ...routesField(url),
      ...(serverRendered || scopedApp(appId) ? path : {}),
      ...baseField,
      ...originField(event),
      ...(formPost ? { handlerState: formPost.state } : {}),
      ...(rewritten ? { rewrite: rewritten.to } : {}),
    }
    if (event.response.status !== 200) payload.status = event.response.status
    const asked = notesOf(event).pageAsk
    if (asked) {
      asked.payload = payload
      if (failure && !nothingThrown) asked.error = { value: failure.error }
    }
    if (boundary) payload.boundary = boundary
    if (failedSlots.length) payload.slotErrors = slotErrors
    if (meta.layout !== metaLayout) payload.layout = meta.layout
    let result: RenderResult = { body: "" }
    let renderedTree: RenderTree | undefined
    let islandPlugins: string[] | undefined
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
      // A read cut off at `app.streamTimeout` never said whether its answer may be kept, so no cache keeps it.
      if (runningReads.size && !isPrerender(event.request)) refuseReadPage(event)
    }
    if (deferred && building?.settlesReads)
      await Promise.allSettled(deferred.promises.filter((_, id) => "read" in holeKeys[id]!))
    if (app && serverRendered) {
      const cut = chosen.at !== undefined && (!failure || chosen.at < failure.index) ? chosen.at : undefined
      const dataOnlyAt = bare ? undefined : cut
      if (dev && bare && cut !== undefined) {
        const line = diagnostic(HAMUR_W2016, {
          name: pageNameOf(modules[cut]!) ?? chain[cut]!.name,
          path: url.pathname,
        })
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
                ? boundaryTree(match, modules, layout, root, boundaries, failure.index, boundary!.error, async () => {})
                : renderTree(match, modules, layout, root, boundaries, templates, route),
          route,
          keepalive,
        ),
        match,
        slots,
        route,
        undefined,
        { errors: slotErrors },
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
            href,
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
          throw new DiagnosticError(HAMUR_E2106, { adapter: adapterName ?? "app's", needs: "island pages" })
        const { file } = islandPage
        beginIslandPage(app, {
          file: file.slice(file.lastIndexOf("/app/") + 1),
          library: adapterName ?? "",
          render: adapter.renderComponent.bind(adapter),
          context: {
            app,
            url,
            route: islandRoute(route),
            baseURL: renderBase,
            href,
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
        await reportCaughtRender(pageContext, caughtInRender.error, event, app)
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
        result = { ...rest, body: await inPlace(pageContext, event, app, rest.body as string, held) }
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
          result = {
            ...result,
            body: restoreFormValues(result.body, restorable, {
              url: new URL(href(route.fullPath), url),
              fn: formPost!.called,
            }),
          }
        await app.hooks.callHook("page:finish", route)
        await app.asyncData.settled()
        const redirected = app.asyncData.redirected()
        if (redirected) {
          if (typeof result.body === "string" || shellRedirect || isPrerender(event.request)) {
            if (typeof result.body !== "string") void result.body.cancel().catch(() => {})
            return redirectResponse(redirected, ctx.event.response.headers)
          }
          if (dev) log.hamur.warn(diagnostic(HAMUR_W2018, { to: JSON.stringify(redirected.to), path: url.pathname }))
        }
        payload.state = app.state.dump()
        if (!resumes) {
          const names = clientDocumentComponents(manifest, renderedDocumentComponents(app))
          if (names.length) payload.documentComponents = names
        }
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
        const rendered = islandPage && manifest.islands ? islandPageRender(app) : undefined
        if (rendered) islandPlugins = islandPluginsOf(manifest.islands!, rendered)
        // `hamur dev` has no island plugin table: an island page runs each plugin the server ran, with all module data.
        else if (islandPage && dev)
          islandPlugins = pluginsRan(app).flatMap(({ file }) => (file === undefined ? [] : [file]))
        await app.hooks.callHook("app:rendered", {
          ...(typeof result.body === "string" ? { html: result.body } : {}),
          payload,
          route,
          ...(islandPlugins ? { islandPlugins } : {}),
        })
      } catch (error) {
        if (typeof result.body !== "string") void result.body.cancel(error).catch(() => {})
        throw error
      }
    }

    const renderedHead = requestHead.render()
    const resumed = resumes && serverRendered && payload.dataOnly === undefined
    const documentHead = bare || islandPage || resumed ? renderedHead : preloadPageScripts(renderedHead)
    const slotAssets = slotEntryNames(match)
    const islands = islandPage && app ? renderedIslands(app) : undefined
    const foreignRendered = foreign && app ? renderedIslands(app) : undefined
    const usedServerIslands = app ? renderedServerIslands(app) : []
    const holdsIslands = islands !== undefined && (islands.keys.length > 0 || usedServerIslands.length > 0)
    // `hamur dev` has no island chunks: its client entry starts the islands from the payload and imports their modules itself.
    const shipped = !holdsIslands
      ? undefined
      : manifest.islands
        ? islandAssets(manifest, manifest.islands, islands.keys, islands.lazy, islandPlugins)
        : dev
          ? { entry: "", js: [], css: [] }
          : undefined
    const islandChunks =
      shipped && islands && manifest.islands
        ? chunkTable(
            manifest,
            islandPluginJs(manifest.islands, islandPlugins ?? []),
            tableIslandKeys(islands.keys, false),
            appId,
          )
        : undefined
    const unscripted = bare || (islandPage !== undefined && !shipped)
    if (foreignRendered?.keys.length && !unscripted)
      addIslandKeys(
        event.request,
        foreignRendered.keys.filter((key) => !foreignRendered.lazy.includes(key)),
      )
    const triggered =
      triggerText &&
      serverRendered &&
      !unscripted &&
      islandPage === undefined &&
      payload.dataOnly === undefined &&
      app?.asyncData.redirected() === undefined
        ? triggerText
        : ""
    const foreignAssets =
      foreignRendered?.keys.length && manifest.islands
        ? foreignIslandAssets(manifest, manifest.islands, foreignRendered.keys, foreignRendered.lazy, triggered !== "")
        : undefined
    const documentNames = renderedDocumentComponents(app)
    const components = documentNames.length
      ? documentComponentAssets(manifest, documentNames, !resumed && !unscripted && islandPage === undefined)
      : undefined
    const pageChunks =
      unscripted || islandPage !== undefined
        ? undefined
        : dev || components || foreignRendered?.keys.length
          ? chunkTable(
              manifest,
              [...routeRoots(manifest, chain, layout, outlet, slotAssets).roots, ...(components?.js ?? [])],
              foreignRendered?.keys.length ? tableIslandKeys(foreignRendered.keys, true) : [],
              appId,
            )
          : routeChunkTable(manifest, chain, layout, outlet, slotAssets, appId)
    const kind = unscripted ? "bare" : islandPage ? "islands" : "client"
    const rulesText = speculation && rule.speculation !== false ? speculation[kind] : ""
    if (rulesText && scriptHashes) scriptHashes.push(await (speculationHashes[kind] ??= cspHash(rulesText)))
    if (triggered && scriptHashes) scriptHashes.push(await (pageContext.triggerHash ??= cspHash(triggered)))
    // A page that starts on an event has no navigator to keep the position while it is read, so the browser restores it.
    const restoreText =
      serverRendered && !unscripted && islandPage === undefined && !triggered
        ? (pageContext.restoreText ??= scrollRestoreText(rootId, appId))
        : ""
    if (restoreText && scriptHashes) scriptHashes.push(await scrollRestoreHash(restoreText))
    const policyAssets = () => {
      const { entry, js } = islandPage
        ? (shipped ?? { entry: "", js: [] })
        : routeAssets(manifest, chain, layout, outlet, slotAssets, components)
      return { entry, js: foreignAssets?.entry ? [...js, foreignAssets.entry] : js }
    }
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
        policyAssets(),
        !bare,
      ))
    const routeTags = routeAssetTags(
      pageContext,
      chain,
      layout,
      nonce,
      bare || islandPage !== undefined || triggered !== "",
      outlet,
      slotAssets,
      (shipped ?? foreignAssets)?.css,
      components,
    )
    const registration = bare ? undefined : registrationOf(manifest)
    let headTags = withImportMap(
      documentTags(event, documentHead.head, nonce, unscripted, speculationRulesTag(rulesText, nonce)),
      ...(unscripted ? [] : routeTags.styles),
      ...(registration && unscripted ? [importMapTag(registration.importMapSource, nonce)] : []),
      trace && !cached && !bare ? traceMeta(trace) : "",
    )
    if (policy && policy.meta) headTags = withCspMeta(headTags, policy.meta)
    if (result.head) headTags.push(result.head)
    for (const tag of islands?.head ?? foreignRendered?.head ?? []) headTags.push(tag)
    if (foreignAssets)
      for (const tag of assetTags({ ...foreignAssets, css: [] }, nonce, false, subresources)) headTags.push(tag)
    for (const tag of routeTags.assets) headTags.push(tag)
    if (shipped) for (const tag of assetTags({ ...shipped, css: [] }, nonce, false, subresources)) headTags.push(tag)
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
        ? [
            ...(registration
              ? [
                  ...(baseField.baseURL === undefined ? [] : [payloadTag(event, url, baseField, nonce, app)]),
                  entryScript(manifest.registerSW!, nonce, subresources),
                ]
              : []),
            ...documentHead.bodyClose,
          ]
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
                  ...path,
                  ...(islandChunks ? { chunks: islandChunks } : {}),
                  ...(islandPlugins?.length ? { plugins: islandPlugins } : {}),
                  ...(payload.documentComponents ? { documentComponents: payload.documentComponents } : {}),
                  ...islandModules(
                    app?.modulePayload,
                    !manifest.islands
                      ? Object.keys(app?.modulePayload ?? {})
                      : islandPlugins
                        ? islandPayloadKeys(manifest.islands, islandPlugins)
                        : [],
                  ),
                  ...baseField,
                  ...originField(event),
                },
                nonce,
                app,
              ),
              envScript(env, nonce, taintCheck(event, dev), appId),
              entryScript(shipped.entry, nonce, subresources),
              entryScript(manifest.registerSW ?? "", nonce, subresources),
              ...documentHead.bodyClose,
            ]
          : [
              ...(restoreText ? [scrollRestoreScript(restoreText, nonce)] : []),
              payloadTag(
                event,
                url,
                embeddedPayload(
                  pageChunks ? { ...payload, chunks: pageChunks } : payload,
                  full ? new Map() : modes,
                  app,
                  written,
                ),
                nonce,
                app,
                payloadScript,
                written,
              ),
              envScript(env, nonce, taintCheck(event, dev), appId),
              triggered
                ? startTriggerScript(
                    triggered,
                    nonce,
                    renderPreload && prefetchURLs.length && !lost && !caught?.failure
                      ? renderKeys(chain, layout)
                      : undefined,
                  )
                : entryScript(manifest.entry, nonce, subresources),
              ...(foreignAssets?.entry ? [entryScript(foreignAssets.entry, nonce, subresources)] : []),
              entryScript(manifest.registerSW ?? "", nonce, subresources),
              ...documentHead.bodyClose,
            ],
      ...(nonce ? { nonce } : {}),
    }
    if (loader?.location === "body") parts.bodyAppend.unshift(loader.html)
    const seen = app && !bare ? moduleEntries(app.modulePayload) : undefined
    const tail = () => {
      if (app) for (const error of takeLateRenderErrors(app)) void reportCaughtRender(pageContext, error, event, app)
      if (renderedTree) {
        for (const { parent, child } of missingOutlets(renderedTree, route)) {
          const line = diagnostic(HAMUR_W1238, { parent, child })
          if (warnedSsr.has(line)) continue
          warnedSsr.add(line)
          log.hamur.warn(line)
        }
      }
      if (seen && !keptByHeaders(pageContext, event, rule)) writeDecisions(app!, event)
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
    notesOf(event).sent = true
    const pending = written?.pending ?? []
    const transform =
      app && serverRendered && streaming && hasHook(hooks, "render:stream")
        ? (stream: ReadableStream<Uint8Array>) => streamHooks(pageContext, stream, event, route)
        : undefined
    const held = result.deferred ?? []
    if (building) {
      const unfilled = holeKeys.find(
        (hole, id) => "read" in hole && deferred?.unsettled().has(id) && !pending.includes(id),
      )
      if (unfilled) {
        building.refused = `${url.pathname} has the lazy read "${unfilled.key}" and no page payload, as an island page has none, so nothing fills its hole in the shell; remove lazy from the read`
        return new Response(null, { status: 500 })
      }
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
    const halted = new AbortController()
    const stop = () => {
      deferred?.stop()
      swaps?.stop()
      halted.abort()
    }
    try {
      const sources = [
        ...(pending.length ? [resolveScripts(pageContext, event, app, nonce, deferred!, pending)] : []),
        ...(swaps
          ? [
              swapScripts(
                pageContext,
                event,
                app,
                held,
                swaps,
                nonce,
                AbortSignal.any([event.request.signal, halted.signal]),
              ),
            ]
          : []),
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

/** The resolve script of each of `pending` as its value settles; a value the serializer refuses is sent as its masked error. */
export function resolveScripts(
  context: PageRenderContext,
  event: HamurEvent,
  app: AppContext | undefined,
  nonce: string | undefined,
  deferred: DeferredValues,
  pending: number[],
): () => Promise<string | undefined> {
  const { dev, appId, maskRendered } = context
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
  context: PageRenderContext,
  event: HamurEvent,
  app: AppContext | undefined,
  held: NonNullable<RenderResult["deferred"]>,
  swaps: SettlingValues,
  nonce: string | undefined,
  signal: AbortSignal,
): () => Promise<string | undefined> {
  const { appId } = context
  const next = swaps.settling(held.map((_, index) => index))
  let defined = false
  return async () => {
    for (let index = await next(); index !== undefined; index = await next()) {
      const html = await renderPart(context, event, app, held[index]!, swaps.promises[index]!, signal)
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

/** A deferred part's HTML for its settled value, rendered again while the files of its documents load, each wait within `app.streamTimeout`; a throw is masked (and logged) and gives `undefined`, as an abort of `signal` does. */
async function renderPart(
  context: PageRenderContext,
  event: HamurEvent,
  app: AppContext | undefined,
  part: NonNullable<RenderResult["deferred"]>[number],
  promise: Promise<unknown>,
  signal: AbortSignal,
): Promise<string | undefined> {
  const { maskRendered, streamTimeout } = context
  const settled = settledOf(promise)!
  try {
    for (;;) {
      const html = part.render(settled.status === "fulfilled" ? { value: settled.value } : { error: settled.reason })
      const loading = app && documentsSettled(app)
      if (!loading) return html
      // The next render throws the error of a file that failed, so this wait rejects for its timeout alone.
      const wait = settleWithin([loading.catch(() => {})], {
        timeout: streamTimeout,
        mask: maskRendered(event),
        signal,
      })
      await wait.all()
      wait.stop()
      if (signal.aborted) return undefined
      await wait.promises[0]
    }
  } catch (error) {
    maskRendered(event)(error)
    return undefined
  }
}

/** The parts of an answer sent whole, each value awaited within `app.streamTimeout` and rendered in place of its placeholder. */
async function inPlace(
  context: PageRenderContext,
  event: HamurEvent,
  app: AppContext | undefined,
  body: string,
  held: NonNullable<RenderResult["deferred"]>,
): Promise<string> {
  const { streamTimeout, maskRendered, appId } = context
  const waits = settleWithin(
    held.map((part) => part.value),
    { timeout: streamTimeout, mask: maskRendered(event), signal: event.request.signal },
  )
  try {
    await waits.all()
  } finally {
    waits.stop()
  }
  const { signal } = event.request
  signal.throwIfAborted()
  let html = body
  for (const [index, part] of held.entries()) {
    const value = await renderPart(context, event, app, part, waits.promises[index]!, signal)
    signal.throwIfAborted()
    if (value !== undefined) html = replaceDeferred(html, part.id, value, appId)
  }
  return html
}

/** Whether the headers of a streamed page, which left before its late decisions were made, let a cache keep it. */
function keptByHeaders(context: PageRenderContext, event: HamurEvent, rule: RouteRule): boolean {
  const { cdnCacheHeader, ruleHeaders } = context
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
    notesOf(event).pageAsk !== undefined ||
    event.request.method === "HEAD" ||
    event.context.htmlLimitedBot === true ||
    rule.prerender === true ||
    isPrerender(event.request) ||
    cachesAnswers(rule)
  )
}

/** The template `meta.document` names, none without the key; an unknown name answers 500 as an unknown layout does. */
function documentTemplateOf(context: PageRenderContext, name: unknown): DocumentTemplate | undefined {
  const { documentTemplates } = context
  if (name === undefined) return undefined
  const template = typeof name === "string" ? documentTemplates.get(name) : undefined
  if (!template) throw createError({ status: 500, message: `Unknown document "${String(name)}"` })
  return template
}

/** The `headers` exports of the chain's load files, outermost first; the last result sets the answer's names. */
async function applyRouteHeaders(
  context: PageRenderContext,
  routes: LoaderRoute[],
  outcomes: Array<{ name: string; type: string; data?: unknown }>,
  params: Record<string, string | string[]>,
  error: ErrorPageProps | undefined,
  target: Headers,
): Promise<void> {
  const { loadFileOf } = context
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
    if (result.has("set-cookie")) throw new DiagnosticError(HAMUR_E2107, { file: loadFileOf(route) })
    for (const [name, value] of result) documentHeaders(target).set(name, value)
    parentHeaders = result
  }
}

/** The document through each `render:stream` hook in order; a stream a hook left unread is cancelled. */
async function streamHooks(
  context: PageRenderContext,
  source: ReadableStream<Uint8Array>,
  event: HamurEvent,
  route: ResolvedRoute,
): Promise<ReadableStream<Uint8Array>> {
  const { hooks } = context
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

/** What a route boundary caught while rendering runs the `error` hooks, the request log and `page:error` once. */
async function reportCaughtRender(
  context: PageRenderContext,
  raw: unknown,
  event: HamurEvent,
  app: AppContext,
): Promise<void> {
  const { normalizeError, callErrorHook, hooks, report } = context
  const error = normalizeError(raw)
  await callErrorHook(raw, event)
  await hooks.callHook("page:error", error).catch((hookError) => report(hookError, event, "hook", { handled: false }))
  await app.hooks
    .callHook("page:error", error)
    .catch((hookError) => report(hookError, event, "hook", { handled: false }))
}
