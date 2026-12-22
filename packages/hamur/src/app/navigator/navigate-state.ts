import type { AdapterClientEntry, Payload, ResolvedRoute } from "../../adapter/types.ts"
import type { AppErrorSource } from "../../shared/client-reports.ts"
import type { RouteAnnouncerStore } from "../announcer.ts"
import type { ClientPaths, PageProbe } from "../client-paths.ts"
import type { DataResult } from "../data.ts"
import type { PayloadList } from "./payload-list.ts"
import type { ErrorPageProps } from "../error.ts"
import type { HeadInput } from "../head.ts"
import type { History as SessionHistory } from "../history.ts"
import type { PageHookInfo } from "../hooks.ts"
import type { LoaderCache, LoaderCacheEntry } from "../loader-cache.ts"
import type { createHref, RouteLocation } from "../location.ts"
import type { MiddlewareRecord } from "../middleware.ts"
import type { Navigation, NavigationType } from "../navigation.ts"
import type { createBlockers } from "./blockers.ts"
import type { TakenPrefetch } from "./data-request.ts"
import type { EntryState } from "./history.ts"
import type { BaseFunctions, NavigatorHost } from "./host.ts"
import type { ShowIntercept } from "./intercept.ts"
import type { ShowPending } from "./pending.ts"
import type { createPrefetch } from "./prefetch.ts"
import type { Refresh } from "./refresh.ts"
import type { createRouteGuards } from "./route-guards.ts"
import type { createScrollFocus } from "./scroll-focus.ts"
import type { Shallow } from "./shallow.ts"
import type { createViewTransitions } from "./view-transition.ts"
import type {
  Attempt,
  GoOptions,
  HookChain,
  Intercepted,
  NavigationState,
  Navigator,
  NavigatorOptions,
  Outcome,
  PendingGate,
  PendingStart,
} from "./index.ts"
import type { DataCache, HeldPayloads } from "../prefetch.ts"
import type { NavigationGuard } from "../router-api.ts"
import type {
  Covering,
  LayoutMap,
  LazyRoute,
  PageModule,
  ResolvedLayout,
  ShouldRefreshArgs,
  TableMatch,
} from "../routes.ts"
import type { Leaving, SwapTargets } from "../swap-targets.ts"
import type { PageTransition, Swap, TransitionLevel } from "../transition.ts"
import type { UrlReads } from "../url-reads.ts"
import type { PayloadSource } from "./payload.ts"
import type { NavigatorState } from "./state.ts"

/** What a navigation reads of `createNavigator`'s closure: the navigator state, which it reads and writes. */
export interface NavigateState extends BaseFunctions {
  readonly app: NavigatorOptions["app"]
  readonly adapter: NavigatorOptions["adapter"]
  readonly root: NavigatorOptions["root"]
  readonly setRootHTML: (html: string) => void
  readonly payload: NavigatorOptions["payload"]
  readonly baseURL: NavigatorOptions["baseURL"]
  readonly state: NavigatorState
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
  readonly deciding: NavigatorHost["deciding"]
  readonly marks: Map<string, number>
  readonly matchPage: PageProbe
  readonly dataCache: DataCache
  readonly loaderCache: LoaderCache | undefined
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

  readonly dropped: Element[]

  now(): number
  noop(): void
  isLocation(value: unknown): value is RouteLocation
  sameState(a: Record<string, unknown> | undefined, b: Record<string, unknown> | undefined): boolean
  stringMatcher(key: string): (dependency: string) => boolean
  underRuns(entry: LoaderCacheEntry, above: readonly number[] | undefined): boolean
  askPage(page: PageModule | undefined, args: ShouldRefreshArgs): boolean | undefined
  withoutFormState(payload: Payload): Payload
  appLocation(): string
  readPayloadList(): Promise<PayloadList> | undefined
  settle(nav: Attempt, outcome: Outcome): void
  beforeNavigate(record: Attempt, hashOnly?: boolean): boolean
  discover(pathname: string): Promise<void> | undefined
  canonicalSlash(url: URL): void
  onScreen(url: URL): TableMatch | undefined
  shallow(...args: Parameters<Shallow>): Promise<void>
  writeEntry(href: string, replace: boolean | undefined, state?: Record<string, unknown>, extra?: EntryState): void
  go(to: string, options: GoOptions, popstate: boolean, pop?: EntryState, hops?: number): Promise<unknown>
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
  /** `match` holds a route with `fixedParams: "document"` whose params are not those the server answered this document for. */
  opensDocument(match: TableMatch): boolean
  showIntercept(...args: Parameters<ShowIntercept>): Promise<void>
  openPending(begin: number, live: () => boolean, signals: AbortSignal[]): PendingGate
  startPending(match: TableMatch, gate: PendingGate): PendingStart | undefined
  holdPending(minMs: unknown, signal: AbortSignal): Promise<void> | undefined
  showPending(...args: Parameters<ShowPending>): Promise<void>
  preloadRender(chain: LazyRoute[] | undefined, layout?: string): void
  preloadIslands(result: DataResult): void
  loadDocuments(result: DataResult & { type: "data" }, signal: AbortSignal): Promise<void>
  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
  resumeShown(record?: Attempt): Promise<void>
  readonly pageReads: NavigatorHost["pageReads"]
  layoutOf(route: ResolvedRoute): string | undefined
  loaderChain(chain: LazyRoute[], meta: ResolvedRoute["meta"] | undefined): LazyRoute[]
  keptRoutes(url: URL, match: TableMatch, loaders: LazyRoute[], forced?: Set<string>): Promise<Set<string>>
  pageModules(chain: LazyRoute[]): Promise<Map<LazyRoute, PageModule>>
  otherFile(url: URL, chain: LazyRoute[]): boolean
  primesAsync(url: URL, chain: LazyRoute[]): boolean
  payloadSource(url: URL, match: TableMatch): PayloadSource | undefined | Promise<PayloadSource | undefined>
  staticSource(match: TableMatch, loaders: LazyRoute[]): PayloadSource | Promise<PayloadSource>
  loadSource(loaders: LazyRoute[], path: string, search: string): Promise<string>
  prefetchedOver(source: string, kept: ReadonlySet<string>, held: (name: string) => unknown): boolean
  takePrefetch(source: string, kept: ReadonlySet<string>, held: (name: string) => unknown): TakenPrefetch | undefined
  readFile(path: string, priority?: RequestPriority): Promise<DataResult>
  readonly localData: NavigatorHost["localData"]
  readonly repaint: NavigatorHost["repaint"]
  pageFailed(raw: unknown): void
  settled(): boolean
  untilSettled(): Promise<void>
  appPathname(url: URL): string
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
  pageShown(page?: string): void
  onNavigateHooks(nav: Navigation): Promise<unknown> | undefined
  afterNavigate(nav: Navigation): void
  routeHooks(next: HookChain | undefined): void
  openAttempt(type: NavigationType, pop: EntryState | undefined, parent: Attempt | undefined): Attempt
  featuresFor(to: ResolvedRoute, call: unknown): Promise<unknown> | undefined
  slotNames(match: TableMatch): string[]
  readonly outlets: NavigatorHost["outlets"]
  targetCss(chain: LazyRoute[], layout: string | undefined, slots?: string[]): Promise<string[]>
  addStyles(id: number, urls: string[], layout?: string): Promise<Element[]>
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
    reads?: Record<string, unknown>,
  ): Promise<void>
  setError(next: ErrorPageProps | undefined): void
  dropErrorTitle(): void
  endHydration(id: number | object): void
  runUpdate(
    context: Parameters<AdapterClientEntry["update"]>[0],
    leaving?: boolean,
  ): ReturnType<AdapterClientEntry["update"]>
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
