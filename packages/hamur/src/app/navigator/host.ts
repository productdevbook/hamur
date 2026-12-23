import type { hashId } from "../scroll.ts"
import type { AdapterClientEntry, Payload, RenderTree, ResolvedRoute } from "../../adapter/types.ts"
import type { AppErrorSource } from "../../shared/client-reports.ts"
import type { appTarget, rewriteTarget, stripBase } from "../../shared/url.ts"
import type { appGlobal, chunkPrefix } from "../../shared/app-id.ts"
import type { cspNonce, linkTakesNonce } from "../../shared/csp.ts"
import type { diagnostic, DiagnosticError } from "../../shared/diagnostic-link.ts"
import type { HAMUR_W3001 } from "../../shared/diagnostics/client/HAMUR_W3001.ts"
import type { rewriteQuery } from "../../shared/rewrite-query.ts"
import type { pageAnnouncement } from "../announcer.ts"
import type { reloadsOnNavigate } from "../app-update.ts"
import type { runtimeConfigOf } from "../app.ts"
import type {
  callChunkError,
  CHUNK_FAILED_MESSAGE,
  chunkErrorsMode,
  isChunkError,
  loadChunk,
  reloadedRecently,
  reserveChunkReload,
} from "../chunk.ts"
import type { chainHeads } from "./loads.ts"
import type { setRouteHeads } from "../route-heads.ts"
import type { hasRedirectRule, isEmptyPayload, nativeReason, ruleRewrite } from "../client-paths.ts"
import type { noteBlocked } from "../dev-warn.ts"
import type { leavingFrom, SWAP_BASE, targetsFromList, targetsFromRecords } from "../swap-targets.ts"
import type { fetchServerPage, setServerPageHTML } from "../server-component.ts"
import type { AppContext } from "../app.ts"
import type { asyncDataKeys, functionsOf } from "../async-data.ts"
import type { logClient } from "../client-log.ts"
import type { logRenderFailure, logShownError } from "../client-error.ts"
import type {
  DataResult,
  fetchData,
  Fetcher,
  fetchPayload,
  hasLoaders,
  isPrerenderedData,
  PartReader,
  payloadURL,
} from "../data.ts"
import type { deciding } from "../deciding.ts"
import type { createError, ErrorStore, toPageError } from "../error.ts"
import type { ClientFeatures } from "../features.ts"
import type { pastCache } from "../function-page.ts"
import type { HeadInput } from "../head.ts"
import type { PageHookInfo } from "../hooks.ts"
import type { LoaderCacheEntry } from "../loader-cache.ts"
import type { createHref, RouteLocation, withBase } from "../location.ts"
import type { localRoutes } from "../routes.ts"
import type { MiddlewareRecord, runMiddleware } from "../middleware.ts"
import type { Navigation, setNavigationTiming } from "../navigation.ts"
import type { EntryState } from "./history.ts"
import type {
  Attempt,
  DataCacheOptions,
  GoOptions,
  HookChain,
  NavigationState,
  Navigator,
  NavigatorOptions,
} from "./index.ts"
import type { automatically, isAutomatic, isOnline } from "../online.ts"
import type {
  assertSameOrigin,
  isRewrite,
  MAX_REWRITES,
  redirect,
  redirectLoop,
  resolveRedirect,
  rewriteAppPath,
  rewriteLoopError,
} from "../redirect.ts"
import type { reloadApp, saveReloadState } from "../reload.ts"
import type { createRouteContextValues, RouteContextUnavailableError, RouteContextValues } from "../route-context.ts"
import type { NavigationFailure, NavigationGuard } from "../router-api.ts"
import type {
  appRootOf,
  boundaryCatch,
  boundaryTree,
  failureId,
  LayoutMap,
  layoutName,
  LazyRoute,
  LoadedSlot,
  loadAppRoot,
  startBoundaries,
  settleBoundary,
  loadLayout,
  loadPending,
  loadSlots,
  loadTemplates,
  metaHeads,
  ownsDocument,
  PageModule,
  pendingTree,
  refuseUnlisted,
  renderTree,
  resolveSearch,
  ShouldRefreshArgs,
  slotFailure,
  slotInput,
  slotKey,
  slotLoads,
  TableMatch,
  toResolvedRoute,
} from "../routes.ts"
import type { UrlReads } from "../url-reads.ts"
import type { loadedFor, ownParams } from "./payload.ts"
import type { EMPTY_PAYLOAD } from "./payload-list.ts"
import type { NavigatorReads } from "./reads.ts"
import type { NavigatorState } from "./state.ts"

export type { EntryState } from "./history.ts"
export type { Attempt, GoOptions, Intercepted, PendingStart } from "./index.ts"

/**
 * What a part of the navigator in a chunk of its own (`app/navigator-*.ts`) reads of `createNavigator`'s closure: the
 * navigator state, and its functions. The parts import nothing from the base at run time, so loading
 * one leaves the base chunks as they are.
 */
/**
 * The functions of the base modules a part in a chunk of its own reads, handed over by `createNavigator` so the part
 * imports none of them.
 */
export interface BaseFunctions {
  logClient: typeof logClient
  appTarget: typeof appTarget
  assertSameOrigin: typeof assertSameOrigin
  resolveRedirect: typeof resolveRedirect
  isRewrite: typeof isRewrite
  redirectTo: typeof redirect
  fetchData: typeof fetchData
  payloadURL: typeof payloadURL
  isPrerenderedData: typeof isPrerenderedData
  reloadApp: typeof reloadApp
  createRouteContextValues: typeof createRouteContextValues
  runMiddleware: typeof runMiddleware
  asyncDataKeys: typeof asyncDataKeys
  functionsOf: typeof functionsOf
  pastCache: typeof pastCache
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
  startBoundaries: typeof startBoundaries
  settleBoundary: typeof settleBoundary
  loadTemplates: typeof loadTemplates
  loadSlots: typeof loadSlots
  resolveSearch: typeof resolveSearch
  toResolvedRoute: typeof toResolvedRoute
  renderTree: typeof renderTree
  metaHeads: typeof metaHeads
  pendingTree: typeof pendingTree
  DiagnosticError: typeof DiagnosticError
  rewriteQuery: typeof rewriteQuery
  stripBase: typeof stripBase
  rewriteTarget: typeof rewriteTarget
  pageAnnouncement: typeof pageAnnouncement
  reloadsOnNavigate: typeof reloadsOnNavigate
  runtimeConfigOf: typeof runtimeConfigOf
  CHUNK_FAILED_MESSAGE: typeof CHUNK_FAILED_MESSAGE
  reloadedRecently: typeof reloadedRecently
  chunkErrorsMode: typeof chunkErrorsMode
  reserveChunkReload: typeof reserveChunkReload
  callChunkError: typeof callChunkError
  isChunkError: typeof isChunkError
  loadChunk: typeof loadChunk
  localRoutes: typeof localRoutes
  chainHeads: typeof chainHeads
  setRouteHeads: typeof setRouteHeads
  hasRedirectRule: typeof hasRedirectRule
  ruleRewrite: typeof ruleRewrite
  nativeReason: typeof nativeReason
  hasLoaders: typeof hasLoaders
  noteBlocked: typeof noteBlocked
  hashId: typeof hashId
  createError: typeof createError
  withBase: typeof withBase
  setNavigationTiming: typeof setNavigationTiming
  redirectLoop: typeof redirectLoop
  MAX_REWRITES: typeof MAX_REWRITES
  rewriteLoopError: typeof rewriteLoopError
  rewriteAppPath: typeof rewriteAppPath
  saveReloadState: typeof saveReloadState
  RouteContextUnavailableError: typeof RouteContextUnavailableError
  boundaryCatch: typeof boundaryCatch
  refuseUnlisted: typeof refuseUnlisted
  slotLoads: typeof slotLoads
  slotInput: typeof slotInput
  slotKey: typeof slotKey
  slotFailure: typeof slotFailure
  ownsDocument: typeof ownsDocument
  fetchServerPage: typeof fetchServerPage
  setServerPageHTML: typeof setServerPageHTML
  leavingFrom: typeof leavingFrom
  appGlobal: typeof appGlobal
  chunkPrefix: typeof chunkPrefix
  cspNonce: typeof cspNonce
  linkTakesNonce: typeof linkTakesNonce
  loadPending: typeof loadPending
  ownParams: typeof ownParams
  diagnostic: typeof diagnostic
  HAMUR_W3001: typeof HAMUR_W3001
  targetsFromList: typeof targetsFromList
  targetsFromRecords: typeof targetsFromRecords
  SWAP_BASE: typeof SWAP_BASE
  failureId: typeof failureId
  boundaryTree: typeof boundaryTree
  fetchPayload: typeof fetchPayload
  isEmptyPayload: typeof isEmptyPayload
  EMPTY_PAYLOAD: typeof EMPTY_PAYLOAD
  loadedFor: typeof loadedFor
}

export interface NavigatorHost extends BaseFunctions {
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
  readonly deciding: typeof deciding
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

  readonly state: NavigatorState

  now(): number
  isLocation(value: unknown): value is RouteLocation
  askPage(page: PageModule | undefined, args: ShouldRefreshArgs): boolean | undefined
  stringMatcher(key: string): (dependency: string) => boolean
  sameState(a: Record<string, unknown> | undefined, b: Record<string, unknown> | undefined): boolean
  withoutFormState(payload: Payload): Payload

  settled(): boolean
  /** Resolves once no navigation or refresh runs. */
  untilSettled(): Promise<void>
  /** Resolves once no navigation runs, one that waits for a blocker's answer included; one that loads a document never ends. */
  navigationEnded(): Promise<void>
  pageURL(): URL
  pageOf(href: string): string
  matchPath(pathname: string): TableMatch | undefined
  loaderChain(chain: LazyRoute[], meta: ResolvedRoute["meta"] | undefined): LazyRoute[]
  pageModules(chain: LazyRoute[]): Promise<Map<LazyRoute, PageModule>>
  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
  resumeShown(record?: Attempt): Promise<void>
  pageFailed(raw: unknown): void
  clearDirty(names: Iterable<string>, marked: number): void
  needsNoFile(match: TableMatch, loaders: LazyRoute[]): boolean | Promise<boolean> | undefined
  dropPage(): void
  pageDropped(): boolean
  waitsForCode(): boolean
  markChanged(test: (dependency: string) => boolean): boolean
  dropAll(): void
  pageHook(name: "page:start" | "page:finish", route: ResolvedRoute, info: PageHookInfo): void
  pageShown(page?: string): void
  /** `meta` is the meta the page on screen has once `committed` ran, when that changes it. */
  repaint(stale: () => boolean, next: Payload, committed?: () => void, meta?: ResolvedRoute["meta"]): Promise<boolean>
  loadDocument(href: string, how?: "assign" | "replace" | "reload"): void
  go(to: string, options: GoOptions, popstate: boolean): Promise<unknown>
  /** What runs the `reads` of a page; `undefined` in an app without any. */
  pageReads(): NavigatorReads | undefined
  /** `pageReads()`, with its code loaded first. */
  loadReads(): NavigatorReads | undefined | Promise<NavigatorReads | undefined>
  localData(
    loaders: LazyRoute[],
    url: URL,
    route: ResolvedRoute,
    kept: ReadonlySet<string>,
    held: (name: string) => unknown,
    signal: AbortSignal,
    context: RouteContextValues,
    shown?: URL,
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
  appPathname(url: URL): string
  readonly errorStore: ErrorStore
  setState(next: Omit<NavigationState, "pending"> & { pending?: boolean }): void
  listen<K extends keyof DocumentEventMap>(type: K, handler: (event: DocumentEventMap[K]) => void): void
  featuresFor(to: ResolvedRoute, call: unknown): Promise<unknown> | undefined
  screenHeads(match: TableMatch, route: ResolvedRoute, url: URL, data: Record<string, unknown>): Promise<HeadInput[]>
  withEntry(route: ResolvedRoute): ResolvedRoute
  syncHead(url: URL, loadHeads: HeadInput[], error?: boolean, files?: HeadInput): boolean
  outlets(tree: RenderTree, match: TableMatch, slots: LoadedSlot[], route: ResolvedRoute, payload: Payload): RenderTree
  viewTransitionFor(
    to: ResolvedRoute,
    from: ResolvedRoute | null | undefined,
    options: GoOptions,
  ): { types: string[] } | undefined
  runUpdate(
    context: Parameters<AdapterClientEntry["update"]>[0],
    leaving?: boolean,
  ): ReturnType<AdapterClientEntry["update"]>
  showErrorPage(raw: unknown, url: URL): boolean
  routeHooks(next: HookChain | undefined): void
  navigationError(raw: unknown, source: AppErrorSource, to: ResolvedRoute | undefined): void
  beforeNavigate(record: Attempt, hashOnly?: boolean): boolean
  blocked(record: Attempt, stale: () => boolean, pop: undefined): Promise<boolean>
  settle(nav: Attempt, outcome: { commit: true } | { failure: NavigationFailure }): void
  addStyles(id: number, urls: string[]): Promise<Element[]>
  dropStyles(id: number, added: Element[]): void
  targetCss(chain: LazyRoute[], layout: string | undefined, slots?: string[]): Promise<string[]>
  writeEntry(href: string, replace: boolean | undefined, state?: Record<string, unknown>, extra?: EntryState): void
  afterNavigate(nav: Navigation): void
}
