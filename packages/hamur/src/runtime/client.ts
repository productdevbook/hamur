import type { AdapterClientEntry, ClientContext, Payload, RenderTree, ResolvedRoute } from "../adapter/types.ts"
import { connectIslands, ISLAND_ELEMENT, readServerIslands } from "../app/island.ts"
import { setIslandHost } from "../app/island-host.ts"
import { createAppContext, normalizeRuntimeApp, type AppConfigs, type AppContext } from "../app/app.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2116 } from "../shared/diagnostics/server/HAMUR_E2116.ts"
import { setPublicOrigin } from "../app/request.ts"
import { createDocumentCookieJar, setCookieJar, type CookieChangeSource } from "../app/cookie.ts"
import { readServerHTML } from "../app/server-html-root.ts"
import type { PageTransition } from "../app/transition.ts"
import type { ViewTransitionOption } from "../app/view-transition-option.ts"
import type { KeepAlive } from "../app/keepalive.ts"
import { KEEP_ALIVE_BASE, type KeepAliveOption } from "../app/keepalive-key.ts"
import {
  asksKeepAlive,
  FEATURE_CHUNKS,
  featureOf,
  keepAliveOf,
  loadsOf,
  readsOf,
  slotsOf,
  type ClientFeatures,
} from "../app/features.ts"
import { mergeDecisions } from "../app/authz.ts"
import { setClientApp } from "../app/client-app.ts"
import { setLazyChunkReport } from "../app/lazy-chunk.ts"
import { reportLazyChunk } from "../app/lazy-chunk-report.ts"
import { setLayoutTarget } from "../app/page-layout.ts"
import { setOfflineRetry } from "../app/online.ts"
import { cssURL, integrityOf } from "./preload.ts"
import { setChunkTable } from "./chunk-table.ts"
import type { AuthzDecisions } from "../shared/authz.ts"
import type { CrossOrigin } from "../shared/csp.ts"
import { createAppUpdate } from "../app/app-update.ts"
import {
  cacheDrops,
  createPartReader,
  fetchData,
  fetchPayload,
  fillParts,
  hasLoaders,
  isPrerenderedData,
  payloadURL,
  setBuildId,
  setDeploymentId,
  type DataResult,
  type ReadValues,
  type UnreadPart,
} from "../app/data.ts"
import {
  CHUNK_FAILED_MESSAGE,
  callChunkError,
  chunkErrorsMode,
  isChunkError,
  loadChunk,
  reserveChunkReload,
} from "../app/chunk.ts"
import { loadHref, loadReserved, reloadApp, restoreReloadState, setRestoreState } from "../app/reload.ts"
import {
  createError,
  setErrorStore,
  toHamurError,
  toPageError,
  type ClearErrorOptions,
  type ErrorPageProps,
  type HamurError,
} from "../app/error.ts"
import { callAppError, listenForWindowErrors, logShownError, reportClientError } from "../app/client-error.ts"
import { logClient } from "../app/client-log.ts"
import { trustedTypesWarning } from "../app/trusted.ts"
import { setFetchBaseURL } from "../app/fetch.ts"
import { setSocketRoutes } from "../app/websocket.ts"
import { setSyncedRoute } from "../app/synced-state.ts"
import { createHref, withBase } from "../app/location.ts"
import { createHead, holdApply, takePageScripts, type HeadDocument, type HeadInput } from "../app/head.ts"
import { setHeadNoindex } from "../app/head-noindex.ts"
import {
  abortedError,
  hasRouteMiddleware,
  middlewareAdditions,
  runMiddleware,
  type MiddlewareRecord,
} from "../app/middleware.ts"
import { createRouteContextValues, type RouteContextValues } from "../app/route-context.ts"
import {
  createNavigator,
  functionPageOf,
  navigatorReady,
  rootHTMLWriter,
  takeClicks,
  type DataCacheOptions,
  type Navigator,
} from "../app/navigator/index.ts"
import { createAssets } from "../app/navigator/assets.ts"
import { linkHref, linkOf } from "../app/anchor.ts"
import { anchorLike, decideIntercept } from "../app/intercept.ts"
import { setFilesHead, setRouteHeads } from "../app/route-heads.ts"
import type { LoaderModule } from "../app/loader.ts"
import { runtimeConfigOf, siteConfigOf } from "../app/app.ts"
import { syncSiteHead } from "../app/head-defaults.ts"
import { siteFromPayload } from "../shared/site.ts"
import { appGlobal, modulesId, payloadId, scopedApp, startLocation } from "../shared/app-id.ts"
import { movedAway } from "../shared/moved-away.ts"
import { setFunctionPage } from "../app/function-page.ts"
import { pathsCaseSensitive, startRewrite, type ClientPaths } from "../app/client-paths.ts"
import { pageScriptHost } from "../app/page-script-host.ts"
import type { PageScripts } from "../app/page-scripts.ts"
import { runAppPlugins, withoutPlugins, type AppPluginRecord } from "../app/plugin.ts"
import {
  assertNotSelf,
  inMiddleware,
  isRedirect,
  isRewrite,
  navigateToHref,
  resolveRedirect,
  rewriteAppPath,
  setNavigateTarget,
  startTarget,
} from "../app/redirect.ts"
import { isHashHistory, setHistoryBase, type History } from "../app/history.ts"
import { setRouteBase } from "../app/route-paths.ts"
import type { RouterOptions } from "../app/router-options.ts"
import {
  boundaryCatch,
  boundaryIndex,
  boundaryTree,
  createNotFoundTable,
  createRouteTable,
  setRouteMatching,
  errorRoute,
  errorTree,
  failureId,
  layoutName,
  startBoundaries,
  settleBoundary,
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
  notFoundTree,
  outletNotFoundId,
  type PageModule,
  type StandaloneMeta,
  renderTree,
  ROOT_NOT_FOUND_ID,
  toResolvedRoute,
  resolveSearch,
  refuseUnlisted,
  slotEntryNames,
  slotFailure,
  slotInput,
  slotKey,
  slotLoads,
  type AppRootLoader,
  type LayoutMap,
  type LayoutModule,
  type LazyRoute,
  type SlotErrors,
  type SlotLoad,
} from "../app/routes.ts"
import { createAsyncData, type CreateAsyncDataOptions } from "../app/async-data.ts"
import { createFixedSource, DEV_PARAMS_ID } from "../app/fixed-params.ts"
import { customSearchCodec } from "../app/search-codec.ts"
import { createState } from "../app/state.ts"
import { previewDraft, startPreviewMode } from "../app/preview.ts"
import { payloadTypesOf, warnMissingReviver } from "../app/payload.ts"
import { receiveHydration } from "../app/hydration.ts"
import {
  parse,
  pendingIdOf,
  ReducedValue,
  reviveDeferred,
  setAmbientPayloadTypes,
  type DeferredRead,
} from "../shared/serialize.ts"
import { deferredEntries } from "../shared/deferred.ts"
import { restoreOnce } from "../app/once.ts"
import { timed } from "../app/timing.ts"
import { appTarget, isExternal, setLinkProtocols, stripBase, type TrailingSlash } from "../shared/url.ts"
import { markBrowserApp } from "../adapter/instance.ts"
import { spaLoaderId } from "../shared/spa-loader.ts"
import type { createRouteDiscovery } from "../app/route-manifest.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { PAGE_SCRIPT_SELECTOR } from "../shared/page-script.ts"
import { cdnURLOf, publicPathOf } from "../shared/public-url.ts"

export interface ClientOptions {
  routes: LazyRoute[]
  layouts?: LayoutMap
  /** `loaders` of `#hamur/layouts`: the layouts with a loader. */
  layoutLoaders?: string[]
  /** `searchKeys` of `#hamur/layouts`: the query keys of each layout loader that declares them. */
  layoutSearchKeys?: Record<string, readonly string[]>
  /** `sharedLoaders` of `#hamur/layouts`: the layouts whose loader is `<name>.load.ts`. */
  layoutSharedLoaders?: Record<string, () => Promise<LoaderModule>>
  /** Config `app.data`: the client loader-data cache. */
  data?: DataCacheOptions
  appRoot?: AppRootLoader
  /** `#hamur/routes`'s `notFound`: `app/pages/_not-found.<ext>`. */
  notFound?: () => Promise<LayoutModule>
  /** `app.notFoundMode`; default `"root"`. */
  notFoundMode?: "root" | "fuzzy"
  middleware?: MiddlewareRecord[]
  plugins?: AppPluginRecord[]
  errorPage?: unknown
  /** The `meta` of the error page module. */
  errorPageMeta?: StandaloneMeta
  adapter: AdapterClientEntry
  rootId: string
  baseURL?: string
  /** Config `app.buildAssetsDir`, for `useRuntimeConfig().app`. */
  buildAssetsDir?: string
  /** Config `app.cdnURL` of a build, where the client reads the build's files it fetches itself. */
  cdnURL?: string
  /** Config `app.asyncData.pendingWhenIdle`. */
  pendingWhenIdle?: boolean
  /** Config `app.routeAnnouncer`. */
  routeAnnouncer?: AppConfigs["routeAnnouncer"]
  /** Config `app.link`. */
  link?: AppConfigs["link"]
  trailingSlash?: TrailingSlash
  /** Config `app.caseSensitive`. */
  caseSensitive?: boolean
  /** The hash history of `app.history: "hash"`; the browser's without it. */
  history?: History
  /** `scrollBehavior` of `app/router.options.ts`. */
  scrollBehavior?: RouterOptions["scrollBehavior"]
  /** Config `app.linkProtocols`. */
  linkProtocols?: string[]
  /** Config `app.cookieStore`. */
  cookieStore?: boolean
  /** Config `app.crossOrigin`: the `crossorigin` of the links the client adds to the build's files, as the server writes it. */
  crossOrigin?: CrossOrigin | false
  /** Config `app.prefetchPreloadTags`. */
  prefetchPreloadTags?: boolean
  /** Config `app.pageTransition`. */
  pageTransition?: false | PageTransition
  /** Config `app.layoutTransition`. */
  layoutTransition?: false | PageTransition
  /** Config `app.viewTransition`. */
  viewTransition?: ViewTransitionOption
  /** Config `app.keepalive`. */
  keepalive?: KeepAliveOption
  /** Config `app.navigation`. */
  navigation?: {
    pendingMs?: number
    pendingMinMs?: number
    focus?: "heading" | "root" | "none"
    scrollKey?: "entry" | "path"
    repaint?: boolean
  }
  /** Config `app.update`; a production client checks the version file with it. */
  update?: { pollInterval: number | false; reloadOnNavigate: boolean }
  /** Config `app.restoreState`: the default of `reloadApp`'s `persistState`. */
  restoreState?: boolean
  /** `#hamur/client-paths`: server routes and `public/` files, which links leave to the browser. */
  paths?: ClientPaths
  /** Config `app.head`: the bottom entry of the head stack, as on the server. */
  head?: HeadInput
  /** `#hamur/client-reports`, imported only with `server.clientReports` on. */
  reports?: (app: AppContext, buildId: string | undefined, baseURL: string) => void
  /** `#hamur/webmcp`, imported only with `experimental.webmcp` on and a tool scanned. */
  webmcp?: (app: AppContext) => (() => void) | void
  /** The server-island element, imported only when the build has a server island; `ready` settles once the first page painted. */
  serverIslands?: (app: AppContext, ready: Promise<unknown>) => void
  /** Loads the components the page's documents took from files; only when the build has a component a document may name. */
  documents?: (payload: Payload) => Promise<void>
  /** `app.offlineRetry`: navigations, prefetches and async data wait out a network error. */
  offlineRetry?: boolean
  /** The features the entry imported because the config turns them on; the navigator loads the others when a page asks. */
  features?: ClientFeatures
  /** `Adapter.keepAliveOutlet` as a loader, written by the generated entry; the core's keep-alive feature loads it and hands it to the adapter's `installKeepAlive`. */
  loadKeepAliveOutlet?: () => Promise<object>
  /** Config `devServer.prefetch`, written by `hamur dev` only: `false` turns visible prefetch off and keeps hover, focus and tap to chunks. */
  devPrefetch?: boolean
  /** Called with each navigator `start` creates (the dev client uses it to re-run loaders). */
  onNavigator?(navigator: Navigator): void
  /** Under `app.routeDiscovery: "lazy"`, adds the records of the document's first segment to `routes` and gives the navigator the other segments' files. */
  discoverRoutes?: typeof createRouteDiscovery
  /** The first segments the build wrote a route manifest file for. */
  routeSegments?: string[]
  /** The clicks the client entry held before `start` (`holdClicks`), when the adapter's `hydrationCanBeAborted` is set, or the start trigger held. */
  clicks?: HeldClicks
  /** `Adapter.resumes` of a `hamur build`: on a document the server rendered, other than a data-only page, no module of the route loads before the first navigation, and `errorPage` is its loader. */
  resumes?: boolean
}

/** The listener `holdClicks` installed. */
export interface HeldClicks {
  /** Removes the listener and returns the last click it held, with the absolute URL of its link. */
  stop(): { click: MouseEvent; href: string } | undefined
}

/**
 * The first statement of a client entry whose adapter exports `hydrationCanBeAborted`: a capture-phase listener
 * that takes a link click the navigator would take (`decideIntercept` without the page probe) before the navigator exists,
 * and keeps the last one for `start` to hand over; with `rootId` (an `appId` other than `"hamur"`) only a link inside that root.
 */
export function holdClicks(baseURL = "/", hash = false, rootId?: string): HeldClicks {
  let held: { click: MouseEvent; href: string } | undefined
  const hold = (event: MouseEvent) => {
    const anchor = linkOf(event)
    if (!anchor) return
    const path = event.composedPath()
    if (rootId !== undefined && !path.includes(document.getElementById(rootId)!)) return
    if (!decideIntercept(event, anchorLike(anchor), { current: location.href, baseURL, hash }).intercept) return
    event.preventDefault()
    const click = {
      target: event.target,
      composedPath: () => path,
      button: event.button,
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      defaultPrevented: false,
      preventDefault() {},
    }
    held = { click: click as unknown as MouseEvent, href: new URL(linkHref(anchor)!, location.href).href }
  }
  document.addEventListener("click", hold, true)
  return {
    stop() {
      document.removeEventListener("click", hold, true)
      const last = held
      held = undefined
      return last
    },
  }
}

/** Removes the listener of `holdClicks` and loads the document of the click it still held. */
function releaseClicks(clicks: HeldClicks | undefined): void {
  const held = clicks?.stop()
  if (held) loadHref(held.href)
}

/** The adapter the navigator updates through while the first page hydrates; `replaced` settles when its first `update` did, and `start` ends hydration then. */
function replacingAdapter(adapter: AdapterClientEntry): {
  adapter: AdapterClientEntry
  replaced: Promise<void>
  called: () => boolean
} {
  let called = false
  let settle: () => void = () => {}
  const replaced = new Promise<void>((resolve) => (settle = resolve))
  const update = (ctx: ClientContext) => {
    if (called) return adapter.update(ctx)
    called = true
    try {
      const painted = adapter.update(ctx)
      void Promise.resolve(painted).then(settle, settle)
      return painted
    } catch (error) {
      settle()
      throw error
    }
  }
  return { adapter: { ...adapter, update }, replaced, called: () => called }
}

/** Settles with the hydration, or once the update that replaced it settled; a hydration that fails after an update replaced it is only logged. */
function hydratedOrReplaced(
  hydration: void | Promise<void>,
  takeover: ReturnType<typeof replacingAdapter>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    Promise.resolve(hydration).then(resolve, (error) => (takeover.called() ? logError(error) : reject(error)))
    void takeover.replaced.then(resolve)
  })
}

/** Once `hydrate` or `mount` was called the navigator takes the held click and every click after it; when it cannot, the held click loads its document. */
function handOverClicks(navigator: Navigator, clicks: HeldClicks | undefined, open: boolean): void {
  const held = clicks?.stop()
  if (open && takeClicks(navigator, held?.click)) return
  if (held) loadHref(held.href)
}

const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)

/** Adds the keys of `late` that `into` lacks, at every depth of plain objects; an existing key is never overwritten. */
function addMissing(into: Record<string, unknown>, late: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(late)) {
    if (!Object.hasOwn(into, key)) into[key] = value
    else if (isPlain(into[key]) && isPlain(value)) addMissing(into[key] as Record<string, unknown>, value)
  }
}

/**
 * The payload with `#hamur/transport`: a type with no reviver yet stays a `ReducedValue` until the plugins ran; `#__<appId>_modules`
 * adds to `payload.modules`. `pending` gets the settle function of each deferred value the payload left pending.
 */
function readPayload(): { payload: Payload; deferred: boolean; pending: DeferredRead } {
  let deferred = false
  const pending: DeferredRead = new Map()
  const read = (id: string, values?: DeferredRead) => {
    const text = document.getElementById(id)?.textContent
    return text
      ? (parse(
          text,
          undefined,
          { reducers: new Map(), revivers: new Map(), defer: true, onMissing: () => void (deferred = true) },
          values,
        ) as Payload)
      : undefined
  }
  const payload = read(payloadId(), pending) ?? {}
  const late = read(modulesId())
  if (late) addMissing((payload.modules ??= {}) as Record<string, unknown>, late)
  return { payload, deferred, pending }
}

/** One item of `self.__<appId>_resolve`: the id, 0 for a value or 1 for an error, and the serializer's text of it. */
type ResolveItem = [id: number, state: 0 | 1, text: string]

/**
 * Settles the pending deferred values from the items the resolve scripts queued before the entry ran, then
 * replaces the queue's `push`, so each later script settles its value as it runs.
 */
function receiveResolves(pending: DeferredRead): void {
  if (!pending.size) return
  const settle = ([id, state, text]: ResolveItem) => {
    const done = pending.get(id)
    if (!done) return
    pending.delete(id)
    let value: unknown
    try {
      value = parse(text)
    } catch (error) {
      return done({ status: "rejected", reason: error })
    }
    done(state === 0 ? { status: "fulfilled", value } : { status: "rejected", reason: value })
  }
  const target = globalThis as unknown as Record<string, ResolveItem[] | undefined>
  const queue = (target[appGlobal("_resolve")] ??= [])
  for (const item of queue.splice(0)) settle(item)
  queue.push = (...items: ResolveItem[]) => {
    for (const item of items) settle(item)
    return queue.length
  }
}

/** What the browser's run of the hole routes' loads gave: data by route, the error of each route whose load failed, and what stopped the run. */
export interface HoleRun {
  values: Record<string, unknown>
  errors: Map<string, unknown>
  failure?: unknown
}

/**
 * Static: a shell's holes are the deferred values of `data` still in `pending` once the resolve scripts ran, since a
 * written file has no request to fill them. `run` runs the loads of their routes here, and each settles from that run by
 * route and key, as the server's shell answer takes them: a plain value as settled, a missing one or a failed load as its
 * error, made a `HamurError`.
 */
export async function fillShellHoles(
  data: Record<string, unknown>,
  pending: DeferredRead,
  run: (routes: string[]) => Promise<HoleRun>,
): Promise<void> {
  const holes = deferredEntries(data).flatMap(({ route, key, promise }) => {
    const id = pendingIdOf(promise)
    const settle = id === undefined ? undefined : pending.get(id)
    if (!settle) return []
    pending.delete(id!)
    return [{ route, key, settle }]
  })
  if (!holes.length) return
  let ran: HoleRun
  try {
    ran = await run([...new Set(holes.map((hole) => hole.route))])
  } catch (failure) {
    ran = { values: {}, errors: new Map(), failure }
  }
  const { values, errors, failure } = ran
  const entries = deferredEntries(values)
  const valueOf = ({ route, key }: { route: string; key?: string }): Promise<unknown> => {
    const found = entries.find((entry) => entry.route === route && entry.key === key)
    if (found) return found.promise
    if (Object.hasOwn(values, route)) {
      const routeData = values[route]
      if (key === undefined) return Promise.resolve(routeData)
      if (typeof routeData === "object" && routeData !== null && Object.hasOwn(routeData, key))
        return Promise.resolve((routeData as Record<string, unknown>)[key])
    }
    return Promise.reject(
      errors.get(route) ??
        failure ??
        createError({
          status: 500,
          message: `The load of ${route} gave no deferred value${key === undefined ? "" : ` ${key}`} for its shell`,
        }),
    )
  }
  await Promise.all(
    holes.map((hole) =>
      valueOf(hole).then(
        (value) => hole.settle({ status: "fulfilled", value }),
        (reason: unknown) => hole.settle({ status: "rejected", reason: toHamurError(reason) }),
      ),
    ),
  )
}

/** Swaps the first read's placeholders in place for what the plugins' revivers make of them, once each. */
function reviveAfterPlugins(app: AppContext, payload: Payload): void {
  const types = payloadTypesOf(app)
  const memo = new Map<ReducedValue, unknown>()
  const async = ((payload.data as Record<string, unknown> | undefined)?.$async ?? {}) as Record<
    string,
    { data?: unknown; error?: unknown }
  >
  const restored = Object.keys(async).filter(
    (key) => async[key]?.data instanceof ReducedValue || async[key]?.error instanceof ReducedValue,
  )
  reviveDeferred(payload, types, memo)
  for (const key of Object.keys((payload.state ?? {}) as Record<string, unknown>)) {
    const value = app.state.get(key)
    if (value instanceof ReducedValue) app.state.set(key, reviveDeferred(value, types, memo))
  }
  if (restored.length && app.asyncData.hydrating)
    app.asyncData.restore(Object.fromEntries(restored.map((key) => [key, async[key]!])))
}

const logError = (error: unknown) => logClient("error", error)

/** The payload `loadAppModules` read, with the text it read it from, which `start` takes when the document still holds that text. */
let readEarly: { text: string | null | undefined; read: ReturnType<typeof readPayload> } | undefined

/**
 * The production entry's `#hamur/app-modules` import, once the payload's chunk table is set; `undefined` when it failed twice with a
 * chunk error. Without the modules `start` never runs, so the `clicks` of `holdClicks` are released.
 */
export async function loadAppModules<T>(load: () => Promise<T>, clicks?: HeldClicks): Promise<T | undefined> {
  readEarly = { text: document.getElementById(payloadId())?.textContent, read: readPayload() }
  setChunkTable(readEarly.read.payload.chunks as Record<string, string> | undefined)
  try {
    return await loadChunk(load)
  } catch (error) {
    if (!isChunkError(error)) {
      releaseClicks(clicks)
      throw error
    }
    logClient("error", error)
    if (chunkErrorsMode() !== "manual" && reloadApp()) clicks?.stop()
    else releaseClicks(clicks)
    return undefined
  }
}

/** Payload, app context, plugins, route, `hydrate` or `mount`, navigator; a click `holdClicks` still holds when it ends loads its document. */
export async function start(options: ClientOptions): Promise<void> {
  const painted = Promise.withResolvers<void>()
  const earlyReads = new AbortController()
  try {
    await startApp(options, painted.promise, earlyReads)
  } finally {
    earlyReads.abort()
    releaseClicks(options.clicks)
    painted.resolve()
  }
}

async function startApp(
  {
    routes,
    layouts = {},
    layoutLoaders,
    layoutSearchKeys,
    layoutSharedLoaders,
    data,
    appRoot,
    notFound,
    notFoundMode = "root",
    middleware = [],
    plugins = [],
    errorPage,
    errorPageMeta,
    adapter,
    rootId,
    baseURL = "/",
    buildAssetsDir,
    cdnURL,
    pendingWhenIdle,
    routeAnnouncer,
    link,
    trailingSlash,
    caseSensitive,
    history,
    scrollBehavior,
    linkProtocols,
    cookieStore = true,
    crossOrigin = false,
    prefetchPreloadTags = false,
    pageTransition = false,
    layoutTransition = false,
    viewTransition = false,
    keepalive,
    navigation,
    update,
    restoreState = false,
    paths,
    head,
    reports,
    webmcp,
    offlineRetry = false,
    features = {},
    loadKeepAliveOutlet,
    devPrefetch,
    onNavigator,
    discoverRoutes,
    routeSegments = [],
    clicks,
    serverIslands,
    documents,
    resumes = false,
  }: ClientOptions,
  painted: Promise<void>,
  earlyReads: AbortController,
): Promise<void> {
  const early = readEarly
  readEarly = undefined
  const { payload, deferred, pending } =
    early && early.text === document.getElementById(payloadId())?.textContent ? early.read : readPayload()
  setChunkTable(payload.chunks as Record<string, string> | undefined)
  const loadErrorPage = resumes ? (errorPage as (() => Promise<PageModule>) | undefined) : undefined
  if (resumes) errorPage = undefined
  if (typeof payload.baseURL === "string") baseURL = payload.baseURL
  if (
    !history &&
    payload.serverRendered === true &&
    movedAway(new URL(location.href), baseURL, payload.path) &&
    reloadApp()
  )
    return void clicks?.stop()
  /** A back or forward from here until the navigator listens, which then handles it. */
  let popped = false
  let valuesAt = cacheDrops()
  const onPop = () => void (popped = true)
  if (!history) addEventListener("popstate", onPop)
  setPublicOrigin(typeof payload.origin === "string" ? payload.origin : undefined)
  setRouteBase(baseURL)
  if (history) setHistoryBase(history, baseURL)
  setFetchBaseURL(baseURL)
  if (paths && features.pathRules) paths = { ...paths, compileRules: features.pathRules.compileRules }
  setSocketRoutes(baseURL, paths?.sockets)
  setSyncedRoute(paths?.synced)
  setOfflineRetry(offlineRetry ? features.offlineRetry : undefined)
  setLinkProtocols(linkProtocols)
  setRouteMatching({ caseSensitive, trailingSlash })
  setBuildId(typeof payload.buildId === "string" ? payload.buildId : undefined)
  setDeploymentId(typeof payload.deploymentId === "string" ? payload.deploymentId : undefined)
  const shownURL = startLocation(new URL(history?.location ?? location.href), baseURL, payload.path)
  /** The URL the server rendered, `payload.rewrite` under the base when it rewrote the request; the navigator masks it with the location. */
  const rewritten = startRewrite(payload.rewrite, shownURL, baseURL, paths)
  if (rewritten !== undefined) payload.rewrite = rewritten
  const url = rewritten !== undefined ? new URL(`${withBase(rewritten, baseURL)}${shownURL.hash}`, shownURL) : shownURL
  /** A rewrite while the app starts on a page the server did not render; the navigator applies one only on a navigation. */
  const refuseRewrite = (to: string): never => {
    throw createError({
      status: 500,
      message: `rewrite(${JSON.stringify(to)}) while the app starts needs the server render of ${shownURL.pathname}; it is applied on the server and on a client navigation`,
    })
  }
  const { loadSlots, withOutlets } = slotsOf(features)
  const fixedParams =
    (import.meta.dev !== false ? createFixedSource : features.fixedParams?.createFixedSource)?.(
      baseURL,
      buildAssetsDir ?? "/_hamur/",
      typeof payload.buildId === "string" ? payload.buildId : import.meta.dev !== false ? DEV_PARAMS_ID : undefined,
    ) ?? (() => undefined)
  const discovery =
    discoverRoutes &&
    (await discoverRoutes(routes, {
      payload,
      pathname: url.pathname,
      served: !history,
      baseURL,
      buildAssetsDir: buildAssetsDir ?? "/_hamur/",
      caseSensitive,
      segments: routeSegments,
    }))
  if (discovery) routes = discovery.routes
  const named = discovery?.names ?? routes
  /** A redirect while the app starts; under the hash history the target goes into the hash before the document loads again. */
  const replaceDocument = (to: string) => {
    if (!history || isExternal(to, url.href)) return location.replace(to)
    history.replace(new URL(to, url).href, null)
    history.go(0)
  }
  const root = document.getElementById(rootId)
  if (!root) throw new DiagnosticError(HAMUR_E2116, { id: rootId })
  const setRootHTML = rootHTMLWriter(root)
  const removeSpaLoader = () => document.getElementById(spaLoaderId())?.remove()
  const hydrating = payload.serverRendered === undefined ? root.hasChildNodes() : payload.serverRendered === true
  const resumed = resumes && hydrating && typeof payload.dataOnly !== "string"
  if (loadErrorPage && !resumed) {
    const loaded = await loadErrorPage()
    errorPage = loaded.default
    errorPageMeta = loaded.meta
  }
  const buildFile = (url: string) => {
    const integrity = integrityOf(url)
    return integrity ? { integrity, crossOrigin } : undefined
  }
  const subresource = (url: string) => buildFile(url) ?? { crossOrigin }
  const created = createHead({
    document: document as unknown as HeadDocument,
    subresource: buildFile,
    site: siteFromPayload((payload.config as { site?: unknown } | undefined)?.site),
    baseURL,
  })
  /** The path and query of the page whose page scripts run, `undefined` on an error page, `null` before the first page. */
  let scriptsOf: string | undefined | null = null
  /** The tree on screen is no longer the page's, and `pageShown` was not called for the next one. */
  let scriptsHeld = false
  /** The page painted over the one whose scripts run, until `pageShown`; painted again by a refresh meanwhile, it is the page shown. */
  let painting: string | undefined
  /** One promise for every request, so each runs after the ones before it. */
  let pageScripts: Promise<PageScripts> | undefined
  const listedScripts = takePageScripts(created, () => nameScripts())
  const heldHead = hydrating ? holdApply(created) : undefined
  const headManager = heldHead?.head ?? created
  if (head) headManager.push(head, { layer: "config" })
  const modulePayload = (payload.modules ?? {}) as Record<string, unknown>
  if (modulePayload.authz) mergeDecisions(modulePayload.authz as AuthzDecisions)
  delete modulePayload.authz
  const app: AppContext = createAppContext({
    state: createState(payload.state as Record<string, unknown> | undefined),
    asyncData: createAsyncData({
      redirect: (target) => resolveRedirect(target, named, baseURL, new URL(history?.location ?? location.href)),
      initial: hydrating
        ? (((payload.data as Record<string, unknown> | undefined)?.$async ?? {}) as CreateAsyncDataOptions["initial"])
        : undefined,
      prerendered: payload.prerendered === true,
    }),
    config: {
      ...((payload.config as AppConfigs | undefined) ?? { public: {} }),
      runtimeApp: normalizeRuntimeApp({ baseURL, buildAssetsDir }),
      ...(pendingWhenIdle ? { pendingWhenIdle } : {}),
      ...(routeAnnouncer !== undefined ? { routeAnnouncer } : {}),
      ...(link !== undefined ? { link } : {}),
    },
    head: headManager,
    cookies: createDocumentCookieJar(
      document,
      cookieStore ? (globalThis as { cookieStore?: CookieChangeSource }).cookieStore : undefined,
      payload.signedCookies as Record<string, string> | undefined,
    ),
    modulePayload,
  })
  startPreviewMode(app, payload.draft === true, shownURL)
  syncSiteHead(
    headManager,
    siteConfigOf(app),
    {
      baseURL,
      trailingSlash,
      pathname: url.pathname,
      search: url.search,
      error: payload.error !== undefined || payload.boundary !== undefined,
    },
    true,
  )
  restoreOnce(app, payload.once)
  setCookieJar(app.cookies)
  setClientApp(app)
  setLazyChunkReport(reportLazyChunk)
  setRestoreState(restoreState)
  if (hydrating) {
    readServerHTML(app, root)
    readServerIslands(app, root)
  }
  markBrowserApp(app)
  setLayoutTarget({ app })
  const payloadTypes = payloadTypesOf(app)
  if ((import.meta as { dev?: boolean }).dev) payloadTypes.onMissing = warnMissingReviver
  if ((import.meta as { dev?: boolean }).dev && (import.meta as { trustedTypes?: boolean }).trustedTypes === true) {
    document.addEventListener("securitypolicyviolation", (event) => {
      const warning = trustedTypesWarning(event)
      if (warning) logClient("warn", `[hamur] ${diagnostic("HAMUR_W2082", warning)}`)
    })
  }
  setAmbientPayloadTypes(payloadTypes)
  receiveHydration(app, payload.hydration)
  listenForWindowErrors(
    app,
    scopedApp()
      ? [
          new URL(".", import.meta.url).href,
          new URL(withBase(buildAssetsDir ?? "/_hamur/", baseURL), location.href).href,
        ]
      : undefined,
  )
  reports?.(app, typeof payload.buildId === "string" ? payload.buildId : undefined, baseURL)
  webmcp?.(app)
  serverIslands?.(app, painted)
  try {
    // `navigateTo` throws here as in a route middleware: on a resumed page it would wait for the start these plugins are part of.
    const run = import.meta.dev !== false ? runAppPlugins : features.plugins?.runAppPlugins
    await inMiddleware(() => (run ? run(plugins, app) : withoutPlugins(app)))
  } catch (raw) {
    let error = raw
    if (isRedirect(raw))
      try {
        return replaceDocument(startTarget(raw, named, baseURL, url, shownURL))
      } catch (refused) {
        error = refused
      }
    callAppError(app, toPageError(error), "plugin")
    throw error
  }
  if (typeof payload.buildId === "string" && update)
    createAppUpdate(app).start({ buildId: payload.buildId, baseURL, ...update })
  if (deferred) reviveAfterPlugins(app, payload)
  receiveResolves(pending)
  const publicPath = publicPathOf(cdnURLOf(cdnURL) ?? baseURL, buildAssetsDir ?? "/_hamur/")
  const readPart = createPartReader(publicPath, undefined, crossOrigin === "use-credentials" ? "include" : undefined)
  const navigatorOptions = {
    routes,
    fixedParams,
    layouts,
    layoutLoaders,
    layoutSearchKeys,
    layoutSharedLoaders,
    data,
    offlineRetry,
    dataPrefetch: devPrefetch !== false,
    appRoot,
    middleware,
    baseURL,
    adapter,
    root,
    setRootHTML,
    payload,
    app,
    errorPage,
    errorPageMeta,
    paths,
    trailingSlash,
    cssURL,
    subresource,
    publicPath,
    readPart,
    prefetchPreloadTags,
    pageTransition,
    layoutTransition,
    viewTransition,
    keepalive,
    keepAlive: undefined as KeepAlive | undefined,
    features,
    loadKeepAliveOutlet,
    navigation,
    history,
    scrollBehavior,
    discovery,
    start: shownURL,
    pageShown: (page?: string) => pageShown(page),
    pageLeaving: (leaving: boolean, page?: string) => {
      if (leaving) {
        scriptsHeld = true
        painting = page ?? painting
      } else if (painting !== undefined) pageShown(painting)
      else {
        scriptsHeld = false
        nameScripts()
      }
    },
    ...(resumed ? { resumed, loadErrorPage } : {}),
  }
  const withPageScripts = (run: (scripts: PageScripts) => Promise<void>): void => {
    pageScripts ??= featureOf(features, "pageScripts", FEATURE_CHUNKS.pageScripts).then(
      (feature) => feature.pageScriptsOf(document, pageScriptHost),
      (error) => {
        pageScripts = undefined
        throw error
      },
    )
    void pageScripts.then(run).catch(logError)
  }
  /** Starts the page scripts a component named after its page was shown. */
  function nameScripts(): void {
    if (scriptsHeld || scriptsOf === null) return
    const listed = listedScripts()
    if (listed.length) withPageScripts((scripts) => scripts.name(listed))
  }
  const pageShown = (page?: string, first = false): void => {
    if (first && scriptsOf !== null) return
    scriptsHeld = false
    painting = undefined
    if (!first && page !== undefined && page === scriptsOf) return nameScripts()
    scriptsOf = page
    // A resumed page's scripts started by themselves; the first navigation takes them over.
    if (first && resumed) return
    const listed = listedScripts()
    // Once asked for, every page goes to the module, so a page that lists none replaces the one whose request waits for it.
    if (!pageScripts && !listed.length && !document.querySelector(PAGE_SCRIPT_SELECTOR)) return
    withPageScripts((scripts) => scripts.show(listed, first))
  }
  /** The kept units, made before the first paint when the config or the first page turns keep-alive on. */
  const keepAliveFor = async (meta: ResolvedRoute["meta"]): Promise<void> => {
    if (navigatorOptions.keepAlive || !asksKeepAlive(meta, keepalive)) return
    const feature = await keepAliveOf(features, adapter, loadKeepAliveOutlet)
    navigatorOptions.keepAlive ??= feature.createKeepAlive(KEEP_ALIVE_BASE, keepalive, () => app.asyncData.retain())
  }

  /** The document's boundary is not the one to show, as its chunk failed: what the server wrote is replaced, not hydrated. */
  let replaced = false
  /** `later`: the tree of a data-only page, painted with `update` once `tree` hydrated, unless the navigator painted first. */
  const render = async (
    route: ResolvedRoute,
    tree: (navigator: Navigator) => RenderTree,
    error?: ErrorPageProps,
    boundary = false,
    later?: RenderTree,
  ) => {
    const hydrates = hydrating && !replaced
    if (replaced) setRootHTML("")
    const takeover = hydrates && adapter.hydrationCanBeAborted === true ? replacingAdapter(adapter) : undefined
    const driven = takeover?.adapter ?? adapter
    let navigatorPainted = false
    const watched: AdapterClientEntry = later
      ? {
          ...driven,
          update: (ctx) => {
            navigatorPainted = true
            return driven.update(ctx)
          },
        }
      : driven
    const navigator = createNavigator({
      ...navigatorOptions,
      drops: valuesAt,
      adapter: watched,
      route,
      error,
      boundary,
      hydrated: hydrates,
      popped,
    })
    if (!history) removeEventListener("popstate", onPop)
    onNavigator?.(navigator)
    setNavigateTarget({ navigator, href: createHref(named, baseURL, trailingSlash), origin: url.href })
    setIslandHost({ route: () => navigator.currentRoute, navigator })
    setFunctionPage(functionPageOf(navigator))
    setErrorStore(app.error)
    const context: ClientContext = {
      url,
      route: navigator.currentRoute,
      tree: navigatorOptions.keepAlive?.paint(tree(navigator), navigator.currentRoute, payload) ?? tree(navigator),
      payload,
      head: app.head,
      app,
      navigator,
      baseURL: `${baseURL.replace(/\/+$/, "")}/`,
      href: createHref(named, baseURL, trailingSlash, isHashHistory(history)),
      root,
      setRootHTML,
    }
    if (!error) {
      await app.hooks
        .callHook("page:data", { route, data: (payload.reads ?? {}) as Record<string, Record<string, unknown>> })
        .catch(logError)
      await app.hooks.callHook("page:start", route).catch(logError)
    }
    try {
      const painting = timed(
        "navigation",
        route.path,
        () => (hydrates ? adapter.hydrate(context) : adapter.mount(context)),
        { phase: hydrates ? "hydrate" : "mount" },
      )
      handOverClicks(navigator, clicks, takeover !== undefined || !hydrates || resumed)
      await (takeover ? hydratedOrReplaced(painting, takeover) : painting)
      heldHead?.release()
      if (later && !navigatorPainted) {
        app.asyncData.endHydration()
        const { keepAlive } = navigatorOptions
        const settled = () => keepAlive?.settled()
        const painted = adapter.update({
          ...context,
          tree: keepAlive?.paint(later, navigator.currentRoute, payload) ?? later,
        })
        void Promise.resolve(painted).then(settled, settled)
        await painted
      }
    } catch (raw) {
      heldHead?.release()
      app.asyncData.endHydration()
      removeSpaLoader()
      if (error || errorPage === undefined) {
        navigatorReady(navigator, false)
        throw raw
      }
      reportClientError(app, raw, { render: true })
      await app.hooks.callHook("app:mounted", app).catch(logError)
      restoreReloadState(app)
      navigatorReady(navigator)
      return
    }
    app.asyncData.endHydration()
    removeSpaLoader()
    takeClicks(navigator)
    if (document.querySelector(ISLAND_ELEMENT)) connectIslands(app)
    await app.hooks.callHook("app:mounted", app).catch(logError)
    restoreReloadState(app)
    navigatorReady(navigator)
    if (!error) await app.hooks.callHook("page:finish", route).catch(logError)
    if (hydrating && !error && !takeover?.called()) {
      const redirected = app.asyncData.redirected()
      if (redirected)
        return void navigateToHref(redirected.to, {
          replace: true,
          external: isExternal(redirected.to, url.href),
        }).catch(logError)
    }
    pageShown(error ? undefined : `${shownURL.pathname}${shownURL.search}`, true)
  }
  const renderError = (props: ErrorPageProps) => {
    payload.error = props
    return render(
      errorRoute(url),
      () => (resumed ? { components: [] } : errorTree(errorPage, toHamurError(props), props, app.error!.clear)),
      props,
    )
  }

  if (payload.error) {
    await documents?.(payload).catch(logError)
    if (errorPage !== undefined || (resumed && loadErrorPage)) await renderError(payload.error as ErrorPageProps)
    return
  }

  const showStartError = async (raw: unknown) => {
    earlyReads.abort()
    logShownError(raw)
    const error = toPageError(raw)
    await app.hooks.callHook("page:error", error).catch(logError)
    const route = matchedRouteName(createRouteTable(routes, baseURL), url.pathname)
    return renderError({
      ...error.toJSON(),
      url: stripBase(url.pathname, baseURL) ?? url.pathname,
      ...(route === undefined ? {} : { route }),
    })
  }
  /** The 503 to mount when the guard tripped; `undefined` after a reload. */
  const chunkFailed = async (raw: Error): Promise<HamurError | undefined> => {
    const reload = chunkErrorsMode() !== "manual" && reserveChunkReload(location.href)
    await callChunkError(app.hooks, { error: raw, url: location.href, stage: "startup", reload })
    if (reload) return void loadReserved()
    if (hydrating || errorPage === undefined) throw raw
    return createError({ status: 503, message: CHUNK_FAILED_MESSAGE, cause: raw })
  }

  const served = hydrating ? servedBoundary(payload) : undefined
  const appRule = (path: string) =>
    features.routeRules?.matchAppRule(paths?.rules, path, pathsCaseSensitive(paths)) ?? {}
  const page = createRouteTable(routes, baseURL, appRule).match(url.pathname)
  const lost = page
    ? undefined
    : createNotFoundTable(
        routes,
        baseURL,
        notFound,
        served?.id === ROOT_NOT_FOUND_ID ? "root" : notFoundMode,
        appRule,
      ).match(url.pathname)
  const match = page ?? lost?.match
  if (!match || (lost && hydrating && !served)) return
  const { chain } = match
  const outletId = lost ? outletNotFoundId(chain) : undefined
  const servedAt = !served ? -1 : served.id === outletId ? chain.length : boundaryIndex(chain, served.id)
  if (served && servedAt === -1)
    return errorPage === undefined && !(resumed && loadErrorPage) ? undefined : renderError(served.error)
  const boundaries = resumed ? [] : startBoundaries(match.chain)
  const runsLoads = hydrating ? Array.isArray(payload.omitted) && payload.omitted.length > 0 : !isPrerenderedData()
  const middlewareBefore = middlewareAdditions()
  const middlewareChanged = () => hasRouteMiddleware(middleware, app) || middlewareAdditions() !== middlewareBefore
  /** The reads no code of the app or the page comes before, sent beside the page's modules. */
  const sentEarly =
    !hydrating && [...chain, ...Object.values(layouts)].some((entry) => entry.reads)
      ? Promise.resolve(readsOf(features)).then((reads) =>
          !page || page.rule?.scripts === false || middlewareChanged()
            ? undefined
            : reads?.startEarly({
                match: page,
                slots: slotLoads(page, undefined, true),
                layouts,
                rule: toResolvedRoute(url, page, []).meta.layout,
                layoutOf: (meta) => layoutName(meta, layouts),
                placeOf: (part) => toResolvedRoute(url, part, []),
                codec: customSearchCodec() !== undefined,
                routes: named,
                baseURL,
                origin: url.href,
                runtimeConfig: () => runtimeConfigOf(app),
                signal: earlyReads.signal,
              }),
        )
      : undefined
  sentEarly?.catch(() => {})
  // Beside the page's modules, so the loads below wait for no request of their own.
  if (runsLoads && (layoutLoaders?.length || hasLoaders(chain))) Promise.resolve(loadsOf(features)).catch(() => {})
  let modules
  try {
    modules = resumed ? [] : await loadModules(match.chain)
  } catch (raw) {
    if (!isChunkError(raw)) throw raw
    const error = await chunkFailed(raw)
    return error && showStartError(error)
  }
  let route = lost && !chain.length ? errorRoute(url) : toResolvedRoute(url, match, modules)
  let tree: RenderTree
  let later: RenderTree | undefined
  let boundary = served
  let styles: Promise<void> | undefined
  /** Links the stylesheets of this page in place of those of the page the document was written for, as a navigation does. */
  const linkStyles = async (): Promise<void> => {
    const assets = createAssets({
      app,
      baseURL,
      trailingSlash: trailingSlash ?? "ignore",
      cssURL,
      subresource,
      prefetchPreloadTags,
      appPathname: (shown) => stripBase(shown.pathname, baseURL) ?? shown.pathname,
      appRule,
    })
    let urls: string[]
    try {
      const layout = layoutName(route.meta, layouts)
      urls = await assets.targetCss(chain, layout, slotEntryNames(match))
      const missed =
        lost &&
        (await cssURL(chain.length ? `outlet-not-found/${chain.at(-1)!.name}` : `not-found/${ROOT_NOT_FOUND_ID}`))
      if (missed && !urls.includes(missed)) urls.push(missed)
      await assets.addStyles(0, urls, layout)
    } catch (error) {
      return logError(error)
    }
    assets.settleStyles(0, urls)
  }
  const caught = boundaryCatch(match.chain)
  const clearError = (options?: ClearErrorOptions) => app.error!.clear(options)
  try {
    if (page && (!hydrating || served)) await refuseUnlisted(page, fixedParams, caught)
    route = resumed ? resumedRoute(route, payload.route) : await resolveSearch(route, modules, caught)
    if (hydrating && payload.layout !== undefined) route.meta.layout = payload.layout as typeof route.meta.layout
    let shownTo = served ? servedAt : match.chain.length
    const layoutChain = (): LazyRoute[] => {
      const layoutId = layoutName(route.meta, layouts)
      const name = layoutId !== undefined && layoutLoaders?.includes(layoutId) ? `layout:${layoutId}` : undefined
      return name
        ? [
            {
              name,
              path: "/",
              component: async () => ({}),
              hasLoader: true,
              children: [],
              ...(layoutSharedLoaders?.[layoutId!] ? { sharedLoader: layoutSharedLoaders[layoutId!] } : {}),
            },
          ]
        : []
    }
    let layoutRecords = layoutChain()
    let unread: UnreadPart[] = []
    if (payload.parts !== undefined) {
      unread = await fillParts((payload.reads ??= {}) as ReadValues, payload.parts, readPart)
      delete payload.parts
      if (unread.length && isPrerenderedData()) throw staticPartError(unread)
      for (const line of unreadLines(unread)) logClient("warn", `[hamur] ${line}; its read runs in the browser`)
    }
    const omitted = hydrating && Array.isArray(payload.omitted) ? (payload.omitted as string[]) : []
    const signal = new AbortController().signal
    const loaderRecords = () => [...layoutRecords, ...match.chain.slice(0, shownTo)]
    const runChain = (
      records: LazyRoute[],
      kept: Set<string>,
      held: Record<string, unknown>,
      context: RouteContextValues,
      input: Pick<typeof route, "params" | "search"> = route,
    ): Promise<DataResult> => {
      const loads = loadsOf(features)
      if (!loads) return Promise.resolve({ type: "data", data: {} })
      const options: Parameters<NonNullable<ClientFeatures["loads"]>["chainData"]>[0] = {
        chain: records,
        kept,
        held: (name) => held[name],
        context: {
          params: input.params,
          query: route.query,
          search: input.search,
          url,
          route,
          setHeaders: () => {},
          runtimeConfig: runtimeConfigOf(app) as never,
          signal,
          context,
          draft: previewDraft(app),
        },
        routes: named,
        baseURL,
        origin: url.href,
        shown: shownURL,
      }
      return loads instanceof Promise ? loads.then((part) => part.chainData(options)) : loads.chainData(options)
    }
    const loadChain = (kept: Set<string>, held: Record<string, unknown>, context: RouteContextValues) =>
      isPrerenderedData()
        ? fetchData(payloadURL(baseURL, match.path), undefined, undefined, undefined, readPart).then(withEveryPart)
        : runChain(loaderRecords(), kept, held, context)
    /** Each slot's loaders beside the main chain's, with the slot's own params and search; `only` limits the runs to those names, the rest read from `held`. */
    const loadSlotData = (held: Record<string, unknown>, context: RouteContextValues, only?: string[]) =>
      Promise.all(
        slotLoads(match, shownTo)
          .filter((slot) => !only || slot.match.chain.some((record) => only.includes(record.name)))
          .map(async (slot) => {
            const kept = new Set(
              only ? slot.match.chain.map((record) => record.name).filter((name) => !only.includes(name)) : [],
            )
            return {
              slot,
              result: await runChain(slot.match.chain, kept, held, context, await slotInput(url, slot.match)),
            }
          }),
      )
    const failedSlots: Array<{ slot: SlotLoad; route: string | undefined; error: unknown }> = []
    /** False when the page was left for a redirect or a reload; a slot whose owner is at or after a caught failure is not shown, so its result is dropped. */
    const slotData = async (pending: ReturnType<typeof loadSlotData>): Promise<boolean> => {
      for (const { slot, result } of await pending) {
        if (caught.failure && slot.owner >= caught.failure.index) continue
        if (result.type === "error") failedSlots.push({ slot, route: result.route, error: result.error })
        if (result.type === "redirect") replaceDocument(assertNotSelf({ to: appTarget(result.to, true) }, url).to)
        if (result.type === "rewrite") refuseRewrite(result.to)
        if (result.type === "reload") reloadApp()
        if (result.type !== "data" && result.type !== "error") return false
        payload.data = { ...(payload.data as Record<string, unknown> | undefined), ...result.data }
        if (result.reads) payload.reads = { ...(payload.reads as Record<string, unknown> | undefined), ...result.reads }
      }
      return true
    }
    if (omitted.length) {
      const omittedContext = createRouteContextValues("hydrating an omitted loader")
      const slotsOmitted = loadSlotData(
        (payload.data ?? {}) as Record<string, unknown>,
        omittedContext,
        isPrerenderedData() ? [] : omitted,
      )
      slotsOmitted.catch(() => {})
      const keep = [
        ...layoutRecords.map((entry) => entry.name),
        ...match.chain.slice(0, shownTo).map((entry) => entry.name),
      ].filter((name) => !omitted.includes(name))
      const result = await loadChain(new Set(keep), (payload.data ?? {}) as Record<string, unknown>, omittedContext)
      if (result.type === "redirect") return replaceDocument(assertNotSelf({ to: appTarget(result.to, true) }, url).to)
      if (result.type === "rewrite") return refuseRewrite(result.to)
      if (result.type === "reload") return void reloadApp()
      if (result.type === "error") throw result.error
      const data = (payload.data ?? {}) as Record<string, unknown>
      for (const name of omitted) if (name in result.data) data[name] = result.data[name]
      payload.data = data
      if (result.deps) payload.deps = { ...(payload.deps as Record<string, string[]> | undefined), ...result.deps }
      if (result.urlReads)
        payload.urlReads = { ...(payload.urlReads as Record<string, unknown> | undefined), ...result.urlReads }
      if (!(await slotData(slotsOmitted))) return
    }
    if (hydrating && unread.length) {
      const asked = await (
        await readsOf(features)
      )?.readUnread({
        chain: match.chain.slice(0, shownTo),
        layout: layoutName(route.meta, layouts),
        layouts,
        params: route.params,
        search: route.search,
        match,
        slots: slotLoads(match, shownTo, true),
        url,
        shown: shownURL,
        signal,
        routes: named,
        baseURL,
        runtimeConfig: () => runtimeConfigOf(app),
        reads: payload.reads as ReadValues,
        levels: new Set(unread.map(({ level }) => level)),
      })
      if (asked) {
        const { result } = asked
        if (result.type === "redirect")
          return replaceDocument(assertNotSelf({ to: appTarget(result.to, true) }, url).to)
        if (result.type === "rewrite") return refuseRewrite(result.to)
        if (result.type === "reload") return void reloadApp()
        if (result.type === "error") throw result.error
        payload.reads = { ...(payload.reads as ReadValues), ...result.reads }
        if (!(await slotData(Promise.resolve(asked.slots)))) return
      }
    }
    if (hydrating && isPrerenderedData() && pending.size) {
      const held = (payload.data ?? {}) as Record<string, unknown>
      void fillShellHoles(held, pending, async (names) => {
        const holeContext = createRouteContextValues("filling the holes of a shell")
        const records = loaderRecords()
        const slotsRun = loadSlotData(held, holeContext, names)
        slotsRun.catch(() => {})
        const results = [
          await runChain(
            records,
            new Set(records.map((record) => record.name).filter((name) => !names.includes(name))),
            held,
            holeContext,
          ),
          ...(await slotsRun).map(({ result }) => result),
        ]
        const run: HoleRun = { values: {}, errors: new Map() }
        for (const result of results) {
          if (result.type === "data") Object.assign(run.values, result.data)
          if (result.type !== "error") continue
          Object.assign(run.values, result.data)
          if (result.route === undefined) run.failure ??= result.error
          else run.errors.set(result.route, result.error)
        }
        return run
      }).catch(logError)
    }
    if (!hydrating) {
      const routeContext = createRouteContextValues()
      const target = chain.length
        ? await runMiddleware(
            middleware,
            modules,
            route,
            undefined,
            { state: app.state, app, context: routeContext },
            caught,
          )
        : undefined
      if (target === false) throw abortedError(url.pathname)
      if (isRewrite(target)) return refuseRewrite(rewriteAppPath(target, named))
      if (target) return replaceDocument(startTarget(target, named, baseURL, url, shownURL))
      layoutRecords = layoutChain()
      // `200.html` names no route, and a host may answer with the document of another page.
      if (payload.route !== route.name) styles = linkStyles()
      if (caught.failure) shownTo = caught.failure.index
      const layout = layoutName(route.meta, layouts)
      const shownChain = match.chain.slice(0, shownTo)
      const readingSlots = slotLoads(match, shownTo, true)
      const reads = [
        layout === undefined ? undefined : layouts[layout],
        ...shownChain,
        ...readingSlots.flatMap((slot) => slot.match.chain),
      ].some((entry) => entry?.reads)
        ? await readsOf(features)
        : undefined
      const load = () =>
        layoutRecords.length || hasLoaders(shownChain) || (isPrerenderedData() && slotLoads(match, shownTo).length)
          ? loadChain(new Set(), {}, routeContext)
          : undefined
      const loadSlots = () => loadSlotData({}, routeContext, isPrerenderedData() ? [] : undefined)
      let slotsLoading: ReturnType<typeof loadSlotData>
      let result: DataResult | undefined
      if (reads) {
        const loading = load()
        loading?.catch(() => {})
        const sent = await sentEarly?.catch(() => undefined)
        // A middleware the page's module added has just run, and may have changed who asks and removed itself.
        const changed = middlewareChanged()
        if (changed) earlyReads.abort()
        const started = await reads.startReads({
          chain: shownChain,
          layout,
          layouts,
          params: route.params,
          search: route.search,
          match,
          lost: lost !== undefined,
          slots: readingSlots,
          url,
          shown: shownURL,
          signal,
          routes: named,
          baseURL,
          runtimeConfig: () => runtimeConfigOf(app),
          loading,
          payloadFile: () =>
            fetchPayload(payloadURL(baseURL, match.path), signal, undefined, readPart).then(withEveryPart),
          loadSlots,
          slotInput: (slot) => slotInput(url, slot.match),
          early: sent,
          changed,
        })
        result = started.result
        slotsLoading = Promise.resolve(started.slots)
        valuesAt = started.drops ?? valuesAt
        if (!isPrerenderedData()) payload.loadedAt = started.loadedAt
      } else {
        slotsLoading = loadSlots()
        slotsLoading.catch(() => {})
        result = await load()
      }
      earlyReads.abort()
      if (result) {
        if (result.type === "redirect")
          return replaceDocument(assertNotSelf({ to: appTarget(result.to, true) }, url).to)
        if (result.type === "rewrite") return refuseRewrite(result.to)
        if (result.type === "reload") return void reloadApp()
        if (result.type === "error") {
          const failed = result
          if (
            !caught.take(
              match.chain.findIndex((entry) => entry.name === failed.route),
              failed.error,
            )
          )
            throw failed.error
          result = { type: "data", data: failed.data ?? {}, ...(failed.reads ? { reads: failed.reads } : {}) }
        }
        payload.data = result.data
        if (result.reads) payload.reads = result.reads
        if (result.deps) payload.deps = result.deps
        if (result.urlReads) payload.urlReads = result.urlReads
        if (result.status !== undefined) payload.status = result.status
      }
      if (!(await slotData(slotsLoading))) return
      if (lost && !caught.failure) caught.failure = { index: chain.length, error: createError({ status: 404 }) }
      if (caught.failure) {
        const failing = caught.failure
        const shownAt =
          failing.index < chain.length ? await settleBoundary(boundaries, failing.index, failing.error) : failing.index
        if (shownAt === undefined) throw failing.error
        caught.failure = { index: shownAt, error: failing.error }
      }
      if (caught.failure) {
        shownTo = caught.failure.index
        logShownError(caught.failure.error)
        const error = toPageError(caught.failure.error)
        callAppError(app, error, "navigation")
        await app.hooks.callHook("page:error", error).catch(logError)
        boundary = {
          id: failureId(chain, shownTo, error.status, boundaries[shownTo]),
          error: {
            ...error.toJSON(),
            url: stripBase(url.pathname, baseURL) ?? url.pathname,
            ...(lost ? {} : { route: chain.at(-1)!.name }),
          },
        }
        payload.status = error.status
        payload.boundary = boundary
      }
    }
    setFilesHead(app.head, match.chain.at(-1)?.files)
    setHeadNoindex(match.rule?.noindex === true)
    const heads = metaHeads(route)
    if (loaderRecords().some((record) => record.hasLoader && record.sharedLoader)) {
      heads.push(
        ...((await features.loads?.chainHeads(loaderRecords(), (payload.data ?? {}) as Record<string, unknown>, {
          params: route.params,
          query: route.query,
          search: route.search,
          url,
          route,
          setHeaders: () => {},
          runtimeConfig: runtimeConfigOf(app) as never,
          signal,
          context: createRouteContextValues(),
        })) ?? []),
      )
    }
    if (heads.length) {
      setRouteHeads(app.head, heads)
      if (!hydrating) app.head.apply()
    }
    if (resumed) tree = { components: [] }
    else {
      const [layout, rootComponent, templates, slots] = await Promise.all([
        loadLayout(route.meta, layouts),
        loadAppRoot(appRootOf(appRoot, route.meta)),
        loadTemplates(match.chain),
        loadSlots(match, true, startBoundaries),
        keepAliveFor(route.meta),
      ])
      if (hydrating && served && servedAt < chain.length) {
        const shownAt = await settleBoundary(boundaries, servedAt, toHamurError(served.error))
        replaced =
          shownAt !== servedAt || failureId(chain, servedAt, served.error.status, boundaries[servedAt]) !== served.id
        if (shownAt === undefined) return renderError(served.error)
        shownTo = shownAt
      }
      const slotErrors = { ...(payload.slotErrors as SlotErrors | undefined) }
      for (const loaded of slots) {
        const { slot } = loaded
        const key = slotKey(match, slot)
        const sent = slotErrors[key]
        const failed = failedSlots.find((entry) => entry.slot === slot)
        if (!slot.match || (!sent && !failed)) continue
        const routes = slot.match.chain
        const shown = await slotFailure(
          loaded,
          failed ? routes.findIndex((entry) => entry.name === failed.route) : boundaryIndex(routes, sent!.id),
          failed ? failed.error : toHamurError(sent!.error),
          stripBase(url.pathname, baseURL) ?? url.pathname,
        )
        if (shown && shown.id === sent?.id && !failed) continue
        replaced = hydrating
        if (!shown) {
          if (failed) throw failed.error
          return renderError(sent!.error)
        }
        slotErrors[key] = failed ? shown : { id: shown.id, error: sent!.error }
        if (!failed) continue
        logShownError(failed.error)
        const error = toPageError(failed.error)
        callAppError(app, error, "navigation")
        await app.hooks.callHook("page:error", error).catch(logError)
      }
      if (Object.keys(slotErrors).length) payload.slotErrors = slotErrors
      const states = { errors: slotErrors, clearError }
      const shown = boundary
      if (lost && shown && shown.id === outletId)
        tree = notFoundTree(
          match,
          modules,
          layout,
          rootComponent,
          boundaries,
          await loadNotFound(lost),
          shown.error,
          clearError,
        )
      else
        tree = shown
          ? boundaryTree(match, modules, layout, rootComponent, boundaries, shownTo, shown.error, clearError)
          : renderTree(match, modules, layout, rootComponent, boundaries, templates, route)
      tree = withOutlets(tree, match, slots, route, undefined, states)
      const dataOnlyAt =
        hydrating && typeof payload.dataOnly === "string"
          ? chain.findIndex((entry) => entry.name === payload.dataOnly)
          : -1
      if (dataOnlyAt !== -1) {
        later = tree
        tree = withOutlets(
          dataOnlyTree(
            match,
            modules,
            layout,
            rootComponent,
            boundaries,
            templates,
            route,
            dataOnlyAt,
            await loadPending(chain[dataOnlyAt]!),
          ),
          match,
          slots,
          route,
          undefined,
          states,
        )
      }
    }
    await documents?.(payload)
  } catch (raw) {
    if (isChunkError(raw)) {
      const error = await chunkFailed(raw)
      return error && showStartError(error)
    }
    if (hydrating || errorPage === undefined) throw raw
    return showStartError(raw)
  }
  await styles
  await render(route, () => tree, undefined, boundary !== undefined, later)
}

/** A line for each payload part of `unread`. */
const unreadLines = (unread: UnreadPart[]): string[] =>
  [...new Map(unread.map((entry) => [entry.hash, entry])).values()].map(
    ({ hash, error }) =>
      `the payload part ${hash} of this page could not be read (${error instanceof Error ? error.message : String(error)})`,
  )

const staticPartError = (unread: UnreadPart[]) =>
  createError({
    status: 503,
    message: `${unreadLines(unread).join("; ")}; a static build has no server to ask instead`,
  })

/** The answer of a payload file on a static build; throws the 503 of the parts that could not be read. */
function withEveryPart(file: DataResult): DataResult {
  if (file.type === "reload" && file.unread) throw staticPartError(file.unread)
  return file
}

/** `route` with the `meta`, `params` and `search` the server wrote into `payload.route` for a resumable adapter. */
function resumedRoute(route: ResolvedRoute, written: unknown): ResolvedRoute {
  const { meta, params, search } = (typeof written === "object" && written !== null ? written : {}) as {
    meta?: ResolvedRoute["meta"]
    params?: ResolvedRoute["params"]
    search?: ResolvedRoute["search"]
  }
  return { ...route, meta: { ...route.meta, ...meta }, ...(params ? { params } : {}), ...(search ? { search } : {}) }
}

/** The route boundary the server rendered in the document, from `payload.boundary`. */
function servedBoundary(payload: Payload): { id: string; error: ErrorPageProps } | undefined {
  const boundary = payload.boundary as { id?: unknown; error?: unknown } | undefined
  return typeof boundary?.id === "string" && typeof boundary.error === "object" && boundary.error !== null
    ? { id: boundary.id, error: boundary.error as ErrorPageProps }
    : undefined
}
