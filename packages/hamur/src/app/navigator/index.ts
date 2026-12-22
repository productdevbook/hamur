import { hashId } from "../scroll.ts"
import type { Payload, ResolvedRoute } from "../../adapter/types.ts"
import {
  cacheDrops,
  fetchData,
  fetchPayload,
  getCacheDropper,
  hasLoaders,
  isPrerenderedData,
  payloadURL,
  setCacheDropper,
  type DataResult,
} from "../data.ts"
import { dropPrimedReads, getFunctionPage, pastCache, setFunctionPage, type FunctionPage } from "../function-page.ts"
import { createError, toPageError } from "../error.ts"
import { logClient } from "../client-log.ts"
import { loadHref, reloadApp, saveReloadState } from "../reload.ts"
import { callAppError, logRenderFailure, logShownError, setRenderFailureHandler } from "../client-error.ts"
import type { AppErrorSource } from "../../shared/client-reports.ts"
import { setRouteHeads } from "../route-heads.ts"
import type { HeadInput } from "../head.ts"
import { diagnostic, DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_W3001 } from "../../shared/diagnostics/client/HAMUR_W3001.ts"
import { HAMUR_E3043 } from "../../shared/diagnostics/client/HAMUR_E3043.ts"
import {
  createPageProbe,
  emptyClientPaths,
  hasRedirectRule,
  isEmptyPayload,
  nativeReason,
  pathsCaseSensitive,
  ruleRewrite,
  type PageProbe,
} from "../client-paths.ts"
import {
  createHref,
  isQueryLocation,
  locationHref,
  withBase,
  type QueryLocation,
  type RouteLocation,
} from "../location.ts"
import { getReroute, rerouteInput, rerouteOrigin, rerouteOutput } from "../../shared/reroute.ts"
import { linkOf, type LinkElement } from "../anchor.ts"
import { resolveRelative, setLinkCheck } from "../link.ts"
import { createLinkCheck } from "../link-check.ts"
import { matchRoute } from "../route-paths.ts"
import { createLinkMarks } from "../link-pending.ts"
import { hasRouteMiddleware, middlewareAdditions, runMiddleware } from "../middleware.ts"
import { hasHook, watchHooks } from "../../hooks/index.ts"
import { noteBlocked } from "../dev-warn.ts"
import { runtimeConfigOf } from "../app.ts"
import { reloadsOnNavigate } from "../app-update.ts"
import {
  callChunkError,
  CHUNK_FAILED_MESSAGE,
  chunkErrorsMode,
  isChunkError,
  loadChunk,
  reloadedRecently,
  reserveChunkReload,
} from "../chunk.ts"
import { leavingFrom, SWAP_BASE, targetsFromList, targetsFromRecords } from "../swap-targets.ts"
import { rewriteQuery } from "../../shared/rewrite-query.ts"
import { timed, timedEnd } from "../timing.ts"
import { createRouteContextValues, RouteContextUnavailableError } from "../route-context.ts"
import { createDataCache, type PrefetchResult } from "../prefetch.ts"
import {
  assertSameOrigin,
  isRewrite,
  MAX_REWRITES,
  redirect as redirectTo,
  redirectLoop,
  resolveRedirect,
  rewriteAppPath,
  rewriteLoopError,
} from "../redirect.ts"
import {
  createRouteLookup,
  type AfterEachHook,
  type NavigationFailure,
  type NavigationGuard,
  type RouterErrorHandler,
} from "../router-api.ts"
import { MalformedPathError } from "../../router/index.ts"
import { appTarget, externalTargetError, isExternal, rewriteTarget, slashForm, stripBase } from "../../shared/url.ts"
import {
  boundaryCatch,
  boundaryTree,
  createRouteTable,
  errorRoute,
  failureId,
  ownsDocument,
  refuseUnlisted,
  slotFailure,
  slotInput,
  slotKey,
  slotLoads,
  layoutName,
  appRootOf,
  loadAppRoot,
  startBoundaries,
  settleBoundary,
  loadTemplates,
  loadLayout,
  loadModules as importModules,
  metaHeads,
  pendingTree,
  renderTree,
  toResolvedRoute,
  resolveSearch,
  loadPending,
  matchIntercept,
  localRoutes,
  type LazyRoute,
  type RouteTable,
  type TableMatch,
  type PageModule,
  type ShouldRefreshArgs,
} from "../routes.ts"
import { customSearchCodec, searchCodecFor } from "../search-codec.ts"
import { queryTarget, trimSearch, trimSearchSync } from "../search-query.ts"
import type { StandardSchemaV1 } from "../../server/standard-schema.ts"
import { createRouteAnnouncer, disposeAnnouncers, pageAnnouncement } from "../announcer.ts"
import { appHistory, isHashHistory, newKey } from "../history.ts"
import { appGlobal, appRoots, bundleAppId, chunkPrefix, nearestRoot, scopedApp } from "../../shared/app-id.ts"
import { cspNonce, linkTakesNonce } from "../../shared/csp.ts"
import { asyncDataKeys, functionsOf, type RefreshTarget } from "../async-data.ts"
import { decided, deciding, isDeciding } from "../deciding.ts"
import { automatically, isAutomatic, isOnline } from "../online.ts"
import type { PageHookInfo } from "../hooks.ts"
import { isViewTransitionCall } from "../view-transition-option.ts"
import { featureOf, FEATURE_CHUNKS, loadsOf, readsOf, slotsOf, type ClientFeatures } from "../features.ts"
import { trustedHTML } from "../trusted.ts"
import type { NavigatorHost } from "./host.ts"
import type { AskedRefresh, Refresh } from "./refresh.ts"
import type { Shallow } from "./shallow.ts"
import type { ShowIntercept } from "./intercept.ts"
import type { ShowPending } from "./pending.ts"
import type { NavigatorReads } from "./reads.ts"
import { createScrollFocus } from "./scroll-focus.ts"
import { createForms } from "./forms.ts"
import { createPrefetch, type PrefetchState } from "./prefetch.ts"
import { createViewTransitions } from "./view-transition.ts"
import { createRouteGuards } from "./route-guards.ts"
import { createBlockers } from "./blockers.ts"
import { createUnload } from "./unload.ts"
import type { Run } from "./navigate.ts"
import { createPayload, everyParam, loadedFor, ownParams, underRuns } from "./payload.ts"
import { EMPTY_PAYLOAD } from "./payload-list.ts"
import { createErrors } from "./errors.ts"
import { createClicks } from "./clicks.ts"
import { browserHistory, checkedState, createHistory, entryState, sameState, type EntryState } from "./history.ts"
import { createSwap, sameParams } from "./swap.ts"
import { createAssets, PREFETCHED_MARK } from "./assets.ts"
import { setLayoutTarget } from "../page-layout.ts"
import { previewDraft, shareDraftPage } from "../preview.ts"
import {
  setNavigationHookTarget,
  setNavigationTiming,
  navigationHookTarget,
  type AfterNavigateHook,
  type BeforeNavigateHook,
  type NavigateHook,
  type NavigationType,
} from "../navigation.ts"
import { publicPathOf } from "../../shared/public-url.ts"
import { createAttempts, register, runRouteHooks, stayChanged, type Registered } from "./attempts.ts"
import type { EngineHost } from "./engine.ts"
import { createNavigatorState } from "./state.ts"
import type {
  Attempt,
  GoOptions,
  HookChain,
  Intercepted,
  NavigateOptions,
  Navigator,
  NavigatorOptions,
} from "./types.ts"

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
} from "./types.ts"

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

const isLocation = (value: unknown): value is RouteLocation => {
  if (typeof value !== "object" || value === null) return false
  const { name, path } = value as { name?: unknown; path?: unknown }
  return typeof name === "string" || typeof path === "string" || isQueryLocation(value)
}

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
  drops,
  app,
  route: initialRoute,
  errorPage,
  errorPageMeta,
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
  pageShown = () => {},
  pageLeaving = () => {},
  history: given,
  scrollBehavior,
  appId = bundleAppId(),
  start,
  popped = false,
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
  const state = createNavigatorState({
    routes: discovery?.routes ?? entryRoutes,
    errorPage,
    errorPageMeta,
    shownPayload: payload,
    errorPageRendered: initialBoundary,
    resumePending: resumed,
    layoutRendered: !resumed,
    drops: drops === undefined ? 0 : cacheDrops() - drops,
  })
  const named = discovery?.names ?? entryRoutes
  const appRule = (path: string) =>
    features.routeRules?.matchAppRule(paths.rules, path, pathsCaseSensitive(paths)) ?? {}
  let routeTable = createRouteTable(state.routes, baseURL, appRule)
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
            probe(path) ??
            (discovery && matchRoute(`${contextBase.slice(0, -1)}${path}`)
              ? { pattern: path, sameShapeAsServer: false }
              : undefined),
          ...(hasReroute ? { reroute: (href: string) => rerouteOf(new URL(href, origin)) } : {}),
          rendered: () => {
            const name = state.currentRoute?.matched.at(-1)?.name
            const find = (list: LazyRoute[]): string | undefined => {
              for (const record of list) {
                if (record.name === name) return record.file
                const inner = find(record.children)
                if (inner) return inner
              }
              return undefined
            }
            return name === undefined ? undefined : find(state.routes)
          },
          report: (message) => logClient("warn", message),
          active: false,
        })
      : undefined
  if (linkCheck) setLinkCheck(linkCheck.check)
  const listeners = new Set<() => void>()
  const startedAt = now()
  const dataCache = createDataCache({ now })
  /** The kept routes' data each prefetched shared run read; it is used only while the navigation holds the same. */
  /** The data load each navigation runs now, by source; a prefetch of the same source joins it instead of running `load` again. */
  const inFlight = new Map<string, Promise<DataResult>>()
  const sharedPrefetches = new Map<string, { page: string; held: Record<string, unknown>; run: AbortController }>()
  const dropped: Element[] = []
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
      state,
    })

  const linkMarks = dom ? createLinkMarks(document, baseURL) : undefined
  const guards: Array<Registered<NavigationGuard>> = []
  const afterHooks: Array<Registered<AfterEachHook>> = []
  const errorHandlers: Array<Registered<RouterErrorHandler>> = []
  const beforeHooks: Array<Registered<BeforeNavigateHook>> = []
  const navigateHooks: Array<Registered<NavigateHook>> = []
  const afterNavigateHooks: Array<Registered<AfterNavigateHook>> = []
  const waiters = new Set<() => void>()
  const attemptsPart = createAttempts({
    app,
    dom,
    appId,
    routeAnnouncer,
    linkMarks,
    listeners,
    waiters,
    afterHooks,
    beforeHooks,
    afterNavigateHooks,
    errorHandlers,
    prefetchChunkGraph: app.config.link?.prefetch === false ? noop : prefetchChunkGraph,
    state,
    now,
    noop,
    appLocation,
    repaint,
  })
  const {
    settled,
    untilSettled,
    setState,
    nextId,
    openAttempt,
    settle,
    beforeNavigate,
    dispatchNavigation,
    afterNavigate,
    routeHooks,
    navigationError,
    restoreScreen,
    cancelPending,
  } = attemptsPart
  const loadType = (
    globalThis.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined
  )?.type
  const moved = popped && start !== undefined && pageOf(start.href) !== pageOf(appLocation())
  const first = moved ? {} : entryState(entries.state)
  /** A document load of a masked entry shows the mask's page; `start` renders `to` again only for `unmaskOnReload: false` or a back or forward. */
  const unmask = first.hamurMask?.unmaskOnReload === false || loadType === "back_forward" ? first.hamurMask : undefined
  if (first.hamurMask || first.hamurBackground !== undefined)
    entries.replace(entries.location, { ...first, hamurMask: undefined, hamurBackground: undefined })
  state.key = first.hamurKey ?? newKey()
  state.index = entryState(entries.state).hamurIndex ?? 0
  state.at = state.index
  state.screenKey = state.key
  /** The entries whose page is a rewrite of their URL, so `useRoute().mask` is the address bar's path. */
  const rewrittenEntries = new Set<string>()
  /** The URL the server rendered: `payload.rewrite` under the base when it rewrote the request, else the location. */
  const startURL =
    typeof payload.rewrite === "string"
      ? new URL(withBase(payload.rewrite, baseURL), appLocation())
      : moved
        ? start
        : new URL(appLocation())
  if (typeof payload.rewrite === "string") rewrittenEntries.add(state.key)
  state.rendered = pageOf(startURL.href)
  state.loadedPage = state.rendered
  /** The entries a shallow update painted, with the `loadedPage` they show. */
  const shallowEntries = new Map<string, string>()
  const { writeEntry, withEntry, pageURL, writeShallow, showEntryState, watchHistory, scrollRestoration } =
    createHistory({
      app,
      entries,
      baseURL,
      scoped,
      browser,
      dom,
      discovery,
      cleanups,
      first,
      moved,
      loadType,
      rewrittenEntries,
      shallowEntries,
      linkMarks,
      state,
      uncovered: () => pageReads()?.uncovered(),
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
  state.currentRoute = initialRoute && withEntry(initialRoute)
  let markReady: () => void = () => {}
  const ready = new Promise<void>((resolve) => (markReady = resolve))
  let navigatorReads: NavigatorReads | undefined
  /** What `refresh` named before the reads were there. */
  const namedBefore: Array<Parameters<NavigatorReads["dropFunctions"]>> = []
  let functionsNamed = false
  let entered = false
  const enter = (mounted: boolean) => {
    takingClicks = true
    markReady()
    if (!mounted || entered || state.destroyed || !state.currentRoute) return
    entered = true
    linkCheck?.start()
    const route = state.currentRoute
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
    const initial = state.hookChain
    if (!initial) return
    void Promise.resolve(initial.loading).then(() => {
      if (!state.destroyed && state.hookChain === initial) runRouteHooks(undefined, initial)
    })
  }
  if (!app.hooks) markReady()
  const marks = new Map<string, number>()
  const initialMatch = initialError || initialBoundary ? undefined : matchPath(startURL.pathname)
  /** The page the server rendered; its route is the resolved one once a resumed page was rebuilt. */
  let initialChain: HookChain | undefined
  if (initialMatch && state.currentRoute) {
    state.paintedPage = {
      names: initialMatch.chain.map((record) => record.name),
      params: state.currentRoute.params,
      meta: state.currentRoute.meta,
    }
    const initial: HookChain = {
      records: initialMatch.chain,
      modules: [],
      route: state.currentRoute,
      search: startURL.search,
    }
    if (resumed) state.resumedChain = initial
    else {
      initial.loading = loadModules(initial.records, false).then((modules) => void (initial.modules = modules), noop)
      void initial.loading.then(() => (initial.loading = undefined))
    }
    state.hookChain = initial
    state.guardChain = initial
    initialChain = initial
  }
  const shownPages = new WeakMap<LazyRoute, PageModule>()
  const {
    readPart,
    readPayloadList,
    withList,
    needsNoFile,
    searchLoaders,
    narrowedSearch,
    sourceKey,
    payloadQuery,
    middlewareApplies,
    localData,
    otherFile,
    payloadSource,
    heldPayloads,
    loaderCache,
    dropPage,
    pageDropped,
    clearDirty,
    dropAll,
    cacheTimes,
    cacheKey,
    commitRoutes,
    markChanged,
    heldModules,
    heldData,
  } = createPayload({
    app,
    features,
    named,
    baseURL,
    base,
    paths,
    middleware,
    layouts,
    layoutRecords,
    fetcher,
    publicPath,
    subresource,
    documentParts,
    dom,
    dataOptions,
    dataCache,
    marks,
    sharedPrefetches,
    payload,
    hydrated,
    initialRoute,
    initialMatch,
    startURL,
    shownPages,
    state,
    now,
    noop,
    isLayoutRecord,
    pageOf,
    loadModules,
    loaderChain,
    hasReads(match, route) {
      const layout = layoutOf(route)
      return (
        match.chain.some((record) => record.reads) || (layout !== undefined && layouts[layout]?.reads !== undefined)
      )
    },
    dropReads: () => navigatorReads?.drop(),
  })
  /** A click while the first page hydrates stays a document load until `start` hands the clicks over or the page settled. */
  let takingClicks = !hydrated
  const appPathname = (url: URL): string => stripBase(url.pathname, baseURL) ?? url.pathname
  const {
    targetCss,
    heldCss,
    stylesheet,
    addStyles,
    dropStyles,
    settleStyles,
    syncHead,
    pushErrorTitle,
    dropErrorTitle,
  } = createAssets({
    app,
    baseURL,
    trailingSlash,
    cssURL,
    subresource,
    prefetchPreloadTags,
    appPathname,
    appRule,
  })

  if (initialError) pushErrorTitle(toPageError(initialError))

  function href(to: string | RouteLocation, relative?: "route"): string {
    if (typeof to !== "string") return locationHref(named, to, baseURL)
    const resolved = relative === "route" && state.currentRoute ? resolveRelative(to, state.currentRoute, "route") : to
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

  const { blocked, block, hasBlockers } = createBlockers({ setState, register, state })

  const { routeGuardSteps, routeGuard, hasRouteGuards } = createRouteGuards({ isLocation, stayChanged, state })

  let registrations = 0
  /** Counts what may change who asks for the page's data; it never goes down, as such code may remove itself once it ran. */
  const counted = (remove: () => void) => (registrations++, remove)
  if (app.hooks) watchHooks(app.hooks, (name) => void (name === "page:beforeNavigate" && registrations++))

  /** The navigations that announce nothing: a shallow or refreshing one, and one that keeps the page on screen with another query or hash only. */
  function announceSkipped(options: GoOptions, to: ResolvedRoute, from: ResolvedRoute): boolean {
    if (options.shallow || (options.refreshAll && !options.redirected) || options.refresh?.length) return true
    return !state.errorPageRendered && swapLevel(to, from) === undefined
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
    state,
    layoutOf,
  })
  const { abortSwap, devWarn, reducedMotion, swapLevel, missingFeatures, featuresFor, appear } = swapPart

  const { skipView, viewTransitionFor, startView } = createViewTransitions({
    dom,
    app,
    features,
    viewTransition,
    reducedMotion,
    devWarn,
    state,
  })

  const { scrolls, pathKeyed, scrollSlot, saveScroll, persistScroll, scrollFor, onScroll } = createScrollFocus({
    dom,
    navigation,
    scrollBehavior,
    devWarn,
    state,
  })

  /** A document load of `href`; under a history other than the browser's an app URL's entry is written and loaded again with `go(0)`. */
  function loadDocument(href: string, how: "assign" | "replace" | "reload" = "assign"): void {
    if (browser || (hashed && isExternal(href, base)))
      return how === "reload" ? location.reload() : loadHref(href, how, entries)
    if (how !== "reload") (how === "replace" ? entries.replace : entries.push)(href, null)
    entries.go(0)
  }

  /**
   * An adapter may render inside `update`. `showError` there would paint the error page and then let the page that called it paint over it,
   * so it throws instead, as on the server, and the caller of `update` shows the error page once the render is aborted.
   * `leaving`: whether the tree is another page than the one shown, or the one shown again, which puts a page back over a pending component.
   * `updating` covers only the synchronous part; the promise an adapter may return resolves once the tree is in the DOM.
   */
  function runUpdate(
    context: Parameters<typeof adapter.update>[0],
    leaving?: boolean,
  ): ReturnType<typeof adapter.update> {
    abortSwap()
    const outer = state.updating
    state.updating = true
    state.renders++
    const last = context.tree.components.at(-1)
    state.pendingShown = last?.pending === true
    if (leaving)
      pageLeaving(
        true,
        state.pendingShown || context.tree.error || last?.caught
          ? undefined
          : `${context.url.pathname}${context.url.search}`,
      )
    if (!state.pendingShown)
      state.paintedPage =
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
      if (linkMarks && state.navigationState.state === "loading") {
        linkMarks.sync(state.navigationState)
        void Promise.resolve(painted).then(
          () => (state.destroyed ? undefined : linkMarks.sync(state.navigationState)),
          noop,
        )
      }
      if (leaving === false) void Promise.resolve(painted).then(() => pageLeaving(false), noop)
      return painted
    } finally {
      state.updating = outer
    }
  }

  const appError = (error: unknown, source: AppErrorSource) => callAppError(app, toPageError(error), source)

  const { setError, showErrorPage, renderFailure, errorStore } = createErrors({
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
    state,
    appPathname,
    syncHead,
    pushErrorTitle,
    withEntry,
    runUpdate,
    routeHooks,
    appError,
    loadDocument,
    pageURL,
    checkedTarget,
    go,
    pageShown,
    endReads: () => void pageReads()?.leaveToError(),
  })

  /** The route manifest file of `pathname`'s first segment, read before the path is matched; `undefined` when there is none to read. */
  function discover(pathname: string): Promise<void> | undefined {
    if (!discovery) return undefined
    const adopt = () => {
      if (discovery.routes === state.routes) return
      state.routes = discovery.routes
      routeTable = createRouteTable(state.routes, baseURL, appRule)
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
    hops = 0,
  ): Promise<NavigationFailure | undefined> {
    state.navigations++
    const id = nextId()
    skipView()
    dropPrimedReads()
    const run: Run = {
      attempt: openAttempt(popstate ? "popstate" : (options.type ?? "goto"), pop, options.parent),
      ended: new AbortController(),
    }
    if (options.linkBefore) run.attempt.linkBefore = options.linkBefore
    if (options.block === false) run.attempt.unblocked = true
    state.attempt = run.attempt
    try {
      let parts = engineOf()
      if (parts instanceof Promise)
        try {
          parts = await parts
        } catch (error) {
          if (id !== state.counter) return run.attempt.failure
          logClient("error", error)
          state.unloading = true
          if (popstate) return void loadDocument(entries.location, "reload")
          const url = new URL(to, appLocation())
          return void loadDocument(options.rewrite ? options.mask! : url.href, options.replace ? "replace" : "assign")
        }
      await parts.navigate(id, to, options, popstate, pop, hops, run)
    } finally {
      run.ended.abort()
      settle(run.attempt, run.attempt.error !== undefined ? { error: run.attempt.error } : { quiet: true })
      endHydration(id)
      if (id === state.counter && !settled()) setState({ state: "idle" })
      if (id === state.counter) restoreScreen()
      if (id === state.counter) state.unpainted = false
      engine?.stopWatching(id)
      if (id === state.counter) observeAgain(dropped.splice(0))
    }
    return run.attempt.failure
  }

  function endHydration(id: number | object): void {
    if (state.hydratingFor !== id) return
    state.hydratingFor = undefined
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

  const { createSlots, loadSlots } = slotsOf(features)
  const { slotNames, outlets } = createSlots({ clearError: errorStore.clear, state })
  /** The slots of the page the entry painted, so the first navigation keeps a slot as later ones do. */
  state.seedingSlots =
    initialMatch?.slots && state.currentRoute
      ? loadSlots(initialMatch, true, startBoundaries).then(
          (slots) =>
            void outlets(
              { components: initialMatch.chain.map((record) => ({ id: record.name, component: undefined })) },
              initialMatch,
              slots,
              state.currentRoute!,
              payload,
            ),
          () => {},
        )
      : undefined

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
    url.search = query
    return url.href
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
    if (url.origin !== origin || state.errorPageRendered || !state.currentRoute) return undefined
    const match = matchPath(url.pathname)
    return match &&
      match.chain.at(-1)!.name === state.currentRoute.name &&
      sameParams(match.params, state.currentRoute.params)
      ? match
      : undefined
  }

  const host: EngineHost = {
    app,
    adapter,
    root,
    setRootHTML,
    payload,
    baseURL,
    state,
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
    deciding,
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
    dropped,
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
    opensDocument,
    showIntercept,
    showPending,
    loadModules,
    resumeShown,
    pageReads,
    loadReads,
    layoutOf,
    loaderChain,
    pageModules,
    otherFile,
    payloadSource,
    localData,
    cacheTimes,
    cacheKey,
    commitRoutes,
    withRefresh,
    refreshHooks,
    announceSkipped,
    pageHook,
    pageShown,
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
    setError,
    dropErrorTitle,
    endHydration,
    runUpdate,
    swapLevel,
    abortSwap,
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
    functionsOf,
    pastCache,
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
    startBoundaries,
    settleBoundary,
    loadTemplates,
    loadSlots,
    resolveSearch,
    toResolvedRoute,
    renderTree,
    metaHeads,
    pendingTree,
    DiagnosticError,
    rewriteQuery,
    stripBase,
    rewriteTarget,
    pageAnnouncement,
    reloadsOnNavigate,
    runtimeConfigOf,
    CHUNK_FAILED_MESSAGE,
    reloadedRecently,
    chunkErrorsMode,
    reserveChunkReload,
    callChunkError,
    isChunkError,
    loadChunk,
    localRoutes,
    chainHeads: (...args) => features.loads?.chainHeads(...args) ?? Promise.resolve([]),
    setRouteHeads,
    hasRedirectRule,
    ruleRewrite,
    nativeReason,
    hasLoaders,
    noteBlocked,
    hashId,
    createError,
    withBase,
    setNavigationTiming,
    redirectLoop,
    MAX_REWRITES,
    rewriteLoopError,
    rewriteAppPath,
    saveReloadState,
    RouteContextUnavailableError,
    boundaryCatch,
    refuseUnlisted,
    slotLoads,
    slotInput,
    slotKey,
    slotFailure,
    ownsDocument,
    fetchServerPage: (...args) => features.serverHTML?.fetchServerPage(...args) ?? Promise.resolve(undefined),
    setServerPageHTML: (...args) => features.serverHTML?.setServerPageHTML(...args),
    leavingFrom,
    settled,
    untilSettled,
    navigationEnded,
    pageFailed,
    clearDirty,
    dropPage,
    pageDropped,
    waitsForCode,
    dropAll,
    repaint,
    appError,
    nextId,
    listen,
    screenHeads,
    isLayoutRecord,
    appId,
    subresource,
    prefetchedMark: PREFETCHED_MARK,
    appPathname,
    stylesheet,
    appGlobal,
    chunkPrefix,
    cspNonce,
    linkTakesNonce,
    navigation,
    navigateHooks,
    dispatchNavigation,
    loadPending,
    ownParams,
    pageTransition,
    layoutTransition,
    devWarn,
    reducedMotion,
    diagnostic,
    HAMUR_W3001,
    targetsFromList,
    targetsFromRecords,
    SWAP_BASE,
    errorStore,
    failureId,
    boundaryTree,
    offlineRetry,
    withList,
    needsNoFile,
    searchLoaders,
    narrowedSearch,
    sourceKey,
    payloadQuery,
    middlewareApplies,
    fetchPayload,
    isEmptyPayload,
    EMPTY_PAYLOAD,
    loadedFor,
  }
  type Engine = NonNullable<ClientFeatures["navigate"]>
  let engine: ReturnType<Engine["createEngine"]> | undefined
  /** The navigation parts, made once the entry installed them or their chunk loaded. */
  function engineOf(): NonNullable<typeof engine> | Promise<NonNullable<typeof engine>> {
    if (engine) return engine
    const made = (module: Engine) => (engine ??= module.createEngine(host))
    const loads = isPrerenderedData() ? undefined : loadsOf(features)
    const reads = readsOf(features)
    return features.navigate && !(loads instanceof Promise) && !(reads instanceof Promise)
      ? made(features.navigate)
      : Promise.all([featureOf(features, "navigate", FEATURE_CHUNKS.navigate), loads, reads]).then(([module]) =>
          made(module),
        )
  }

  /** The reads of the pages and their values, made with the first navigation; `undefined` in an app without any. */
  function pageReads(): NavigatorReads | undefined {
    if (navigatorReads || !features.reads) return navigatorReads
    navigatorReads = features.reads.createNavigatorReads({
      app,
      adapter,
      keepalive,
      named,
      baseURL,
      base,
      now,
      layouts,
      askPage,
      cacheTimes,
      slotLoads,
      slotInput,
      layoutOf,
      toResolvedRoute,
      loadLayout,
      loadModules,
      loadSlots,
      resolveSearch,
      slotFailure,
      slotKey,
      startBoundaries,
      appPathname,
      shownPages,
      codec: () => customSearchCodec() !== undefined,
      asksApp: () =>
        isDeciding() ||
        hasRouteMiddleware(middleware, app) ||
        guards.length > 0 ||
        beforeHooks.length > 0 ||
        (app.hooks !== undefined && hasHook(app.hooks, "page:beforeNavigate")) ||
        hasRouteGuards() ||
        hasBlockers(),
      registered: () => registrations + middlewareAdditions() + decided(),
      payloadFile: (url, match, known) => payloadSource(url, match, middlewareApplies(match.chain) ?? known),
      fileQuery: (url, match) =>
        isPrerenderedData()
          ? ""
          : (payloadQuery(url.search, match.chain, middlewareApplies(match.chain) === true) ?? ""),
      payload,
      runtimeConfig: () => runtimeConfigOf(app),
      hydrated,
      startedAt,
      state,
      initial: initialMatch && initialChain && { match: initialMatch, chain: initialChain, url: startURL },
    })
    for (const named of namedBefore.splice(0)) navigatorReads.dropFunctions(...named)
    return navigatorReads
  }

  /** `pageReads()`, with its code loaded first: a page that never navigated has not asked for it. */
  function loadReads(): NavigatorReads | undefined | Promise<NavigatorReads | undefined> {
    const reads = readsOf(features)
    return reads instanceof Promise ? reads.then(pageReads) : pageReads()
  }

  /** A navigation started and its code is not there: its state is still idle. */
  function waitsForCode(): boolean {
    return state.attempt !== undefined && !engine
  }

  /** The intercepting route of `match` from the page on screen, whose chain holds the route's owner; `undefined` without the intercepts feature. */
  function interceptOf(match: TableMatch): Intercepted | undefined {
    if (!features.intercepts || state.errorPageRendered || !state.currentRoute) return undefined
    const screen = matchPath(pageURL().pathname)
    const found = screen && matchIntercept(screen.chain, match.path, match.chain.at(-1)?.readParams)
    return found && { owner: screen.chain[found.owner]!.name, slot: found.name, match: found.match }
  }

  function opensDocument(match: TableMatch): boolean {
    return features.documentRoutes?.opensDocument(match, initialMatch) === true
  }

  function prefetch(...args: Parameters<PrefetchState["prefetch"]>): Promise<PrefetchResult> {
    const parts = engineOf()
    return parts instanceof Promise
      ? parts.then(
          (loaded) => loaded.prefetch(...args),
          (error: unknown): PrefetchResult => ({ type: "error", error: toPageError(error) }),
        )
      : parts.prefetch(...args)
  }

  function repaint(...args: Parameters<NavigatorHost["repaint"]>): Promise<boolean> {
    const parts = engineOf()
    return parts instanceof Promise
      ? parts.then((loaded) => loaded.repaint.repaint(...args))
      : parts.repaint.repaint(...args)
  }

  function screenHeads(...args: Parameters<NavigatorHost["screenHeads"]>): Promise<HeadInput[]> {
    const parts = engineOf()
    return parts instanceof Promise
      ? parts.then((loaded) => loaded.repaint.screenHeads(...args))
      : parts.repaint.screenHeads(...args)
  }

  function pageFailed(raw: unknown): void {
    const parts = engineOf()
    if (parts instanceof Promise)
      void parts.then(
        (loaded) => loaded.repaint.pageFailed(raw),
        (error) => logClient("error", error),
      )
    else parts.repaint.pageFailed(raw)
  }

  function resumeShown(record?: Attempt): Promise<void> {
    const parts = engineOf()
    return parts instanceof Promise
      ? parts.then((loaded) => loaded.repaint.resumeShown(record))
      : parts.repaint.resumeShown(record)
  }

  function pageHook(name: "page:start" | "page:finish", route: ResolvedRoute, info: PageHookInfo): void {
    if (name === "page:finish") timedEnd("navigation", route.path, info.startTime, { phase: info.action ?? "push" })
    void app.hooks?.callHook(name, route, info).catch((error) => logClient("error", error))
  }

  /** The mounted entries of `keys`, once each, through their `getCachedData` with the cause `"refresh:hook"`. */
  async function refreshHooks(keys: readonly string[]): Promise<void> {
    const store = app.asyncData
    await Promise.all(keys.map((name) => pastCache(() => store?.refreshHook(name)?.())))
  }

  /** A drop from outside the navigator, which the value an earlier answer primed is of before. */
  const dropClient = () => {
    dropPrimedReads()
    dropAll()
  }

  const functionPage: FunctionPage = {
    redirectHold: (signal) => features.reads?.redirectHold(signal) ?? features.loads?.redirectHold(signal),
    statusNote: (signal) => features.reads?.statusNote(signal) ?? features.loads?.statusNote(signal),
    loadRefresh: () => void withRefresh(async () => {}).catch(noop),
    navigations: () => state.navigations,
    openRedirect: async (to, { external, ...options }) =>
      go(
        checkedTarget(outputHref(to), external),
        { ...options, refreshAll: true, type: "form", redirected: true },
        false,
      ),
    async refreshAfterNavigation() {
      await navigationEnded()
      if (!state.destroyed) await refresh()
    },
  }

  /** Resolves once no navigation runs, one that waits for a blocker's answer included; one that loads a document never ends. */
  async function navigationEnded(): Promise<void> {
    while (!state.destroyed && (state.attempt || !settled()))
      await (state.attempt?.nav.complete.catch(noop) ??
        new Promise<void>((resolve) => {
          const changed = () => {
            waiters.delete(changed)
            resolve()
          }
          waiters.add(changed)
        }))
  }

  function refresh(target?: RefreshTarget, input?: unknown): Promise<void> {
    const functions = functionsOf(target)
    if (functions) {
      functionsNamed = true
      const reads = pageReads()
      if (reads) reads.dropFunctions(functions, input)
      else if (features.readsChunk) namedBefore.push([functions, input])
    } else if (!state.destroyed)
      void app.hooks
        ?.callHook("app:data:refresh", target === undefined ? undefined : [target as string | readonly string[]].flat())
        .catch((error) => logClient("error", error))
    if (features.refresh) return withRefresh((part) => part.refresh(target, input))
    const keyed = !functions && target !== undefined
    const loading = state.navigationState.state !== "idle"
    const asked: AskedRefresh = {
      target,
      input,
      during: loading || (!keyed && waitsForCode()),
      navigations: state.navigations,
    }
    if (!state.destroyed && keyed && !state.errorPageRendered) {
      const changed = [target as string | readonly string[]].flat().map(stringMatcher)
      dataCache.clear()
      markChanged((dependency) => changed.some((test) => test(dependency)))
    } else if (!state.destroyed && !asked.target) {
      if (state.errorPageRendered) dropAll()
      else dropPage()
    }
    return withRefresh((part) => part.resume(asked))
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

  function anchorOf(event: Event): LinkElement | undefined {
    if (roots && nearestRoot(event.composedPath(), roots) !== root) return undefined
    return linkOf(event)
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
        if (id !== state.counter) return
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
    browser,
    hashed,
    hasReroute,
    discovery,
    paths,
    matchPage,
    layouts,
    appRoot,
    navigation,
    hoverTimers,
    state,
    anchorOf,
    appLocation,
    pageURL,
    pageOf,
    checkedState,
    checkedTarget,
    loadDocument,
    go,
    trimmedTarget,
    dropSharedPrefetches,
    matchPath,
    interceptOf,
    opensDocument,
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
    pageURL,
    startNavigation,
  })
  listen("submit", onSubmit)

  watchHistory(ready)

  const { onBeforeUnload, onPageHide, onPageShow, unloadLetGo } = createUnload({
    entries,
    persistScroll,
    scrollRestoration,
    submitUnload,
    openAttempt,
    beforeNavigate,
    state,
  })
  if (dom) {
    addEventListener("beforeunload", onBeforeUnload)
    cleanups.push(() => removeEventListener("beforeunload", onBeforeUnload))
    addEventListener("pagehide", onPageHide)
    cleanups.push(() => removeEventListener("pagehide", onPageHide))
    addEventListener("pageshow", onPageShow)
    cleanups.push(() => removeEventListener("pageshow", onPageShow))
  }

  if (dom) {
    addEventListener("scroll", onScroll, { passive: true })
    cleanups.push(() => removeEventListener("scroll", onScroll))
  }

  watchLinks()

  const pageValues =
    app.asyncData &&
    features.readsChunk?.createPageValues({
      state,
      now,
      layouts,
      slotLoads,
      layoutOf,
      loadReads,
      payload,
      hydrated,
      startedAt,
      initial: initialMatch && initialChain && { match: initialMatch, chain: initialChain, url: startURL },
      made: () => navigatorReads,
      named: () => functionsNamed,
      give: (given) => void withRefresh((part) => part.give(given)).catch((error) => logClient("error", error)),
    })
  if (pageValues) {
    app.asyncData.page = pageValues
    cleanups.push(() => {
      if (app.asyncData.page === pageValues) delete app.asyncData.page
    })
  }

  app.error = errorStore
  setRenderFailureHandler(app, (error) => renderFailure(error, pageURL()))

  const lookup = createRouteLookup(named, baseURL, matchPath)
  const masked = (options: NavigateOptions): NavigateOptions =>
    options.mask === undefined ? options : { ...options, mask: checkedTarget(options.mask) }
  function checkedViewTransition(value: unknown): void {
    if (!isViewTransitionCall(value))
      throw new DiagnosticError(HAMUR_E3043, {
        name: "navigate viewTransition",
        forms: "a boolean or { types } of non-empty strings without whitespace",
        value: JSON.stringify(value),
      })
  }
  let queryRuns = 0
  /** The based href of a `{ query }` location; `undefined` when another one or a navigation overtook it while its trim ran. */
  async function queryHref(to: QueryLocation): Promise<string | undefined> {
    const run = ++queryRuns
    const started = state.counter
    const path = await queryTarget(navigator.currentRoute, to.query, to.hash, navigator.searchQueryAsync)
    return run === queryRuns && started === state.counter ? withBase(path, baseURL) : undefined
  }
  async function startNavigation(
    to: string | RouteLocation,
    options: NavigateOptions,
    type: NavigationType,
  ): Promise<NavigationFailure | undefined> {
    checkedState(options.state)
    checkedViewTransition(options.viewTransition)
    const target = isQueryLocation(to) ? await queryHref(to) : href(to, options.relative)
    if (target === undefined) return { type: "superseded" }
    return go(checkedTarget(outputHref(target), options.external), { ...masked(options), type }, false)
  }
  const navigator: Navigator = {
    navigate: (to, options = {}) => startNavigation(to, options, "goto"),
    push: (to, options) => navigator.navigate(to, options),
    replace: async (to, options = {}) => {
      checkedState(options.state)
      checkedViewTransition(options.viewTransition)
      const target = isQueryLocation(to) ? await queryHref(to) : href(to, options.relative)
      if (target === undefined) return { type: "superseded" }
      return go(checkedTarget(outputHref(target), options.external), { ...masked(options), replace: true }, false)
    },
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
    beforeEach: (guard) => counted(register(guards, guard)),
    afterEach: (hook) => register(afterHooks, hook),
    onError: (handler) => register(errorHandlers, handler),
    isReady: () => ready,
    getRoutes: () => lookup.getRoutes(),
    hasRoute: (name) => lookup.hasRoute(name),
    canGoBack: () => state.index > 0,
    pushState: (url, state) => writeShallow(url, state, false),
    replaceState: (url, state) => writeShallow(url, state, true),
    get currentRoute() {
      return state.currentRoute ?? errorRoute(new URL(appLocation()))
    },
    onBeforeNavigate: (fn) => counted(register(beforeHooks, fn)),
    onNavigate: (fn) => register(navigateHooks, fn),
    onAfterNavigate: (fn) => register(afterNavigateHooks, fn),
    block: (fn) => counted(block(fn)),
    unloadLetGo,
    routeGuard: (kind, entry, fn) => counted(routeGuard(kind, entry, fn)),
    disableScrollHandling: () => {
      if (!state.attempt || state.attempt.done) return false
      state.attempt.keepScroll = true
      return true
    },
    refresh,
    searchQuery: (next) => trimSearchSync(searchSchemas(), next),
    searchQueryAsync: async (next) => trimSearch(await currentSchemas(), next),
    navigationId: () => state.counter,
    get: () => attemptsPart.exposed,
    peek: () => state.navigationState,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    destroy() {
      state.destroyed = true
      if (linkCheck) setLinkCheck(undefined)
      if (navigationHookTarget() === navigator) setNavigationHookTarget(undefined)
      if (getFunctionPage() === functionPage) setFunctionPage(undefined)
      if (getCacheDropper() === dropClient) setCacheDropper(undefined)
      loaderCache?.drop()
      navigatorReads?.drop()
      state.controller?.abort()
      abortSwap()
      engine?.stopWatching()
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
  setCacheDropper(dropClient)
  readiness.set(navigator, enter)
  clickTakers.set(navigator, (held) => {
    takingClicks = true
    return held !== undefined && !state.destroyed && dom && takeClick(held)
  })
  setNavigationHookTarget(navigator)
  setLayoutTarget({
    app,
    show(layout) {
      if (!state.currentRoute || state.errorPageRendered || state.destroyed) return
      state.currentRoute = {
        ...state.currentRoute,
        meta: { ...state.currentRoute.meta, layout: layout as ResolvedRoute["meta"]["layout"] },
      }
      const id = state.counter
      void repaint(() => id !== state.counter || state.destroyed, state.shownPayload).catch((error) =>
        logClient("error", error),
      )
    },
  })
  if (previewDraft(app)) {
    // What `show` paints with, so that the first edit of a live preview waits for no script.
    Promise.resolve(engineOf()).catch(() => {})
    type ReadValues = Record<string, Record<string, unknown>>
    const valuesShown = (): ReadValues => ({
      ...(state.shownPayload.reads as ReadValues | undefined),
      ...(state.interception?.reads as ReadValues | undefined),
    })
    shareDraftPage({
      app,
      data: valuesShown,
      async show(data) {
        if (!state.currentRoute || state.errorPageRendered || state.destroyed) return
        const over = state.interception
        if (over?.reads)
          state.interception = {
            ...over,
            reads: Object.fromEntries(
              Object.entries(over.reads as ReadValues).map(([level, own]) => [level, { ...own, ...data[level] }]),
            ),
          }
        const shown = valuesShown()
        const next = (state.shownPayload = {
          ...state.shownPayload,
          reads: {
            ...shown,
            ...Object.fromEntries(Object.entries(data).map(([level, own]) => [level, { ...shown[level], ...own }])),
          },
        })
        try {
          await repaint(() => next !== state.shownPayload || state.destroyed, next)
        } catch (error) {
          logClient("error", error)
        }
      },
    })
  }
  return navigator
}
