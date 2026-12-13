import type { AdapterClientEntry, Payload, RenderTree, ResolvedRoute } from "../adapter/types.ts"
import type { AppErrorSource } from "../shared/client-reports.ts"
import type { appTarget } from "../shared/url.ts"
import type { AppContext } from "./app.ts"
import type { asyncDataKeys } from "./async-data.ts"
import type { logClient } from "./client-log.ts"
import type { logRenderFailure, logShownError } from "./client-error.ts"
import type { DataResult, fetchData, Fetcher, isPrerenderedData, PartReader, payloadURL } from "./data.ts"
import type { HamurError, toPageError } from "./error.ts"
import type { ClientFeatures } from "./features.ts"
import type { HeadInput } from "./head.ts"
import type { PageHookInfo } from "./hooks.ts"
import type { LoaderCacheEntry } from "./loader-cache.ts"
import type { createHref, RouteLocation } from "./location.ts"
import type { MiddlewareRecord, runMiddleware } from "./middleware.ts"
import type { Navigation } from "./navigation.ts"
import type { EntryState, EntryType } from "./navigator-history.ts"
import type {
  Attempt,
  DataCacheOptions,
  GoOptions,
  HookChain,
  NavigationState,
  Navigator,
  NavigatorOptions,
} from "./navigator.ts"
import type { automatically, isAutomatic, isOnline } from "./online.ts"
import type { assertSameOrigin, isRewrite, redirect, resolveRedirect } from "./redirect.ts"
import type { reloadApp } from "./reload.ts"
import type { createRouteContextValues, RouteContextValues } from "./route-context.ts"
import type { NavigationFailure, NavigationGuard } from "./router-api.ts"
import type {
  appRootOf,
  LayoutMap,
  layoutName,
  LazyRoute,
  LoadedSlot,
  loadAppRoot,
  loadBoundaries,
  loadLayout,
  loadSlots,
  loadTemplates,
  metaHeads,
  PageModule,
  pendingTree,
  renderTree,
  resolveSearch,
  ShouldRefreshArgs,
  TableMatch,
  toResolvedRoute,
} from "./routes.ts"
import type { UrlReads } from "./url-reads.ts"

export type { EntryState } from "./navigator-history.ts"
export type { Attempt, GoOptions, Intercepted, PendingStart } from "./navigator.ts"

/**
 * What a part of the navigator in a chunk of its own (`app/navigator-*.ts`) reads of `createNavigator`'s closure: its
 * state through getters and setters, and its functions. The parts import nothing from the base at run time, so loading
 * one leaves the base chunks as they are.
 */
export interface NavigatorHost {
  readonly app: AppContext
  readonly features: ClientFeatures
  readonly navigator: Navigator
  readonly layouts: LayoutMap
  readonly appRoot: NavigatorOptions["appRoot"]
  readonly root: Element
  readonly setRootHTML: (html: string) => void
  readonly contextBase: string
  readonly contextHref: ReturnType<typeof createHref>
  readonly cssURL: NavigatorOptions["cssURL"]
  readonly middleware: MiddlewareRecord[]
  readonly guards: ReadonlyArray<{ fn: NavigationGuard }>
  readonly entries: { readonly location: string }
  readonly named: Parameters<typeof resolveRedirect>[1]
  readonly baseURL: string
  readonly base: string
  readonly fetcher: Fetcher | undefined
  readonly readPart: PartReader
  readonly browser: boolean
  readonly dom: boolean
  readonly dataOptions: DataCacheOptions
  readonly cleanups: Array<() => void>
  readonly shallowEntries: Map<string, string>
  /** The routes `refresh(key)` marked, with the mark's number. */
  readonly marks: Map<string, number>
  /** Called on every change of the navigation state. */
  readonly waiters: Set<() => void>
  readonly dataCache: { clear(): void }

  readonly counter: number
  readonly destroyed: boolean
  readonly errorPageRendered: boolean
  readonly state: NavigationState
  readonly shownDeps: Record<string, string[]>
  readonly shownLoads: Record<string, string>
  readonly loadedPage: string
  currentRoute: ResolvedRoute | undefined
  shownPayload: Payload
  markCount: number
  controller: AbortController | undefined
  hydratingFor: number | object | undefined
  rendered: string
  interception: { owner: string; slot: string; tree: RenderTree; data: Record<string, unknown> } | undefined
  shownDuringUpdate: HamurError | undefined
  key: string
  index: number
  entryType: EntryType
  navigated: boolean
  attempt: Attempt | undefined
  unloading: boolean

  now(): number
  logClient: typeof logClient
  appTarget: typeof appTarget
  assertSameOrigin: typeof assertSameOrigin
  resolveRedirect: typeof resolveRedirect
  isRewrite: typeof isRewrite
  redirectTo: typeof redirect
  isLocation(value: unknown): value is RouteLocation
  fetchData: typeof fetchData
  payloadURL: typeof payloadURL
  isPrerenderedData: typeof isPrerenderedData
  reloadApp: typeof reloadApp
  createRouteContextValues: typeof createRouteContextValues
  runMiddleware: typeof runMiddleware
  asyncDataKeys: typeof asyncDataKeys
  isAutomatic: typeof isAutomatic
  automatically: typeof automatically
  isOnline: typeof isOnline
  toPageError: typeof toPageError
  logShownError: typeof logShownError
  logRenderFailure: typeof logRenderFailure
  layoutName: typeof layoutName
  loadLayout: typeof loadLayout
  loadAppRoot: typeof loadAppRoot
  appRootOf: typeof appRootOf
  loadBoundaries: typeof loadBoundaries
  loadTemplates: typeof loadTemplates
  loadSlots: typeof loadSlots
  resolveSearch: typeof resolveSearch
  toResolvedRoute: typeof toResolvedRoute
  renderTree: typeof renderTree
  metaHeads: typeof metaHeads
  pendingTree: typeof pendingTree
  askPage(page: PageModule | undefined, args: ShouldRefreshArgs): boolean | undefined
  stringMatcher(key: string): (dependency: string) => boolean
  sameState(a: Record<string, unknown> | undefined, b: Record<string, unknown> | undefined): boolean
  withoutFormState(payload: Payload): Payload

  settled(): boolean
  pageURL(): URL
  pageOf(href: string): string
  matchPath(pathname: string): TableMatch | undefined
  loaderChain(chain: LazyRoute[], meta: ResolvedRoute["meta"] | undefined): LazyRoute[]
  pageModules(chain: LazyRoute[]): Promise<Map<LazyRoute, PageModule>>
  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
  resumeShown(record?: Attempt): Promise<void>
  pageFailed(raw: unknown): void
  clearDirty(names: Iterable<string>, marked: number): void
  markDirty(mark: number): void
  markChanged(test: (dependency: string) => boolean): boolean
  dropAll(): void
  pageHook(name: "page:start" | "page:finish", route: ResolvedRoute, info: PageHookInfo): void
  repaint(stale: () => boolean, next: Payload, committed?: () => void): Promise<boolean>
  loadDocument(href: string, how?: "assign" | "replace" | "reload"): void
  go(to: string, options: GoOptions, popstate: boolean): Promise<void>
  localData(
    loaders: LazyRoute[],
    url: URL,
    route: ResolvedRoute,
    kept: ReadonlySet<string>,
    held: (name: string) => unknown,
    signal: AbortSignal,
    context: RouteContextValues,
  ): Promise<DataResult>
  appError(error: unknown, source: AppErrorSource): void
  commitRoutes(
    chain: LazyRoute[],
    params: ResolvedRoute["params"],
    search: string,
    ran: (name: string) => boolean,
    deps: Record<string, string[]>,
    marked: number,
    cache: {
      data: Record<string, unknown>
      cached?: ReadonlyMap<string, LoaderCacheEntry>
      urlReads?: Record<string, UrlReads>
      file?: boolean
      sent?: number
      sentMark?: number
      gcTime: number
      status?: number
    },
  ): void
  cacheTimes(meta: ResolvedRoute["meta"] | undefined): { staleTime: number; gcTime: number; background: boolean }
  endHydration(id: number | object): void
  refreshHooks(keys: readonly string[]): Promise<void>
  nextId(): number
  setState(next: Omit<NavigationState, "pending"> & { pending?: boolean }): void
  listen<K extends keyof DocumentEventMap>(type: K, handler: (event: DocumentEventMap[K]) => void): void
  featuresFor(to: ResolvedRoute, call: unknown): Promise<unknown> | undefined
  screenHeads(match: TableMatch, route: ResolvedRoute, url: URL, data: Record<string, unknown>): Promise<HeadInput[]>
  withEntry(route: ResolvedRoute): ResolvedRoute
  syncHead(url: URL, loadHeads: HeadInput[], error?: boolean, files?: HeadInput): boolean
  outlets(
    tree: RenderTree,
    match: TableMatch,
    slots: LoadedSlot[],
    route: ResolvedRoute,
    data: Record<string, unknown>,
  ): RenderTree
  viewTransitionFor(
    to: ResolvedRoute,
    from: ResolvedRoute | null | undefined,
    options: GoOptions,
  ): { types: string[] } | undefined
  runUpdate(context: Parameters<AdapterClientEntry["update"]>[0]): ReturnType<AdapterClientEntry["update"]>
  showErrorPage(raw: unknown, url: URL): boolean
  routeHooks(next: HookChain | undefined): void
  navigationError(raw: unknown, source: AppErrorSource, to: ResolvedRoute | undefined): void
  beforeNavigate(record: Attempt): boolean
  blocked(record: Attempt, stale: () => boolean, pop: undefined): Promise<boolean>
  settle(nav: Attempt, outcome: { commit: true } | { failure: NavigationFailure }): void
  addStyles(id: number, urls: string[]): Promise<Element[]>
  dropStyles(id: number, added: Element[]): void
  targetCss(chain: LazyRoute[], layout: string | undefined, slots?: string[]): Promise<string[]>
  writeEntry(href: string, replace: boolean | undefined, state?: Record<string, unknown>, extra?: EntryState): void
  afterNavigate(nav: Navigation): void
}
