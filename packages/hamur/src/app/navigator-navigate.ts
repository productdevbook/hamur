import type { ResolvedRoute, RenderTree, Payload, AdapterClientEntry } from "../adapter/types.ts"
import type { AppErrorSource } from "../shared/client-reports.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { rewriteQuery } from "../shared/rewrite-query.ts"
import { stripBase, rewriteTarget, appTarget } from "../shared/url.ts"
import { pageAnnouncement, type RouteAnnouncerStore } from "./announcer.ts"
import { reloadsOnNavigate } from "./app-update.ts"
import { runtimeConfigOf } from "./app.ts"
import {
  CHUNK_FAILED_MESSAGE,
  reloadedRecently,
  chunkErrorsMode,
  reserveChunkReload,
  callChunkError,
  isChunkError,
} from "./chunk.ts"
import { logShownError, logRenderFailure } from "./client-error.ts"
import { localRoutes, chainHeads } from "./client-loader.ts"
import { logClient } from "./client-log.ts"
import { hasRedirectRule, ruleRewrite, nativeReason, type ClientPaths, type PageProbe } from "./client-paths.ts"
import { isPrerenderedData, type DataResult } from "./data.ts"
import { noteBlocked } from "./dev-warn.ts"
import { toPageError, createError, type HamurError, type ErrorPageProps } from "./error.ts"
import { $fetch } from "./fetch.ts"
import { deepActive } from "./focus.ts"
import type { Head, HeadInput } from "./head.ts"
import type { History as SessionHistory } from "./history.ts"
import type { PageHookInfo } from "./hooks.ts"
import type { LoaderCache, LoaderCacheEntry } from "./loader-cache.ts"
import { withBase, type createHref, type RouteLocation } from "./location.ts"
import { runMiddleware, type MiddlewareRecord } from "./middleware.ts"
import { setNavigationTiming, type Navigation, type NavigationType } from "./navigation.ts"
import type { createBlockers } from "./navigator-blockers.ts"
import type { ShowIntercept } from "./navigator-intercept.ts"
import type { ShowPending } from "./navigator-pending.ts"
import type { createPrefetch } from "./navigator-prefetch.ts"
import type { NavigatorHost } from "./navigator-host.ts"
import type { Refresh } from "./navigator-refresh.ts"
import type { createRouteGuards } from "./navigator-route-guards.ts"
import type { createScrollFocus } from "./navigator-scroll-focus.ts"
import type { Shallow } from "./navigator-shallow.ts"
import type { createViewTransitions } from "./navigator-view-transition.ts"
import type {
  NavigatorOptions,
  Navigator,
  NavigationState,
  HookChain,
  Attempt,
  EntryType,
  Outcome,
  EntryState,
  GoOptions,
  Intercepted,
  PendingGate,
  PendingStart,
  PopControl,
} from "./navigator.ts"
import type { DataCache, HeldPayloads } from "./prefetch.ts"
import {
  redirectKey,
  type HamurRedirect,
  assertSameOrigin,
  resolveRedirect,
  redirectLoopError,
  MAX_REWRITES,
  rewriteLoopError,
  type HamurRewrite,
  rewriteAppPath,
  redirect as redirectTo,
  isRewrite,
  type RedirectFlags,
} from "./redirect.ts"
import { reloadApp, saveReloadState } from "./reload.ts"
import { createRouteContextValues, RouteContextUnavailableError } from "./route-context.ts"
import type { NavigationGuard } from "./router-api.ts"
import {
  type PageModule,
  boundaryCatch,
  refuseUnlisted,
  resolveSearch,
  toResolvedRoute,
  type LazyRoute,
  layoutName,
  loadLayout,
  loadAppRoot,
  appRootOf,
  loadBoundaries,
  loadTemplates,
  loadSlots,
  type ResolvedLayout,
  type Covering,
  type LoadedSlot,
  slotLoads,
  slotInput,
  metaHeads,
  renderTree,
  type LayoutMap,
  type ShouldRefreshArgs,
  type TableMatch,
} from "./routes.ts"
import { fetchServerPage, setServerPageHTML } from "./server-component.ts"
import { type Leaving, leavingFrom, type SwapTargets } from "./swap-targets.ts"
import type { Swap, PageTransition, TransitionLevel } from "./transition.ts"
import type { UrlReads } from "./url-reads.ts"
import type { ViewTransitionHandle } from "./view-transition-option.ts"

/** What `navigate` tells `go` about the navigation it ran. */
export interface Run {
  attempt: Attempt
  ended: AbortController
}

const NO_DATA: DataResult = { type: "data", data: {} }

/** A redirect after a rewrite leaves the URL asked for, so the rewrite's mask goes with it. */
function unrewritten(options: GoOptions): GoOptions {
  if (!options.rewrite) return options
  const kept = { ...options }
  delete kept.mask
  delete kept.rewrite
  return kept
}

/** What a navigation reads of `createNavigator`'s closure: its state through getters, the state it writes through setters. */
export interface NavigateState {
  readonly app: NavigatorOptions["app"]
  readonly adapter: NavigatorOptions["adapter"]
  readonly root: NavigatorOptions["root"]
  readonly setRootHTML: (html: string) => void
  readonly payload: NavigatorOptions["payload"]
  readonly baseURL: NavigatorOptions["baseURL"]
  readonly errorPage: NavigatorOptions["errorPage"]
  readonly fixedParams: NavigatorOptions["fixedParams"]
  readonly fetcher: NavigatorOptions["fetch"]
  readonly paths: ClientPaths
  readonly middleware: MiddlewareRecord[]
  readonly layouts: LayoutMap
  readonly appRoot: NavigatorOptions["appRoot"]
  readonly navigator: Navigator
  readonly entries: SessionHistory
  readonly named: NonNullable<NavigatorOptions["discovery"]>["names"] | NavigatorOptions["routes"]
  readonly origin: string
  readonly base: string
  readonly browser: boolean
  readonly dom: boolean
  readonly hasReroute: boolean
  readonly contextBase: string
  readonly contextHref: ReturnType<typeof createHref>
  readonly focusMode: "heading" | "root" | "none"
  readonly rewrittenEntries: Set<string>
  readonly guards: Array<{ fn: NavigationGuard }>
  readonly marks: Map<string, number>
  readonly matchPage: PageProbe
  readonly dataCache: DataCache
  readonly loaderCache: LoaderCache
  readonly heldPayloads: HeldPayloads
  readonly sharedPrefetches: Map<string, { page: string; held: Record<string, unknown>; run: AbortController }>
  readonly inFlight: Map<string, Promise<DataResult>>
  readonly routeAnnouncer: RouteAnnouncerStore | undefined
  readonly blocked: ReturnType<typeof createBlockers>["blocked"]
  readonly routeGuardSteps: ReturnType<typeof createRouteGuards>["routeGuardSteps"]
  readonly visibleQueue: ReturnType<typeof createPrefetch>["visibleQueue"]
  readonly clearHoverTimers: ReturnType<typeof createPrefetch>["clearHoverTimers"]
  readonly viewTransitionFor: ReturnType<typeof createViewTransitions>["viewTransitionFor"]
  readonly startView: ReturnType<typeof createViewTransitions>["startView"]
  readonly scrolls: ReturnType<typeof createScrollFocus>["scrolls"]
  readonly pathKeyed: ReturnType<typeof createScrollFocus>["pathKeyed"]
  readonly scrollSlot: ReturnType<typeof createScrollFocus>["scrollSlot"]
  readonly saveScroll: ReturnType<typeof createScrollFocus>["saveScroll"]
  readonly scrollFor: ReturnType<typeof createScrollFocus>["scrollFor"]
  readonly focusSkipped: ReturnType<typeof createScrollFocus>["focusSkipped"]
  readonly moveFocus: ReturnType<typeof createScrollFocus>["moveFocus"]

  readonly counter: number
  readonly destroyed: boolean
  readonly state: NavigationState
  readonly dropped: Element[]
  readonly renders: number
  readonly shownEntries: Map<string, LoaderCacheEntry>
  readonly shownChain: LazyRoute[]
  readonly hookChain: HookChain | undefined
  restoreLanded: (() => void) | undefined
  restoring: number | undefined
  replaying: { index: number; landed: () => void; released?: true } | undefined
  unloading: boolean
  navigated: boolean
  attempt: Attempt | undefined
  controller: AbortController | undefined
  currentRoute: ResolvedRoute | undefined
  visibleFiles: number
  committedId: number
  unpainted: boolean
  interception: { owner: string; slot: string; tree: RenderTree; data: Record<string, unknown> } | undefined
  key: string
  screenKey: string
  index: number
  entryType: EntryType
  seedingSlots: Promise<void> | undefined
  layoutRendered: boolean
  markCount: number
  hydratingFor: number | object | undefined
  shownDuringUpdate: HamurError | undefined
  shownPayload: Payload
  rendered: string
  loadedPage: string
  errorPageRendered: boolean
  guardChain: HookChain | undefined

  now(): number
  noop(): void
  isLocation(value: unknown): value is RouteLocation
  sameState(a: Record<string, unknown> | undefined, b: Record<string, unknown> | undefined): boolean
  stringMatcher(key: string): (dependency: string) => boolean
  underRuns(entry: LoaderCacheEntry, above: readonly number[] | undefined): boolean
  askPage(page: PageModule | undefined, args: ShouldRefreshArgs): boolean | undefined
  withoutFormState(payload: Payload): Payload
  appLocation(): string
  readPayloadList(): Promise<Set<string>> | undefined
  settle(nav: Attempt, outcome: Outcome): void
  beforeNavigate(record: Attempt): boolean
  discover(pathname: string): Promise<void> | undefined
  canonicalSlash(url: URL): void
  onScreen(url: URL): TableMatch | undefined
  shallow(...args: Parameters<Shallow>): Promise<void>
  writeEntry(href: string, replace: boolean | undefined, state?: Record<string, unknown>, extra?: EntryState): void
  go(to: string, options: GoOptions, popstate: boolean, pop?: EntryState, steps?: Set<string>): Promise<void>
  navigationError(raw: unknown, source: AppErrorSource, to: ResolvedRoute | undefined): void
  loadDocument(href: string, how?: "assign" | "replace" | "reload"): void
  showErrorPage(raw: unknown, url: URL): boolean
  pageOf(href: string): string
  dropSharedPrefetches(page: string): void
  setState(next: Omit<NavigationState, "pending"> & { pending?: boolean }): void
  pageURL(): URL
  withEntry(route: ResolvedRoute): ResolvedRoute
  showEntryState(): Promise<void>
  rerouteOf(url: URL): string | undefined | Promise<string | undefined>
  matchPath(pathname: string): TableMatch | undefined
  markChanged(test: (dependency: string) => boolean): boolean
  interceptOf(match: TableMatch): Intercepted | undefined
  showIntercept(...args: Parameters<ShowIntercept>): Promise<void>
  openPending(begin: number, live: () => boolean, signals: AbortSignal[]): PendingGate
  startPending(match: TableMatch, gate: PendingGate): PendingStart | undefined
  holdPending(minMs: unknown, signal: AbortSignal): Promise<void> | undefined
  showPending(...args: Parameters<ShowPending>): Promise<void>
  preloadRender(chain: LazyRoute[] | undefined, layout?: string): void
  preloadIslands(result: DataResult): void
  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
  resumeShown(record?: Attempt): Promise<void>
  layoutOf(route: ResolvedRoute): string | undefined
  loaderChain(chain: LazyRoute[], meta: ResolvedRoute["meta"] | undefined): LazyRoute[]
  keptRoutes(url: URL, match: TableMatch, loaders: LazyRoute[], forced?: Set<string>): Promise<Set<string>>
  pageModules(chain: LazyRoute[]): Promise<Map<LazyRoute, PageModule>>
  otherFile(url: URL, chain: LazyRoute[]): boolean
  primesAsync(url: URL, chain: LazyRoute[]): boolean
  payloadSource(url: URL, match: TableMatch): string | undefined | Promise<string | undefined>
  loadSource(loaders: LazyRoute[], path: string, search: string): Promise<string>
  readFile(path: string, priority?: RequestPriority): Promise<DataResult>
  readonly localData: NavigatorHost["localData"]
  cacheTimes(meta: ResolvedRoute["meta"] | undefined): { staleTime: number; gcTime: number; background: boolean }
  cacheKey(
    record: LazyRoute,
    params: ResolvedRoute["params"],
    search: string,
    chain: LazyRoute[],
    reads?: UrlReads,
  ): string
  readonly commitRoutes: NavigatorHost["commitRoutes"]
  withRefresh(run: (part: Refresh) => Promise<void>): Promise<void>
  refreshHooks(keys: readonly string[]): Promise<void>
  announceSkipped(options: GoOptions, to: ResolvedRoute, from: ResolvedRoute): boolean
  pageHook(name: "page:start" | "page:finish", route: ResolvedRoute, info: PageHookInfo): void
  onNavigateHooks(nav: Navigation): Promise<unknown> | undefined
  afterNavigate(nav: Navigation): void
  routeHooks(next: HookChain | undefined): void
  openAttempt(type: NavigationType, pop: EntryState | undefined, parent: Attempt | undefined): Attempt
  featuresFor(to: ResolvedRoute, call: unknown): Promise<unknown> | undefined
  slotNames(match: TableMatch): string[]
  readonly outlets: NavigatorHost["outlets"]
  targetCss(chain: LazyRoute[], layout: string | undefined, slots?: string[]): Promise<string[]>
  addStyles(id: number, urls: string[]): Promise<Element[]>
  dropStyles(id: number, added: Element[]): void
  settleStyles(id: number, urls: string[]): void
  syncHead(url: URL, loadHeads: HeadInput[], error?: boolean, files?: HeadInput): boolean
  showBoundary(
    url: URL,
    route: ResolvedRoute,
    match: TableMatch,
    modules: PageModule[],
    extras: [ResolvedLayout | undefined, unknown, (Covering | undefined)[]],
    failing: number,
    raw: unknown,
    data: Record<string, unknown>,
    loadHeads: HeadInput[],
    css: string[],
    id: number,
  ): Promise<void>
  setError(next: ErrorPageProps | undefined): void
  dropErrorTitle(): void
  endHydration(id: number | object): void
  runUpdate(context: Parameters<AdapterClientEntry["update"]>[0]): ReturnType<AdapterClientEntry["update"]>
  transitionFor(
    to: ResolvedRoute,
    from: ResolvedRoute | null | undefined,
  ): { transition: PageTransition; level: TransitionLevel } | undefined
  swapLevel(to: ResolvedRoute, from: ResolvedRoute): TransitionLevel | undefined
  collectTargets(
    owner: number,
    level: TransitionLevel,
    before: Leaving[] | undefined,
    paint: Parameters<AdapterClientEntry["update"]>[0],
  ): SwapTargets | undefined
  beginSwap(
    plan: { transition: PageTransition; level: TransitionLevel },
    route: ResolvedRoute,
    targets: SwapTargets | undefined,
  ): Swap | undefined
  abortSwap(): void
  watchRoot(owner: number): void
  stopWatching(owner?: number): void
  frame(): Promise<void>
}

export function createNavigate(state: NavigateState) {
  const {
    app,
    adapter,
    root,
    setRootHTML,
    payload,
    baseURL,
    fixedParams,
    fetcher,
    paths,
    middleware,
    layouts,
    appRoot,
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
  } = state

  return async function navigate(
    id: number,
    to: string,
    options: GoOptions,
    popstate: boolean,
    pop: EntryState | undefined,
    steps: Set<string>,
    run: Run,
  ): Promise<void> {
    const url = new URL(to, appLocation())
    const record = run.attempt
    let { from } = record
    let target: ResolvedRoute | undefined
    let undone: Promise<void> | undefined
    const undoPop = () => {
      if (!undone && popstate && pop?.hamurIndex !== undefined && pop.hamurIndex !== state.index) {
        state.restoreLanded?.()
        undone = new Promise<void>((landed) => (state.restoreLanded = landed))
        state.restoring = state.index
        entries.go(state.index - pop.hamurIndex)
      }
    }
    const popControl: PopControl | undefined = popstate
      ? {
          undo: undoPop,
          async replay(stale) {
            if (!undone) return
            await undone
            undone = undefined
            if (stale()) return
            await new Promise<void>((landed) => {
              state.replaying = { index: pop!.hamurIndex!, landed }
              entries.go(pop!.hamurIndex! - state.index)
            })
          },
        }
      : undefined
    const cancelled = () => {
      settle(record, { failure: { type: "cancelled" } })
      undoPop()
    }
    const leaving = async () => {
      record.nav.willUnload = true
      if (beforeNavigate(record)) return (cancelled(), false)
      if (await blocked(record, () => id !== state.counter, popControl)) {
        if (id === state.counter) cancelled()
        return false
      }
      state.unloading = true
      return true
    }
    let discoveryFailure: { error: unknown } | undefined
    const asked = `${url.pathname}${url.search}`
    if (!popstate && url.origin === origin) {
      // canonicalSlash matches the target, so its segment's file comes first
      const early = discover(url.pathname)
      if (early) {
        discoveryFailure = await early.then(
          () => undefined,
          (error: unknown) => ({ error }),
        )
        if (id !== state.counter) return
      }
      canonicalSlash(url)
    }
    steps.add(redirectKey(url.href, url))
    if (!popstate && !options.shallow && url.href === appLocation() && !state.errorPageRendered)
      options = { ...options, replace: true, scroll: options.scroll === true }
    const same = options.shallow && !popstate && options.mask === undefined ? onScreen(url) : undefined
    if (same) {
      state.controller?.abort()
      await shallow(
        id,
        url,
        same,
        () => {
          state.navigated = true
          writeEntry(url.href, options.replace, options.state)
        },
        async (route) => {
          record.nav.to = route
          const stale = () => id !== state.counter
          try {
            let answer: HamurRedirect | false | undefined = false
            if (!beforeNavigate(record) && !(await blocked(record, stale, undefined)))
              answer = await routeGuardSteps(record, same.chain, route, url.search, stale)
            if (stale()) return true
            if (answer === undefined) return false
            if (answer === false) return (cancelled(), true)
            const next = assertSameOrigin(resolveRedirect(answer, named, baseURL), base).to
            if (steps.has(redirectKey(next, url))) throw redirectLoopError(next)
            record.done = true
            if (state.attempt === record) state.attempt = undefined
            void go(next, { ...options, shallow: false, type: "goto", parent: record }, false, undefined, steps)
          } catch (error) {
            if (stale()) return true
            record.error = toPageError(error)
            navigationError(error, "navigation", route)
            logShownError(error)
            if (state.errorPage === undefined) {
              state.unloading = true
              loadDocument(url.href)
              return true
            }
            state.navigated = true
            writeEntry(url.href, options.replace, options.state)
            showErrorPage(error, url)
          }
          return true
        },
        (error) => void (record.error = toPageError(error)),
        () => settle(record, { commit: true }),
        undefined,
        record,
      ).catch((error) => void (record.error = toPageError(error)))
      return
    }
    state.controller?.abort()
    const current = (state.controller = new AbortController())
    const targetPage = pageOf(url.href)
    let takenPrefetch: AbortController | undefined
    current.signal.addEventListener(
      "abort",
      () => {
        takenPrefetch?.abort()
        dropSharedPrefetches(targetPage)
      },
      { once: true, signal: run.ended.signal },
    )
    const fullLoad = () => {
      state.unloading = true
      return popstate
        ? loadDocument(entries.location, "reload")
        : loadDocument(options.rewrite ? options.mask! : url.href)
    }

    const staleLoad = () => {
      if (!browser || options.rewrite) return fullLoad()
      state.unloading = true
      if (reloadApp({ path: url.href })) return
      state.unloading = false
      const error = createError({ status: 503, message: CHUNK_FAILED_MESSAGE })
      if (state.errorPage !== undefined) return failToErrorPage(error)
      record.error = error
      navigationError(error, "chunk", target)
      logShownError(error)
      setState({ state: "idle" })
    }

    const updated =
      reloadsOnNavigate(app) &&
      !(pageOf(url.href) === state.rendered && url.hash !== pageURL().hash) &&
      !(browser && reloadedRecently(url.href))
    if (url.origin !== origin || options.document || updated) {
      if (!(await leaving())) return
      if (updated) state.unloading = true
      if (
        updated &&
        browser &&
        !options.replace &&
        url.origin === origin &&
        !options.document &&
        reloadApp({ path: url.href })
      )
        return
      return popstate
        ? loadDocument(entries.location, "reload")
        : options.replace
          ? loadDocument(url.href, "replace")
          : loadDocument(url.href)
    }
    if (
      !popstate &&
      !options.refreshAll &&
      !options.refresh?.length &&
      options.mask === undefined &&
      !state.interception &&
      pageOf(url.href) === state.rendered &&
      url.hash !== pageURL().hash
    ) {
      state.navigated = true
      saveScroll()
      writeEntry(url.href, options.replace, options.state)
      const shown = state.currentRoute
      if (shown && !state.errorPageRendered) {
        state.currentRoute = withEntry({ ...shown, hash: url.hash, fullPath: `${shown.path}${url.search}${url.hash}` })
        if (!sameState(shown.state, state.currentRoute.state)) await showEntryState()
      }
      void scrollFor(
        state.currentRoute ?? from,
        from,
        { scroll: options.scroll, hash: url.hash, popstate: false },
        () => id === state.counter,
      )
      settle(record, { commit: true })
      return
    }
    let committing = false
    /** The hold is decided: a pending tree that has not painted by then would only flash before the page. */
    let holdDecided = false

    const stale = () => current.signal.aborted || id !== state.counter
    const fail = (error: unknown) => {
      if (stale()) return
      record.error = toPageError(error)
      navigationError(error, "navigation", target)
      logShownError(error)
      setState({ state: "idle" })
      return fullLoad()
    }

    const commitHistory = () => {
      if (!state.unpainted && state.key === state.screenKey) saveScroll()
      state.visibleFiles = 0
      state.committedId = id
      committing = true
      state.navigated = true
      state.unpainted = true
      state.interception = undefined
      if (!popstate) {
        writeEntry(
          options.mask ?? url.href,
          options.replace,
          options.state,
          options.mask === undefined || options.rewrite
            ? undefined
            : { hamurMask: { to: url.href, unmaskOnReload: options.unmaskOnReload !== false } },
        )
        if (options.rewrite) rewrittenEntries.add(state.key)
        return
      }
      state.key = state.screenKey = pop?.hamurKey ?? state.key
      rewrittenEntries.delete(state.key)
      state.index = pop?.hamurIndex ?? state.index
      state.entryType = "pop"
    }
    const failToErrorPage = (error: unknown) => {
      if (stale()) return
      if (state.errorPage === undefined) return fail(error)
      record.error = toPageError(error)
      navigationError(error, "navigation", target)
      logShownError(error)
      commitHistory()
      showErrorPage(error, url)
      setState({ state: "idle" })
    }
    /** Renders `to`, an app path, under the URL asked for, as a masked navigation that writes no `hamurMask`. */
    const followRewrite = (to: string) => {
      const chain = options.rewrite ?? [`${stripBase(url.pathname, baseURL) ?? url.pathname}${url.search}`]
      let path = ""
      let next = ""
      try {
        path = rewriteQuery(rewriteTarget(to), url.search)
        next = `${withBase(path, baseURL)}${url.hash}`
        const resolved = new URL(next, url)
        if (resolved.origin !== url.origin || stripBase(resolved.pathname, baseURL) === undefined)
          throw new DiagnosticError("HAMUR_E2109", `rewrite target ${path} resolves outside app.baseURL ${baseURL}`)
      } catch (error) {
        return failToErrorPage(error)
      }
      if (chain.includes(path) || chain.length > MAX_REWRITES || steps.has(redirectKey(next, url)))
        return failToErrorPage(rewriteLoopError([...chain, path], 500))
      record.done = true
      if (state.attempt === record) state.attempt = undefined
      return go(
        next,
        {
          ...(popstate ? { replace: true } : options),
          mask: options.mask ?? url.href,
          rewrite: [...chain, path],
          type: "goto",
          parent: record,
        },
        false,
        undefined,
        steps,
      )
    }
    const resolvedRewrite = (value: HamurRewrite) => {
      let to
      try {
        to = rewriteAppPath(value, named)
      } catch (error) {
        return failToErrorPage(error)
      }
      return followRewrite(to)
    }
    const chunkFail = async (error: Error) => {
      if (stale()) return
      const reload = chunkErrorsMode() !== "manual" && reserveChunkReload(url.href)
      await callChunkError(app.hooks, { error, url: url.href, stage: "navigation", reload })
      if (stale()) return
      if (reload) {
        saveReloadState(url.href)
        return fail(error)
      }
      if (state.errorPage !== undefined)
        return failToErrorPage(createError({ status: 503, message: CHUNK_FAILED_MESSAGE, cause: error }))
      record.error = toPageError(error)
      navigationError(error, "chunk", target)
      logShownError(error)
      setState({ state: "idle" })
    }

    const discovering = discoveryFailure ? Promise.reject(discoveryFailure.error) : discover(url.pathname)
    if (discovering) {
      try {
        await discovering
      } catch (error) {
        return chunkFail(error instanceof Error ? error : new Error(String(error)))
      }
      if (stale()) return
    }
    state.dropped.push(...visibleQueue.clear())
    clearHoverTimers()
    const below = stripBase(url.pathname, baseURL)
    if (hasReroute && !options.rewrite && below !== undefined) {
      let mapped: string | undefined
      try {
        const answer = rerouteOf(url)
        const path = answer instanceof Promise ? await answer : answer
        if (path !== undefined && rewriteQuery(rewriteTarget(path), url.search) !== `${below}${url.search}`)
          mapped = path
      } catch (error) {
        if (stale()) return
        logClient("error", error)
        current.abort()
        return cancelled()
      }
      if (stale()) return
      if (mapped !== undefined) return followRewrite(mapped)
    }
    let ruled: string | null | undefined
    try {
      ruled = below === undefined || hasRedirectRule(below, paths) ? undefined : ruleRewrite(below, "", paths)
    } catch {
      ruled = null
    }
    if (ruled === null) {
      if (!(await leaving())) return
      return fullLoad()
    }
    if (ruled !== undefined) return followRewrite(ruled)
    const match = matchPath(url.pathname)
    if (!match) {
      if (!(await leaving())) return
      return options.replace && !popstate && !options.rewrite && nativeReason(url.pathname, baseURL, paths, matchPage)
        ? loadDocument(url.href, "replace")
        : fullLoad()
    }
    if (hasRedirectRule(match.path, paths) || match.chain.some((record) => record.islands)) {
      if (!(await leaving())) return
      return fullLoad()
    }

    if (options.refresh?.length) {
      dataCache.clear()
      const changed = options.refresh.map(stringMatcher)
      markChanged((dependency) => changed.some((test) => test(dependency)))
    }
    if (!popstate) saveScroll()
    const background = popstate ? pop?.hamurBackground : ""
    const intercepted =
      options.mask === undefined &&
      background !== undefined &&
      (!background || pageOf(new URL(background, appLocation()).href) === state.rendered)
        ? interceptOf(match)
        : undefined
    if (intercepted) return showIntercept(id, url, intercepted, record, options, popstate ? pop : undefined, current)
    setState({
      state: "loading",
      to: `${url.pathname}${url.search}${url.hash}`,
      requested: options.rewrite && options.mask ? pageOf(new URL(options.mask, url).href) : asked,
      type: record.nav.type,
      from,
      complete: record.nav.complete,
      pending: state.state.pending,
    })
    const marked = state.markCount
    const waitStart = now()
    let prefetchedData = false
    const gate = openPending(Date.now(), () => !stale() && !committing && !run.ended.signal.aborted, [
      current.signal,
      run.ended.signal,
    ])
    const pending = startPending(match, gate)

    let modules: PageModule[]
    const chunkStart = now()
    void readPayloadList()
    preloadRender(match.chain)
    try {
      ;[modules] = await Promise.all([loadModules(match.chain), resumeShown(record)])
    } catch (error) {
      return isChunkError(error) ? chunkFail(error) : fail(error)
    }
    record.chunkMs += now() - chunkStart
    if (stale()) return
    from = record.from
    let route: ResolvedRoute
    let redirect: HamurRedirect | HamurRewrite | false | undefined
    const navigationContext = createRouteContextValues()
    const caught = boundaryCatch(match.chain)
    try {
      await refuseUnlisted(match, fixedParams, caught)
      route = target = await resolveSearch(toResolvedRoute(url, match, modules), modules, caught)
      preloadRender(undefined, layoutOf(route))
      record.nav.to = route
      gate.setMs(route.meta.pendingMs)
      if (route.meta.scripts === false || (route.meta.serverOnly === true && !match.chain.at(-1)!.serverOnly)) {
        if (!(await leaving())) return
        return fullLoad()
      }
      record.to = route
      if (beforeNavigate(record) || (await blocked(record, stale, popControl, gate))) redirect = false
      else {
        if (pending)
          void showPending(
            pending,
            id,
            match,
            modules,
            route,
            () => !stale() && !committing && !holdDecided && !state.unloading && !run.ended.signal.aborted,
          )
        redirect = await routeGuardSteps(record, match.chain, route, url.search, stale)
      }
      if (redirect === undefined && !stale())
        redirect = await runMiddleware(
          middleware,
          modules,
          route,
          state.currentRoute,
          { state: app.state, app, context: navigationContext },
          caught,
        )
    } catch (error) {
      return failToErrorPage(error)
    }
    if (stale()) return
    try {
      for (const { fn } of redirect === undefined ? [...guards] : []) {
        const answer = await fn(route, from)
        if (stale()) return
        if (answer === false) redirect = false
        else if (typeof answer === "string" || isLocation(answer)) redirect = redirectTo(answer)
        if (redirect !== undefined) break
      }
    } catch (error) {
      return failToErrorPage(error)
    }
    if (redirect === false) {
      current.abort()
      return cancelled()
    }
    if (isRewrite(redirect)) return resolvedRewrite(redirect)
    const follow = (next: string, flags: RedirectFlags = {}) => {
      if (steps.has(redirectKey(next, url))) return failToErrorPage(redirectLoopError(next))
      record.done = true
      if (state.attempt === record) state.attempt = undefined
      return go(
        next,
        {
          ...(popstate ? { replace: true } : unrewritten(options)),
          ...(flags.replace ? { replace: true } : {}),
          ...(flags.document ? { document: true } : {}),
          type: "goto",
          parent: record,
        },
        false,
        undefined,
        steps,
      )
    }
    if (redirect) {
      let target
      try {
        target = assertSameOrigin(resolveRedirect(redirect, named, baseURL), base)
      } catch (error) {
        return failToErrorPage(error)
      }
      return follow(target.to, target)
    }
    const loaders = loaderChain(caught.failure ? match.chain.slice(0, caught.failure.index) : match.chain, route.meta)
    const reuse = !(options.fresh || options.refreshAll || (!popstate && pageOf(url.href) === state.rendered))
    const forced = new Set<string>()
    const restoreKey = popstate && reuse ? pop?.hamurKey : undefined
    let screenKept: Set<string>
    let restorePages: Map<LazyRoute, PageModule> | undefined
    try {
      screenKept = reuse ? await keptRoutes(url, match, loaders, forced) : new Set()
      if (restoreKey !== undefined) restorePages = await pageModules(loaders)
    } catch (error) {
      return failToErrorPage(error)
    }
    if (stale()) return
    let payloadPath =
      reuse && !caught.failure && !options.refresh?.length && otherFile(url, match.chain)
        ? await payloadSource(url, match)
        : undefined
    if (stale()) return
    const times = cacheTimes(route.meta)
    const fromCache = new Map<string, LoaderCacheEntry>()
    const staleNames = new Set<string>()
    if (reuse && !isPrerenderedData()) {
      let above: number[] | undefined = []
      for (const record of loaders) {
        if (!record.hasLoader) continue
        if (screenKept.has(record.name)) {
          const shown = state.shownEntries.get(record.name)
          above = shown && above ? [...above, shown.id] : undefined
          continue
        }
        const found = forced.has(record.name)
          ? undefined
          : loaderCache.get(
              (reads) => cacheKey(record, match.params, url.search, loaders, reads),
              popstate ? pop?.hamurKey : undefined,
            )
        const entry = found && underRuns(found, above) ? found : undefined
        const restoring = restoreKey !== undefined && !!entry?.historyKeys.has(restoreKey)
        const refreshing =
          restoring &&
          askPage(restorePages?.get(record), {
            currentUrl: new URL(state.rendered, base),
            nextUrl: url,
            defaultShouldRefresh: false,
          }) === true
        if (refreshing) break
        if (entry && (restoring || now() - entry.loadedAt < times.staleTime)) fromCache.set(record.name, entry)
        else if (entry && times.background && !payloadPath)
          (fromCache.set(record.name, entry), staleNames.add(record.name))
        else break
        above = [...above!, entry.id]
      }
    }
    const keptStatus = (): { status?: number } => {
      const newest = [...fromCache.values()].reduce<LoaderCacheEntry | undefined>(
        (best, entry) => (!best || entry.loadedAt > best.loadedAt ? entry : best),
        undefined,
      )
      const status = fromCache.size > 0 ? newest?.status : state.shownPayload.status
      return typeof status === "number" ? { status } : {}
    }
    const keptNow = () => new Set([...screenKept, ...fromCache.keys()])
    const allKept = () => loaders.every((record) => !record.hasLoader || keptNow().has(record.name))
    const fetchStale = () => {
      for (const name of staleNames) fromCache.delete(name)
      staleNames.clear()
    }
    if (!allKept()) fetchStale()
    if (forced.size || (fromCache.size && allKept())) payloadPath = undefined
    const action = popstate ? "pop" : options.replace ? "replace" : "push"
    const direction = popstate && pop?.hamurIndex !== undefined && pop.hamurIndex < state.index ? "back" : "forward"
    const announcing = !!routeAnnouncer?.enabled && !announceSkipped(options, route, from)
    pageHook("page:start", route, { action, startTime: record.started })
    if (announcing) record.announcing = routeAnnouncer!.begin()

    const serverPage = match.chain.at(-1)!.serverOnly && !caught.failure ? match.chain.at(-1)! : undefined
    const pageDocument =
      serverPage && fetchServerPage(url.href.split("#")[0]!, serverPage.name, current.signal, fetcher)
    pageDocument?.catch(() => {})
    if (state.seedingSlots) {
      await state.seedingSlots
      state.seedingSlots = undefined
      if (stale()) return
    }
    let css: string[] = []
    let cssTargets: Promise<string[]>
    try {
      cssTargets = targetCss(match.chain, layoutName(route.meta, layouts), slotNames(match))
    } catch {
      cssTargets = Promise.resolve([])
    }
    const cssLoad = cssTargets.then(
      (urls): Element[] | Promise<Element[]> => (stale() ? [] : addStyles(id, (css = urls))),
      (): Element[] => [],
    )
    const layoutStart = now()
    const layoutLoad = Promise.all([
      loadLayout(route.meta, layouts),
      loadAppRoot(appRootOf(appRoot, route.meta)),
      loadBoundaries(match.chain),
      loadTemplates(match.chain),
      loadSlots(match),
      featuresFor(route, options.viewTransition),
      cssTargets,
    ]).then(
      (value) => ((record.chunkMs += now() - layoutStart), { ok: true as const, value }),
      (error: unknown) => ({ ok: false as const, error }),
    )
    let file: DataResult | undefined
    if (payloadPath !== undefined) {
      const fileStart = now()
      const prefetched = heldPayloads.has(payloadPath)
      const answer = await readFile(payloadPath)
      record.dataMs += now() - fileStart
      if (stale()) return dropStyles(id, await cssLoad)
      preloadIslands(answer)
      if (answer.type === "data") {
        file = answer
        if (prefetched) prefetchedData = true
      }
    }
    const fromFile = isPrerenderedData() || file !== undefined
    let data: DataResult
    let kept: Set<string>
    let sent: number | undefined
    let sentMark = marked
    const sameChain =
      loaders.length === state.shownChain.length && loaders.every((record, at) => record === state.shownChain[at])
    let hooked = false
    let layout: ResolvedLayout | undefined
    let rootComponent: unknown
    let boundaries: (Covering | undefined)[] = []
    let templates: unknown[] = []
    let slots: LoadedSlot[] = []
    const slotRun = Promise.all(
      slotLoads(match, fromFile ? -1 : caught.failure?.index).map(async (slot) => ({
        owner: slot.owner,
        result: await localData(
          slot.match.chain,
          url,
          { ...route, ...(await slotInput(url, slot.match)) },
          new Set(),
          () => undefined,
          current.signal,
          navigationContext,
        ),
      })),
    )
    slotRun.catch(() => {})
    for (;;) {
      kept = keptNow()
      sent = undefined
      try {
        if (file) data = file
        else if (!fromFile && allKept() && (sameChain || fromCache.size > 0))
          data = { type: "data", data: {}, ...keptStatus() }
        else if (fromFile) {
          const source = await loadSource(loaders, match.path, url.search)
          if (heldPayloads.has(source)) prefetchedData = true
          const dataStart = now()
          data = await readFile(source)
          record.dataMs += now() - dataStart
          preloadIslands(data)
        } else if (localRoutes(loaders, kept).size) {
          const source = await loadSource(loaders, match.path, url.search)
          const heldData = (state.shownPayload.data ?? {}) as Record<string, unknown>
          const held = (name: string) => (fromCache.has(name) ? fromCache.get(name)!.data : heldData[name])
          const load = () => localData(loaders, url, route, kept, held, current.signal, navigationContext)
          const shared = sharedPrefetches.get(source)
          sharedPrefetches.delete(source)
          if (
            !shared ||
            kept.size !== Object.keys(shared.held).length ||
            [...kept].some((name) => !Object.hasOwn(shared.held, name) || shared.held[name] !== held(name))
          ) {
            shared?.run.abort()
            dataCache.take(source)
          } else takenPrefetch = shared?.run
          sent = (options.refreshAll ? undefined : dataCache.sentAt(source)) ?? now()
          sentMark = state.markCount
          const prefetched = dataCache.take(source)
          if (prefetched) prefetchedData = true
          const dataStart = now()
          const fromPrefetch = prefetched?.then((result) =>
            result.type === "error" && result.error instanceof RouteContextUnavailableError && !stale()
              ? load()
              : result,
          )
          const running =
            fromPrefetch && !options.refreshAll
              ? fromPrefetch.catch((error) => (stale() ? Promise.reject(error) : load()))
              : load()
          inFlight.set(source, running)
          try {
            data = await running
          } finally {
            if (inFlight.get(source) === running) inFlight.delete(source)
          }
          record.dataMs += now() - dataStart
        } else data = NO_DATA
      } catch (error) {
        dropStyles(id, await cssLoad)
        return fail(error)
      }
      if (data.type === "error") {
        const failed = data
        if (
          caught.take(
            match.chain.findIndex((record) => record.name === failed.route),
            failed.error,
          )
        )
          data = { type: "data", data: failed.data ?? {} }
      }
      const loadedLayout = await layoutLoad
      const addedCss = await cssLoad
      if (stale() || data.type !== "data" || !loadedLayout.ok) dropStyles(id, addedCss)
      if (stale()) return
      if (data.type === "redirect") {
        let next
        try {
          next = appTarget(data.to, true)
        } catch (error) {
          return failToErrorPage(error)
        }
        return follow(next, data)
      }
      if (data.type === "rewrite") return followRewrite(data.to)
      if (data.type === "reload") return staleLoad()
      if (data.type === "error") return failToErrorPage(data.error)
      if (!loadedLayout.ok)
        return isChunkError(loadedLayout.error) ? chunkFail(loadedLayout.error) : failToErrorPage(loadedLayout.error)
      ;[layout, rootComponent, boundaries, templates, slots] = loadedLayout.value
      if (!hooked) {
        hooked = true
        const waiting = onNavigateHooks(record.nav)
        if (waiting) {
          await waiting
          if (stale()) return
        }
      }
      const lost = [...fromCache].filter(([, entry]) => !loaderCache.holds(entry)).map(([name]) => name)
      if (!lost.length) break
      for (const name of lost) fromCache.delete(name)
      fetchStale()
    }

    const held = (state.shownPayload.data ?? {}) as Record<string, unknown>
    const merged = { ...data.data }
    for (const name of kept) {
      const entry = fromCache.get(name)
      if (entry) merged[name] = entry.data
      else if (Object.hasOwn(held, name)) merged[name] = held[name]
      else delete merged[name]
    }
    let slotData: Awaited<typeof slotRun>
    try {
      slotData = await slotRun
    } catch (error) {
      dropStyles(id, await cssLoad)
      return fail(error)
    }
    if (stale()) return
    for (const { owner, result } of slotData) {
      if (caught.failure && owner >= caught.failure.index) continue
      if (result.type === "redirect") {
        dropStyles(id, await cssLoad)
        let next
        try {
          next = appTarget(result.to, true)
        } catch (error) {
          return failToErrorPage(error)
        }
        return follow(next, result)
      }
      if (result.type === "rewrite") {
        dropStyles(id, await cssLoad)
        return followRewrite(result.to)
      }
      if (result.type === "reload") return staleLoad()
      if (result.type === "error") {
        dropStyles(id, await cssLoad)
        return failToErrorPage(result.error)
      }
      Object.assign(merged, result.data)
    }
    if (serverPage && !caught.failure) {
      let markup: string | undefined
      try {
        markup = await pageDocument
      } catch (error) {
        dropStyles(id, await cssLoad)
        return fail(error)
      }
      if (stale()) return
      if (markup === undefined) {
        dropStyles(id, await cssLoad)
        return fullLoad()
      }
      setServerPageHTML(app, serverPage.name, markup)
    }
    let loadHeads: Awaited<ReturnType<typeof chainHeads>> = []
    const shownLoaders = caught.failure ? loaderChain(match.chain.slice(0, caught.failure.index), route.meta) : loaders
    try {
      if (shownLoaders.some((record) => record.hasLoader && record.sharedLoader))
        loadHeads = await chainHeads(shownLoaders, merged, {
          params: route.params,
          query: route.query,
          search: route.search,
          url,
          route,
          fetch: $fetch,
          setHeaders: noop,
          runtimeConfig: runtimeConfigOf(app) as never,
          signal: current.signal,
          context: navigationContext,
        })
    } catch (error) {
      return failToErrorPage(error)
    }
    if (stale()) return
    const minimum = holdPending(route.meta.pendingMinMs, current.signal)
    if (!minimum) holdDecided = true
    if (minimum) {
      await minimum
      if (stale()) return
    }
    if (caught.failure) {
      const { index, error } = caught.failure
      record.error = toPageError(error)
      navigationError(error, "navigation", target)
      logShownError(error)
      commitHistory()
      state.currentRoute = route = withEntry(route)
      state.layoutRendered = true
      const above = new Set(shownLoaders.map((loader) => loader.name))
      const shownData = Object.fromEntries(Object.entries(merged).filter(([name]) => above.has(name)))
      await showBoundary(
        url,
        route,
        match,
        modules,
        [layout, rootComponent, boundaries],
        index,
        error,
        shownData,
        loadHeads,
        css,
        id,
      )
      if (id === state.counter) setState({ state: "idle" })
      return
    }
    if (route.meta.instant === true && !pending && !prefetchedData) {
      const loading = loaders.findLast((entry) => entry.hasLoader)
      noteBlocked({
        path: url.pathname,
        ms: now() - waitStart,
        file: loading?.loadFile ?? loading?.file ?? match.chain.at(-1)?.file,
      })
    }
    commitHistory()
    state.currentRoute = route = withEntry(route)
    state.layoutRendered = true
    commitRoutes(loaders, match.params, url.search, (name) => !kept.has(name), data.deps ?? {}, marked, {
      data: merged,
      ...(data.urlReads ? { urlReads: data.urlReads } : {}),
      cached: fromCache,
      file: file !== undefined,
      ...(sent !== undefined ? { sent, sentMark } : {}),
      gcTime: times.gcTime,
      ...(data.status !== undefined ? { status: data.status } : {}),
    })
    if (staleNames.size) {
      for (const name of staleNames) marks.set(name, ++state.markCount)
      void withRefresh((part) => part.rerunMarked()).catch((error) => logClient("error", error))
    }
    if (file) {
      // State outlives the page, so the build's is left out and `useState` runs its `init` here.
      if (primesAsync(url, match.chain)) {
        state.hydratingFor = id
        app.asyncData?.prime(data.async ?? {})
      }
    } else if (fromFile) {
      for (const [name, value] of Object.entries(data.state ?? {})) if (!app.state.has(name)) app.state.set(name, value)
      if (app.asyncData) {
        state.hydratingFor = id
        app.asyncData.restore(data.async ?? {})
      }
    } else if (data.async && Object.keys(data.async).length && app.asyncData) {
      state.hydratingFor = id
      app.asyncData.restore(data.async, sent)
    }
    state.shownDuringUpdate = undefined
    state.shownPayload = withoutFormState({
      ...payload,
      route: route.name,
      data: merged,
      serverRendered: false,
      status: data.status,
      prerendered: fromFile ? true : undefined,
      boundary: undefined,
    })
    const headChanged = syncHead(url, [...metaHeads(route), ...loadHeads], false, match.chain.at(-1)?.files)
    void app.hooks?.callHook("page:data", { route, data: merged }).catch((error) => logClient("error", error))
    const renderStart = now()
    const view = viewTransitionFor(route, from, options)
    const plan = view ? undefined : transitionFor(route, from)
    abortSwap()
    let before: Leaving[] | undefined
    const paint: Parameters<typeof adapter.update>[0] = {
      url,
      route,
      tree: outlets(
        renderTree(match, modules, layout, rootComponent, boundaries, templates, route),
        match,
        slots,
        route,
        merged,
      ),
      payload: state.shownPayload,
      head: app.head,
      app,
      navigator: state.navigator,
      baseURL: contextBase,
      href: contextHref,
      root,
      setRootHTML,
    }
    const entered: HookChain = { records: match.chain, modules, route, search: url.search }
    const newer = () => (view ? state.committedId !== id : id !== state.counter)
    const done: { swap?: Swap; left?: HookChain; scrollBefore?: { x: number; y: number }; entering?: Element[] } = {}
    const focusing = focusMode !== "none" && dom && !focusSkipped(options, route, from)
    const watchLevel =
      plan?.level ??
      ((focusing && focusMode === "heading") || announcing ? (swapLevel(route, from) ?? "page") : undefined)
    const activeBefore = focusing ? deepActive() : null
    const scroll = (): Promise<void> | undefined => {
      done.scrollBefore = dom ? { x: scrollX, y: scrollY } : undefined
      return record.keepScroll
        ? undefined
        : scrollFor(
            state.currentRoute ?? route,
            from,
            {
              scroll: options.scroll,
              hash: url.hash,
              saved: popstate || pathKeyed ? scrolls.get(scrollSlot(url.pathname)) : undefined,
              popstate,
            },
            () => !newer(),
          )
    }
    /** The update of a navigation: the tree, the head, the stylesheets, and inside a view transition the scroll; false when the navigation ended there. */
    const render = async (): Promise<boolean> => {
      let painted: ReturnType<typeof adapter.update>
      try {
        if (watchLevel && adapter.transitionTargets)
          before = leavingFrom(adapter.transitionTargets(paint)[watchLevel] ?? [])
        else if (watchLevel) watchRoot(id)
        painted = runUpdate(paint)
      } catch (error) {
        const deliberate = error === state.shownDuringUpdate
        state.shownDuringUpdate = undefined
        record.error = toPageError(error)
        navigationError(error, "render", target)
        if (!deliberate) logRenderFailure(error)
        if (!showErrorPage(error, url)) fullLoad()
        return false
      }
      if (state.shownDuringUpdate) {
        const shown = state.shownDuringUpdate
        state.shownDuringUpdate = undefined
        record.error = toPageError(shown)
        navigationError(shown, "render", target)
        if (!showErrorPage(shown, url)) fullLoad()
        return false
      }
      state.rendered = state.loadedPage = `${url.pathname}${url.search}`
      if (painted) {
        const mine = state.renders
        const superseded = () => newer() || state.renders !== mine
        try {
          await painted
        } catch (error) {
          if (superseded()) return false
          record.error = toPageError(error)
          navigationError(error, "render", target)
          logRenderFailure(error)
          if (!showErrorPage(error, url)) fullLoad()
          return false
        }
        if (superseded()) return false
      }
      record.renderMs = now() - renderStart
      const targets = watchLevel ? collectTargets(id, watchLevel, before, paint) : undefined
      done.entering = targets?.entering
      done.swap = plan && beginSwap(plan, route, targets)
      if (headChanged) (app.head as Partial<Head> | undefined)?.apply?.()
      settleStyles(id, css)
      state.errorPageRendered = false
      // Cleared only after the new tree replaced the error page, so a mounted error page never reads `undefined`.
      setError(undefined)
      dropErrorTitle()
      endHydration(id)
      if (!fromFile) app.asyncData?.renewPrimed()
      record.committed = true
      pageHook("page:finish", route, { action, startTime: record.started, duration: now() - record.started })
      if (options.refreshAll)
        void refreshHooks(app.asyncData?.hookedKeys() ?? []).catch((error) => logClient("error", error))
      if (!view) {
        done.left = state.hookChain
        state.guardChain = entered
      }
      if (view) {
        const scrolling = scroll()
        if (scrolling) await scrolling
      }
      return true
    }

    if (view) {
      state.rendered = state.loadedPage = `${url.pathname}${url.search}`
      done.left = state.hookChain
      state.guardChain = entered
    }
    let rendering: boolean
    let handle: ViewTransitionHandle | undefined
    if (view) {
      let begin!: () => Promise<boolean>
      const updated = new Promise<boolean>((resolve, reject) => {
        begin = () => {
          const run = newer() ? Promise.resolve(false) : render()
          run.then(resolve, reject)
          return run
        }
      })
      handle = startView(() => begin(), view.types, direction)
      rendering = handle ? await updated : await render()
    } else rendering = await render()
    if (!rendering) return void stopWatching(id)
    const { swap, left } = done
    const announced = () => {
      if (record.announcing === undefined) return
      const token = record.announcing
      record.announcing = undefined
      routeAnnouncer!.finish(token, () => pageAnnouncement(done.entering ?? [], root, url.pathname))
    }
    if (!view) {
      await frame()
      if (swap) await swap.left
    }
    if (state.destroyed) return
    // Superseded during the scroll frame: its commit still runs the route hooks, unless the newer one already did.
    if (newer()) {
      swap?.enter()
      announced()
      return void (state.hookChain === left && routeHooks(entered))
    }
    if (!view) {
      const scrolling = scroll()
      if (scrolling) {
        await scrolling
        if (newer()) {
          swap?.enter()
          announced()
          return void (state.hookChain === left && routeHooks(entered))
        }
      }
    }
    const { scrollBefore } = done
    if (swap) {
      swap.enter()
      void swap.entered
        .then(() => (swap.aborted ? undefined : app.hooks?.callHook("page:transition:finish", route)))
        .catch((error) => logClient("error", error))
    }
    if ((focusing || announcing) && handle) await handle.updateCallbackDone?.catch(noop)
    if (focusing && !newer()) moveFocus(done.entering ?? [], url.hash, activeBefore)
    announced()
    setState({ state: "idle" })
    const ms = (value: number) => Math.max(0, Math.round(value))
    setNavigationTiming(route, {
      from: record.fromPath,
      to: url.pathname,
      duration: ms(now() - record.started),
      dataMs: ms(record.dataMs),
      chunkMs: ms(record.chunkMs),
      renderMs: ms(record.renderMs),
    })
    void app.hooks?.callHook("page:rendered", route).catch((error) => logClient("error", error))
    afterNavigate(record.nav)
    // The scroll ran before onAfterNavigate, so a call there puts the position back in the same task, before a paint.
    if (record.keepScroll && scrollBefore && (scrollX !== scrollBefore.x || scrollY !== scrollBefore.y))
      scrollTo(scrollBefore.x, scrollBefore.y)
    settle(record, { commit: true })
    routeHooks(entered)
    if (options.intercept === undefined || id !== state.counter) return
    const shown = new URL(options.intercept, appLocation())
    const found = matchPath(shown.pathname)
    const over = found && interceptOf(found)
    if (over)
      await showIntercept(id, shown, over, (state.attempt = openAttempt("popstate", pop, undefined)), {}, pop, current)
    else void go(shown.href, {}, true, pop)
  }
}
