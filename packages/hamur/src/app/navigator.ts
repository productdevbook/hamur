import type { Payload, RenderTree, ResolvedRoute } from "../adapter/types.ts"
import { fetchData, getCacheDropper, isPrerenderedData, payloadURL, setCacheDropper, type DataResult } from "./data.ts"
import { dropPrimedReads, getFunctionPage, setFunctionPage, type FunctionPage } from "./function-page.ts"
import { toPageError, type HamurError } from "./error.ts"
import { logClient } from "./client-log.ts"
import { reloadApp } from "./reload.ts"
import { callAppError, logRenderFailure, logShownError, setRenderFailureHandler } from "./client-error.ts"
import type { AppErrorSource } from "../shared/client-reports.ts"
import { redirectHold, statusNote } from "./client-loader.ts"
import type { HeadInput } from "./head.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { createPageProbe, emptyClientPaths, nativeReason, type PageProbe } from "./client-paths.ts"
import { createHref, locationHref, withBase, type RouteLocation } from "./location.ts"
import { getReroute, rerouteInput, rerouteOrigin, rerouteOutput } from "../shared/reroute.ts"
import { resolveRelative, setLinkCheck } from "./link.ts"
import { createLinkCheck } from "./link-check.ts"
import { matchRoute } from "./route-paths.ts"
import { createLinkMarks } from "./link-pending.ts"
import { runMiddleware } from "./middleware.ts"
import { timed, timedEnd } from "./timing.ts"
import { createRouteContextValues } from "./route-context.ts"
import { createDataCache, type PrefetchResult } from "./prefetch.ts"
import { assertSameOrigin, isRewrite, redirect as redirectTo, resolveRedirect } from "./redirect.ts"
import { createRouteLookup, type AfterEachHook, type NavigationGuard, type RouterErrorHandler } from "./router-api.ts"
import { MalformedPathError } from "../router/index.ts"
import { appTarget, externalTargetError, isExternal, slashForm, stripBase } from "../shared/url.ts"
import {
  createRouteTable,
  errorRoute,
  layoutName,
  appRootOf,
  loadAppRoot,
  loadBoundaries,
  loadTemplates,
  loadLayout,
  loadModules as importModules,
  metaHeads,
  pendingTree,
  renderTree,
  toResolvedRoute,
  resolveSearch,
  loadSlots,
  matchIntercept,
  type LazyRoute,
  type RouteTable,
  type TableMatch,
  type PageModule,
  type ShouldRefreshArgs,
} from "./routes.ts"
import { searchCodecFor } from "./search-codec.ts"
import { trimSearch, trimSearchSync } from "./search-query.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { createRouteAnnouncer, disposeAnnouncers } from "./announcer.ts"
import { appHistory, isHashHistory } from "./history.ts"
import { appRoots, bundleAppId, nearestRoot, scopedApp } from "../shared/app-id.ts"
import { asyncDataKeys, type HandlerReference } from "./async-data.ts"
import { automatically, isAutomatic, isOnline } from "./online.ts"
import type { PageHookInfo } from "./hooks.ts"
import { isViewTransitionCall } from "./view-transition-option.ts"
import { featureOf, FEATURE_CHUNKS } from "./features.ts"
import { trustedHTML } from "./trusted.ts"
import type { NavigatorHost } from "./navigator-host.ts"
import type { Refresh } from "./navigator-refresh.ts"
import type { Shallow } from "./navigator-shallow.ts"
import type { ShowIntercept } from "./navigator-intercept.ts"
import type { ShowPending } from "./navigator-pending.ts"
import { createScrollFocus } from "./navigator-scroll-focus.ts"
import { createForms } from "./navigator-forms.ts"
import {
  createPagePrefetch,
  createPrefetch,
  type PagePrefetchContext,
  type PrefetchState,
} from "./navigator-prefetch.ts"
import { createViewTransitions } from "./navigator-view-transition.ts"
import { createRouteGuards } from "./navigator-route-guards.ts"
import { createBlockers } from "./navigator-blockers.ts"
import { createUnload } from "./navigator-unload.ts"
import { createNavigate, type Run } from "./navigator-navigate.ts"
import { createPayload, everyParam, underRuns } from "./navigator-payload.ts"
import { createErrors } from "./navigator-errors.ts"
import { createClicks } from "./navigator-clicks.ts"
import {
  browserHistory,
  checkedState,
  createHistory,
  entryState,
  newKey,
  sameState,
  type EntryState,
  type EntryType,
} from "./navigator-history.ts"
import { createSwap, sameParams } from "./navigator-swap.ts"
import { createAssets } from "./navigator-assets.ts"
import { setLayoutTarget } from "./page-layout.ts"
import {
  setNavigationHookTarget,
  navigationHookTarget,
  type AfterNavigateHook,
  type BeforeNavigateHook,
  type NavigateHook,
  type NavigationType,
} from "./navigation.ts"
import { publicPathOf } from "../shared/public-url.ts"
import { createAttempts, register, runRouteHooks, stayChanged, type Registered } from "./navigator-attempts.ts"
import type { NavigateState } from "./navigator-navigate-state.ts"
import { createRepaint, type RepaintContext } from "./navigator-repaint.ts"
import { createSlots } from "./navigator-slots.ts"
import type {
  Attempt,
  GoOptions,
  HookChain,
  Intercepted,
  NavigateOptions,
  NavigationState,
  Navigator,
  NavigatorOptions,
  PaintedPage,
} from "./navigator-types.ts"

export type {
  Attempt,
  DataCacheOptions,
  GoOptions,
  HookChain,
  Intercepted,
  NavigateOptions,
  NavigationState,
  Navigator,
  NavigatorOptions,
  Outcome,
  PaintedPage,
  PendingGate,
  PendingStart,
  PopControl,
} from "./navigator-types.ts"

/** The page's answer; `undefined` when it exports no rule. */
function askPage(page: PageModule | undefined, args: ShouldRefreshArgs): boolean | undefined {
  return typeof page?.shouldRefresh === "function" ? page.shouldRefresh(args) : undefined
}

const functionPages = new WeakMap<Navigator, FunctionPage>()
const readiness = new WeakMap<Navigator, (mounted: boolean) => void>()

/** `start` calls it after `app:mounted` (`mounted`, which also runs the `enter` hooks) or after a first render that failed with no error page, so a throwing `app:mounted` hook cannot hold `isReady()`. */
export function navigatorReady(navigator: Navigator, mounted = true): void {
  readiness.get(navigator)?.(mounted)
}

const clickTakers = new WeakMap<Navigator, (held?: MouseEvent) => boolean>()

/** The navigator takes link clicks from now on while the first page hydrates, starting with `held`; false when it did not take `held`. */
export function takeClicks(navigator: Navigator, held?: MouseEvent): boolean {
  return clickTakers.get(navigator)?.(held) ?? false
}

const isLocation = (value: unknown): value is RouteLocation =>
  typeof value === "object" && value !== null && typeof (value as { name?: unknown }).name === "string"

const now = () => globalThis.performance?.now() ?? Date.now()
const noop = () => {}

type Where = { href_matches?: string; not?: { or: Where[] } }
type PatternClass = new (input: string, base: string) => { test(input: string): boolean }

/** A link the document's speculation rules select, where the browser supports them; rules it cannot read select nothing. */
export function speculated(anchor: Element): boolean {
  if (
    !anchor.hasAttribute("data-hamur-reload") &&
    !anchor.getAttribute("rel")?.toLowerCase().split(/\s+/).includes("external")
  )
    return false
  const Pattern = (globalThis as unknown as { URLPattern?: PatternClass }).URLPattern
  const script =
    Pattern &&
    anchor.getAttribute("data-hamur-prefetch") !== "none" &&
    typeof HTMLScriptElement !== "undefined" &&
    HTMLScriptElement.supports?.("speculationrules") === true
      ? document.querySelector('script[type="speculationrules"]')
      : null
  if (!script) return false
  try {
    const rules = JSON.parse(script.textContent ?? "") as Record<string, Array<{ where: { and: Where[] } }>>
    const and = (rules.prefetch ?? rules.prerender)![0]!.where.and
    const href = (anchor as HTMLAnchorElement).href
    const matches = (pattern: string) => new Pattern!(pattern, document.baseURI).test(href)
    return (
      matches(and[0]!.href_matches!) &&
      !and.at(-1)!.not!.or.some((entry) => entry.href_matches !== undefined && matches(entry.href_matches))
    )
  } catch {
    return false
  }
}

/** The navigator's side of a server function call, which the client entry hands to `setFunctionPage`. */
export function functionPageOf(navigator: Navigator): FunctionPage | undefined {
  return functionPages.get(navigator)
}

/** `handlerState` belongs to the document it came with: no page the navigator commits carries it. */
function withoutFormState(payload: Payload): Payload {
  const { handlerState: _handlerState, ...rest } = payload
  return rest
}

/** A string matches itself and, without a `?`, every URL dependency whose part before `?` it is. */
function stringMatcher(key: string): (dependency: string) => boolean {
  if (key.includes("?")) return (dependency) => dependency === key
  return (dependency) =>
    dependency === key || (dependency.includes("?") && dependency.slice(0, dependency.indexOf("?")) === key)
}

/** `ClientContext.setRootHTML`, which writes `root` and nothing else, through the `hamur` policy. */
export function rootHTMLWriter(root: Element): (html: string) => void {
  return (html) => {
    root.innerHTML = trustedHTML(html) as string
  }
}

export function createNavigator({
  routes: entryRoutes,
  fixedParams,
  discovery,
  layouts = {},
  layoutLoaders = [],
  layoutSearchKeys = {},
  layoutSharedLoaders = {},
  appRoot,
  middleware = [],
  baseURL,
  adapter,
  root,
  setRootHTML = rootHTMLWriter(root),
  payload,
  app,
  route: initialRoute,
  errorPage,
  error: initialError,
  boundary: initialBoundary = false,
  fetch: fetcher,
  paths = emptyClientPaths(),
  trailingSlash = "ignore",
  cssURL,
  subresource,
  publicPath = publicPathOf(baseURL, "/_hamur/"),
  readPart: documentParts,
  data: dataOptions = {},
  offlineRetry = false,
  dataPrefetch = true,
  prefetchPreloadTags = false,
  pageTransition = false,
  layoutTransition = false,
  viewTransition = false,
  keepalive,
  keepAlive: givenKeepAlive,
  features = {},
  loadKeepAliveOutlet,
  navigation,
  hydrated = false,
  resumed = false,
  loadErrorPage,
  history: given,
  scrollBehavior,
  appId = bundleAppId(),
  start,
}: NavigatorOptions): Navigator {
  const scoped = scopedApp(appId)
  const browser = given === undefined
  const hashed = isHashHistory(given)
  /** The navigator touches the document (its events, scroll, focus announcer) only under the browser or the hash history. */
  const dom = browser || hashed
  const focusMode = navigation?.focus ?? "heading"
  const routeAnnouncer = dom ? createRouteAnnouncer(app) : undefined
  const entries = appHistory(given ?? browserHistory(scoped), appId)
  const base = scoped && start ? start.href : entries.location
  /** An `appId` app's page may sit outside its base; there it is at the URL it started at. */
  const appLocation = (): string =>
    scoped && stripBase(new URL(entries.location).pathname, baseURL) === undefined ? base : entries.location
  const origin = new URL(base).origin
  let routes = discovery?.routes ?? entryRoutes
  const named = discovery?.names ?? entryRoutes
  const appRule = (path: string) => features.routeRules?.matchAppRule(paths.rules, path) ?? {}
  let routeTable = createRouteTable(routes, baseURL, appRule)
  const table: RouteTable = { match: (pathname) => routeTable.match(pathname) }
  const layoutRecords = new Map<string, LazyRoute>(
    layoutLoaders
      .filter((name) => Object.hasOwn(layouts, name))
      .map((name) => [
        name,
        {
          name: `layout:${name}`,
          path: "/",
          component: layouts[name]!,
          hasLoader: true,
          children: [],
          ...(layoutSearchKeys[name] ? { searchKeys: layoutSearchKeys[name] } : {}),
          ...(Object.hasOwn(layoutSharedLoaders, name) ? { sharedLoader: layoutSharedLoaders[name] } : {}),
        },
      ]),
  )
  for (const record of layoutRecords.values()) everyParam.add(record)
  const isLayoutRecord = (record: LazyRoute) => layoutRecords.get(record.name.slice("layout:".length)) === record

  /** The routes whose data a page holds, its layout's loader first; an unknown layout has none here and fails where the layout loads. */
  function loaderChain(chain: LazyRoute[], meta: ResolvedRoute["meta"] | undefined): LazyRoute[] {
    let name: string | undefined
    try {
      name = meta && layoutName(meta, layouts)
    } catch {
      name = undefined
    }
    const record = name === undefined ? undefined : layoutRecords.get(name)
    return record ? [record, ...chain] : chain
  }

  /** The page modules of a loader chain, with the index of each page record in it. */
  async function pageModules(chain: LazyRoute[]): Promise<Map<LazyRoute, PageModule>> {
    const pages = chain.filter((record) => !isLayoutRecord(record))
    const modules = await loadModules(pages)
    return new Map(pages.map((record, at) => [record, modules[at]!]))
  }
  const contextBase = `${baseURL.replace(/\/+$/, "")}/`
  const contextHref = createHref(named, baseURL, trailingSlash, hashed)
  const probe = createPageProbe(table, paths, baseURL)
  /** A path below an unread segment may be a page, so a link to it navigates and its file is read first. */
  const hasReroute = getReroute()?.input !== undefined
  const rerouteCache = new Map<string, Promise<string | undefined>>()
  /** `input` of `app/reroute.ts` on `url`; an async answer is kept per path and query for the life of the page, a failed one is not. */
  function rerouteOf(url: URL): string | undefined | Promise<string | undefined> {
    const key = `${url.pathname}${url.search}`
    const kept = rerouteCache.get(key)
    if (kept) return kept
    const answer = rerouteInput(new URL(`${url.origin}${key}`), baseURL)
    if (!(answer instanceof Promise)) return answer
    rerouteCache.set(key, answer)
    answer.catch(() => rerouteCache.delete(key))
    return answer
  }
  const matchPage: PageProbe = (path) =>
    probe(path) ?? (discovery?.unread(path) || hasReroute ? { pattern: path, sameShapeAsServer: true } : undefined)
  const linkCheck =
    (import.meta as { dev?: boolean }).dev === true && browser
      ? createLinkCheck({
          baseURL,
          paths,
          matchPage: (path) =>
            hasReroute
              ? matchPage(path)
              : (probe(path) ??
                (discovery && matchRoute(`${contextBase.slice(0, -1)}${path}`)
                  ? { pattern: path, sameShapeAsServer: false }
                  : undefined)),
          rendered: () => {
            const name = currentRoute?.matched.at(-1)?.name
            const find = (list: LazyRoute[]): string | undefined => {
              for (const record of list) {
                if (record.name === name) return record.file
                const inner = find(record.children)
                if (inner) return inner
              }
              return undefined
            }
            return name === undefined ? undefined : find(routes)
          },
          report: (message) => logClient("warn", message),
          active: false,
        })
      : undefined
  if (linkCheck) setLinkCheck(linkCheck.check)
  const listeners = new Set<() => void>()
  const dataCache = createDataCache({ now })
  /** The kept routes' data each prefetched shared run read; it is used only while the navigation holds the same. */
  /** The data load each navigation runs now, by source; a prefetch of the same source joins it instead of running `load` again. */
  const inFlight = new Map<string, Promise<DataResult>>()
  /** The payload files visible and render links asked for since the page on screen was shown. */
  let visibleFiles = 0
  const sharedPrefetches = new Map<string, { page: string; held: Record<string, unknown>; run: AbortController }>()
  let dropped: Element[] = []
  const cleanups: Array<() => void> = []
  const roots = scoped && dom ? appRoots() : undefined
  if (roots) {
    roots.add(root)
    cleanups.push(() => roots.delete(root))
  }
  const { visibleQueue, chunkQueue, hoverTimers, clearHoverTimers, prefetchChunkGraph, observeAgain, watchLinks } =
    createPrefetch({
      dom,
      hashed,
      baseURL,
      root,
      roots,
      appId,
      dataPrefetch,
      cleanups,
      prefetch,
      listen,
      anchorOf,
      speculated,
      get destroyed() {
        return destroyed
      },
    })

  let state: NavigationState = { state: "idle", pending: false }
  const linkMarks = dom ? createLinkMarks(document, baseURL) : undefined
  let counter = 0
  let navigations = 0
  let committedId = 0
  /** The last tree `update` got is a pending tree. */
  let pendingShown = false
  /** Undefined while the error page or a boundary is on screen. */
  let paintedPage: PaintedPage | undefined
  let controller: AbortController | undefined
  const guards: Array<Registered<NavigationGuard>> = []
  const afterHooks: Array<Registered<AfterEachHook>> = []
  const errorHandlers: Array<Registered<RouterErrorHandler>> = []
  const beforeHooks: Array<Registered<BeforeNavigateHook>> = []
  const navigateHooks: Array<Registered<NavigateHook>> = []
  const afterNavigateHooks: Array<Registered<AfterNavigateHook>> = []
  const waiters = new Set<() => void>()
  const attemptsPart = createAttempts({
    app,
    features,
    navigation,
    dom,
    appId,
    routeAnnouncer,
    linkMarks,
    listeners,
    waiters,
    afterHooks,
    beforeHooks,
    navigateHooks,
    afterNavigateHooks,
    errorHandlers,
    prefetchChunkGraph,
    get destroyed() {
      return destroyed
    },
    get currentRoute() {
      return currentRoute
    },
    get index() {
      return index
    },
    get unloading() {
      return unloading
    },
    get shownPayload() {
      return shownPayload
    },
    get paintedPage() {
      return paintedPage
    },
    get pendingShown() {
      return pendingShown
    },
    get errorPageRendered() {
      return errorPageRendered
    },
    get controller() {
      return controller
    },
    get state() {
      return state
    },
    set state(value) {
      state = value
    },
    get counter() {
      return counter
    },
    set counter(value) {
      counter = value
    },
    get navigations() {
      return navigations
    },
    set navigations(value) {
      navigations = value
    },
    get restoreLanded() {
      return restoreLanded
    },
    set restoreLanded(value) {
      restoreLanded = value
    },
    get replaying() {
      return replaying
    },
    set replaying(value) {
      replaying = value
    },
    get attempt() {
      return attempt
    },
    set attempt(value) {
      attempt = value
    },
    get hookChain() {
      return hookChain
    },
    set hookChain(value) {
      hookChain = value
    },
    get guardChain() {
      return guardChain
    },
    set guardChain(value) {
      guardChain = value
    },
    get unpainted() {
      return unpainted
    },
    set unpainted(value) {
      unpainted = value
    },
    now,
    noop,
    appLocation,
    repaint,
  })
  const {
    settled,
    setState,
    nextId,
    openAttempt,
    settle,
    beforeNavigate,
    onNavigateHooks,
    afterNavigate,
    routeHooks,
    navigationError,
    restoreScreen,
    startPending,
    openPending,
    holdPending,
    cancelPending,
  } = attemptsPart
  const loadType = (
    globalThis.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined
  )?.type
  const first = entryState(entries.state)
  /** A document load of a masked entry shows the mask's page; `start` renders `to` again only for `unmaskOnReload: false` or a back or forward. */
  const unmask = first.hamurMask?.unmaskOnReload === false || loadType === "back_forward" ? first.hamurMask : undefined
  if (first.hamurMask || first.hamurBackground !== undefined)
    entries.replace(entries.location, { ...first, hamurMask: undefined, hamurBackground: undefined })
  let key = first.hamurKey ?? newKey()
  let index = first.hamurIndex ?? 0
  let at = index
  /** The key of the entry the page on screen was committed at; `pushState` entries point to it. */
  let screenKey = key
  let entryType: EntryType = "initial"
  let restoring: number | undefined
  /** Resolves once the popstate of a `restoring` history.go landed (or another popstate came first). */
  let restoreLanded: (() => void) | undefined
  /** A pop the blockers let go after it was undone, and the index it lands on. */
  let replaying: { index: number; landed: () => void; released?: true } | undefined
  /** The entries whose page is a rewrite of their URL, so `useRoute().mask` is the address bar's path. */
  const rewrittenEntries = new Set<string>()
  /** The URL the server rendered: `payload.rewrite` under the base when it rewrote the request, else the location. */
  const startURL =
    typeof payload.rewrite === "string"
      ? new URL(withBase(payload.rewrite, baseURL), appLocation())
      : new URL(appLocation())
  if (typeof payload.rewrite === "string") rewrittenEntries.add(key)
  let rendered = pageOf(startURL.href)
  /** The path and query the data on screen was loaded for: a shallow update moves `rendered` and leaves this. */
  let loadedPage = rendered
  /** The entries a shallow update painted, with the `loadedPage` they show. */
  const shallowEntries = new Map<string, string>()
  const { writeEntry, withEntry, pageURL, writeShallow, showEntryState, watchHistory } = createHistory({
    app,
    entries,
    baseURL,
    scoped,
    browser,
    dom,
    discovery,
    cleanups,
    first,
    loadType,
    rewrittenEntries,
    shallowEntries,
    linkMarks,
    get state() {
      return state
    },
    get destroyed() {
      return destroyed
    },
    get counter() {
      return counter
    },
    get errorPageRendered() {
      return errorPageRendered
    },
    get rendered() {
      return rendered
    },
    get loadedPage() {
      return loadedPage
    },
    get shownPayload() {
      return shownPayload
    },
    get scrolls() {
      return scrolls
    },
    get scrollSlot() {
      return scrollSlot
    },
    get saveScroll() {
      return saveScroll
    },
    get scrollFor() {
      return scrollFor
    },
    get key() {
      return key
    },
    set key(value) {
      key = value
    },
    get index() {
      return index
    },
    set index(value) {
      index = value
    },
    get at() {
      return at
    },
    set at(value) {
      at = value
    },
    get screenKey() {
      return screenKey
    },
    set screenKey(value) {
      screenKey = value
    },
    get entryType() {
      return entryType
    },
    set entryType(value) {
      entryType = value
    },
    get restoring() {
      return restoring
    },
    set restoring(value) {
      restoring = value
    },
    get restoreLanded() {
      return restoreLanded
    },
    set restoreLanded(value) {
      restoreLanded = value
    },
    get replaying() {
      return replaying
    },
    set replaying(value) {
      replaying = value
    },
    get currentRoute() {
      return currentRoute
    },
    set currentRoute(value) {
      currentRoute = value
    },
    get interception() {
      return interception
    },
    set interception(value) {
      interception = value
    },
    appLocation,
    pageOf,
    checkedTarget,
    matchPath,
    onScreen,
    go,
    shallow,
    cancelPending,
    repaint,
  })
  let currentRoute: ResolvedRoute | undefined = initialRoute && withEntry(initialRoute)
  let attempt: Attempt | undefined
  let unloading = false
  let markReady: () => void = () => {}
  const ready = new Promise<void>((resolve) => (markReady = resolve))
  let entered = false
  let hookChain: HookChain | undefined
  /** The chain the guards ask, switched when a page commits, before the route hooks wait for the scroll frame. */
  let guardChain: HookChain | undefined
  const enter = (mounted: boolean) => {
    takingClicks = true
    markReady()
    if (!mounted || entered || destroyed || !currentRoute) return
    entered = true
    linkCheck?.start()
    const route = currentRoute
    appear(route)
    afterNavigate({
      type: "enter",
      from: null,
      to: route,
      willUnload: false,
      complete: Promise.resolve(),
      cancel: noop,
    })
    if (unmask) void go(unmask.to, { replace: true, mask: appLocation(), unmaskOnReload: unmask.unmaskOnReload }, false)
    const initial = hookChain
    if (!initial) return
    void Promise.resolve(initial.loading).then(() => {
      if (!destroyed && hookChain === initial) runRouteHooks(undefined, initial)
    })
  }
  if (!app.hooks) markReady()
  let shownPayload = payload
  const marks = new Map<string, number>()
  let markCount = 0
  const initialMatch = initialError || initialBoundary ? undefined : matchPath(startURL.pathname)
  /** The resumed page's hook chain until its modules loaded. */
  let resumedChain: HookChain | undefined
  let resumePending = resumed
  let layoutRendered = !resumed
  if (initialMatch && currentRoute) {
    paintedPage = {
      names: initialMatch.chain.map((record) => record.name),
      params: currentRoute.params,
      meta: currentRoute.meta,
    }
    const initial: HookChain = {
      records: initialMatch.chain,
      modules: [],
      route: currentRoute,
      search: startURL.search,
    }
    if (resumed) resumedChain = initial
    else {
      initial.loading = loadModules(initial.records, false).then((modules) => void (initial.modules = modules), noop)
      void initial.loading.then(() => (initial.loading = undefined))
    }
    hookChain = initial
    guardChain = initial
  }
  const payloadPart = createPayload({
    app,
    named,
    baseURL,
    base,
    paths,
    middleware,
    layoutRecords,
    fetcher,
    publicPath,
    subresource,
    documentParts,
    dom,
    offlineRetry,
    features,
    dataOptions,
    dataCache,
    marks,
    sharedPrefetches,
    payload,
    hydrated,
    initialRoute,
    initialMatch,
    startURL,
    get shownPages() {
      return shownPages
    },
    get key() {
      return key
    },
    get rendered() {
      return rendered
    },
    get screenKey() {
      return screenKey
    },
    get errorPageRendered() {
      return errorPageRendered
    },
    get shownPayload() {
      return shownPayload
    },
    get markCount() {
      return markCount
    },
    set markCount(value) {
      markCount = value
    },
    now,
    noop,
    askPage,
    isLayoutRecord,
    pageOf,
    loadModules,
    pageModules,
    loaderChain,
  })
  const {
    readPart,
    readPayloadList,
    localData,
    loadSource,
    primesAsync,
    otherFile,
    payloadSource,
    readFile,
    heldPayloads,
    loaderCache,
    markDirty,
    clearDirty,
    dropAll,
    cacheTimes,
    cacheKey,
    commitRoutes,
    keptRoutes,
    markChanged,
    heldModules,
    heldData,
  } = payloadPart
  let destroyed = false
  /** A click while the first page hydrates stays a document load until `start` hands the clicks over or the page settled. */
  let takingClicks = !hydrated
  /** The error page or a route boundary is on screen: nothing of it is kept, refreshed or repainted. */
  let errorPageRendered = initialBoundary
  let navigated = false
  let updating = false
  let renders = 0
  // From the history commit to the end of the navigation the entry is not the page on screen, so scrolling is not saved under it.
  let unpainted = false
  let shownDuringUpdate: HamurError | undefined
  /** The navigation (its id) or revalidation whose `restore` made the store hydrate; only it ends that hydration. */
  let hydratingFor: number | object | undefined
  const appPathname = (url: URL): string => stripBase(url.pathname, baseURL) ?? url.pathname
  const {
    preloadRender,
    preloadIslands,
    targetCss,
    heldCss,
    stylesheet,
    addStyles,
    dropStyles,
    settleStyles,
    prefetchDocument,
    announcePrefetch,
    prefetchStyles,
    forwardPreloads,
    syncHead,
    pushErrorTitle,
    dropErrorTitle,
  } = createAssets({
    app,
    appId,
    dom,
    baseURL,
    trailingSlash,
    cssURL,
    subresource,
    prefetchPreloadTags,
    get currentRoute() {
      return currentRoute
    },
    get layoutRendered() {
      return layoutRendered
    },
    noop,
    layoutOf,
    appPathname,
    loadModules,
  })

  if (initialError) pushErrorTitle(toPageError(initialError))

  function href(to: string | RouteLocation, relative?: "route"): string {
    if (typeof to !== "string") return locationHref(named, to, baseURL)
    const resolved = relative === "route" && currentRoute ? resolveRelative(to, currentRoute, "route") : to
    return resolved === to ? to : withBase(resolved, baseURL)
  }

  /** `output` of `app/reroute.ts` on the URL a navigation writes. */
  const outputHref = (value: string) => rerouteOutput(value, baseURL, rerouteOrigin())

  function checkedTarget(to: string, external = false): string {
    const next = appTarget(to, external)
    if (!external && isExternal(next, base)) throw externalTargetError(to)
    return next
  }

  function pageOf(href: string): string {
    const url = new URL(href)
    return `${url.pathname}${url.search}`
  }

  const { blocked, block } = createBlockers({
    setState,
    register,
    get state() {
      return state
    },
  })

  const { routeGuardSteps, routeGuard } = createRouteGuards({
    isLocation,
    stayChanged,
    get guardChain() {
      return guardChain
    },
  })

  /** The navigations that announce nothing: a shallow or refreshing one, and one that keeps the page on screen with another query or hash only. */
  function announceSkipped(options: GoOptions, to: ResolvedRoute, from: ResolvedRoute): boolean {
    if (options.shallow || options.refreshAll || options.refresh?.length) return true
    return !errorPageRendered && swapLevel(to, from) === undefined
  }

  function frame(): Promise<void> {
    return new Promise((resolve) =>
      dom && typeof requestAnimationFrame === "function"
        ? requestAnimationFrame(() => resolve())
        : setTimeout(resolve, 0),
    )
  }

  function layoutOf(route: ResolvedRoute): string | undefined {
    try {
      return layoutName(route.meta, layouts)
    } catch {
      return undefined
    }
  }

  const swapPart = createSwap({
    app,
    adapter,
    root,
    dom,
    features,
    appRoot,
    pageTransition,
    layoutTransition,
    viewTransition,
    keepalive,
    givenKeepAlive,
    loadKeepAliveOutlet,
    hydrated,
    initialError,
    get errorPageRendered() {
      return errorPageRendered
    },
    get counter() {
      return counter
    },
    get destroyed() {
      return destroyed
    },
    layoutOf,
  })
  const {
    abortSwap,
    stopWatching,
    devWarn,
    reducedMotion,
    swapLevel,
    transitionFor,
    missingFeatures,
    featuresFor,
    collectTargets,
    beginSwap,
    watchRoot,
    appear,
  } = swapPart

  const { skipView, viewTransitionFor, startView } = createViewTransitions({
    dom,
    app,
    features,
    viewTransition,
    reducedMotion,
    devWarn,
    get errorPageRendered() {
      return errorPageRendered
    },
  })

  const { scrolls, pathKeyed, scrollSlot, scrollSnapshot, saveScroll, focusSkipped, moveFocus, scrollFor, onScroll } =
    createScrollFocus({
      dom,
      root,
      navigation,
      focusMode,
      scrollBehavior,
      swapLevel,
      devWarn,
      get key() {
        return key
      },
      get rendered() {
        return rendered
      },
      get errorPageRendered() {
        return errorPageRendered
      },
      get unpainted() {
        return unpainted
      },
    })

  /** A document load of `href`; under a history other than the browser's an app URL's entry is written and loaded again with `go(0)`. */
  function loadDocument(href: string, how: "assign" | "replace" | "reload" = "assign"): void {
    if (browser || (hashed && isExternal(href, base))) return how === "reload" ? location.reload() : location[how](href)
    if (how !== "reload") (how === "replace" ? entries.replace : entries.push)(href, null)
    entries.go(0)
  }

  /**
   * An adapter may render inside `update`. `showError` there would paint the error page and then let the page that called it paint over it,
   * so it throws instead, as on the server, and the caller of `update` shows the error page once the render is aborted.
   * `updating` covers only the synchronous part; the promise an adapter may return resolves once the tree is in the DOM.
   */
  function runUpdate(context: Parameters<typeof adapter.update>[0]): ReturnType<typeof adapter.update> {
    abortSwap()
    const outer = updating
    updating = true
    renders++
    const last = context.tree.components.at(-1)
    pendingShown = last?.pending === true
    if (!pendingShown)
      paintedPage =
        context.tree.error || last?.caught
          ? undefined
          : {
              names: context.route.matched.map((entry) => entry.name),
              params: context.route.params,
              meta: context.route.meta,
            }
    const kept = swapPart.keepAlive
    kept?.paint(context.tree, context.route, context.payload)
    try {
      const painted = timed("navigation", context.route.path, () => adapter.update(context), { phase: "update" })
      if (kept) {
        const settled = () => kept.settled()
        void Promise.resolve(painted).then(settled, settled)
      }
      if (linkMarks && state.state === "loading") {
        linkMarks.sync(state)
        void Promise.resolve(painted).then(() => (destroyed ? undefined : linkMarks.sync(state)), noop)
      }
      return painted
    } finally {
      updating = outer
    }
  }

  const appError = (error: unknown, source: AppErrorSource) => callAppError(app, toPageError(error), source)

  const { setError, showBoundary, showErrorPage, renderFailure, errorStore } = createErrors({
    app,
    table,
    payload,
    root,
    setRootHTML,
    contextBase,
    contextHref,
    loadErrorPage,
    initialError,
    get navigator() {
      return navigator
    },
    get renders() {
      return renders
    },
    get counter() {
      return counter
    },
    get navigated() {
      return navigated
    },
    get updating() {
      return updating
    },
    get resumePending() {
      return resumePending
    },
    get errorPage() {
      return errorPage
    },
    set errorPage(value) {
      errorPage = value
    },
    get interception() {
      return interception
    },
    set interception(value) {
      interception = value
    },
    get currentRoute() {
      return currentRoute
    },
    set currentRoute(value) {
      currentRoute = value
    },
    get rendered() {
      return rendered
    },
    set rendered(value) {
      rendered = value
    },
    get errorPageRendered() {
      return errorPageRendered
    },
    set errorPageRendered(value) {
      errorPageRendered = value
    },
    get shownPayload() {
      return shownPayload
    },
    set shownPayload(value) {
      shownPayload = value
    },
    get shownDuringUpdate() {
      return shownDuringUpdate
    },
    set shownDuringUpdate(value) {
      shownDuringUpdate = value
    },
    appPathname,
    syncHead,
    pushErrorTitle,
    dropErrorTitle,
    withEntry,
    withoutFormState,
    runUpdate,
    routeHooks,
    settleStyles,
    appError,
    loadDocument,
    pageURL,
    checkedTarget,
    go,
  })

  /** The route manifest file of `pathname`'s first segment, read before the path is matched; `undefined` when there is none to read. */
  function discover(pathname: string): Promise<void> | undefined {
    if (!discovery) return undefined
    const adopt = () => {
      if (discovery.routes === routes) return
      routes = discovery.routes
      routeTable = createRouteTable(routes, baseURL, appRule)
    }
    const path = stripBase(pathname, baseURL)
    const reading = path === undefined ? undefined : discovery.read(path)
    if (reading) return reading.then(adopt)
    adopt()
    return undefined
  }

  /** A malformed escape matches nothing here: the server answers it with a 400, after a full load. */
  function matchPath(pathname: string) {
    try {
      return nativeReason(pathname, baseURL, paths, matchPage) ? undefined : table.match(pathname)
    } catch (error) {
      if (error instanceof MalformedPathError) return undefined
      throw error
    }
  }

  function dropSharedPrefetches(page: string): void {
    for (const [source, shared] of sharedPrefetches) {
      if (shared.page !== page) continue
      shared.run.abort()
      sharedPrefetches.delete(source)
      dataCache.take(source)
    }
  }

  async function go(
    to: string,
    options: GoOptions,
    popstate: boolean,
    pop?: EntryState,
    steps = new Set<string>(),
  ): Promise<void> {
    navigations++
    const id = nextId()
    skipView()
    dropPrimedReads()
    const run: Run = {
      attempt: openAttempt(popstate ? "popstate" : (options.type ?? "goto"), pop, options.parent),
      ended: new AbortController(),
    }
    if (options.linkBefore) run.attempt.linkBefore = options.linkBefore
    attempt = run.attempt
    try {
      await navigate(id, to, options, popstate, pop, steps, run)
    } finally {
      run.ended.abort()
      settle(run.attempt, run.attempt.error !== undefined ? { error: run.attempt.error } : { quiet: true })
      endHydration(id)
      if (id === counter && !settled()) setState({ state: "idle" })
      if (id === counter) restoreScreen()
      if (id === counter) unpainted = false
      stopWatching(id)
      if (id === counter) observeAgain(dropped.splice(0))
    }
  }

  function endHydration(id: number | object): void {
    if (hydratingFor !== id) return
    hydratingFor = undefined
    app.asyncData?.endHydration()
  }

  /** The URL the server would redirect to, by `app.caseSensitive: false` and `app.trailingSlash`. */
  function canonicalSlash(url: URL): void {
    const cased = /[A-Z]/.test(url.pathname) ? matchPath(url.pathname)?.canonical : undefined
    if (cased) url.pathname = withBase(cased, baseURL)
    const path = stripBase(url.pathname, baseURL)
    if (trailingSlash === "always") {
      const slashed = slashForm(url.pathname, baseURL)
      if (slashed && matchPath(slashed)) url.pathname = slashed
      return
    }
    if (trailingSlash !== "redirect" || path === undefined || path.length < 2 || !path.endsWith("/")) return
    const canonical = url.pathname.slice(0, -1)
    if (matchPath(canonical)) url.pathname = canonical
  }

  /** The intercepting route on screen in slot `slot` of the page `owner` of the page kept, with its data; any other commit clears it. */
  let interception: { owner: string; slot: string; tree: RenderTree; data: Record<string, unknown> } | undefined
  const { slotNames, outlets } = createSlots({
    get interception() {
      return interception
    },
  })
  /** The slots of the page the entry painted, so the first navigation keeps a slot as later ones do. */
  let seedingSlots: Promise<void> | undefined =
    initialMatch?.slots && currentRoute
      ? loadSlots(initialMatch).then(
          (slots) =>
            void outlets(
              { components: initialMatch.chain.map((record) => ({ id: record.name, component: undefined })) },
              initialMatch,
              slots,
              currentRoute!,
              (payload.data ?? {}) as Record<string, unknown>,
            ),
          () => {},
        )
      : undefined

  const shownPages = new WeakMap<LazyRoute, PageModule>()
  async function loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]> {
    const modules = await importModules(chain, retry)
    chain.forEach((record, at) => shownPages.set(record, modules[at]!))
    return modules
  }
  /** A `Link query` whose target is the page on screen: its query without the keys at their default. */
  async function trimmedTarget(to: string): Promise<string> {
    const url = new URL(to, appLocation())
    if (url.pathname !== new URL(appLocation()).pathname) return to
    let query: string
    try {
      query = await trimSearch(await currentSchemas(), searchCodecFor().parse(url.search.slice(1)))
    } catch {
      return to
    }
    return `${url.pathname}${query ? `?${query}` : ""}${url.hash}`
  }
  /** `searchSchemas` after loading the modules of the page on screen: a page that hydrated was loaded by the entry, not by this navigator. */
  async function currentSchemas(): Promise<StandardSchemaV1[]> {
    const match = matchPath(new URL(appLocation()).pathname)
    if (match) await loadModules(match.chain)
    return searchSchemas()
  }
  /** The `search` schemas of the page on screen, parent first; the pages whose module did not load yet add none. */
  function searchSchemas(): StandardSchemaV1[] {
    const match = matchPath(new URL(appLocation()).pathname)
    const schemas: StandardSchemaV1[] = []
    for (const record of match?.chain ?? []) {
      const schema = shownPages.get(record)?.search
      if (schema) schemas.push(schema as StandardSchemaV1)
    }
    return schemas
  }

  /** The route of `url` when it is the page on screen: the same record and params, so only the query or hash can differ. */
  function onScreen(url: URL): ReturnType<typeof matchPath> {
    if (url.origin !== origin || errorPageRendered || !currentRoute) return undefined
    const match = matchPath(url.pathname)
    return match && match.chain.at(-1)!.name === currentRoute.name && sameParams(match.params, currentRoute.params)
      ? match
      : undefined
  }

  const host: NavigatorHost & NavigateState & RepaintContext & PagePrefetchContext = {
    app,
    adapter,
    root,
    setRootHTML,
    payload,
    baseURL,
    get errorPage() {
      return errorPage
    },
    set errorPage(value) {
      errorPage = value
    },
    fixedParams,
    fetcher,
    paths,
    middleware,
    layouts,
    appRoot,
    get navigator() {
      return navigator
    },
    entries,
    named,
    origin,
    base,
    browser,
    dom,
    hasReroute,
    contextBase,
    contextHref,
    focusMode,
    rewrittenEntries,
    guards,
    marks,
    matchPage,
    dataCache,
    loaderCache,
    heldPayloads,
    sharedPrefetches,
    inFlight,
    routeAnnouncer,
    blocked,
    routeGuardSteps,
    visibleQueue,
    clearHoverTimers,
    viewTransitionFor,
    startView,
    scrolls,
    pathKeyed,
    scrollSlot,
    saveScroll,
    scrollFor,
    focusSkipped,
    moveFocus,
    get counter() {
      return counter
    },
    get destroyed() {
      return destroyed
    },
    get state() {
      return state
    },
    get dropped() {
      return dropped
    },
    get renders() {
      return renders
    },
    get shownEntries() {
      return payloadPart.shownEntries
    },
    get shownChain() {
      return payloadPart.shownChain
    },
    get hookChain() {
      return hookChain
    },
    get restoreLanded() {
      return restoreLanded
    },
    set restoreLanded(value) {
      restoreLanded = value
    },
    get restoring() {
      return restoring
    },
    set restoring(value) {
      restoring = value
    },
    get replaying() {
      return replaying
    },
    set replaying(value) {
      replaying = value
    },
    get unloading() {
      return unloading
    },
    set unloading(value) {
      unloading = value
    },
    get navigated() {
      return navigated
    },
    set navigated(value) {
      navigated = value
    },
    get attempt() {
      return attempt
    },
    set attempt(value) {
      attempt = value
    },
    get controller() {
      return controller
    },
    set controller(value) {
      controller = value
    },
    get currentRoute() {
      return currentRoute
    },
    set currentRoute(value) {
      currentRoute = value
    },
    get visibleFiles() {
      return visibleFiles
    },
    set visibleFiles(value) {
      visibleFiles = value
    },
    get committedId() {
      return committedId
    },
    set committedId(value) {
      committedId = value
    },
    get unpainted() {
      return unpainted
    },
    set unpainted(value) {
      unpainted = value
    },
    get interception() {
      return interception
    },
    set interception(value) {
      interception = value
    },
    get key() {
      return key
    },
    set key(value) {
      key = value
    },
    get screenKey() {
      return screenKey
    },
    set screenKey(value) {
      screenKey = value
    },
    get index() {
      return index
    },
    set index(value) {
      index = value
    },
    get entryType() {
      return entryType
    },
    set entryType(value) {
      entryType = value
    },
    get seedingSlots() {
      return seedingSlots
    },
    set seedingSlots(value) {
      seedingSlots = value
    },
    get layoutRendered() {
      return layoutRendered
    },
    set layoutRendered(value) {
      layoutRendered = value
    },
    get markCount() {
      return markCount
    },
    set markCount(value) {
      markCount = value
    },
    get hydratingFor() {
      return hydratingFor
    },
    set hydratingFor(value) {
      hydratingFor = value
    },
    get shownDuringUpdate() {
      return shownDuringUpdate
    },
    set shownDuringUpdate(value) {
      shownDuringUpdate = value
    },
    get shownPayload() {
      return shownPayload
    },
    set shownPayload(value) {
      shownPayload = value
    },
    get rendered() {
      return rendered
    },
    set rendered(value) {
      rendered = value
    },
    get loadedPage() {
      return loadedPage
    },
    set loadedPage(value) {
      loadedPage = value
    },
    get errorPageRendered() {
      return errorPageRendered
    },
    set errorPageRendered(value) {
      errorPageRendered = value
    },
    get guardChain() {
      return guardChain
    },
    set guardChain(value) {
      guardChain = value
    },
    features,
    cssURL,
    readPart,
    dataOptions,
    cleanups,
    shallowEntries,
    waiters,
    loadErrorPage,
    startURL,
    prefetchPreloadTags,
    get shownDeps() {
      return payloadPart.shownDeps
    },
    get shownLoads() {
      return payloadPart.shownLoads
    },
    get resumedChain() {
      return resumedChain
    },
    get listed() {
      return payloadPart.listed
    },
    get paintedPage() {
      return paintedPage
    },
    set paintedPage(value) {
      paintedPage = value
    },
    get resumePending() {
      return resumePending
    },
    set resumePending(value) {
      resumePending = value
    },
    now,
    noop,
    isLocation,
    sameState,
    stringMatcher,
    underRuns,
    askPage,
    withoutFormState,
    appLocation,
    readPayloadList,
    settle,
    beforeNavigate,
    discover,
    canonicalSlash,
    onScreen,
    shallow,
    writeEntry,
    go,
    navigationError,
    loadDocument,
    showErrorPage,
    pageOf,
    dropSharedPrefetches,
    setState,
    pageURL,
    withEntry,
    showEntryState,
    rerouteOf,
    matchPath,
    markChanged,
    interceptOf,
    showIntercept,
    openPending,
    startPending,
    holdPending,
    showPending,
    preloadRender,
    preloadIslands,
    loadModules,
    resumeShown,
    layoutOf,
    loaderChain,
    keptRoutes,
    pageModules,
    otherFile,
    primesAsync,
    payloadSource,
    loadSource,
    readFile,
    localData,
    cacheTimes,
    cacheKey,
    commitRoutes,
    withRefresh,
    refreshHooks,
    announceSkipped,
    pageHook,
    onNavigateHooks,
    afterNavigate,
    routeHooks,
    openAttempt,
    featuresFor,
    slotNames,
    outlets,
    targetCss,
    addStyles,
    dropStyles,
    settleStyles,
    syncHead,
    showBoundary,
    setError,
    dropErrorTitle,
    endHydration,
    runUpdate,
    transitionFor,
    swapLevel,
    collectTargets,
    beginSwap,
    abortSwap,
    watchRoot,
    stopWatching,
    frame,
    logClient,
    appTarget,
    assertSameOrigin,
    resolveRedirect,
    isRewrite,
    redirectTo,
    fetchData,
    payloadURL,
    isPrerenderedData,
    reloadApp,
    createRouteContextValues,
    runMiddleware,
    asyncDataKeys,
    isAutomatic,
    automatically,
    isOnline,
    toPageError,
    logShownError,
    logRenderFailure,
    layoutName,
    loadLayout,
    loadAppRoot,
    appRootOf,
    loadBoundaries,
    loadTemplates,
    loadSlots,
    resolveSearch,
    toResolvedRoute,
    renderTree,
    metaHeads,
    pendingTree,
    settled,
    pageFailed,
    clearDirty,
    markDirty,
    dropAll,
    repaint,
    appError,
    nextId,
    listen,
    screenHeads,
    isLayoutRecord,
    prefetchDocument,
    announcePrefetch,
    prefetchStyles,
    forwardPreloads,
  }
  const navigate = createNavigate(host)
  const repaintPart = createRepaint(host)
  const prefetchPart = createPagePrefetch(host)

  /** The intercepting route of `match` from the page on screen, whose chain holds the route's owner; `undefined` without the intercepts feature. */
  function interceptOf(match: TableMatch): Intercepted | undefined {
    if (!features.intercepts || errorPageRendered || !currentRoute) return undefined
    const screen = matchPath(pageURL().pathname)
    const found = screen && matchIntercept(screen.chain, match.path)
    return found && { owner: screen.chain[found.owner]!.name, slot: found.name, match: found.match }
  }

  function prefetch(...args: Parameters<PrefetchState["prefetch"]>): Promise<PrefetchResult> {
    return prefetchPart.prefetch(...args)
  }

  function repaint(...args: Parameters<NavigatorHost["repaint"]>): Promise<boolean> {
    return repaintPart.repaint(...args)
  }

  function screenHeads(...args: Parameters<NavigatorHost["screenHeads"]>): Promise<HeadInput[]> {
    return repaintPart.screenHeads(...args)
  }

  function pageFailed(raw: unknown): void {
    repaintPart.pageFailed(raw)
  }

  function resumeShown(record?: Attempt): Promise<void> {
    return repaintPart.resumeShown(record)
  }

  function pageHook(name: "page:start" | "page:finish", route: ResolvedRoute, info: PageHookInfo): void {
    if (name === "page:finish") timedEnd("navigation", route.path, info.startTime, { phase: info.action ?? "push" })
    void app.hooks?.callHook(name, route, info).catch((error) => logClient("error", error))
  }

  /** The mounted entries of `keys`, once each, through their `getCachedData` with the cause `"refresh:hook"`. */
  async function refreshHooks(keys: readonly string[]): Promise<void> {
    const store = app.asyncData
    await Promise.all(keys.map((name) => store?.refreshHook(name)?.()))
  }

  const functionPage: FunctionPage = {
    redirectHold,
    statusNote,
    loadRefresh: () => void withRefresh(async () => {}).catch(noop),
  }

  function refresh(target?: string | readonly string[] | HandlerReference, input?: unknown): Promise<void> {
    if (!destroyed && typeof target !== "function")
      void app.hooks
        ?.callHook("app:data:refresh", target === undefined ? undefined : [target as string | readonly string[]].flat())
        .catch((error) => logClient("error", error))
    return withRefresh((part) => part.refresh(target, input))
  }

  /** Runs `run` with the refresh feature, loaded first when the entry did not install it; a call made under `automatically` stays automatic. */
  function withRefresh(run: (part: Refresh) => Promise<void>): Promise<void> {
    const installed = features.refresh
    if (installed) return run((refreshPart ??= installed.createRefresh(host)))
    const automatic = isAutomatic()
    return featureOf(features, "refresh", FEATURE_CHUNKS.refresh).then((module) => {
      const part = (refreshPart ??= module.createRefresh(host))
      return automatic ? automatically(() => run(part)) : run(part)
    })
  }

  function listen<K extends keyof DocumentEventMap>(type: K, handler: (event: DocumentEventMap[K]) => void): void {
    if (!dom) return
    document.addEventListener(type, handler)
    cleanups.push(() => document.removeEventListener(type, handler))
  }

  function anchorOf(event: Event): HTMLAnchorElement | undefined {
    if (roots) {
      const path = event.composedPath()
      if (nearestRoot(path, roots) !== root) return undefined
      return path.find(
        (target): target is HTMLAnchorElement => target instanceof HTMLAnchorElement && target.hasAttribute("href"),
      )
    }
    const element = (event.target as Element | null)?.closest?.("a[href]")
    return element instanceof HTMLAnchorElement ? element : undefined
  }

  let refreshPart: Refresh | undefined
  let shallowPart: Shallow | undefined
  let interceptPart: ShowIntercept | undefined
  let pendingPart: ShowPending | undefined

  /** The shallow feature for `navigate(to, { shallow: true })`, a pop between two entries of the page on screen and an app's own `pushState`, loaded first when the entry did not install it; a failed load of its chunk loads `url` as a document. */
  function shallow(...args: Parameters<Shallow>): Promise<void> {
    const installed = features.shallow
    if (installed) return (shallowPart ??= installed.createShallow(host))(...args)
    const [id, url] = args
    return featureOf(features, "shallow", FEATURE_CHUNKS.shallow).then(
      (module) => (shallowPart ??= module.createShallow(host))(...args),
      (error: unknown) => {
        if (id !== counter) return
        logClient("error", error)
        loadDocument(url.href)
      },
    )
  }

  function showIntercept(...args: Parameters<ShowIntercept>): Promise<void> {
    return (interceptPart ??= features.intercepts!.createIntercept(host))(...args)
  }

  function showPending(...args: Parameters<ShowPending>): Promise<void> {
    return (pendingPart ??= features.pendingComponents!.createPending(host))(...args)
  }

  if (dom && (typeof dataOptions.refreshOnFocus === "number" || dataOptions.refreshOnReconnect))
    void withRefresh(async () => {}).catch((error) => logClient("error", error))

  const { takeClick } = createClicks({
    app,
    origin,
    baseURL,
    hashed,
    hasReroute,
    discovery,
    paths,
    matchPage,
    layouts,
    appRoot,
    navigation,
    hoverTimers,
    get routes() {
      return routes
    },
    get counter() {
      return counter
    },
    get navigations() {
      return navigations
    },
    get destroyed() {
      return destroyed
    },
    anchorOf,
    appLocation,
    pageURL,
    pageOf,
    checkedState,
    checkedTarget,
    go,
    trimmedTarget,
    dropSharedPrefetches,
    matchPath,
    interceptOf,
    missingFeatures,
    heldCss,
    stylesheet,
    loaderChain,
    heldModules,
    heldData,
  })
  listen("click", (event) => {
    if (takingClicks) takeClick(event)
  })

  const { onSubmit, submitUnload } = createForms({
    root,
    roots,
    baseURL,
    paths,
    matchPage,
    appLocation,
    pageURL,
    startNavigation,
  })
  listen("submit", onSubmit)

  watchHistory()

  const { onBeforeUnload, unloadLetGo } = createUnload({
    entries,
    scrollSnapshot,
    submitUnload,
    openAttempt,
    beforeNavigate,
    get unloading() {
      return unloading
    },
    setUnloading: (value) => void (unloading = value),
    get currentRoute() {
      return currentRoute
    },
  })
  if (dom) {
    addEventListener("beforeunload", onBeforeUnload)
    cleanups.push(() => removeEventListener("beforeunload", onBeforeUnload))
  }

  if (dom) {
    addEventListener("scroll", onScroll, { passive: true })
    cleanups.push(() => removeEventListener("scroll", onScroll))
  }

  watchLinks()

  app.error = errorStore
  setRenderFailureHandler(app, (error) => renderFailure(error, pageURL()))

  const lookup = createRouteLookup(named, baseURL, matchPath)
  const masked = (options: NavigateOptions): NavigateOptions =>
    options.mask === undefined ? options : { ...options, mask: checkedTarget(options.mask) }
  function checkedViewTransition(value: unknown): void {
    if (!isViewTransitionCall(value))
      throw new DiagnosticError(
        "HAMUR_E3043",
        `navigate viewTransition must be a boolean or { types } of non-empty strings without whitespace, not "false" (got ${JSON.stringify(value)})`,
      )
  }
  async function startNavigation(
    to: string | RouteLocation,
    options: NavigateOptions,
    type: NavigationType,
  ): Promise<void> {
    checkedState(options.state)
    checkedViewTransition(options.viewTransition)
    return go(
      checkedTarget(outputHref(href(to, options.relative)), options.external),
      { ...masked(options), type },
      false,
    )
  }
  const navigator: Navigator = {
    navigate: (to, options = {}) => startNavigation(to, options, "goto"),
    push: (to, options) => navigator.navigate(to, options),
    replace: async (to, options = {}) => (
      checkedState(options.state),
      checkedViewTransition(options.viewTransition),
      go(
        checkedTarget(outputHref(href(to, options.relative)), options.external),
        { ...masked(options), replace: true },
        false,
      )
    ),
    back: () => (browser && !scoped ? history.back() : entries.go(-1)),
    forward: () => (browser && !scoped ? history.forward() : entries.go(1)),
    go: (delta) => entries.go(delta),
    prefetch: async (to, options) => {
      let target: string
      try {
        target = outputHref(href(to))
      } catch {
        return { type: "skipped" }
      }
      return prefetch(target, options)
    },
    resolve: (to) => lookup.resolve(to, appLocation()),
    beforeEach: (guard) => register(guards, guard),
    afterEach: (hook) => register(afterHooks, hook),
    onError: (handler) => register(errorHandlers, handler),
    isReady: () => ready,
    getRoutes: () => lookup.getRoutes(),
    hasRoute: (name) => lookup.hasRoute(name),
    canGoBack: () => index > 0,
    pushState: (url, state) => writeShallow(url, state, false),
    replaceState: (url, state) => writeShallow(url, state, true),
    get currentRoute() {
      return currentRoute ?? errorRoute(new URL(appLocation()))
    },
    onBeforeNavigate: (fn) => register(beforeHooks, fn),
    onNavigate: (fn) => register(navigateHooks, fn),
    onAfterNavigate: (fn) => register(afterNavigateHooks, fn),
    block,
    unloadLetGo,
    routeGuard,
    disableScrollHandling: () => {
      if (!attempt || attempt.done) return false
      attempt.keepScroll = true
      return true
    },
    refresh,
    searchQuery: (next) => trimSearchSync(searchSchemas(), next),
    searchQueryAsync: async (next) => trimSearch(await currentSchemas(), next),
    navigationId: () => counter,
    get: () => attemptsPart.exposed,
    peek: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    destroy() {
      destroyed = true
      if (linkCheck) setLinkCheck(undefined)
      if (navigationHookTarget() === navigator) setNavigationHookTarget(undefined)
      if (getFunctionPage() === functionPage) setFunctionPage(undefined)
      if (getCacheDropper() === dropAll) setCacheDropper(undefined)
      loaderCache.drop()
      controller?.abort()
      abortSwap()
      stopWatching()
      linkMarks?.clear()
      dataCache.clear()
      heldPayloads.clear()
      visibleQueue.clear()
      chunkQueue.clear()
      for (const cleanup of cleanups.splice(0)) cleanup()
      listeners.clear()
      for (const waiter of [...waiters]) waiter()
      disposeAnnouncers(app)
    },
  }
  functionPages.set(navigator, functionPage)
  setCacheDropper(dropAll)
  readiness.set(navigator, enter)
  clickTakers.set(navigator, (held) => {
    takingClicks = true
    return held !== undefined && !destroyed && dom && takeClick(held)
  })
  setNavigationHookTarget(navigator)
  setLayoutTarget({
    app,
    show(layout) {
      if (!currentRoute || errorPageRendered || destroyed) return
      currentRoute = {
        ...currentRoute,
        meta: { ...currentRoute.meta, layout: layout as ResolvedRoute["meta"]["layout"] },
      }
      const id = counter
      void repaint(() => id !== counter || destroyed, shownPayload).catch((error) => logClient("error", error))
    },
  })
  return navigator
}
