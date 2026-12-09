import type { AdapterClientEntry, Payload, RenderTree, ResolvedRoute } from "../adapter/types.ts"
import { reloadsOnNavigate } from "./app-update.ts"
import {
  createPartReader,
  depsOf,
  fetchData,
  fetchPayload,
  fetchPayloadList,
  getCacheDropper,
  hasLoaders,
  isPrerenderedData,
  payloadListURL,
  payloadURL,
  setCacheDropper,
  type DataResult,
  type Fetcher,
  type PartReader,
} from "./data.ts"
import { createLoaderCache, type LoaderCacheEntry } from "./loader-cache.ts"
import { urlReadsOf, type UrlReads } from "./url-reads.ts"
import { dropPrimedReads, getFunctionPage, setFunctionPage, type FunctionPage } from "./function-page.ts"
import {
  CHUNK_FAILED_MESSAGE,
  callChunkError,
  chunkErrorsMode,
  isChunkError,
  loadChunk,
  peekChunk,
  reloadedRecently,
  reserveChunkReload,
} from "./chunk.ts"
import { createError, toPageError, type ErrorPageProps, type ErrorStore, type HamurError } from "./error.ts"
import { logClient } from "./client-log.ts"
import { reloadApp, saveReloadState } from "./reload.ts"
import {
  callAppError,
  isReporting,
  logRenderFailure,
  logShownError,
  markShown,
  setRenderFailureHandler,
} from "./client-error.ts"
import type { AppErrorSource } from "../shared/client-reports.ts"
import { runtimeConfigOf, siteConfigOf, type AppContext } from "./app.ts"
import { isPreviewMode, previewDraft } from "./preview.ts"
import { syncSiteHead } from "./head-defaults.ts"
import {
  chainData,
  chainHeads,
  localRoutes,
  redirectHold,
  setFilesHead,
  setRouteHeads,
  statusNote,
} from "./client-loader.ts"
import { fetchServerPage, setServerPageHTML } from "./server-component.ts"
import { settledDeps, type LoaderModule } from "./loader.ts"
import { $fetch } from "./fetch.ts"
import { fetchDependency } from "./fetch-dependency.ts"
import type { Head, HeadEntry, HeadInput } from "./head.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { anchorLike, decideIntercept, decideSubmit } from "./intercept.ts"
import { enhancedOptions } from "./forms.ts"
import { stringify } from "../shared/serialize.ts"
import {
  createPageProbe,
  emptyClientPaths,
  hasRedirectRule,
  hasPayloadFile,
  nativeReason,
  ruleRewrite,
  type ClientPaths,
  type PageProbe,
} from "./client-paths.ts"
import { createHref, locationHref, withBase, type RouteLocation } from "./location.ts"
import { getReroute, rerouteInput, rerouteOrigin, rerouteOutput } from "../shared/reroute.ts"
import {
  linkBeforeNavigateOf,
  linkFlag,
  linkOption,
  linkStateOf,
  resolveRelative,
  setLinkCheck,
  type LinkBeforeNavigate,
} from "./link.ts"
import { createLinkCheck } from "./link-check.ts"
import { matchRoute } from "./route-paths.ts"
import { createLinkMarks } from "./link-pending.ts"
import { runMiddleware, type MiddlewareRecord } from "./middleware.ts"
import { noteBlocked } from "./dev-warn.ts"
import { timed, timedEnd } from "./timing.ts"
import { createRouteContextValues, RouteContextUnavailableError, type RouteContextValues } from "./route-context.ts"
import {
  canAutoPrefetch,
  createDataCache,
  createHeldPayloads,
  createPrefetchQueue,
  prefetchDelayOf,
  prefetchMode,
  VISIBLE_DATA_LIMIT,
  type PrefetchOptions,
  type PrefetchResult,
} from "./prefetch.ts"
import {
  assertSameOrigin,
  isRewrite,
  MAX_REWRITES,
  redirect as redirectTo,
  redirectKey,
  redirectLoopError,
  resolveRedirect,
  rewriteAppPath,
  rewriteLoopError,
  type RedirectFlags,
  type HamurRedirect,
  type HamurRewrite,
} from "./redirect.ts"
import {
  createRouteLookup,
  type AfterEachHook,
  type NavigationFailure,
  type NavigationGuard,
  type ResolvedLocation,
  type RouteListEntry,
  type RouterErrorHandler,
} from "./router-api.ts"
import { MalformedPathError, parsePattern } from "../router/index.ts"
import { appTarget, externalTargetError, isExternal, rewriteTarget, slashForm, stripBase } from "../shared/url.ts"
import { rewriteQuery } from "../shared/rewrite-query.ts"
import {
  boundaryCatch,
  failureId,
  boundaryTree,
  createRouteTable,
  matchedRouteName,
  errorRoute,
  errorTree,
  layoutName,
  appRootOf,
  loadAppRoot,
  loadBoundaries,
  loadTemplates,
  loadLayout,
  loadModules as importModules,
  loadPending,
  metaOf,
  metaHeads,
  pendingTree,
  renderTree,
  toResolvedRoute,
  resolveSearch,
  refuseUnlisted,
  type FixedSource,
  loadSlots,
  matchIntercept,
  slotInput,
  slotLoads,
  slotEntryNames,
  withOutlets,
  type AppRootLoader,
  type LoadedSlot,
  type Covering,
  type LayoutMap,
  type LazyRoute,
  type RouteTable,
  type TableMatch,
  type PageModule,
  type ResolvedLayout,
  type ShouldRefreshArgs,
} from "./routes.ts"
import type { RouteDiscovery } from "./route-manifest.ts"
import { searchCodecFor } from "./search-codec.ts"
import { trimSearch, trimSearchSync } from "./search-query.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { createRouteAnnouncer, disposeAnnouncers, pageAnnouncement } from "./announcer.ts"
import { deepActive, focusAfterNavigation, isTextEntry } from "./focus.ts"
import {
  containerElement,
  createScrollStore,
  readContainers,
  restoredPosition,
  restoreContainers,
  scrollAction,
  type ScrollAction,
  type ScrollInput,
  type ScrollPosition,
} from "./scroll.ts"
import { appHistory, isHashHistory, type History as SessionHistory } from "./history.ts"
import {
  appGlobal,
  appRoots,
  bundleAppId,
  DEFAULT_APP_ID,
  historyField,
  nearestRoot,
  nodePath,
  scopedApp,
} from "../shared/app-id.ts"
import type { RouterOptions } from "./router-options.ts"
import { asyncDataKeys, type HandlerReference } from "./async-data.ts"
import { automatically, isAutomatic, isOnline } from "./online.ts"
import type { PageHookInfo } from "./hooks.ts"
import {
  isViewTransitionCall,
  isViewTransitionOption,
  resolveViewTransition,
  viewTransitionFromAttribute,
  VIEW_TRANSITION_ATTRIBUTE,
  type ViewTransitionCall,
  type ViewTransitionHandle,
  type ViewTransitionOption,
} from "./view-transition-option.ts"
import type { PageTransition, Swap, TransitionLevel } from "./transition.ts"
import {
  leavingFrom,
  outermost,
  SWAP_BASE,
  targetsFromList,
  targetsFromRecords,
  type Leaving,
  type SwapTargets,
} from "./swap-targets.ts"
import {
  asksKeepAlive,
  asksTransition,
  asksViewTransition,
  featureOf,
  FEATURE_CHUNKS,
  keepAliveOf,
  type ClientFeatures,
} from "./features.ts"
import { trustedHTML } from "./trusted.ts"
import type { KeepAlive } from "./keepalive.ts"
import { KEEP_ALIVE_BASE, type KeepAliveOption } from "./keepalive-key.ts"
import { cspNonce, linkTakesNonce, setAssetAttributes, type AssetAttributes } from "../shared/csp.ts"
import { setLayoutTarget } from "./page-layout.ts"
import {
  setBlockedNavigation,
  setNavigationHookTarget,
  setNavigationTiming,
  navigationHookTarget,
  type AfterNavigateHook,
  type BeforeNavigateHook,
  type BlockerArgs,
  type Navigation,
  type NavigateHook,
  type NavigationBlocker,
  type NavigationType,
  type RouteGuardKind,
  type HamurNavigationDetail,
} from "./navigation.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { publicPathOf } from "../shared/public-url.ts"
import { whenAppReady } from "./ready.ts"

export interface NavigateOptions {
  replace?: boolean
  scroll?: boolean
  external?: boolean
  /** Load the target as a document (`location.assign`, `location.replace` with `replace`) instead of navigating inside the app. */
  document?: true
  /** A target that is the page on screen with another query or hash only updates `useRoute()` and history: no middleware, loader, request or scroll. */
  shallow?: boolean
  /** A serializable object kept in the new history entry (`history.state.hamurState`) and read as `useRoute().state`. */
  state?: Record<string, unknown>
  /** Every loader runs (no prefetched answer, no client data cache entry) and every mounted async-data entry refreshes. */
  refreshAll?: boolean
  /** Loader dependencies to treat as changed for this navigation, each matched as `refresh(key)` matches. */
  refresh?: string[]
  /** The focus stays where it is after the navigation. */
  keepFocus?: boolean
  /** `"route"` resolves a relative string `to` against the path of the route on screen, its pattern filled with its params, not the URL. */
  relative?: "route"
  /** The href the address bar shows while `to` renders (`history.state.hamurMask`). */
  mask?: string
  /** `false` renders `to` again after a reload of a masked entry; by default the reload keeps the mask's own page. */
  unmaskOnReload?: boolean
  /** `false` turns the view transition of this navigation off, `true` turns it on, `{ types }` turns it on with more types. */
  viewTransition?: ViewTransitionCall
}

export interface NavigationState {
  state: "idle" | "loading"
  /** True once a navigation has loaded `pendingMs`; it stays true until that navigation ends, and its commit waits `pendingMinMs` after it turned true. */
  pending: boolean
  to?: string
  /** The URL the navigation was asked for, before a rewrite or a canonical redirect changed `to`; a link to it is pending too. */
  requested?: string
  /** `"loading"` while `refresh()` runs; absent otherwise. */
  revalidation?: "idle" | "loading"
  /** While a navigation loads: its type, the route it leaves and its `complete` promise. */
  type?: NavigationType
  from?: ResolvedRoute
  complete?: Promise<void>
}

export interface Navigator {
  navigate(to: string | RouteLocation, options?: NavigateOptions): Promise<void>
  /** The same function as `navigate`. */
  push(to: string | RouteLocation, options?: NavigateOptions): Promise<void>
  replace(to: string | RouteLocation, options?: Omit<NavigateOptions, "replace">): Promise<void>
  back(): void
  forward(): void
  /** `history.go(delta)`. */
  go(delta: number): void
  /**
   * Loads the chunks of `to` and, unless `data: false`, runs its `load` files and holds the result for 30 s, used once by a navigation.
   * Never rejects: `loaded` (the data of the `load` files that ran for this prefetch; a layout or parent the screen keeps is not run again and is not in it), `redirect` or `error` when a `load` ran, `chunks` when no `load` ran, `skipped` for a target that is no page, a bad route location or a prefetch cancelled by a navigation to the same page. A prefetch of a URL a navigation is loading joins that load.
   */
  prefetch(to: string | RouteLocation, options?: PrefetchOptions): Promise<PrefetchResult>
  /** The href, app path, route name, params, query and hash of `to`, without navigating. */
  resolve(to: string | RouteLocation): ResolvedLocation
  /** Runs `guard` on every client navigation after route middleware, in registration order; returns its remover. */
  beforeEach(guard: NavigationGuard): () => void
  /** Runs `hook` once per navigation: after a commit, or with the failure of one a guard cancelled or a newer one took over. */
  afterEach(hook: AfterEachHook): () => void
  /** Gets every error a navigation shows or reloads for, before the error page, alongside `app:error`. */
  onError(handler: RouterErrorHandler): () => void
  /** Resolves once the first `hydrate` or `mount` finished, or failed. */
  isReady(): Promise<void>
  /** The page routes, name and pattern, outermost first. */
  getRoutes(): RouteListEntry[]
  /** The history entry on screen is not the first one of the session. */
  canGoBack(): boolean
  /** A new history entry at `url` (an href; `""` keeps the URL) holding `state`, with no guard, middleware or loader; the page on screen stays. */
  pushState(url: string, state: Record<string, unknown>): void
  /** `pushState` that replaces the entry on screen. */
  replaceState(url: string, state: Record<string, unknown>): void
  hasRoute(name: string): boolean
  /** The route on screen. */
  readonly currentRoute: ResolvedRoute
  /** Before the guards of every navigation but the first; `navigation.cancel()` stops it. */
  onBeforeNavigate(fn: BeforeNavigateHook): () => void
  /** Once the chunks and data are in, before the update; a returned promise is awaited. */
  onNavigate(fn: NavigateHook): () => void
  /** After the commit and the scroll, and once after the first page hydrated or mounted (`type: "enter"`). */
  onAfterNavigate(fn: AfterNavigateHook): () => void
  /** Keeps the scroll position of the navigation that runs; false when none runs. */
  disableScrollHandling(): boolean
  /** Asks `fn` before every navigation but a form's, after `onBeforeNavigate`; `true` blocks it, a promise is awaited. Returns its remover. */
  block(fn: NavigationBlocker): () => void
  /** During `beforeunload`, whether the unload is one the navigator let go or a form submission's. */
  unloadLetGo(): boolean
  /** `fn` as the leave or update guard of the route record `entry` (the leaf page on screen without one); returns its remover. */
  routeGuard(kind: RouteGuardKind, entry: string | undefined, fn: NavigationGuard): () => void
  /**
   * re-reads the page: the `load` files, committed with no scroll and no history entry, then every live async-data
   * entry. A call while a navigation runs refreshes the entries once it settled; on the error page it does nothing.
   */
  refresh(): Promise<void>
  /** re-runs the `load` files with that dependency and refreshes those async-data entries. */
  refresh(key: string | readonly string[]): Promise<void>
  /** Refreshes the entry of `fn` and `input`; every input of `fn` with no `input`. */
  refresh(fn: HandlerReference, input?: unknown): Promise<void>
  /** The query string of `next` without the keys whose removal validates to the same search, by the `search` schemas of the page on screen; a schema that answers with a promise leaves it untrimmed. */
  searchQuery(next: Record<string, unknown>): string
  /** `searchQuery` that also waits for an asynchronous schema. */
  searchQueryAsync(next: Record<string, unknown>): Promise<string>
  /** Changes with every navigation that starts; a write that awaited a trim compares it to drop itself when another navigation began. */
  navigationId(): number
  get(): NavigationState
  /** The listeners run when the navigation state changes. */
  subscribe(listener: () => void): () => void
  destroy(): void
}

export interface NavigatorOptions {
  routes: LazyRoute[]
  /** The param sets of the routes with `dynamicParams = false`; a navigation to another value of such a route shows the 404. */
  fixedParams?: FixedSource
  /** Under `app.routeDiscovery: "lazy"`, the route manifest files that grow `routes` before a path below an unread segment is matched. */
  discovery?: RouteDiscovery
  layouts?: LayoutMap
  /** The layouts with an `app/layouts/<name>.load.ts`. */
  layoutLoaders?: string[]
  /** The `searchKeys` of each layout loader that declares them. */
  layoutSearchKeys?: Record<string, readonly string[]>
  /** The layouts whose loader is `<name>.load.ts`, run here as a page's shared `load`. */
  layoutSharedLoaders?: Record<string, () => Promise<LoaderModule>>
  appRoot?: AppRootLoader
  middleware?: MiddlewareRecord[]
  baseURL: string
  adapter: Pick<AdapterClientEntry, "update" | "transitionTargets" | "installKeepAlive">
  root: Element
  /** The `ClientContext.setRootHTML` of the page load; a writer of `root` when unset. */
  setRootHTML?: (html: string) => void
  payload: Payload
  /** The client app context; the navigator sets `error` to its error store. */
  app: AppContext
  route?: ResolvedRoute
  errorPage?: unknown
  error?: ErrorPageProps
  /** The page on screen shows a route boundary, so its data is not kept for the next navigation. */
  boundary?: boolean
  fetch?: Fetcher
  /** `#hamur/client-paths`: URLs the server answers, which stay normal browser loads. */
  paths?: ClientPaths
  /** `app.trailingSlash`: with `"redirect"` a navigation to `/about/` goes to `/about` when that form matches a page. */
  trailingSlash?: "ignore" | "redirect" | "always" | "strict"
  /** The history the navigator reads and writes; without it the browser's, with the document's events. */
  history?: SessionHistory
  /** Config `appId`, default the build's; names the history key fields, and any other than `"hamur"` keeps the navigator to `root`. */
  appId?: string
  /** The URL the app starts at, `startLocation` of the location; an `appId` app outside its base starts at the path the server rendered. */
  start?: URL
  /** `scrollBehavior` of `app/router.options.ts`. */
  scrollBehavior?: RouterOptions["scrollBehavior"]
  /** The CSS URL of `root`, `layout/<name>` or `route/<name>`; without it a navigation leaves stylesheets alone. */
  cssURL?: (key: string) => string | undefined
  /** The `integrity` and `crossorigin` of a stylesheet link to one of those URLs. */
  subresource?: (url: string) => AssetAttributes
  /** The prefix of the build's files, `<app.cdnURL or baseURL><app.buildAssetsDir>`, where payload parts are read; `<baseURL>_hamur/` without it. */
  publicPath?: string
  /** The document's part reader, which already holds the parts the document linked; one of its own on `publicPath` without it. */
  readPart?: PartReader
  /** Config `app.data`: the client loader-data cache. */
  data?: DataCacheOptions
  /** `experimental.offlineRetry`: a data request that failed with a network error waits for `online` and is sent again. */
  offlineRetry?: boolean
  /** `false` (`hamur dev` without `devServer.prefetch`) turns visible prefetch off and makes hover and focus prefetch load chunks only. */
  dataPrefetch?: boolean
  /** A prefetch that ran loads adds the `link rel="preload"` of their `head` exports as `rel="prefetch"`. */
  prefetchPreloadTags?: boolean
  /** Config `app.pageTransition`. */
  pageTransition?: false | PageTransition
  /** Config `app.layoutTransition`. */
  layoutTransition?: false | PageTransition
  /** Config `app.viewTransition`. */
  viewTransition?: ViewTransitionOption
  /** Config `app.keepalive`. */
  keepalive?: KeepAliveOption
  /** The kept units of the app root, when `start` painted the first tree through them; every update's tree goes through them, and the first navigation to a page that keeps its units makes them. */
  keepAlive?: KeepAlive
  /** What the entry installed; a navigation that asks for another loads it into this object. */
  features?: ClientFeatures
  /** `Adapter.keepAliveOutlet` as a loader, written by the generated entry. */
  loadKeepAliveOutlet?: () => Promise<object>
  /** Config `app.navigation`: the pending threshold; `meta.pendingMs` and `meta.pendingMinMs` override. */
  navigation?: {
    pendingMs?: number
    pendingMinMs?: number
    focus?: "heading" | "root" | "none"
    scrollKey?: "entry" | "path"
    repaint?: boolean
  }
  /** The first page was hydrated from server HTML, so `appear` never runs for it. */
  hydrated?: boolean
  /** The first page resumed with none of its modules loaded: the first navigation loads them beside the target's and rebuilds the page on screen before its leave step. */
  resumed?: boolean
  /** The error page's loader while `errorPage` is not loaded; the first navigation of a resumed page loads it. */
  loadErrorPage?: () => Promise<unknown>
}

/** Config `app.data`. */
export interface DataCacheOptions {
  staleTime?: number
  gcTime?: number
  staleReload?: "blocking" | "background"
  /** `refresh()` when the document becomes visible, at most once per that many ms. */
  refreshOnFocus?: false | number
  /** `refresh()` on the `online` event. */
  refreshOnReconnect?: boolean
}

const DEFAULT_PENDING_MS = 1000
const DEFAULT_PENDING_MIN_MS = 500

/** One navigation's `pending` timer; `turned` settles when `pending` is true. */
interface PendingGate {
  turned: Promise<void>
  /** The target's `meta.pendingMs`, known once its chunks loaded; a time already passed turns `pending` true at once. */
  setMs(value: unknown): void
  /** A blocker's dialog is open: the time it takes does not count, and `resume` starts the threshold again from then. */
  pause(): void
  resume(): void
}

const validMs = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0

/** What a navigation starts for its pending component: the place of the first page not on screen, the component's chunk, and `pending` turning true. */
interface PendingStart {
  screen: PaintedPage
  at: number
  component: Promise<unknown>
  elapsed: Promise<void>
}

/** The page tree `update` got last: its route names, params and meta; the pending place is cut against it. */
interface PaintedPage {
  names: string[]
  params: ResolvedRoute["params"]
  meta: ResolvedRoute["meta"]
}

const NO_DATA: DataResult = { type: "data", data: {} }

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

/** Runs `fn` in the next task, with no frame wait; a discrete event's priority does not follow it there. */
function nextTask(fn: () => void): void {
  if (typeof MessageChannel !== "function") return void setTimeout(fn, 0)
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => {
    port1.close()
    fn()
  }
  port2.postMessage(null)
}

const clickTakers = new WeakMap<Navigator, (held?: MouseEvent) => boolean>()

/** The navigator takes link clicks from now on while the first page hydrates, starting with `held`; false when it did not take `held`. */
export function takeClicks(navigator: Navigator, held?: MouseEvent): boolean {
  return clickTakers.get(navigator)?.(held) ?? false
}

interface Registered<T> {
  fn: T
}

function register<T>(list: Array<Registered<T>>, fn: T): () => void {
  const entry = { fn }
  list.push(entry)
  return () => {
    const at = list.indexOf(entry)
    if (at !== -1) list.splice(at, 1)
  }
}

const isLocation = (value: unknown): value is RouteLocation =>
  typeof value === "object" && value !== null && typeof (value as { name?: unknown }).name === "string"

/** One navigation from its `go` to its end; `to` is set once its route is resolved. */
interface Attempt {
  nav: Navigation
  to?: ResolvedRoute
  from: ResolvedRoute
  done: boolean
  committed: boolean
  cancellable: boolean
  cancelled: boolean
  /** `disableScrollHandling()` was called while it ran. */
  keepScroll?: boolean
  resolve(): void
  reject(reason: unknown): void
  /** The navigation that redirected to this one: it settles as this one does. */
  parent?: Attempt
  error?: unknown
  /** The pathname on screen when it started, for the `navigation` report. */
  fromPath: string
  started: number
  dataMs: number
  chunkMs: number
  renderMs: number
  /** The token of the announcement this navigation owns, while it has not announced. */
  announcing?: number
  /** The `onBeforeNavigate` of the `Link` whose click started it. */
  linkBefore?: LinkBeforeNavigate
}

/** The page records on screen, their modules, the route they were rendered for and its query. */
interface HookChain {
  records: LazyRoute[]
  modules: PageModule[]
  route: ResolvedRoute
  search: string
  /** The first page's modules while they load; the first diff waits for them. */
  loading?: Promise<unknown>
}

type RouteHookName = "onEnter" | "onStay" | "onLeave"

function callRouteHook(module: PageModule | undefined, name: RouteHookName, route: ResolvedRoute): void {
  const fn = module?.[name]
  if (typeof fn !== "function") return
  try {
    const result = fn(route)
    if (result && typeof (result as Promise<unknown>).then === "function")
      void Promise.resolve(result).catch((error) => logClient("error", error))
  } catch (error) {
    logClient("error", error)
  }
}

/** A record in both chains whose own path params or query changed. */
const stayChanged = (
  record: LazyRoute,
  previous: Pick<HookChain, "route" | "search">,
  next: Pick<HookChain, "route" | "search">,
) =>
  previous.search !== next.search ||
  ownParams(record).some(
    (name) => JSON.stringify(previous.route.params[name]) !== JSON.stringify(next.route.params[name]),
  )

/** `onLeave` innermost first for the records that left, then outermost first `onEnter` for those that entered and `onStay` for those kept with new own params or query. */
function runRouteHooks(previous: HookChain | undefined, next: HookChain | undefined): void {
  const before = previous?.records ?? []
  const after = next?.records ?? []
  for (let at = before.length - 1; at >= 0; at--)
    if (!after.includes(before[at]!)) callRouteHook(previous!.modules[at], "onLeave", previous!.route)
  if (!next) return
  after.forEach((record, at) => {
    if (!before.includes(record)) return callRouteHook(next.modules[at], "onEnter", next.route)
    if (stayChanged(record, previous!, next)) callRouteHook(next.modules[at], "onStay", next.route)
  })
}

/** Undoes a pop before a blocker's confirm UI, and repeats it once the blockers let it go. */
interface PopControl {
  undo(): void
  /** Waits for the undo's popstate, then goes back to the popped entry and waits for that popstate. */
  replay(stale: () => boolean): Promise<void>
}

type Outcome = { commit: true } | { failure: NavigationFailure } | { error: unknown } | { quiet: true }

/** What `navigate` tells `go` about the navigation it ran. */
interface Run {
  attempt: Attempt
  ended: AbortController
}

/** A redirect after a rewrite leaves the URL asked for, so the rewrite's mask goes with it. */
function unrewritten(options: GoOptions): GoOptions {
  if (!options.rewrite) return options
  const kept = { ...options }
  delete kept.mask
  delete kept.rewrite
  return kept
}

const now = () => globalThis.performance?.now() ?? Date.now()
const noop = () => {}
const PREFETCHED_MARK = "data-hamur-prefetched"
/** A stylesheet is a link or an inlined `<style data-hamur-href>`; route CSS carries `data-hamur-css` on either. */
const STYLESHEETS = 'link[rel="stylesheet"], style[data-hamur-href]'
const ROUTE_SHEETS = "link[data-hamur-css], style[data-hamur-css]"
const sheetURL = (sheet: Element) => sheet.getAttribute("href") ?? sheet.getAttribute("data-hamur-href") ?? ""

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

/** A payload file's `fetch` rejected with a `TypeError`; its URL is always valid, so it is the network. */
const networkFailure = (error: unknown) => error instanceof TypeError

/** The navigator's side of a server function call, which the client entry hands to `setFunctionPage`. */
export function functionPageOf(navigator: Navigator): FunctionPage | undefined {
  return functionPages.get(navigator)
}

/** An intercepting chain and the slot of the page on screen it shows in. */
interface Intercepted {
  owner: string
  slot: string
  match: TableMatch
}

interface GoOptions extends NavigateOptions {
  /** Keeps no route's data: a redirect from `refresh()`. */
  fresh?: boolean
  /** `goto` unless set; a pop is always `popstate`. */
  type?: NavigationType
  parent?: Attempt
  /** The `onBeforeNavigate` of the `Link` this click came from. */
  linkBefore?: LinkBeforeNavigate
  /** A pop to an intercepted entry renders its background first, then shows this href's intercepting route over it. */
  intercept?: string
  /** A rewrite renders this navigation under `mask` with no `hamurMask`; the app paths it was asked for so far, the first being the URL. */
  rewrite?: string[]
}

/** `handlerState` belongs to the document it came with: no page the navigator commits carries it. */
function withoutFormState(payload: Payload): Payload {
  const { handlerState: _handlerState, ...rest } = payload
  return rest
}

function urlEncoded(formData: FormData): URLSearchParams {
  const params = new URLSearchParams()
  for (const [name, value] of formData) params.append(name, typeof value === "string" ? value : value.name)
  return params
}

interface EntryState {
  hamurKey?: string
  hamurIndex?: number
  hamurScroll?: { x: number; y: number; containers?: ScrollPosition["containers"] }
  hamurState?: Record<string, unknown>
  /** Written by `pushState`/`replaceState`: the key of the entry whose page was on screen. */
  hamurShallow?: string
  /** The path and query of that page, so a pop to the entry repaints the state while the same page is on screen. */
  hamurPage?: string
  /** The entry shows `to` under the URL of its mask. */
  hamurMask?: { to: string; unmaskOnReload: boolean }
  /** The href of the page an intercepting route was shown over. */
  hamurBackground?: string
}

const MAX_STATE = 65_536

/** `state` when the history can hold it: payload-serializable, structured-cloneable and at most `MAX_STATE` characters serialized. */
function checkedState<T extends Record<string, unknown> | undefined>(state: T): T {
  if (state === undefined) return state
  let size: number
  try {
    structuredClone(state)
    size = stringify(state).length
  } catch (error) {
    throw new DiagnosticError(
      "HAMUR_E3042",
      `The history state is not serializable: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
  if (size > MAX_STATE)
    throw new DiagnosticError(
      "HAMUR_E3042",
      `The history state is ${size} characters serialized; at most ${MAX_STATE} are kept`,
    )
  return state
}

const isBare = (state: Record<string, unknown> | undefined) =>
  state === undefined || (Object.getPrototypeOf(state) === Object.prototype && Reflect.ownKeys(state).length === 0)
/** Two entries' states are the same only when both are empty: they are clones, so anything else may differ. */
const sameState = (a: Record<string, unknown> | undefined, b: Record<string, unknown> | undefined) =>
  a === b || (isBare(a) && isBare(b))

type EntryType = NonNullable<ResolvedRoute["navigationType"]>

const entryState = (state: unknown): EntryState => (state && typeof state === "object" ? (state as EntryState) : {})
const newKey = () => Math.random().toString(36).slice(2)
const sameParams = (a: ResolvedRoute["params"], b: ResolvedRoute["params"]) =>
  JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())
const ownParamNames = new WeakMap<LazyRoute, string[]>()

/** The params a route's own path pattern uses (`/dash/:id` uses `id`, `/dash` none). */
function ownParams(record: LazyRoute): string[] {
  let names = ownParamNames.get(record)
  if (!names) {
    names = parsePattern(record.path).flatMap((segment) =>
      segment.kind === "static"
        ? []
        : segment.kind === "mixed"
          ? segment.parts.flatMap((part) => (typeof part === "string" ? [] : [part.param]))
          : [segment.name],
    )
    ownParamNames.set(record, names)
  }
  return names
}

/** Layout records, whose loader sees every param of the page, not the params of a path of its own. */
const everyParam = new WeakSet<LazyRoute>()

/** `search` with only `keys`, sorted by key, each key's values in URL order. */
function narrowSearch(search: string, keys: Iterable<string>): string {
  const wanted = new Set(keys)
  const query = new URLSearchParams(search)
  for (const key of [...new Set(query.keys())]) if (!wanted.has(key)) query.delete(key)
  query.sort()
  const text = query.toString()
  return text ? `?${text}` : ""
}

/**
 * What a route's data was loaded for, the values of the params and query keys its run read (`reads`) and the names of
 * all of them, since a run that only asked for a name (`in`, `Object.keys`) recorded nothing; without a record,
 * its own params (a layout: all of them) and the query (with `searchKeys`, those keys). Equal for a route that may be kept.
 */
function loadedFor(record: LazyRoute, params: ResolvedRoute["params"], search: string, reads?: UrlReads): string {
  const names = reads
    ? reads.params === true
      ? Object.keys(params).sort()
      : reads.params
    : everyParam.has(record)
      ? Object.keys(params).sort()
      : ownParams(record)
  const keys =
    reads && reads.search !== true
      ? record.searchKeys
        ? reads.search.filter((key) => record.searchKeys!.includes(key))
        : reads.search
      : record.searchKeys
  const values = [
    names.map((name) => [name, Object.hasOwn(params, name) ? params[name] : null]),
    keys ? narrowSearch(search, keys) : search,
  ]
  if (!reads) return JSON.stringify(values)
  const present = [...new Set(new URLSearchParams(search).keys())].filter(
    (key) => !record.searchKeys || record.searchKeys.includes(key),
  )
  return JSON.stringify([...values, Object.keys(params).sort(), present.sort()])
}

/**
 * The query a cache entry is keyed by, sorted by key; when the route and every loader above
 * it in `chain` declare `searchKeys`, only the union of those keys, since a loader may build on its parents' data.
 */
function cacheSearch(record: LazyRoute, search: string, chain: LazyRoute[]): string {
  const at = chain.indexOf(record)
  const loaders = (at < 0 ? [record] : chain.slice(0, at + 1)).filter((entry) => entry.hasLoader || entry === record)
  const keyed = loaders.every((entry) => entry.searchKeys)
  const query = new URLSearchParams(
    keyed
      ? narrowSearch(
          search,
          loaders.flatMap((entry) => [...entry.searchKeys!]),
        )
      : search,
  )
  query.sort()
  return query.toString()
}

/** A cached entry loaded under the parent runs `above` (the entries on screen above it, in chain order). */
function underRuns(entry: LoaderCacheEntry, above: readonly number[] | undefined): boolean {
  return (
    above !== undefined &&
    entry.parents !== undefined &&
    entry.parents.length === above.length &&
    entry.parents.every((id, at) => id === above[at])
  )
}

/** A string matches itself and, without a `?`, every URL dependency whose part before `?` it is. */
function stringMatcher(key: string): (dependency: string) => boolean {
  if (key.includes("?")) return (dependency) => dependency === key
  return (dependency) =>
    dependency === key || (dependency.includes("?") && dependency.slice(0, dependency.indexOf("?")) === key)
}

/**
 * The browser's history; its writes call the `pushState` and `replaceState` of the moment it is made, so the app's wrapped ones never see them.
 * An app sharing its page writes through `History.prototype`, past the wrappers of every app on it.
 */
function browserHistory(scoped: boolean): SessionHistory {
  const push = scoped ? History.prototype.pushState : history.pushState
  const replace = scoped ? History.prototype.replaceState : history.replaceState
  return {
    get location() {
      return location.href
    },
    get state() {
      return history.state
    },
    push: (href, state) => push.call(history, state, "", href),
    replace: (href, state) => replace.call(history, state, "", href),
    go: (delta) => history.go(delta),
    listen(listener) {
      const onPop = (event: PopStateEvent) => listener(event.state)
      addEventListener("popstate", onPop)
      return () => removeEventListener("popstate", onPop)
    },
  }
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

  /**
   * The query a load of `chain` depends on: the union of the `searchKeys` of its loaders and of every
   * layout loader when each of them declares some and no route middleware applies to the chain (a module's or a page's
   * `meta.middleware`, which see the request's query), else the whole query.
   */
  async function requestSearch(chain: LazyRoute[], search: string): Promise<string> {
    const loaders = searchLoaders(chain)
    if (!loaders) return search
    let modules: PageModule[]
    try {
      modules = await loadModules(
        chain.filter((record) => !isLayoutRecord(record)),
        false,
      )
    } catch {
      return search
    }
    return narrowedSearch(search, loaders, modules)
  }

  /** The loaders whose `searchKeys` narrow the query of `chain`; `undefined` when the whole query counts. */
  function searchLoaders(chain: LazyRoute[]): LazyRoute[] | undefined {
    const loaders = [
      ...layoutRecords.values(),
      ...chain.filter((record) => record.hasLoader && !isLayoutRecord(record)),
    ]
    return !loaders.length || loaders.some((record) => !record.searchKeys) || middleware.length ? undefined : loaders
  }

  function narrowedSearch(search: string, loaders: LazyRoute[], modules: PageModule[]): string {
    if (modules.some((mod) => metaOf(mod).middleware !== undefined)) return search
    return narrowSearch(
      search,
      loaders.flatMap((record) => [...record.searchKeys!]),
    )
  }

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
  /**
   * The data of `loaders` for the page at `url`, with its `load` files run here; `held` gives a kept route's data.
   */
  function localData(
    loaders: LazyRoute[],
    url: URL,
    route: ResolvedRoute,
    kept: ReadonlySet<string>,
    held: (name: string) => unknown,
    signal: AbortSignal,
    context: RouteContextValues,
  ): Promise<DataResult> {
    return chainData({
      chain: loaders,
      kept,
      held,
      context: {
        params: route.params,
        query: route.query,
        search: route.search,
        url,
        route,
        fetch: $fetch,
        setHeaders: noop,
        runtimeConfig: runtimeConfigOf(app) as never,
        signal,
        context,
        draft: previewDraft(app),
      },
      routes: named,
      baseURL,
      origin: base,
      fetchDependency,
    })
  }

  /** What a data load is cached under: the payload file, or the page, the query its `load` files depend on and the routes that load. */
  async function loadSource(loaders: LazyRoute[], path: string, search: string): Promise<string> {
    if (isPrerenderedData()) return payloadURL(baseURL, path)
    // a prefetch runs before the target names its layout, so its answer lacks the layout load the navigation needs
    return sourceKey(loaders, path, await requestSearch(loaders, search))
  }

  const sourceKey = (loaders: LazyRoute[], path: string, search: string) =>
    `${path}${search} ${loaders.filter((record) => record.hasLoader).map((record) => record.name)}`

  let partReader: PartReader | undefined = documentParts
  const readPart: PartReader = (hash, priority) =>
    (partReader ??= createPartReader(
      publicPath,
      fetcher,
      subresource?.(publicPath).crossOrigin === "use-credentials" ? "include" : undefined,
    ))(hash, priority)
  let payloadList: Promise<Set<string>> | undefined
  let listed: ReadonlySet<string> | undefined
  /** `_payloads.json`, asked for once per document where the build writes it. */
  const readPayloadList = (): Promise<Set<string>> | undefined =>
    paths.payloads && !isPrerenderedData()
      ? (payloadList ??= fetchPayloadList(payloadListURL(baseURL), fetcher).then((found) => (listed = found)))
      : undefined
  if (dom && paths.payloads) whenAppReady(app, () => void readPayloadList())

  /** The payload file a server preset's page at `url` is read from instead of running its `load`; none for a URL with a query or in preview mode. A promise only while `_payloads.json` is on its way. */
  function payloadSource(url: URL, path: string): string | undefined | Promise<string | undefined> {
    if (isPrerenderedData() || url.search || isPreviewMode(app)) return undefined
    if (hasPayloadFile(path, paths, listed)) return payloadURL(baseURL, path)
    const list = listed ? undefined : readPayloadList()
    return list?.then((found) => (hasPayloadFile(path, paths, found) ? payloadURL(baseURL, path) : undefined))
  }

  /** `request`, waited out offline when `experimental.offlineRetry` is on. */
  const retry = offlineRetry ? features.offlineRetry : undefined
  const sendData = (request: () => Promise<DataResult>, signal?: AbortSignal) =>
    retry ? retry.retryOffline(request, networkFailure, signal) : request()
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
  const scrolls = createScrollStore()
  const pathKeyed = navigation?.scrollKey === "path"
  const listeners = new Set<() => void>()
  const dataCache = createDataCache({ now })
  /** The kept routes' data each prefetched shared run read; it is used only while the navigation holds the same. */
  /** The data load each navigation runs now, by source; a prefetch of the same source joins it instead of running `load` again. */
  const inFlight = new Map<string, Promise<DataResult>>()
  const heldPayloads = createHeldPayloads()
  /** The payload files visible and render links asked for since the page on screen was shown. */
  let visibleFiles = 0
  /** A payload file's answer, held for the life of the document; an answer of another build drops every held one. */
  function readFile(path: string, priority?: RequestPriority): Promise<DataResult> {
    return heldPayloads.read(path, async () => {
      const result = await (isPrerenderedData()
        ? sendData(() => fetchData(path, undefined, fetcher, undefined, readPart, priority))
        : fetchPayload(path, undefined, fetcher, readPart, priority))
      if (result.type === "reload") heldPayloads.clear()
      return result
    })
  }
  const sharedPrefetches = new Map<string, { page: string; held: Record<string, unknown>; run: AbortController }>()
  /** The target of an anchor's `href`; under the hash history `#/about` is the app path `/about`. */
  const anchorTarget = (href: string) => (hashed && href.startsWith("#/") ? withBase(href.slice(1), baseURL) : href)
  const prefetchedMarks = new WeakMap<Element, { href: string; classes: string[] }>()
  let hrefWatch: MutationObserver | undefined
  function unmarkPrefetched(anchor: Element): void {
    const mark = prefetchedMarks.get(anchor)
    if (!mark) return
    prefetchedMarks.delete(anchor)
    anchor.classList.remove(...mark.classes)
  }
  /** Prefetches an anchor's target and adds its `data-hamur-prefetched-class` classes once it loaded, for as long as its `href` stays the same. */
  async function prefetchAnchor(
    anchor: Element,
    href: string,
    options: PrefetchOptions,
    visible = false,
  ): Promise<void> {
    const result = await prefetch(anchorTarget(href), options, anchor.hasAttribute("data-hamur-reload"), visible)
    const wanted = anchor.getAttribute("data-hamur-prefetched-class")?.split(/\s+/).filter(Boolean)
    if (
      !wanted?.length ||
      (result.type !== "loaded" && result.type !== "chunks") ||
      anchor.getAttribute("href") !== href
    )
      return
    const added = wanted.filter((token) => !anchor.classList.contains(token))
    anchor.classList.add(...added)
    prefetchedMarks.set(anchor, { href, classes: [...(prefetchedMarks.get(anchor)?.classes ?? []), ...added] })
    if (hrefWatch || !dom || typeof MutationObserver === "undefined" || !document.body) return
    hrefWatch = new MutationObserver((records) => {
      for (const { target } of records) {
        const mark = prefetchedMarks.get(target as Element)
        if (mark && (target as Element).getAttribute("href") !== mark.href) unmarkPrefetched(target as Element)
      }
    })
    hrefWatch.observe(document.body, { attributes: true, attributeFilter: ["href"], subtree: true })
    cleanups.push(() => hrefWatch?.disconnect())
  }
  let visibleStarted: (anchor: Element) => void = noop
  const visibleQueue = createPrefetchQueue<Element>(async (anchor) => {
    visibleStarted(anchor)
    const href = anchor.getAttribute("href")
    if (href) await prefetchAnchor(anchor, href, { data: false }, true)
  })
  const chunkGraphPrefetch = () =>
    (globalThis as unknown as Record<string, (() => void) | undefined>)[appGlobal("_prefetch", appId)]
  let chunkScan = false
  const chunkQueue = createPrefetchQueue<true>(async () => {
    chunkScan = false
    chunkGraphPrefetch()?.()
  })
  /** Once the page on screen has mounted or navigated, adds the `prefetch` links of the dynamic imports of its chunks at idle time. */
  function prefetchChunkGraph(): void {
    if (!dom || chunkScan || destroyed || !chunkGraphPrefetch() || !autoPrefetch()) return
    chunkScan = true
    chunkQueue.add(true)
  }
  const hoverTimers = new Map<Element, ReturnType<typeof setTimeout>>()
  function clearHoverTimers(): void {
    for (const timer of hoverTimers.values()) clearTimeout(timer)
    hoverTimers.clear()
  }
  let observeAgain: (anchors: Element[]) => void = () => {}
  let dropped: Element[] = []
  const cleanups: Array<() => void> = []
  const roots = scoped && dom ? appRoots() : undefined
  if (roots) {
    roots.add(root)
    cleanups.push(() => roots.delete(root))
  }

  let state: NavigationState = { state: "idle", pending: false }
  const linkMarks = dom ? createLinkMarks(document, baseURL) : undefined
  let pendingSince: number | undefined
  let counter = 0
  let navigations = 0
  let committedId = 0
  /** The last tree `update` got is a pending tree. */
  let pendingShown = false
  /** Undefined while the error page or a boundary is on screen. */
  let paintedPage: PaintedPage | undefined
  let controller: AbortController | undefined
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
  let currentRoute = initialRoute && withEntry(initialRoute)
  const guards: Array<Registered<NavigationGuard>> = []
  const afterHooks: Array<Registered<AfterEachHook>> = []
  const errorHandlers: Array<Registered<RouterErrorHandler>> = []
  const beforeHooks: Array<Registered<BeforeNavigateHook>> = []
  const navigateHooks: Array<Registered<NavigateHook>> = []
  const afterNavigateHooks: Array<Registered<AfterNavigateHook>> = []
  const blockers: Array<Registered<NavigationBlocker>> = []
  const routeGuards: Array<{ fn: NavigationGuard; kind: RouteGuardKind; entry: string | undefined }> = []
  let attempt: Attempt | undefined
  let unloading = false
  /** The unload that runs is one the navigator let go, or a form submission's. */
  let unloadLetGo = false
  let submitting = 0
  let nativeSubmit: Event | undefined
  const submitted = <T>(run: Promise<T>): Promise<T> => {
    submitting++
    return run.finally(() => void submitting--)
  }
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
  /** The dependencies of each route on screen, and the routes `refresh(key)` marked (with the mark's number) since their data loaded. */
  let shownDeps: Record<string, string[]> = depsOf(payload.deps).deps ?? {}
  const marks = new Map<string, number>()
  let markCount = 0
  /**
   * The routes on screen whose data a `refresh()` made stale, with the number reserved when it was asked; a
   * navigation never keeps them, and a commit that started after that number clears them.
   */
  const dirty = new Map<string, number>()

  function markDirty(mark: number): void {
    for (const name of Object.keys(shownLoads)) dirty.set(name, Math.max(dirty.get(name) ?? 0, mark))
  }

  function clearDirty(names: Iterable<string>, marked: number): void {
    for (const name of names) if ((dirty.get(name) ?? 0) <= marked) dirty.delete(name)
  }

  /** The client loader-data cache; an answer whose request was sent before `droppedAt` is not stored. */
  const loaderCache = createLoaderCache()
  let droppedAt = 0
  let shownEntries = new Map<string, LoaderCacheEntry>()
  /** The data each route on screen shows, so a `blocking = false` load that settles late updates only its own route's dependencies. */
  let shownData = new Map<string, unknown>()

  function dropCached(test?: (dependency: string) => boolean): void {
    loaderCache.drop(test)
    droppedAt = ++markCount
  }

  /** A mutation's success: the prefetched answers and every cache entry go. */
  function dropAll(): void {
    dataCache.clear()
    dropCached()
  }

  function cacheTimes(meta: ResolvedRoute["meta"] | undefined): {
    staleTime: number
    gcTime: number
    background: boolean
  } {
    return {
      staleTime: typeof meta?.staleTime === "number" ? meta.staleTime : (dataOptions.staleTime ?? 0),
      gcTime: typeof meta?.gcTime === "number" ? meta.gcTime : (dataOptions.gcTime ?? 300_000),
      background: dataOptions.staleReload === "background",
    }
  }

  /** A cache entry's key; with the reads of the run that stored it, the values of those reads only. */
  function cacheKey(
    record: LazyRoute,
    params: ResolvedRoute["params"],
    search: string,
    chain: LazyRoute[],
    reads?: UrlReads,
  ): string {
    if (reads) return `${record.name}|${JSON.stringify(reads)}|${loadedFor(record, params, search, reads)}`
    const own = (isLayoutRecord(record) ? Object.keys(params) : [...ownParams(record)])
      .sort()
      .map((name) => [name, params[name] ?? null])
    return `${record.name}|${JSON.stringify(own)}|${cacheSearch(record, search, chain)}`
  }
  /** The chain on screen and, for each of its routes with data, what that data was loaded for. */
  const initialMatch = initialError || initialBoundary ? undefined : matchPath(startURL.pathname)
  let shownChain: LazyRoute[] = initialMatch ? loaderChain(initialMatch.chain, initialRoute?.meta) : []
  let shownLoads: Record<string, string> = {}
  /** What the run that loaded each route on screen read from the URL, when it was recorded. */
  let shownReads: Record<string, UrlReads> = {}
  /** The routes on screen whose data is the build's, from a payload file or the prerendered document, so no other page keeps it. */
  let fileRoutes = new Set<string>()
  /** The resumed page's hook chain until its modules loaded. */
  let resumedChain: HookChain | undefined
  let resumePending = resumed
  /** The rebuild of the resumed page's route every caller of `resumeShown` awaits; `undefined` in it when no route was rebuilt. */
  let resuming: Promise<{ shown: ResolvedRoute; route: ResolvedRoute } | undefined> | undefined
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
  const payloadReads = urlReadsOf(payload.urlReads)
  for (const record of shownChain) {
    if (!record.hasLoader || !Object.hasOwn((payload.data ?? {}) as object, record.name)) continue
    const reads = Object.hasOwn(payloadReads, record.name) ? payloadReads[record.name] : undefined
    if (reads) shownReads[record.name] = reads
    shownLoads[record.name] = loadedFor(record, initialMatch!.params, startURL.search, reads)
  }
  if (hydrated && payload.prerendered === true && !isPrerenderedData()) {
    const loadedHere = Array.isArray(payload.omitted) ? payload.omitted : []
    fileRoutes = new Set(Object.keys(shownLoads).filter((name) => !loadedHere.includes(name)))
  }
  if (initialMatch && !isPrerenderedData()) {
    const loadedAt =
      typeof payload.loadedAt === "number" ? now() - Math.max(0, Date.now() - payload.loadedAt) : -Infinity
    const held = (payload.data ?? {}) as Record<string, unknown>
    let above: number[] | undefined = []
    for (const record of shownChain) {
      if (!record.hasLoader) continue
      const entry: LoaderCacheEntry | undefined =
        record.name in shownLoads && !fileRoutes.has(record.name)
          ? loaderCache.set(
              cacheKey(record, initialMatch.params, startURL.search, shownChain, shownReads[record.name]),
              held[record.name],
              shownDeps[record.name] ?? [],
              loadedAt,
              typeof payload.status === "number" ? payload.status : undefined,
              above,
              shownReads[record.name],
            )
          : undefined
      if (entry) shownEntries.set(record.name, entry)
      above = entry && above ? [...above, entry.id] : undefined
    }
    loaderCache.show(shownEntries.values(), key, cacheTimes(initialRoute?.meta).gcTime)
  }
  let destroyed = false
  let clickCounter = 0
  let clickPage = ""
  /** A click while the first page hydrates stays a document load until `start` hands the clicks over or the page settled. */
  let takingClicks = !hydrated
  let errorValue = initialError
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
  const errorListeners = new Set<() => void>()
  let errorTitle: HeadEntry | undefined
  // Read on the first navigation, before it adds a link: the stylesheets of the page the document was loaded with.
  let shownCss: Set<string> | undefined
  const shown = () => (shownCss ??= new Set(Array.from(document.querySelectorAll(ROUTE_SHEETS), sheetURL)))
  let wantedCss: { id: number; urls: Set<string> } | undefined
  const cssLoads = new WeakMap<Element, Promise<void>>()

  /** The CSS URLs of the root, the layout and each route of `chain`, each once. */
  function targetCss(chain: LazyRoute[], layout: string | undefined, slots: string[] = []): string[] {
    if (!cssURL) return []
    const keys = [
      "root",
      ...(layout === undefined ? [] : [`layout/${layout}`]),
      ...[...chain.map((record) => record.name), ...slots].flatMap((name) => [
        `route/${name}`,
        `error/${name}`,
        `not-found/${name}`,
        `template/${name}`,
        `pending/${name}`,
      ]),
    ]
    return [...new Set(keys.map(cssURL).filter((url): url is string => url !== undefined))]
  }

  function stylesheet(url: string): Element | undefined {
    return Array.from(document.querySelectorAll(STYLESHEETS)).find((sheet) => sheetURL(sheet) === url)
  }

  /** Links each URL of `urls` the document lacks, in cascade order, and resolves with the added links once every one loaded or failed. */
  async function addStyles(id: number, urls: string[]): Promise<Element[]> {
    if (!cssURL) return []
    shown()
    wantedCss = { id, urls: new Set([...(wantedCss?.id === id ? wantedCss.urls : []), ...urls]) }
    const added: Element[] = []
    const waits: Promise<void>[] = []
    let nonce: string | undefined
    urls.forEach((url, at) => {
      const existing = stylesheet(url)
      if (existing) {
        const wait = cssLoads.get(existing)
        if (wait) waits.push(wait)
        return
      }
      const link = document.createElement("link")
      link.rel = "stylesheet"
      link.href = url
      link.setAttribute("data-hamur-css", "")
      nonce ??= cspNonce()
      setAssetAttributes(link, { ...subresource?.(url), ...(nonce ? { nonce } : {}) })
      const wait = new Promise<void>((resolve) => {
        link.addEventListener("load", () => resolve(), { once: true })
        link.addEventListener(
          "error",
          () => {
            logClient("error", `[hamur] The stylesheet ${url} did not load.`)
            resolve()
          },
          { once: true },
        )
      })
      cssLoads.set(link, wait)
      waits.push(wait)
      const next = urls
        .slice(at + 1)
        .map(stylesheet)
        .find((element) => element !== undefined)
      const last = Array.from(document.querySelectorAll(ROUTE_SHEETS)).at(-1)
      if (next) next.before(link)
      else if (last) last.after(link)
      else document.head.append(link)
      added.push(link)
    })
    await Promise.all(waits)
    return added
  }

  const keptForNewer = (id: number, url: string) =>
    wantedCss !== undefined && wantedCss.id !== id && wantedCss.urls.has(url)

  /** A stopped navigation removes the links it added that the page on screen does not list. */
  function dropStyles(id: number, added: Element[]): void {
    for (const link of added) {
      const url = sheetURL(link)
      if (!shown().has(url) && !keptForNewer(id, url)) link.remove()
    }
  }

  /** After `update`, the page has the stylesheets a direct load of it has. */
  function settleStyles(id: number, urls: string[]): void {
    if (!cssURL) return
    const kept = (shownCss = new Set(urls))
    for (const link of document.querySelectorAll(ROUTE_SHEETS)) {
      const url = sheetURL(link)
      if (!kept.has(url) && !keptForNewer(id, url)) link.remove()
    }
  }

  /** A target the navigator loads as a document is prefetched as one document, once per URL; a link the speculation rules select never gets here (`speculated`). */
  function prefetchDocument(url: URL): PrefetchResult {
    if (!dom) return { type: "chunks" }
    const href = url.href
    if (
      Array.from(document.querySelectorAll('link[rel="prefetch"]')).some((link) => link.getAttribute("href") === href)
    )
      return { type: "chunks" }
    announcePrefetch(url)
    const link = document.createElement("link")
    link.rel = "prefetch"
    link.as = "document"
    link.href = href
    document.head.append(link)
    return { type: "chunks" }
  }

  function announcePrefetch(url: URL): void {
    void app.hooks
      ?.callHook("link:prefetch", `${appPathname(url)}${url.search}`)
      .catch((error) => logClient("error", error))
  }

  function prefetchStyles(urls: string[]): void {
    for (const url of urls) {
      if (
        stylesheet(url) ||
        Array.from(document.querySelectorAll('link[rel="prefetch"]')).some((link) => link.getAttribute("href") === url)
      )
        continue
      const link = document.createElement("link")
      link.rel = "prefetch"
      link.as = "style"
      link.href = url
      const nonce = linkTakesNonce(link.rel, link.as) ? cspNonce() : undefined
      if (nonce) link.nonce = nonce
      // The stylesheet link that follows carries crossorigin; a prefetch without it is another request mode and is fetched again.
      const crossOrigin = subresource?.(url).crossOrigin
      if (crossOrigin) link.setAttribute("crossorigin", crossOrigin)
      document.head.append(link)
    }
  }

  /** The `link rel="preload"` of the `head` exports of the loads a prefetch ran, added to the document as `rel="prefetch"`; the next head sync removes them. */
  async function forwardPreloads(
    url: URL,
    match: NonNullable<ReturnType<typeof matchPath>>,
    loaders: Parameters<typeof chainHeads>[0],
    data: Record<string, unknown>,
  ): Promise<void> {
    const ran = loaders.filter((record) => Object.hasOwn(data, record.name))
    if (!ran.some((record) => record.hasLoader && record.sharedLoader)) return
    const modules = await loadModules(match.chain, false)
    const route = await resolveSearch(toResolvedRoute(url, match, modules), modules)
    const heads = await chainHeads(ran, data, {
      params: route.params,
      query: route.query,
      search: route.search,
      url,
      route,
      fetch: $fetch,
      setHeaders: noop,
      runtimeConfig: runtimeConfigOf(app) as never,
      signal: new AbortController().signal,
      context: createRouteContextValues("prefetching"),
    })
    for (const link of heads.flatMap((input) => input.link ?? [])) {
      const href = link.href
      if (
        !href ||
        !String(link.rel ?? "")
          .toLowerCase()
          .split(/\s+/)
          .includes("preload")
      )
        continue
      if (
        Array.from(document.querySelectorAll('link[rel="prefetch"]')).some(
          (found) => found.getAttribute("href") === href,
        )
      )
        continue
      const el = document.createElement("link")
      el.rel = "prefetch"
      el.href = href
      if (link.as) el.as = link.as
      if (link.type) el.type = String(link.type)
      if (link.crossorigin !== undefined) el.crossOrigin = String(link.crossorigin)
      el.setAttribute(PREFETCHED_MARK, "")
      const nonce = linkTakesNonce(el.rel, el.as) ? cspNonce() : undefined
      if (nonce) el.nonce = nonce
      document.head.append(el)
    }
  }

  /** The load heads and the site defaults of the page at `url`; true when the document needs `apply()`. */
  function syncHead(url: URL, loadHeads: HeadInput[], error = false, files?: HeadInput): boolean {
    if (prefetchPreloadTags)
      for (const hint of Array.from(document.querySelectorAll(`link[${PREFETCHED_MARK}]`))) hint.remove()
    const routed = setRouteHeads(app.head as Partial<Head> | undefined, loadHeads)
    const filed = setFilesHead(app.head as Partial<Head> | undefined, files)
    const site =
      !!app.head &&
      !!app.config &&
      syncSiteHead(app.head as Partial<Head>, siteConfigOf(app), {
        baseURL,
        trailingSlash,
        pathname: url.pathname,
        search: url.search,
        error,
      })
    return routed || filed || site
  }

  /** The title the server gives an error page, at the bottom of the stack so the app's head and the error page's own `useHead` win. */
  function pushErrorTitle(error: HamurError): void {
    errorTitle?.dispose()
    errorTitle = (app.head as Partial<Head> | undefined)?.push?.(
      { title: `${error.status} ${error.message}` },
      { layer: "base" },
    )
  }

  function dropErrorTitle(): void {
    if (!errorTitle) return
    errorTitle.dispose()
    errorTitle = undefined
    ;(app.head as Partial<Head> | undefined)?.apply?.()
  }

  if (initialError) pushErrorTitle(toPageError(initialError))

  if (dom && !scoped) history.scrollRestoration = "manual"
  entries.replace(entries.location, { ...(entries.state as object), hamurKey: key, hamurIndex: index })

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

  const settled = () => state.state === "idle" && state.revalidation === undefined

  function setState(next: Omit<NavigationState, "pending"> & { pending?: boolean }): void {
    const was = state.state
    state = { ...next, pending: next.state === "loading" && next.pending === true }
    pendingSince = state.pending ? (pendingSince ?? Date.now()) : undefined
    if (!destroyed) linkMarks?.sync(state)
    for (const listener of [...listeners]) listener()
    for (const waiter of [...waiters]) waiter()
    if (was !== next.state && !destroyed)
      void app.hooks
        ?.callHook(next.state === "loading" ? "page:loading:start" : "page:loading:end")
        .catch((error) => logClient("error", error))
  }

  /** A navigation or refresh takes the next id; it also ends the navigation that runs. */
  function nextId(): number {
    restoreLanded?.()
    restoreLanded = undefined
    if (replaying && !replaying.released) {
      replaying.landed()
      replaying = { index: replaying.index, landed: noop, released: true }
    }
    if (attempt) settle(attempt, attempt.committed ? { commit: true } : { failure: { type: "superseded" } })
    return ++counter
  }

  function openAttempt(type: NavigationType, pop: EntryState | undefined, parent: Attempt | undefined): Attempt {
    let resolve: () => void = noop
    let reject: (reason: unknown) => void = noop
    const complete = new Promise<void>((done, fail) => {
      resolve = done
      reject = fail
    })
    complete.catch(noop)
    const from = currentRoute ?? errorRoute(new URL(appLocation()))
    const record: Attempt = {
      from,
      done: false,
      committed: false,
      cancellable: false,
      cancelled: false,
      resolve,
      reject,
      parent,
      fromPath: parent?.fromPath ?? new URL(appLocation()).pathname,
      started: parent?.started ?? now(),
      dataMs: 0,
      chunkMs: 0,
      renderMs: 0,
      nav: undefined as never,
    }
    record.nav = {
      type,
      from,
      to: null,
      ...(type === "popstate" && pop?.hamurIndex !== undefined ? { delta: pop.hamurIndex - index } : {}),
      willUnload: false,
      complete,
      cancel() {
        if (record.cancellable) record.cancelled = true
      },
    }
    return record
  }

  /** Ends `nav` once: settles its `complete` (and its parents'), and runs `afterEach` for a commit or a failure once its route is known. */
  function settle(nav: Attempt, outcome: Outcome): void {
    if (nav.done) return
    nav.done = true
    if (nav.announcing !== undefined && !nav.committed) routeAnnouncer?.abort(nav.announcing)
    if (attempt === nav) attempt = undefined
    for (let at: Attempt | undefined = nav; at; at = at.parent) {
      if ("commit" in outcome) at.resolve()
      else if ("failure" in outcome) at.reject(outcome.failure)
      else if ("error" in outcome) at.reject(outcome.error)
    }
    if (!("commit" in outcome || "failure" in outcome) || !nav.to) return
    const failure = "failure" in outcome ? outcome.failure : undefined
    for (const { fn } of [...afterHooks]) {
      try {
        if (failure) fn(nav.to, nav.from, failure)
        else fn(nav.to, nav.from)
      } catch (error) {
        logClient("error", error)
      }
    }
  }

  /** `page:beforeNavigate`, then each `onBeforeNavigate`; true when one of them cancelled. */
  function beforeNavigate(record: Attempt): boolean {
    const { nav } = record
    void app.hooks
      ?.callHook("page:beforeNavigate", { from: nav.from, to: nav.to, type: nav.type })
      .catch((error) => logClient("error", error))
    record.cancellable = true
    for (const fn of [...beforeHooks.map((hook) => hook.fn), ...(record.linkBefore ? [record.linkBefore] : [])]) {
      try {
        fn(nav)
      } catch (error) {
        logClient("error", error)
      }
    }
    record.cancellable = false
    if (!record.cancelled && dispatchNavigation("hamur:beforenavigate", nav)) record.cancelled = true
    return record.cancelled
  }

  /** The DOM event of a hook's moment on `document`; true when a listener cancelled it. */
  function dispatchNavigation(
    name: "hamur:beforenavigate" | "hamur:navigate" | "hamur:afternavigate",
    nav: Navigation,
  ): boolean {
    if (!dom || typeof CustomEvent !== "function" || typeof document?.dispatchEvent !== "function") return false
    const detail: HamurNavigationDetail = {
      type: nav.type,
      from: nav.from?.fullPath ?? null,
      to: nav.to?.fullPath ?? null,
      ...(nav.delta === undefined ? {} : { delta: nav.delta }),
      appId,
    }
    try {
      return !document.dispatchEvent(new CustomEvent(name, { detail, cancelable: name === "hamur:beforenavigate" }))
    } catch (error) {
      logClient("error", error)
      return false
    }
  }

  /** Asks each blocker in turn (none for a form's navigation); true when one blocked or the navigation went stale. A pop is undone before a blocker's promise is awaited and repeated once all let it go. */
  async function blocked(
    record: Attempt,
    stale: () => boolean,
    pop: PopControl | undefined,
    gate?: PendingGate,
  ): Promise<boolean> {
    if (record.nav.type === "form" || record.parent || !blockers.length) return false
    const args: BlockerArgs = { from: record.from, to: record.nav.to, type: record.nav.type }
    setBlockedNavigation(args, record.nav.complete)
    let waited = false
    for (const { fn } of [...blockers]) {
      let answer: boolean | Promise<boolean>
      try {
        answer = fn(args)
      } catch (error) {
        logClient("error", error)
        continue
      }
      if (typeof answer !== "boolean") {
        pop?.undo()
        waited = true
        const shown = state
        if (shown.state === "loading") setState({ state: "idle" })
        gate?.pause()
        answer = await Promise.resolve(answer).catch((error) => (logClient("error", error), false))
        if (stale()) return true
        if (answer !== true && shown.state === "loading") setState(shown)
        if (answer !== true) gate?.resume()
      }
      if (answer === true) return true
    }
    if (waited && pop) await pop.replay(stale)
    return stale()
  }

  /** The leave guards of the records on screen that `records` drops, innermost first, then the update guards of those it keeps with new own params or query, outermost first. */
  async function routeGuardSteps(
    record: Attempt,
    records: LazyRoute[],
    to: ResolvedRoute,
    search: string,
    stale: () => boolean,
  ): Promise<HamurRedirect | false | undefined> {
    const shown = guardChain
    if (!shown || !routeGuards.length) return undefined
    const leaving = shown.records.filter((entry) => !records.includes(entry)).reverse()
    const staying = records.filter(
      (entry) => shown.records.includes(entry) && stayChanged(entry, shown, { route: to, search }),
    )
    for (const [kind, list] of [
      ["leave", leaving],
      ["update", staying],
    ] as const) {
      for (const entry of list) {
        for (const guard of routeGuards.filter((guard) => guard.kind === kind && guard.entry === entry.name)) {
          const answer = await guard.fn(to, record.from)
          if (stale() || answer === false) return false
          if (typeof answer === "string" || isLocation(answer)) return redirectTo(answer)
        }
      }
    }
    return undefined
  }

  /** Each `onNavigate`; a promise when one returned one. */
  function onNavigateHooks(nav: Navigation): Promise<unknown> | undefined {
    const waits: Promise<unknown>[] = []
    for (const { fn } of [...navigateHooks]) {
      try {
        const result = fn(nav)
        if (result && typeof (result as Promise<void>).then === "function")
          waits.push(Promise.resolve(result).catch((error) => logClient("error", error)))
      } catch (error) {
        logClient("error", error)
      }
    }
    dispatchNavigation("hamur:navigate", nav)
    return waits.length ? Promise.all(waits) : undefined
  }

  function afterNavigate(nav: Navigation): void {
    prefetchChunkGraph()
    for (const { fn } of [...afterNavigateHooks]) {
      try {
        fn(nav)
      } catch (error) {
        logClient("error", error)
      }
    }
    dispatchNavigation("hamur:afternavigate", nav)
  }

  function routeHooks(next: HookChain | undefined): void {
    const previous = hookChain
    hookChain = next
    guardChain = next
    if (previous?.loading) void previous.loading.then(() => runRouteHooks(previous, next))
    else runRouteHooks(previous, next)
  }

  /** `app:error` and the `onError` handlers for an error a navigation shows or reloads for. */
  function navigationError(raw: unknown, source: AppErrorSource, to: ResolvedRoute | undefined): void {
    const error = toPageError(raw)
    callAppError(app, error, source)
    for (const { fn } of [...errorHandlers]) {
      try {
        fn(error, to)
      } catch (handlerError) {
        logClient("error", handlerError)
      }
    }
  }

  /** Where a position is kept: the history entry, or the page's pathname under `scrollKey: "path"`. */
  function scrollSlot(pathname: string): string {
    return pathKeyed ? pathname : key
  }

  function scrollSnapshot(): ScrollPosition {
    return { x: scrollX, y: scrollY, containers: readContainers(globalThis.document) }
  }

  function saveScroll(): void {
    if (dom) scrolls.save(scrollSlot(rendered.split("?")[0]!), scrollSnapshot())
  }

  function writeEntry(
    href: string,
    replace: boolean | undefined,
    state?: Record<string, unknown>,
    extra?: EntryState,
  ): void {
    const nextKey = newKey()
    const nextIndex = replace ? at : at + 1
    ;(replace ? entries.replace : entries.push)(href, {
      hamurKey: nextKey,
      hamurIndex: nextIndex,
      ...(state ? { hamurState: state } : {}),
      ...extra,
    })
    key = screenKey = nextKey
    index = at = nextIndex
    entryType = replace ? "replace" : "push"
  }

  /** `route` with the state, key, navigation type and mask of the history entry on screen. */
  function withEntry(route: ResolvedRoute): ResolvedRoute {
    const entry = entryState(entries.state)
    return {
      ...route,
      state: entry.hamurState ?? {},
      key,
      navigationType: entryType,
      mask: entry.hamurMask || rewrittenEntries.has(key) ? maskOf(new URL(appLocation())) : undefined,
    }
  }

  /** The URL of the page on screen: the location, unless a `pushState` entry moved it away from the page. */
  function maskOf(url: URL): string {
    return `${stripBase(url.pathname, baseURL) ?? url.pathname}${url.search}${url.hash}`
  }

  function pageURL(): URL {
    return pageOf(appLocation()) === rendered ? new URL(appLocation()) : new URL(rendered, appLocation())
  }

  /** `pushState` and `replaceState`: a history entry marked as shallow over the page on screen, which repaints with the new state. */
  function writeShallow(to: string, state: Record<string, unknown>, replace: boolean): void {
    if (destroyed) return
    checkedState(state)
    const href = to === "" ? appLocation() : new URL(checkedTarget(to), appLocation()).href
    const nextKey = replace ? key : newKey()
    const nextIndex = replace ? index : at + 1
    saveScroll()
    ;(replace ? entries.replace : entries.push)(href, {
      hamurKey: nextKey,
      hamurIndex: nextIndex,
      hamurState: state,
      hamurShallow: screenKey,
      hamurPage: rendered,
    })
    key = nextKey
    index = nextIndex
    if (!replace) at = nextIndex
    entryType = replace ? "replace" : "push"
    void showEntryState().catch((error) => logClient("error", error))
  }

  async function showEntryState(): Promise<void> {
    if (!currentRoute || errorPageRendered) return
    currentRoute = withEntry(currentRoute)
    const id = counter
    await repaint(() => id !== counter || destroyed, shownPayload)
  }

  /** The navigation that left its pending tree on screen ended without painting, so the page on screen paints again. */
  function restoreScreen(): void {
    if (!pendingShown || unloading || destroyed) return
    const id = counter
    void repaint(() => id !== counter || destroyed, shownPayload).catch((error) => logClient("error", error))
  }

  /** Started with a navigation to `match`; `undefined` when its first page not on the painted page has no pending component, or the screen shows an error. */
  function startPending(match: TableMatch, gate: PendingGate): PendingStart | undefined {
    const screen = paintedPage
    if (!screen || errorPageRendered) return undefined
    const value = (params: ResolvedRoute["params"], name: string) => JSON.stringify(params[name] ?? null)
    const at = match.chain.findIndex(
      (record, index) =>
        record.name !== screen.names[index] ||
        ownParams(record).some((name) => value(match.params, name) !== value(screen.params, name)),
    )
    const record = match.chain[at]
    if (!record?.pending) return undefined
    return { screen, at, component: loadPending(record).catch(() => undefined), elapsed: gate.turned }
  }

  /** Turns `pending` true `pendingMs` after `started` while `live()`; the timer ends with any of `signals`. */
  function openPending(begin: number, live: () => boolean, signals: AbortSignal[]): PendingGate {
    const configured = navigation?.pendingMs
    let ms = validMs(configured) ? configured : DEFAULT_PENDING_MS
    let started = begin
    let paused = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let turn: () => void = noop
    const turned = new Promise<void>((resolve) => (turn = resolve))
    const fire = () => {
      timer = undefined
      if (!live() || paused || state.state !== "loading") return
      if (!state.pending) setState({ ...state, pending: true })
      turn()
    }
    const arm = () => {
      clearTimeout(timer)
      timer = undefined
      if (!live() || paused) return
      const wait = started + ms - Date.now()
      if (wait <= 0) fire()
      else timer = setTimeout(fire, wait)
    }
    for (const signal of signals) signal.addEventListener("abort", () => clearTimeout(timer), { once: true })
    arm()
    return {
      turned,
      setMs(value) {
        if (!validMs(value) || value === ms) return
        ms = value
        arm()
      },
      pause() {
        paused = true
        clearTimeout(timer)
        timer = undefined
      },
      resume() {
        paused = false
        started = Date.now()
        arm()
      },
    }
  }

  /** Resolves once `minMs` passed since `pending` turned true, or at once when it did not turn true or `signal` aborts. */
  function holdPending(minMs: unknown, signal: AbortSignal): Promise<void> | undefined {
    if (!state.pending || pendingSince === undefined || signal.aborted) return undefined
    const wait =
      pendingSince + (validMs(minMs) ? minMs : (navigation?.pendingMinMs ?? DEFAULT_PENDING_MIN_MS)) - Date.now()
    if (wait <= 0) return undefined
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer)
        signal.removeEventListener("abort", done)
        resolve()
      }
      const timer = setTimeout(done, wait)
      signal.addEventListener("abort", done, { once: true })
    })
  }

  /** Paints the pending tree once `PENDING_MS` passed and its chunks loaded, while `live()`; the layout must be the one on screen. */
  async function showPending(
    { screen: shown, at, component, elapsed }: PendingStart,
    id: number,
    match: TableMatch,
    modules: PageModule[],
    route: ResolvedRoute,
    live: () => boolean,
  ): Promise<void> {
    try {
      if (layoutName(route.meta, layouts) !== layoutName(shown.meta, layouts)) return
    } catch {
      return
    }
    const above = match.chain.slice(0, at)
    const css = cssURL?.(`pending/${match.chain[at]!.name}`)
    let loaded: [
      unknown,
      ResolvedLayout | undefined,
      unknown,
      (Covering | undefined)[],
      unknown[],
      Element[] | undefined,
      void,
    ]
    try {
      loaded = await Promise.all([
        component,
        loadLayout(route.meta, layouts),
        loadAppRoot(appRootOf(appRoot, route.meta)),
        loadBoundaries(above),
        loadTemplates(above),
        css ? addStyles(id, [css]) : undefined,
        elapsed,
      ])
    } catch {
      return
    }
    const [pending, layout, rootComponent, boundaries, templates, added] = loaded
    const screen = currentRoute
    if (pending === undefined || !screen || !live()) return void (added && dropStyles(id, added))
    shownDuringUpdate = undefined
    try {
      const painted = runUpdate({
        url: pageURL(),
        route: screen,
        tree: pendingTree(match, modules, layout, rootComponent, boundaries, templates, route, at, pending),
        payload: shownPayload,
        head: app.head,
        app,
        navigator,
        baseURL: contextBase,
        href: contextHref,
        root,
        setRootHTML,
      })
      if (painted) void Promise.resolve(painted).catch((error) => logClient("error", error))
    } catch (error) {
      logClient("error", error)
    }
    shownDuringUpdate = undefined
  }

  function cancelPending(): void {
    navigations++
    nextId()
    restoreScreen()
    unpainted = false
    controller?.abort()
    if (!settled()) setState({ state: "idle" })
  }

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

  let swapping: Swap | undefined
  let keepAlive = givenKeepAlive
  let rootWatch: MutationObserver | undefined
  let watchedRecords: MutationRecord[] = []
  let watchOwner = -1
  const warnedTransitions = new Set<string>()

  function abortSwap(): void {
    swapping?.abort()
    swapping = undefined
  }

  /** Only the navigation that started the observer stops it; without an id it is stopped whoever owns it. */
  function stopWatching(owner?: number): void {
    if (owner !== undefined && owner !== watchOwner) return
    rootWatch?.disconnect()
    rootWatch = undefined
  }

  const devWarn = (key: string, message: string) => {
    if ((import.meta as { dev?: boolean }).dev !== true || warnedTransitions.has(key)) return
    warnedTransitions.add(key)
    logClient("warn", `[hamur] ${message}`)
  }

  const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches

  function layoutOf(route: ResolvedRoute): string | undefined {
    try {
      return layoutName(route.meta, layouts)
    } catch {
      return undefined
    }
  }

  /** `"layout"` when the layout or the app root changes, `undefined` when the page on screen stays (same records and params). */
  function swapLevel(to: ResolvedRoute, from: ResolvedRoute): TransitionLevel | undefined {
    const layoutSwap = layoutOf(to) !== layoutOf(from) || appRootOf(appRoot, to.meta) !== appRootOf(appRoot, from.meta)
    if (!layoutSwap && to.name === from.name && sameParams(to.params, from.params)) return undefined
    return layoutSwap ? "layout" : "page"
  }

  /** The transition a swap from `from` to `to` runs, or none; a layout swap runs the layout transition only. */
  function transitionFor(
    to: ResolvedRoute,
    from: ResolvedRoute | null | undefined,
  ): { transition: PageTransition; level: TransitionLevel } | undefined {
    const feature = features.transitions
    if (!dom || !from || errorPageRendered || !feature) return undefined
    const config = { pageTransition, layoutTransition }
    for (const key of ["pageTransition", "layoutTransition"] as const) {
      if ((import.meta as { dev?: boolean }).dev && !feature.isTransitionMeta(to.meta[key]))
        devWarn(
          `${key}:${to.name}`,
          diagnostic("HAMUR_W3001", `meta.${key} of ${to.name} is not false or { name, … }; ignored`),
        )
    }
    const level = swapLevel(to, from)
    if (!level) return undefined
    const transition = feature.resolveTransition(config, to.meta, level)
    if (!transition || reducedMotion()) return undefined
    return { transition, level }
  }

  let viewRunning: ViewTransitionHandle | undefined

  function skipView(): void {
    const running = viewRunning
    viewRunning = undefined
    try {
      running?.skipTransition()
    } catch {}
  }

  /** The view transition of a navigation to `to`, or none; when one runs, the class transition does not. */
  function viewTransitionFor(
    to: ResolvedRoute,
    from: ResolvedRoute | null | undefined,
    options: GoOptions,
  ): { types: string[] } | undefined {
    const feature = features.viewTransitions
    if (!dom || !from || errorPageRendered || options.shallow || !feature?.viewTransitionSupported(document))
      return undefined
    if ((import.meta as { dev?: boolean }).dev && !isViewTransitionOption(to.meta.viewTransition))
      devWarn(
        `viewTransition:${to.name}`,
        diagnostic(
          "HAMUR_W3001",
          `meta.viewTransition of ${to.name} is not true, false, "always" or { enabled, types? }; ignored`,
        ),
      )
    const plan = resolveViewTransition(viewTransition, to.meta.viewTransition, options.viewTransition)
    return plan && (plan.always || !reducedMotion()) ? plan : undefined
  }

  /** What a navigation to `to` asks for that is not installed yet. */
  function missingFeatures(
    to: ResolvedRoute,
    call: unknown,
  ): Record<"transitions" | "viewTransitions" | "keepAlive", boolean> {
    return {
      transitions: dom && !features.transitions && asksTransition({ pageTransition, layoutTransition }, to.meta),
      viewTransitions:
        dom && !features.viewTransitions && asksViewTransition(viewTransition, to.meta.viewTransition, call),
      keepAlive: !keepAlive && asksKeepAlive(to.meta, keepalive),
    }
  }

  /** Loads what a navigation to `to` asks for and the entry did not install; `undefined` when it asks for nothing more, so it awaits nothing. */
  function featuresFor(to: ResolvedRoute, call: unknown): Promise<unknown> | undefined {
    const loads: Promise<unknown>[] = []
    const missing = missingFeatures(to, call)
    if (missing.transitions) loads.push(featureOf(features, "transitions", FEATURE_CHUNKS.transitions))
    if (missing.viewTransitions) loads.push(featureOf(features, "viewTransitions", FEATURE_CHUNKS.viewTransitions))
    if (missing.keepAlive)
      loads.push(
        Promise.resolve(keepAliveOf(features, adapter, loadKeepAliveOutlet)).then(
          (feature) =>
            void (keepAlive ??= feature.createKeepAlive(KEEP_ALIVE_BASE, keepalive, () => app.asyncData.retain())),
        ),
      )
    return loads.length ? Promise.all(loads) : undefined
  }

  /** The elements the update that just settled put on screen and took off it, from the adapter's `transitionTargets` or the observer `watchRoot` started; stops the observer. */
  function collectTargets(
    owner: number,
    level: TransitionLevel,
    before: Leaving[] | undefined,
    paint: Parameters<typeof adapter.update>[0],
  ): SwapTargets | undefined {
    let targets: SwapTargets | undefined
    if (before) targets = targetsFromList(before, adapter.transitionTargets?.(paint)[level] ?? [])
    else if (rootWatch && watchOwner === owner)
      targets = targetsFromRecords([...watchedRecords, ...rootWatch.takeRecords()])
    stopWatching(owner)
    return targets
  }

  /** Starts the leave and the enter of the update that just settled; none when it added and removed no element. */
  function beginSwap(
    plan: { transition: PageTransition; level: TransitionLevel },
    route: ResolvedRoute,
    targets: SwapTargets | undefined,
  ): Swap | undefined {
    if (!targets) return undefined
    if (!targets.leaving.length && !targets.entering.length) {
      if ((import.meta as { dev?: boolean }).dev)
        devWarn(
          `none:${plan.level}:${route.name}`,
          diagnostic(
            "HAMUR_W3002",
            `${plan.level}Transition on ${route.path} needs an element: the update added or removed none`,
          ),
        )
      return undefined
    }
    return (swapping = features.transitions!.startSwap(plan.transition, targets, SWAP_BASE))
  }

  function watchRoot(owner: number): void {
    stopWatching()
    if (typeof MutationObserver !== "function") return
    watchOwner = owner
    watchedRecords = []
    rootWatch = new MutationObserver((records) => watchedRecords.push(...records))
    rootWatch.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "style"],
      attributeOldValue: true,
    })
  }

  /** `appear`: the first mount (never a hydration) enters the element children of `root`. */
  function appear(route: ResolvedRoute): void {
    const config = { pageTransition, layoutTransition }
    if (!dom || hydrated || errorPageRendered || initialError !== undefined || !asksTransition(config, route.meta))
      return
    const mark = counter
    void featureOf(features, "transitions", FEATURE_CHUNKS.transitions)
      .then((feature) => {
        const transition = feature.resolveTransition(config, route.meta, "page")
        if (!transition?.appear || reducedMotion()) return
        return feature.whenChildren(root).then((children) => {
          const entering = outermost(children)
          if (destroyed || counter !== mark || swapping || !entering.length) return
          const started = (swapping = feature.startSwap(
            { ...transition, mode: "default" },
            { leaving: [], entering },
            SWAP_BASE,
          ))
          return started.entered.then(() =>
            started.aborted ? undefined : app.hooks?.callHook("page:transition:finish", route),
          )
        })
      })
      .catch((error) => logClient("error", error))
  }

  /** The navigations that move no focus: the options that say so, a shallow or refreshing one, and one that keeps the page on screen. */
  function focusSkipped(options: GoOptions, to: ResolvedRoute, from: ResolvedRoute): boolean {
    if (
      options.keepFocus ||
      options.scroll === false ||
      options.shallow ||
      options.refreshAll ||
      options.refresh?.length
    )
      return true
    return !errorPageRendered && swapLevel(to, from) === undefined
  }

  /** Leaves a text-entry control that still has the focus, and an element the app focused itself during the update. */
  function moveFocus(entering: Element[], hash: string, before: Element | null): void {
    const active = deepActive()
    if (active && isTextEntry(active)) return
    if (active && active !== before && active !== document.body) return
    focusAfterNavigation({ mode: focusMode === "root" ? "root" : "heading", hash, entering, root })
  }

  function applyScroll(action: ScrollAction): void {
    if (!dom || action.type === "none") return
    const behavior = action.behavior
    if (action.type === "position") {
      behavior ? scrollTo({ left: action.x, top: action.y, behavior }) : scrollTo(action.x, action.y)
      return restoreContainers(globalThis.document, action.containers)
    }
    if (action.type === "hash") {
      const element = document.getElementById(action.id) ?? document.getElementsByName(action.id)[0]
      if (element) return behavior ? element.scrollIntoView({ behavior }) : element.scrollIntoView()
    }
    if (action.type === "top" && action.container !== undefined) {
      const element = containerElement(globalThis.document, action.container)
      if (element) return element.scrollTo({ top: 0, left: 0, behavior })
      devWarn(
        `scrollContainer:${action.container}`,
        `scrollBehavior: no element has data-hamur-scroll-restore="${action.container}"`,
      )
    }
    behavior ? scrollTo({ top: 0, left: 0, behavior }) : scrollTo(0, 0)
  }

  /** The scroll of a navigation from `from` to `to`, by `scrollBehavior` when `app/router.options.ts` sets one; a promise only when it returned one, whose answer is dropped once `live()` is false. */
  function scrollFor(
    to: ResolvedRoute,
    from: ResolvedRoute,
    input: ScrollInput,
    live: () => boolean,
  ): Promise<void> | undefined {
    const full: ScrollInput = { ...input, to, from, pathKey: pathKeyed, report: devWarn }
    if (!scrollBehavior) return void applyScroll(scrollAction(full))
    if (!input.popstate && input.scroll === false) return
    if (dom) restoreContainers(globalThis.document, restoredPosition(full)?.containers)
    let action: ScrollAction | Promise<ScrollAction>
    try {
      action = scrollBehavior(to, from, input.saved)
    } catch (error) {
      return void logClient("error", error)
    }
    if (typeof (action as Promise<ScrollAction>).then !== "function") return void applyScroll(action as ScrollAction)
    return Promise.resolve(action).then(
      (answer) => void (live() && applyScroll(answer)),
      (error) => logClient("error", error),
    )
  }

  /** A document load of `href`; under a history other than the browser's an app URL's entry is written and loaded again with `go(0)`. */
  function loadDocument(href: string, how: "assign" | "replace" | "reload" = "assign"): void {
    if (browser || (hashed && isExternal(href, base))) return how === "reload" ? location.reload() : location[how](href)
    if (how !== "reload") (how === "replace" ? entries.replace : entries.push)(href, null)
    entries.go(0)
  }

  const appPathname = (url: URL): string => stripBase(url.pathname, baseURL) ?? url.pathname

  function setError(next: ErrorPageProps | undefined): void {
    if (errorValue === next) return
    errorValue = next
    for (const listener of [...errorListeners]) listener()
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
    const kept = keepAlive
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

  /** Renders the error page at `url` without touching history; false when the app has no error page. */
  function renderError(raw: unknown, url: URL): boolean {
    const error = toPageError(raw)
    void app.hooks?.callHook("page:error", error).catch((hookError) => logClient("error", hookError))
    if (errorPage === undefined) return false
    const route = matchedRouteName(table, url.pathname)
    const props: ErrorPageProps = {
      ...error.toJSON(),
      url: appPathname(url),
      ...(route === undefined ? {} : { route }),
    }
    syncHead(url, [], true)
    pushErrorTitle(error)
    ;(app.head as Partial<Head> | undefined)?.apply?.()
    setError(props)
    interception = undefined
    currentRoute = withEntry(errorRoute(url))
    const painted = runUpdate({
      url,
      route: currentRoute,
      tree: errorTree(errorPage, error, props, errorStore.clear),
      payload: {
        ...payload,
        handlerState: undefined,
        route: "error",
        data: {},
        error: props,
        serverRendered: false,
        status: undefined,
        prerendered: undefined,
        boundary: undefined,
      },
      head: app.head,
      app,
      navigator,
      baseURL: contextBase,
      href: contextHref,
      root,
      setRootHTML,
    })
    if (painted) void Promise.resolve(painted).catch((paintError) => logClient("error", paintError))
    rendered = `${url.pathname}${url.search}`
    errorPageRendered = true
    routeHooks(undefined)
    return true
  }

  /** The committed navigation to `url` failed in the route at `failing`: its boundary renders in its place, below the routes above it. */
  async function showBoundary(
    url: URL,
    route: ResolvedRoute,
    match: TableMatch,
    modules: PageModule[],
    [layout, rootComponent, boundaries]: [ResolvedLayout | undefined, unknown, (Covering | undefined)[]],
    failing: number,
    raw: unknown,
    data: Record<string, unknown>,
    loadHeads: HeadInput[],
    css: string[],
    id: number,
  ): Promise<void> {
    const error = toPageError(raw)
    void app.hooks?.callHook("page:error", error).catch((hookError) => logClient("error", hookError))
    const props: ErrorPageProps = { ...error.toJSON(), url: appPathname(url), route: route.name }
    const boundary = { id: failureId(match.chain, failing, error.status), error: props }
    shownPayload = withoutFormState({
      ...payload,
      route: route.name,
      data,
      serverRendered: false,
      status: error.status,
      prerendered: undefined,
      boundary,
    })
    const headChanged = syncHead(url, [...metaHeads(route), ...loadHeads], false, match.chain.at(-1)?.files)
    shownDuringUpdate = undefined
    rendered = `${url.pathname}${url.search}`
    errorPageRendered = true
    let painted: ReturnType<typeof adapter.update>
    try {
      painted = runUpdate({
        url,
        route,
        tree: boundaryTree(match, modules, layout, rootComponent, boundaries, failing, props, errorStore.clear),
        payload: shownPayload,
        head: app.head,
        app,
        navigator,
        baseURL: contextBase,
        href: contextHref,
        root,
        setRootHTML,
      })
      if (shownDuringUpdate) throw shownDuringUpdate
    } catch (paintError) {
      shownDuringUpdate = undefined
      return boundaryFailed(paintError, url)
    }
    if (painted) {
      const mine = renders
      const superseded = () => id !== counter || renders !== mine
      try {
        await painted
      } catch (paintError) {
        if (!superseded()) boundaryFailed(paintError, url)
        return
      }
      if (superseded()) return
    }
    if (headChanged) (app.head as Partial<Head> | undefined)?.apply?.()
    settleStyles(id, css)
    setError(undefined)
    dropErrorTitle()
    routeHooks(undefined)
  }

  /** An error thrown while a boundary renders shows the app error page. */
  function boundaryFailed(error: unknown, url: URL): void {
    appError(error, "render")
    logRenderFailure(error)
    if (!showErrorPage(error, url)) loadDocument(url.href)
  }

  // Never a full load on the first URL of the document: it would reload forever.
  function showErrorPage(raw: unknown, url: URL): boolean {
    try {
      return renderError(raw, url)
    } catch (pageError) {
      logClient("error", pageError)
      if (navigated) loadDocument(url.href)
      return true
    }
  }

  function renderFailure(error: unknown, url: URL): void {
    logRenderFailure(error)
    if ((errorPageRendered || !showErrorPage(error, url)) && navigated) loadDocument(url.href)
  }

  const appError = (error: unknown, source: AppErrorSource) => callAppError(app, toPageError(error), source)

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
  /** The tree each slot on screen shows, by `<owner>@<slot>`, with its routes' data; a slot with no page for the next URL keeps it. */
  let shownSlots = new Map<string, { tree: RenderTree; data: Record<string, unknown> }>()
  const slotKey = (match: TableMatch, owner: number, name: string) => `${match.chain[owner]!.name}@${name}`
  /** What the slots of `match` render, for their CSS, a slot without a page keeping the one on screen. */
  function slotNames(match: TableMatch): string[] {
    return [
      ...slotEntryNames(match),
      ...(match.slots ?? []).flatMap((slot) =>
        slot.match
          ? []
          : (shownSlots.get(slotKey(match, slot.owner, slot.name))?.tree.components.map((entry) => entry.id) ?? []),
      ),
    ]
  }
  /** Puts the slots of `match` in `tree` and the data of a kept or repainted slot in `data`, then records them as on screen. */
  function outlets(
    tree: RenderTree,
    match: TableMatch,
    slots: LoadedSlot[],
    route: ResolvedRoute,
    data: Record<string, unknown>,
  ): RenderTree {
    if (!slots.length && !shownSlots.size) return tree
    withOutlets(tree, match, slots, route, (owner, name) => shownSlots.get(`${owner}@${name}`)?.tree)
    const next = new Map<string, { tree: RenderTree; data: Record<string, unknown> }>()
    for (const { slot } of slots) {
      const owner = match.chain[slot.owner]!.name
      const outlet = tree.components.find((entry) => entry.id === owner)?.outlets?.[slot.name]
      if (!outlet) continue
      const key = `${owner}@${slot.name}`
      const before = shownSlots.get(key)?.data ?? {}
      const own: Record<string, unknown> = {}
      for (const { id } of outlet.components) {
        if (!Object.hasOwn(data, id) && Object.hasOwn(before, id)) data[id] = before[id]
        if (Object.hasOwn(data, id)) own[id] = data[id]
      }
      next.set(key, { tree: outlet, data: own })
    }
    shownSlots = next
    const over = interception
    const owner = over && tree.components.find((entry) => entry.id === over.owner)
    if (owner) {
      owner.outlets = { ...owner.outlets, [over.slot]: over.tree }
      Object.assign(data, over.data)
    }
    return tree
  }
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
  /** Loads the resumed page's modules and the error page, then sets the route, hook chain and route heads a hydrating start would have set; `record`'s `from` becomes that route. */
  async function resumeShown(record?: Attempt): Promise<void> {
    if (!resumePending) return
    resuming ??= rebuildShown().catch((error: unknown) => {
      resuming = undefined
      throw error
    })
    const rebuilt = await resuming
    if (rebuilt && record && record.from === rebuilt.shown) {
      record.from = rebuilt.route
      record.nav.from = rebuilt.route
    }
  }
  async function rebuildShown(): Promise<{ shown: ResolvedRoute; route: ResolvedRoute } | undefined> {
    const chain = resumedChain
    const [modules, page] = await Promise.all([chain ? loadModules(chain.records) : [], loadErrorPage?.()])
    if (loadErrorPage) errorPage ??= (page as { default?: unknown } | undefined)?.default
    const shown = currentRoute
    const match = matchPath(startURL.pathname)
    if (!chain || !shown || !match || errorPageRendered || chain !== hookChain) {
      resumePending = false
      return undefined
    }
    const built = await resolveSearch(toResolvedRoute(startURL, match, modules), modules)
    const meta = shown.meta.layout === undefined ? built.meta : { ...built.meta, layout: shown.meta.layout }
    const route: ResolvedRoute = { ...shown, params: built.params, search: built.search, meta, matched: built.matched }
    const heads = [
      ...metaHeads(route),
      ...(await screenHeads(match, route, startURL, (shownPayload.data ?? {}) as Record<string, unknown>)),
    ]
    resumePending = false
    if (currentRoute !== shown || errorPageRendered) return undefined
    currentRoute = route
    chain.modules = modules
    chain.route = route
    if (paintedPage) paintedPage = { ...paintedPage, meta: route.meta }
    setRouteHeads(app.head as Partial<Head> | undefined, heads)
    return { shown, route }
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

  /** New query and hash for the page on screen, through the adapter's `update`, without middleware, loaders, hooks, requests or scroll. */
  async function shallow(
    id: number,
    url: URL,
    match: NonNullable<ReturnType<typeof matchPath>>,
    commit?: () => void,
    cancel?: (route: ResolvedRoute) => Promise<boolean>,
    failed?: (error: unknown) => void,
    done?: () => void,
    direction?: string,
    record?: Attempt,
  ): Promise<void> {
    const stale = () => id !== counter
    const reload = (error: unknown) => {
      if (stale()) return
      logClient("error", error)
      loadDocument(url.href)
    }
    let modules: PageModule[]
    let route: ResolvedRoute
    let extras: [ResolvedLayout | undefined, unknown, (Covering | undefined)[], unknown[], LoadedSlot[]]
    let loadHeads: HeadInput[] = []
    try {
      await resumeShown(record)
      modules = await loadModules(match.chain)
      route = await resolveSearch(toResolvedRoute(url, match, modules), modules)
      const [layout, rootComponent, boundaries, templates, slots] = await Promise.all([
        loadLayout(route.meta, layouts),
        loadAppRoot(appRootOf(appRoot, route.meta)),
        loadBoundaries(match.chain),
        loadTemplates(match.chain),
        loadSlots(match),
        direction ? featuresFor(route, undefined) : undefined,
      ])
      extras = [layout, rootComponent, boundaries, templates, slots]
      loadHeads = await screenHeads(match, route, url, (shownPayload.data ?? {}) as Record<string, unknown>)
    } catch (error) {
      return reload(error)
    }
    if (stale() || (cancel && (await cancel(route))) || stale()) return
    commit?.()
    shallowEntries.set(key, loadedPage)
    route = withEntry(route)
    const previous = currentRoute
    if (route.fullPath === currentRoute?.fullPath && sameState(route.state, currentRoute.state) && !interception) {
      currentRoute = route
      return done?.()
    }
    currentRoute = route
    if (pageOf(url.href) !== rendered) shownPayload = withoutFormState(shownPayload)
    rendered = pageOf(url.href)
    shownDuringUpdate = undefined
    const headChanged = syncHead(url, [...metaHeads(route), ...loadHeads], false, match.chain.at(-1)?.files)
    interception = undefined
    try {
      const tree = outlets(
        renderTree(match, modules, extras[0], extras[1], extras[2], extras[3], route),
        match,
        extras[4],
        route,
        (shownPayload.data ??= {}) as Record<string, unknown>,
      )
      const view = direction ? viewTransitionFor(route, previous, {}) : undefined
      let painting: Promise<void> | undefined
      const paintOnce = () =>
        (painting ??= (async () => {
          const painted = runUpdate({
            url,
            route,
            tree,
            payload: shownPayload,
            head: app.head,
            app,
            navigator,
            baseURL: contextBase,
            href: contextHref,
            root,
            setRootHTML,
          })
          if (painted) await painted
        })())
      if (view) features.viewTransitions!.startViewTransition(document, paintOnce, view.types, direction!)
      await paintOnce()
    } catch (error) {
      const deliberate = error === shownDuringUpdate
      shownDuringUpdate = undefined
      failed?.(error)
      appError(error, "render")
      if (!deliberate) logRenderFailure(error)
      if (!showErrorPage(error, url)) loadDocument(url.href)
      return
    }
    if (headChanged) (app.head as Partial<Head> | undefined)?.apply?.()
    done?.()
    routeHooks({ records: match.chain, modules, route, search: url.search })
  }

  async function navigate(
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
      if (!undone && popstate && pop?.hamurIndex !== undefined && pop.hamurIndex !== index) {
        restoreLanded?.()
        undone = new Promise<void>((landed) => (restoreLanded = landed))
        restoring = index
        entries.go(index - pop.hamurIndex)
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
              replaying = { index: pop!.hamurIndex!, landed }
              entries.go(pop!.hamurIndex! - index)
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
      if (await blocked(record, () => id !== counter, popControl)) {
        if (id === counter) cancelled()
        return false
      }
      unloading = true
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
        if (id !== counter) return
      }
      canonicalSlash(url)
    }
    steps.add(redirectKey(url.href, url))
    if (!popstate && !options.shallow && url.href === appLocation() && !errorPageRendered)
      options = { ...options, replace: true, scroll: options.scroll === true }
    const same = options.shallow && !popstate && options.mask === undefined ? onScreen(url) : undefined
    if (same) {
      controller?.abort()
      await shallow(
        id,
        url,
        same,
        () => {
          navigated = true
          writeEntry(url.href, options.replace, options.state)
        },
        async (route) => {
          record.nav.to = route
          const stale = () => id !== counter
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
            if (attempt === record) attempt = undefined
            void go(next, { ...options, shallow: false, type: "goto", parent: record }, false, undefined, steps)
          } catch (error) {
            if (stale()) return true
            record.error = toPageError(error)
            navigationError(error, "navigation", route)
            logShownError(error)
            if (errorPage === undefined) {
              unloading = true
              loadDocument(url.href)
              return true
            }
            navigated = true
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
    controller?.abort()
    const current = (controller = new AbortController())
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
      unloading = true
      return popstate
        ? loadDocument(entries.location, "reload")
        : loadDocument(options.rewrite ? options.mask! : url.href)
    }

    const staleLoad = () => {
      if (!browser || options.rewrite) return fullLoad()
      unloading = true
      if (reloadApp({ path: url.href })) return
      unloading = false
      const error = createError({ status: 503, message: CHUNK_FAILED_MESSAGE })
      if (errorPage !== undefined) return failToErrorPage(error)
      record.error = error
      navigationError(error, "chunk", target)
      logShownError(error)
      setState({ state: "idle" })
    }

    const updated =
      reloadsOnNavigate(app) &&
      !(pageOf(url.href) === rendered && url.hash !== pageURL().hash) &&
      !(browser && reloadedRecently(url.href))
    if (url.origin !== origin || options.document || updated) {
      if (!(await leaving())) return
      if (updated) unloading = true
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
      !interception &&
      pageOf(url.href) === rendered &&
      url.hash !== pageURL().hash
    ) {
      navigated = true
      saveScroll()
      writeEntry(url.href, options.replace, options.state)
      const shown = currentRoute
      if (shown && !errorPageRendered) {
        currentRoute = withEntry({ ...shown, hash: url.hash, fullPath: `${shown.path}${url.search}${url.hash}` })
        if (!sameState(shown.state, currentRoute.state)) await showEntryState()
      }
      void scrollFor(
        currentRoute ?? from,
        from,
        { scroll: options.scroll, hash: url.hash, popstate: false },
        () => id === counter,
      )
      settle(record, { commit: true })
      return
    }
    let committing = false

    const stale = () => current.signal.aborted || id !== counter
    const fail = (error: unknown) => {
      if (stale()) return
      record.error = toPageError(error)
      navigationError(error, "navigation", target)
      logShownError(error)
      setState({ state: "idle" })
      return fullLoad()
    }

    const commitHistory = () => {
      if (!unpainted && key === screenKey) saveScroll()
      visibleFiles = 0
      committedId = id
      committing = true
      navigated = true
      unpainted = true
      interception = undefined
      if (!popstate) {
        writeEntry(
          options.mask ?? url.href,
          options.replace,
          options.state,
          options.mask === undefined || options.rewrite
            ? undefined
            : { hamurMask: { to: url.href, unmaskOnReload: options.unmaskOnReload !== false } },
        )
        if (options.rewrite) rewrittenEntries.add(key)
        return
      }
      key = screenKey = pop?.hamurKey ?? key
      rewrittenEntries.delete(key)
      index = pop?.hamurIndex ?? index
      entryType = "pop"
    }
    const failToErrorPage = (error: unknown) => {
      if (stale()) return
      if (errorPage === undefined) return fail(error)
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
      if (attempt === record) attempt = undefined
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
      if (errorPage !== undefined)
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
    dropped.push(...visibleQueue.clear())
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
      (!background || pageOf(new URL(background, appLocation()).href) === rendered)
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
      pending: state.pending,
    })
    const marked = markCount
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
            () => !stale() && !committing && !unloading && !run.ended.signal.aborted,
          )
        redirect = await routeGuardSteps(record, match.chain, route, url.search, stale)
      }
      if (redirect === undefined && !stale())
        redirect = await runMiddleware(
          middleware,
          modules,
          route,
          currentRoute,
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
      if (attempt === record) attempt = undefined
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
    const reuse = !(options.fresh || options.refreshAll || (!popstate && pageOf(url.href) === rendered))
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
      reuse && !caught.failure && !options.refresh?.length && rendered.split("?", 1)[0] !== url.pathname
        ? await payloadSource(url, match.path)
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
          const shown = shownEntries.get(record.name)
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
            currentUrl: new URL(rendered, base),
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
      const status = fromCache.size > 0 ? newest?.status : shownPayload.status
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
    const direction = popstate && pop?.hamurIndex !== undefined && pop.hamurIndex < index ? "back" : "forward"
    const announcing = !!routeAnnouncer?.enabled && !announceSkipped(options, route, from)
    pageHook("page:start", route, { action, startTime: record.started })
    if (announcing) record.announcing = routeAnnouncer!.begin()

    const serverPage = match.chain.at(-1)!.serverOnly && !caught.failure ? match.chain.at(-1)! : undefined
    const pageDocument =
      serverPage && fetchServerPage(url.href.split("#")[0]!, serverPage.name, current.signal, fetcher)
    pageDocument?.catch(() => {})
    if (seedingSlots) {
      await seedingSlots
      seedingSlots = undefined
      if (stale()) return
    }
    let css: string[]
    try {
      css = targetCss(match.chain, layoutName(route.meta, layouts), slotNames(match))
    } catch {
      css = []
    }
    const cssLoad = addStyles(id, css)
    const layoutStart = now()
    const layoutLoad = Promise.all([
      loadLayout(route.meta, layouts),
      loadAppRoot(appRootOf(appRoot, route.meta)),
      loadBoundaries(match.chain),
      loadTemplates(match.chain),
      loadSlots(match),
      featuresFor(route, options.viewTransition),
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
    const sameChain = loaders.length === shownChain.length && loaders.every((record, at) => record === shownChain[at])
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
        } else if (localRoutes(loaders, kept).size) {
          const source = await loadSource(loaders, match.path, url.search)
          const heldData = (shownPayload.data ?? {}) as Record<string, unknown>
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
          sentMark = markCount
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

    const held = (shownPayload.data ?? {}) as Record<string, unknown>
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
      currentRoute = route = withEntry(route)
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
      if (id === counter) setState({ state: "idle" })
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
    currentRoute = route = withEntry(route)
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
      for (const name of staleNames) marks.set(name, ++markCount)
      void (rerunning ??= runMarked()).catch((error) => logClient("error", error))
    }
    if (file) {
      // State outlives the page, so the build's is left out and `useState` runs its `init` here.
      hydratingFor = id
      app.asyncData?.prime(data.async ?? {})
    } else if (fromFile) {
      for (const [name, value] of Object.entries(data.state ?? {})) if (!app.state.has(name)) app.state.set(name, value)
      if (app.asyncData) {
        hydratingFor = id
        app.asyncData.restore(data.async ?? {})
      }
    } else if (data.async && Object.keys(data.async).length && app.asyncData) {
      hydratingFor = id
      app.asyncData.restore(data.async, sent)
    }
    shownDuringUpdate = undefined
    shownPayload = withoutFormState({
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
      payload: shownPayload,
      head: app.head,
      app,
      navigator,
      baseURL: contextBase,
      href: contextHref,
      root,
      setRootHTML,
    }
    const entered: HookChain = { records: match.chain, modules, route, search: url.search }
    const newer = () => (view ? committedId !== id : id !== counter)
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
            currentRoute ?? route,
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
        const deliberate = error === shownDuringUpdate
        shownDuringUpdate = undefined
        record.error = toPageError(error)
        navigationError(error, "render", target)
        if (!deliberate) logRenderFailure(error)
        if (!showErrorPage(error, url)) fullLoad()
        return false
      }
      if (shownDuringUpdate) {
        const shown = shownDuringUpdate
        shownDuringUpdate = undefined
        record.error = toPageError(shown)
        navigationError(shown, "render", target)
        if (!showErrorPage(shown, url)) fullLoad()
        return false
      }
      rendered = loadedPage = `${url.pathname}${url.search}`
      if (painted) {
        const mine = renders
        const superseded = () => newer() || renders !== mine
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
      errorPageRendered = false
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
        done.left = hookChain
        guardChain = entered
      }
      if (view) {
        const scrolling = scroll()
        if (scrolling) await scrolling
      }
      return true
    }

    if (view) {
      rendered = loadedPage = `${url.pathname}${url.search}`
      done.left = hookChain
      guardChain = entered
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
      handle = features.viewTransitions!.startViewTransition(document, () => begin(), view.types, direction)
      if (handle) {
        const started = (viewRunning = handle)
        const ended = () => void (viewRunning === started && (viewRunning = undefined))
        started.finished.then(ended, ended)
        void app.hooks?.callHook("page:view-transition:start", started).catch((error) => logClient("error", error))
      }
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
    if (destroyed) return
    // Superseded during the scroll frame: its commit still runs the route hooks, unless the newer one already did.
    if (newer()) {
      swap?.enter()
      announced()
      return void (hookChain === left && routeHooks(entered))
    }
    if (!view) {
      const scrolling = scroll()
      if (scrolling) {
        await scrolling
        if (newer()) {
          swap?.enter()
          announced()
          return void (hookChain === left && routeHooks(entered))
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
    if (options.intercept === undefined || id !== counter) return
    const shown = new URL(options.intercept, appLocation())
    const found = matchPath(shown.pathname)
    const over = found && interceptOf(found)
    if (over)
      await showIntercept(id, shown, over, (attempt = openAttempt("popstate", pop, undefined)), {}, pop, current)
    else void go(shown.href, {}, true, pop)
  }

  /** The intercepting route of `match` from the page on screen, whose chain holds the route's owner. */
  function interceptOf(match: TableMatch): Intercepted | undefined {
    if (errorPageRendered || !currentRoute) return undefined
    const screen = matchPath(pageURL().pathname)
    const found = screen && matchIntercept(screen.chain, match.path)
    return found && { owner: screen.chain[found.owner]!.name, slot: found.name, match: found.match }
  }

  /**
   * A navigation to `url` that keeps the page on screen and puts the intercepting chain in its owner's slot, with
   * `route` the intercepted route; its `load`s run here. A pop (`pop`) writes no entry; a failure loads `url` as a document.
   */
  async function showIntercept(
    id: number,
    url: URL,
    target: Intercepted,
    record: Attempt,
    options: GoOptions,
    pop: EntryState | undefined,
    current: AbortController,
  ): Promise<void> {
    const stale = () => current.signal.aborted || id !== counter || destroyed
    const { match } = target
    const context = createRouteContextValues()
    const leave = (error?: unknown) => {
      if (stale()) return
      if (error !== undefined) {
        record.error = toPageError(error)
        navigationError(error, "navigation", record.to)
        logShownError(error)
      }
      unloading = true
      return pop ? loadDocument(entries.location, "reload") : loadDocument(url.href)
    }
    const follow = (next: string) => {
      record.done = true
      if (attempt === record) attempt = undefined
      return void go(next, { replace: pop !== undefined || options.replace, type: "goto", parent: record }, false)
    }
    setState({
      state: "loading",
      to: `${url.pathname}${url.search}${url.hash}`,
      type: record.nav.type,
      from: record.from,
      complete: record.nav.complete,
    })
    let tree: RenderTree
    let loaded: Record<string, unknown>
    try {
      const modules = await loadModules(match.chain)
      const route = (record.to = record.nav.to = await resolveSearch(toResolvedRoute(url, match, modules), modules))
      if (stale()) return
      if (!pop && (beforeNavigate(record) || (await blocked(record, stale, undefined))))
        return void (stale() || settle(record, { failure: { type: "cancelled" } }))
      let redirect = await runMiddleware(middleware, modules, route, currentRoute, { state: app.state, app, context })
      for (const { fn } of redirect === undefined ? [...guards] : []) {
        const answer = await fn(route, record.from)
        if (answer === false) redirect = false
        else if (typeof answer === "string" || isLocation(answer)) redirect = redirectTo(answer)
        if (redirect !== undefined) break
      }
      if (stale()) return
      if (redirect === false) return void settle(record, { failure: { type: "cancelled" } })
      if (isRewrite(redirect)) return leave()
      if (redirect) return follow(assertSameOrigin(resolveRedirect(redirect, named, baseURL), base).to)
      const [boundaries, templates] = await Promise.all([loadBoundaries(match.chain), loadTemplates(match.chain)])
      const data = await localData(match.chain, url, route, new Set(), () => undefined, current.signal, context)
      if (data.type === "redirect") return stale() ? undefined : follow(appTarget(data.to, true))
      if (data.type !== "data") return leave(data.type === "error" ? data.error : undefined)
      loaded = data.data
      tree = { ...renderTree(match, modules, undefined, undefined, boundaries, templates, route), route }
      await addStyles(id, targetCss(match.chain, undefined))
    } catch (error) {
      return leave(error)
    }
    if (stale()) return
    navigated = true
    if (pop) {
      key = pop.hamurKey ?? key
      index = pop.hamurIndex ?? index
      entryType = "pop"
    } else writeEntry(url.href, options.replace, options.state, { hamurBackground: rendered })
    interception = { owner: target.owner, slot: target.slot, tree, data: loaded }
    currentRoute = withEntry(currentRoute!)
    if (!(await repaint(stale, shownPayload))) return
    record.committed = true
    setState({ state: "idle" })
    afterNavigate(record.nav)
    settle(record, { commit: true })
  }

  /** `visible` is a visible or render link's prefetch: the chunks and, within the page's count, the payload file; never a `load`. */
  async function prefetch(
    to: string,
    { data = true }: PrefetchOptions = {},
    asDocument = false,
    visible = false,
  ): Promise<PrefetchResult> {
    let url: URL
    try {
      url = new URL(to, appLocation())
    } catch {
      return { type: "skipped" }
    }
    if (url.origin !== origin) return { type: "skipped" }
    if (asDocument) return prefetchDocument(url)
    const discovering = discover(url.pathname)
    if (
      discovering &&
      (await discovering.then(
        () => false,
        () => true,
      ))
    )
      return { type: "skipped" }
    const match = matchPath(url.pathname)
    if (!match) return { type: "skipped" }
    if (hasRedirectRule(match.path, paths)) return prefetchDocument(url)
    announcePrefetch(url)
    const shownLayout = shownChain.find(isLayoutRecord)
    const loaders = shownLayout ? [shownLayout, ...match.chain] : match.chain
    let held: Promise<DataResult> | undefined
    let run: AbortController | undefined
    const reading = data || (visible && visibleFiles < VISIBLE_DATA_LIMIT)
    const listing = reading && listed === undefined && readPayloadList() !== undefined
    if (listing) loadModules(match.chain, false).catch(noop)
    const source = !reading
      ? undefined
      : isPrerenderedData()
        ? payloadURL(baseURL, match.path)
        : payloadSource(url, match.path)
    let payloadPath = source instanceof Promise ? await source : source
    if (payloadPath !== undefined && visible && !heldPayloads.has(payloadPath)) {
      if (visibleFiles < VISIBLE_DATA_LIMIT) visibleFiles++
      else payloadPath = undefined
    }
    if (payloadPath !== undefined) {
      if (!listing) loadModules(match.chain, false).catch(noop)
      const file = readFile(payloadPath, visible ? "low" : undefined)
      if ((await file).type === "data" || isPrerenderedData()) held = file
    }
    if (!held && data && !isPrerenderedData() && hasLoaders(loaders)) {
      const kept = await keptRoutes(url, match, loaders).catch(() => new Set<string>())
      const source = await loadSource(loaders, match.path, url.search)
      if (inFlight.has(source)) held = inFlight.get(source)
      else if (localRoutes(loaders, kept).size) {
        const shown = (shownPayload.data ?? {}) as Record<string, unknown>
        const heldRoutes = Object.fromEntries([...kept].map((name) => [name, shown[name]]))
        held = dataCache.prefetch(source, async () => {
          run = new AbortController()
          sharedPrefetches.set(source, { page: pageOf(url.href), held: heldRoutes, run })
          const modules = await loadModules(match.chain, false)
          const route = await resolveSearch(toResolvedRoute(url, match, modules), modules)
          const context = createRouteContextValues("prefetching")
          const result = await localData(loaders, url, route, kept, (name) => heldRoutes[name], run.signal, context)
          return context.missed ? { type: "error", error: context.missed } : result
        })
      }
    }
    let chunkError: unknown
    try {
      const modules = await loadModules(match.chain, false)
      const resolved = toResolvedRoute(url, match, modules)
      if (resolved.meta.scripts === false) return prefetchDocument(url)
      const name = layoutName(resolved.meta, layouts)
      if (cssURL) prefetchStyles(targetCss(match.chain, name))
      const loadChunks = loaderChain(match.chain, resolved.meta).flatMap((record) =>
        record.hasLoader && typeof record.sharedLoader === "function" ? [loadChunk(record.sharedLoader, false)] : [],
      )
      if (name !== undefined) await loadChunk(layouts[name]!, false)
      await Promise.all(loadChunks)
    } catch (error) {
      chunkError = error
    }
    if (held) {
      const result = await held.catch((error: unknown): DataResult => ({ type: "error", error }))
      if (
        run?.signal.aborted ||
        (result.type === "error" && (result.error as { name?: unknown } | null)?.name === "AbortError")
      )
        return { type: "skipped" }
      if (result.type === "data") {
        if (prefetchPreloadTags) await forwardPreloads(url, match, loaders, result.data).catch(() => {})
        return { type: "loaded", data: result.data }
      }
      if (result.type === "redirect") return { type: "redirect", location: result.to }
      if (result.type === "error") return { type: "error", error: toPageError(result.error) }
      return { type: "chunks" }
    }
    // a failed chunk load is retried by the real navigation; an unknown layout is reported by the navigation
    return chunkError === undefined ? { type: "chunks" } : { type: "error", error: toPageError(chunkError) }
  }

  /**
   * The routes of `chain` are now on screen. A route that `ran` takes its dependencies from `deps`, is marked as loaded for `params`
   * and `search`, and drops a mark made before its request (`marked`); a kept route keeps all three. A route
   * that ran is stored in the cache when its request (sent at `sent`, mark `sentMark`) followed the last drop; a route
   * taken from `cached` is loaded for the target and shows that entry.
   */
  function commitRoutes(
    chain: LazyRoute[],
    params: ResolvedRoute["params"],
    search: string,
    ran: (name: string) => boolean,
    deps: Record<string, string[]>,
    marked: number,
    cache: {
      data: Record<string, unknown>
      cached?: ReadonlyMap<string, LoaderCacheEntry>
      /** What the run of each route that ran read from the URL. */
      urlReads?: Record<string, UrlReads>
      /** The routes that ran took their data from a payload file. */
      file?: boolean
      sent?: number
      sentMark?: number
      gcTime: number
      status?: number
    },
  ): void {
    const nextDeps: Record<string, string[]> = {}
    const nextLoads: Record<string, string> = {}
    const nextReads: Record<string, UrlReads> = {}
    const nextFile = new Set<string>()
    const nextEntries = new Map<string, LoaderCacheEntry>()
    const nextData = new Map<string, unknown>()
    const names: string[] = []
    const storing = !isPrerenderedData() && cache.sent !== undefined && (cache.sentMark ?? marked) >= droppedAt
    let above: number[] | undefined = []
    for (const record of chain) {
      if (!record.hasLoader) continue
      const { name } = record
      names.push(name)
      const fresh = ran(name)
      const from = fresh ? undefined : cache.cached?.get(name)
      const list = fresh ? deps[name] : from ? [...from.deps] : shownDeps[name]
      if (list?.length) nextDeps[name] = list
      const reads = fresh
        ? cache.urlReads && Object.hasOwn(cache.urlReads, name)
          ? cache.urlReads[name]
          : undefined
        : from
          ? from.reads
          : shownReads[name]
      if (reads) nextReads[name] = reads
      const loaded = fresh || from ? loadedFor(record, params, search, reads) : shownLoads[name]
      if (loaded !== undefined) nextLoads[name] = loaded
      if (fresh ? cache.file : !from && fileRoutes.has(name)) nextFile.add(name)
      if (fresh && (marks.get(name) ?? 0) <= marked) marks.delete(name)
      if (fresh && (dirty.get(name) ?? 0) <= marked) dirty.delete(name)
      const entry: LoaderCacheEntry | undefined = fresh
        ? storing && Object.hasOwn(cache.data, name)
          ? loaderCache.set(
              cacheKey(record, params, search, chain, reads),
              cache.data[name],
              list ?? [],
              cache.sent!,
              cache.status,
              above,
              reads,
            )
          : undefined
        : (from ?? shownEntries.get(name))
      if (entry) nextEntries.set(name, entry)
      above = entry && above ? [...above, entry.id] : undefined
      const shown = fresh ? cache.data[name] : from ? from.data : shownData.get(name)
      nextData.set(name, shown)
      const late = fresh ? settledDeps(shown) : undefined
      late?.then(
        (list) => {
          if (entry) loaderCache.depend(entry, list)
          if (list.length && shownData.get(name) === shown) shownDeps[name] = [...list]
        },
        () => entry && loaderCache.forget(entry),
      )
    }
    for (const name of marks.keys()) if (!names.includes(name)) marks.delete(name)
    for (const name of dirty.keys()) if (!names.includes(name)) dirty.delete(name)
    shownChain = chain
    shownDeps = nextDeps
    shownLoads = nextLoads
    shownReads = nextReads
    fileRoutes = nextFile
    shownEntries = nextEntries
    shownData = nextData
    if (!isPrerenderedData()) loaderCache.show(nextEntries.values(), screenKey, cache.gcTime)
  }

  /**
   * The routes of `match` whose data the page on screen holds and may keep: on screen, loaded for the same own
   * params and query, not marked by `refresh(key)`, and not sent again by `shouldRefresh` (asked with
   * `defaultShouldRefresh: false`; a route that fails the rule is asked with `true` and kept when it answers `false`).
   * `forced` gets the routes on screen that must load again: marked, dirty, or sent by `shouldRefresh` (the
   * cache is not asked for them).
   */
  async function keptRoutes(
    url: URL,
    match: NonNullable<ReturnType<typeof matchPath>>,
    loaders: LazyRoute[],
    forced = new Set<string>(),
  ): Promise<Set<string>> {
    const kept = new Set<string>()
    const chain = shownChain
    if (errorPageRendered || !loaders.some((record) => record.hasLoader && chain.includes(record))) return kept
    const modules = await pageModules(chain)
    if (errorPageRendered || chain !== shownChain) return kept
    const held = (shownPayload.data ?? {}) as Record<string, unknown>
    const currentUrl = new URL(rendered, base)
    let aboveRuns = false
    for (const record of loaders) {
      if (!record.hasLoader) continue
      const loaded = shownLoads[record.name]
      if (!chain.includes(record) || loaded === undefined || !Object.hasOwn(held, record.name)) {
        aboveRuns = true
        continue
      }
      if (marks.has(record.name) || dirty.has(record.name)) {
        forced.add(record.name)
        aboveRuns = true
        continue
      }
      if (fileRoutes.has(record.name)) {
        aboveRuns = true
        continue
      }
      const same = !aboveRuns && loaded === loadedFor(record, match.params, url.search, shownReads[record.name])
      const answer = askPage(modules.get(record), { currentUrl, nextUrl: url, defaultShouldRefresh: !same })
      if (!(typeof answer === "boolean" ? answer : !same)) kept.add(record.name)
      else {
        aboveRuns = true
        if (answer === true) forced.add(record.name)
      }
    }
    return kept
  }

  /** Repaints the page on screen with `next` through the adapter's `update`: same route, same tree, no history entry, no scroll. */
  async function repaint(stale: () => boolean, next: Payload, committed?: () => void): Promise<boolean> {
    const url = pageURL()
    const match = matchPath(url.pathname)
    const route = currentRoute
    if (!match || !route) return false
    let modules: PageModule[]
    let extras: [ResolvedLayout | undefined, unknown, (Covering | undefined)[], unknown[], LoadedSlot[]]
    let loadHeads: HeadInput[] = []
    try {
      modules = await loadModules(match.chain)
      extras = await Promise.all([
        loadLayout(route.meta, layouts),
        loadAppRoot(appRootOf(appRoot, route.meta)),
        loadBoundaries(match.chain),
        loadTemplates(match.chain),
        loadSlots(match),
      ])
      loadHeads = await screenHeads(match, route, url, (next.data ?? {}) as Record<string, unknown>)
    } catch (error) {
      if (!stale()) pageFailed(error)
      return false
    }
    if (stale()) return false
    shownPayload = next
    committed?.()
    const headChanged = syncHead(url, [...metaHeads(route), ...loadHeads], false, match.chain.at(-1)?.files)
    shownDuringUpdate = undefined
    try {
      const tree = outlets(
        renderTree(match, modules, extras[0], extras[1], extras[2], extras[3], route),
        match,
        extras[4],
        route,
        (next.data ??= {}) as Record<string, unknown>,
      )
      const painted = runUpdate({
        url,
        route,
        tree,
        payload: next,
        head: app.head,
        app,
        navigator,
        baseURL: contextBase,
        href: contextHref,
        root,
        setRootHTML,
      })
      if (shownDuringUpdate) throw shownDuringUpdate
      if (painted) await painted
    } catch (error) {
      const deliberate = error === shownDuringUpdate
      shownDuringUpdate = undefined
      appError(error, "render")
      if (!deliberate) logRenderFailure(error)
      if (!showErrorPage(error, url)) loadDocument(url.href)
      return false
    }
    if (headChanged) (app.head as Partial<Head> | undefined)?.apply?.()
    return !stale()
  }

  /** The load heads of the page on screen for `route`, from `data`. */
  async function screenHeads(
    match: NonNullable<ReturnType<typeof matchPath>>,
    route: ResolvedRoute,
    url: URL,
    data: Record<string, unknown>,
  ): Promise<HeadInput[]> {
    const loaders = loaderChain(match.chain, route.meta)
    if (!loaders.some((record) => record.hasLoader && record.sharedLoader)) return []
    return chainHeads(loaders, data, {
      params: route.params,
      query: route.query,
      search: route.search,
      url,
      route,
      fetch: $fetch,
      setHeaders: noop,
      runtimeConfig: runtimeConfigOf(app) as never,
      signal: new AbortController().signal,
      context: createRouteContextValues(),
    })
  }

  /** A refresh that failed shows the error page at the current URL with no history entry. */
  function pageFailed(raw: unknown): void {
    const error = toPageError(raw)
    navigationError(error, "navigation", undefined)
    logShownError(error)
    showErrorPage(error, pageURL())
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

  /** Refreshes every live entry but the ones the load just committed primed. */
  async function refreshAsync(): Promise<void> {
    if (!app.asyncData) return
    const keys = app.asyncData.hookedKeys().filter((key) => !primedKeys.has(key))
    primedKeys.clear()
    await refreshHooks(keys).catch((error) => logClient("error", error))
  }

  /** The named entries of `refresh(target, input)`; one a component no longer holds a hook for re-runs its own handler. */
  async function refreshEntries(target: string | readonly string[] | HandlerReference, input: unknown): Promise<void> {
    const store = app.asyncData
    if (!store) return
    const keys = typeof target === "function" ? asyncDataKeys(store, target, input) : [target].flat()
    await Promise.all(keys.map((key) => (store.refreshHook(key) ?? (() => store.refresh(key)))()))
  }

  /**
   * Runs `run` now, or once no page work runs. It does not wait for a running navigation: a route middleware or a guard
   * that awaits this would wait on itself.
   */
  function whenSettled(run: () => Promise<void>, ready?: () => void): Promise<void> {
    if (settled()) return run()
    void untilSettled()
      .then(() => {
        ready?.()
        return destroyed || errorPageRendered ? undefined : run()
      })
      .catch((error) => logClient("error", error))
    return Promise.resolve()
  }

  /**
   * Runs the `load` files of the page on screen, or reads its payload file on static output, unless every route
   * with a load keeps its data by `shouldRefresh`, and commits it in place. `only` names the routes to run: every
   * other one is kept, and `shouldRefresh` is not asked.
   */
  async function revalidate(
    stale: () => boolean,
    signal: AbortSignal,
    only?: ReadonlySet<string>,
    automatic = false,
  ): Promise<boolean> {
    primedKeys.clear()
    const url = pageURL()
    const match = matchPath(url.pathname)
    const route = currentRoute
    if (!match || !route) return false
    let chain = loaderChain(match.chain, route.meta)
    const marked = markCount
    let kept = new Set<string>()
    let modules: Map<LazyRoute, PageModule>
    const keptOf = (records: LazyRoute[]) => {
      const out = new Set<string>()
      for (const record of records) {
        if (!record.hasLoader) continue
        if (only) {
          if (!only.has(record.name)) out.add(record.name)
        } else if (
          askPage(modules.get(record), { currentUrl: url, nextUrl: url, defaultShouldRefresh: true }) === false &&
          Object.hasOwn((shownPayload.data ?? {}) as object, record.name)
        )
          out.add(record.name)
      }
      return out
    }
    try {
      modules = await pageModules(chain)
      if (stale()) return false
      kept = keptOf(chain)
    } catch (error) {
      if (!stale()) pageFailed(error)
      return false
    }
    const fromFile = isPrerenderedData()
    if (!fromFile && !chain.some((record) => record.hasLoader && !kept.has(record.name))) {
      if (!only) clearDirty(kept, marked)
      if (only || automatic) return true
      // A page with no load still renders again, so what its components read outside the payload (the locale) shows
      const startTime = now()
      pageHook("page:start", route, { refresh: true, action: "refresh", startTime })
      if (!(await repaint(stale, { ...shownPayload }))) return false
      pageHook("page:finish", route, { refresh: true, action: "refresh", startTime, duration: now() - startTime })
      return true
    }
    const context = createRouteContextValues()
    if (!fromFile) {
      let target: HamurRedirect | HamurRewrite | false | undefined
      let next: HamurRedirect | undefined
      try {
        target = await runMiddleware(
          middleware,
          match.chain.map((record) => modules.get(record)!),
          route,
          route,
          { state: app.state, app, context },
        )
        if (isRewrite(target)) {
          loadDocument(entries.location)
          return false
        }
        if (target) next = assertSameOrigin(resolveRedirect(target, named, baseURL), base)
      } catch (error) {
        if (!stale()) pageFailed(error)
        return false
      }
      if (stale() || target === false) return false
      if (next) {
        await go(next.to, { replace: true, fresh: true, ...(next.document ? { document: true } : {}) }, false)
        return false
      }
      const chosen = loaderChain(match.chain, route.meta)
      if (chosen.length !== chain.length || chosen[0] !== chain[0]) {
        chain = chosen
        kept = keptOf(chain)
      }
    }
    const startTime = now()
    pageHook("page:start", route, { refresh: true, action: "refresh", startTime })
    let data: DataResult
    const sent = now()
    const sentMark = markCount
    try {
      const held = (shownPayload.data ?? {}) as Record<string, unknown>
      data = fromFile
        ? await fetchData(payloadURL(baseURL, match.path), signal, fetcher, "no-store", readPart)
        : await localData(chain, url, route, kept, (name) => held[name], signal, context)
    } catch (error) {
      if (stale()) return false
      if (automatic) {
        networkFailures++
        logClient("warn", error)
        return false
      }
      appError(error, "navigation")
      logShownError(error)
      loadDocument(url.href)
      return false
    }
    if (stale()) return false
    if (data.type === "reload" && browser) {
      reloadApp({ path: url.href })
      return false
    }
    if (data.type === "reload" || data.type === "rewrite") {
      loadDocument(data.type === "rewrite" ? entries.location : url.href)
      return false
    }
    if (data.type === "redirect") {
      let next
      try {
        next = appTarget(data.to, true)
      } catch (error) {
        pageFailed(error)
        return false
      }
      await go(next, { replace: true, fresh: true, ...(data.document ? { document: true } : {}) }, false)
      return false
    }
    if (data.type === "error") {
      pageFailed(data.error)
      return false
    }
    const previous = (shownPayload.data ?? {}) as Record<string, unknown>
    const next = { ...data.data }
    for (const name of kept) {
      if (name in previous) next[name] = previous[name]
      else delete next[name]
    }
    const primed = !fromFile && data.async && Object.keys(data.async).length && app.asyncData ? data.async : undefined
    const hydration = {}
    if (primed) {
      hydratingFor ??= hydration
      app.asyncData!.restore(primed, sent)
      for (const key of Object.keys(primed)) primedKeys.add(key)
    }
    const { status } = data
    const deps = data.deps ?? {}
    const { urlReads } = data
    const repainted = await repaint(stale, { ...shownPayload, data: next, status }, () => {
      commitRoutes(chain, match.params, url.search, (name) => !kept.has(name), deps, marked, {
        data: next,
        ...(urlReads ? { urlReads } : {}),
        sent,
        sentMark,
        gcTime: cacheTimes(route.meta).gcTime,
        ...(status !== undefined ? { status } : {}),
      })
      if (!only) clearDirty(kept, marked)
    })
    endHydration(hydration)
    if (!repainted) return false
    pageHook("page:finish", route, { refresh: true, action: "refresh", startTime, duration: now() - startTime })
    return true
  }

  const waiters = new Set<() => void>()
  const primedKeys = new Set<string>()

  /** Resolves once no navigation or refresh runs. */
  function untilSettled(): Promise<void> {
    return new Promise((resolve) => {
      const check = () => {
        if (!settled() && !destroyed) return
        waiters.delete(check)
        resolve()
      }
      waiters.add(check)
      check()
    })
  }

  const functionPage: FunctionPage = { redirectHold, statusNote }
  let refreshing: Promise<void> | undefined
  /** True until the microtask after `refreshing` started: calls made in that tick share it, a later one may stand for a mutation that finished after it read its data. */
  let refreshOpen = false
  /** The one refresh that follows the running one. */
  let refreshNext: Promise<void> | undefined
  /** A refresh of the live entries waits for the running navigation. */
  let refreshAfterPage = false
  let rerunning: Promise<void> | undefined
  /** A `refresh(key)` no poll tick, focus or reconnect started came since the last run of the marked routes began. */
  let rerunByUser = false
  /** Automatic refreshes that failed, so a focus run that failed lets the next focus try again. */
  let networkFailures = 0

  /** Drops the cache entries with a dependency `test` matches and marks the routes on screen that have one; true when it marked any. */
  function markChanged(test: (dependency: string) => boolean): boolean {
    dropCached(test)
    let matched = false
    if (errorPageRendered) return matched
    for (const [name, list] of Object.entries(shownDeps)) {
      if (!list.some(test)) continue
      marks.set(name, ++markCount)
      matched = true
    }
    return matched
  }

  /** `refresh(key)` tests asked while page work ran: a navigation's routes have their dependencies only once it commits, and a load that started before the call must not stay on screen. */
  const laterTests: Array<(dependency: string) => boolean> = []

  /** Marks the routes on screen with a matching dependency and re-runs them once no other page work runs. */
  function rerun(test: (dependency: string) => boolean): Promise<void> {
    if (destroyed) return Promise.resolve()
    dataCache.clear()
    const busy = state.state !== "idle"
    if (busy) laterTests.push(test)
    if (!markChanged(test) && !busy) return Promise.resolve()
    if (!isAutomatic()) rerunByUser = true
    return (rerunning ??= runMarked())
  }

  /** The marked routes of the chain on screen. */
  function markedOnScreen(): Set<string> {
    const names = new Set<string>()
    if (destroyed || errorPageRendered) return names
    for (const name of marks.keys()) if (name in shownDeps || name in shownLoads) names.add(name)
    return names
  }

  /**
   * Runs the marked routes as `refresh()` runs the page: after any navigation or refresh, and again after one that
   * interrupted it, until no route on screen is marked. A mark is dropped by any commit that ran its route, so the loop
   * also ends when other work loaded them.
   */
  async function runMarked(): Promise<void> {
    for (;;) {
      await untilSettled()
      if (!settled() && !destroyed) continue
      for (const test of laterTests.splice(0)) markChanged(test)
      const only = markedOnScreen()
      if (!only.size) {
        rerunning = undefined
        return
      }
      const id = nextId()
      controller?.abort()
      const current = (controller = new AbortController())
      const stale = () => current.signal.aborted || id !== counter || destroyed
      const marked = markCount
      const automatic = !rerunByUser
      rerunByUser = false
      setState({ state: "idle", revalidation: "loading" })
      try {
        await revalidate(stale, current.signal, only, automatic)
      } finally {
        if (id === counter && state.revalidation) setState({ state: "idle" })
      }
      // A run that was not interrupted ends its marks even when it failed: the error page or a document load replaced the page.
      if (!stale()) for (const name of only) if ((marks.get(name) ?? 0) <= marked) marks.delete(name)
    }
  }

  function refresh(target?: string | readonly string[] | HandlerReference, input?: unknown): Promise<void> {
    if (!destroyed && typeof target !== "function")
      void app.hooks
        ?.callHook("app:data:refresh", target === undefined ? undefined : [target as string | readonly string[]].flat())
        .catch((error) => logClient("error", error))
    return refreshRun(target, input)
  }

  function refreshRun(target?: string | readonly string[] | HandlerReference, input?: unknown): Promise<void> {
    if (typeof target === "string" || typeof target === "function" || Array.isArray(target)) {
      if (destroyed || errorPageRendered) return Promise.resolve()
      const entries = whenSettled(() => refreshEntries(target as string | readonly string[] | HandlerReference, input))
      if (typeof target === "function") return entries
      const changed = [target as string | readonly string[]].flat().map(stringMatcher)
      return Promise.all([rerun((dependency) => changed.some((test) => test(dependency))), entries]).then(noop)
    }
    if (destroyed) return Promise.resolve()
    if (errorPageRendered) {
      dropAll()
      return Promise.resolve()
    }
    if (state.state !== "idle") {
      dropAll()
      if (refreshAfterPage) return Promise.resolve()
      refreshAfterPage = true
      return whenSettled(refreshAsync, () => {
        refreshAfterPage = false
      })
    }
    if (refreshing && !refreshOpen) {
      return (refreshNext ??= refreshing
        .catch(() => {})
        .then(() => {
          refreshNext = undefined
          return refreshRun()
        }))
    }
    const automatic = isAutomatic()
    if (refreshing) return refreshing
    refreshOpen = true
    queueMicrotask(() => void (refreshOpen = false))
    refreshing = (async () => {
      const id = nextId()
      controller?.abort()
      const current = (controller = new AbortController())
      const stale = () => current.signal.aborted || id !== counter
      setState({ state: "idle", revalidation: "loading" })
      dropAll()
      markDirty(++markCount)
      let loaded = false
      try {
        loaded = (await revalidate(stale, current.signal, undefined, automatic)) && !stale()
      } finally {
        if (id === counter && state.revalidation) setState({ state: "idle" })
      }
      if (loaded) await refreshAsync()
    })().finally(() => {
      refreshing = undefined
    })
    return refreshing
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

  const focusWindow = dataOptions.refreshOnFocus
  let focusedAt = -Infinity
  if (typeof focusWindow === "number") {
    listen("visibilitychange", () => {
      if (
        document.visibilityState === "hidden" ||
        state.state !== "idle" ||
        !isOnline() ||
        now() - focusedAt < focusWindow
      )
        return
      focusedAt = now()
      const failures = networkFailures
      void automatically(refreshRun)
        .then(() => {
          if (networkFailures !== failures) focusedAt = -Infinity
        })
        .catch((error) => logClient("error", error))
    })
  }
  if (dom && dataOptions.refreshOnReconnect) {
    const onOnline = () => {
      if (state.state === "idle") void automatically(refreshRun).catch((error) => logClient("error", error))
    }
    addEventListener("online", onOnline)
    cleanups.push(() => removeEventListener("online", onOnline))
  }

  /** The held page modules of `chain`, with their folder configs; `undefined` when one is not held. */
  function heldModules(chain: LazyRoute[]): PageModule[] | undefined {
    const modules: PageModule[] = []
    for (const record of chain) {
      const module = peekChunk(record.component)
      if (!module || record.folderConfig?.some((load) => peekChunk(load) === undefined)) return undefined
      modules.push(module)
    }
    return modules
  }

  /**
   * Whether a navigation to `to` needs nothing fetched, known now without awaiting: its route is discovered and not
   * redirected, rewritten or loaded as a document, every module it imports is held, and its data is held. Any doubt is false.
   */
  function heldNavigation(to: URL, call?: unknown): boolean {
    try {
      if (to.origin !== origin || hasReroute || reloadsOnNavigate(app)) return false
      const below = stripBase(to.pathname, baseURL)
      if (below === undefined || (discovery && (discovery.routes !== routes || discovery.unread(below)))) return false
      if (hasRedirectRule(below, paths) || ruleRewrite(below, "", paths) !== undefined) return false
      const match = matchPath(to.pathname)
      if (
        !match ||
        match.slots?.length ||
        hasRedirectRule(match.path, paths) ||
        match.chain.some((record) => record.islands || record.serverOnly) ||
        interceptOf(match)
      )
        return false
      const modules = heldModules(match.chain)
      if (!modules) return false
      const route = toResolvedRoute(to, match, modules)
      if (route.meta.scripts === false || route.meta.serverOnly === true) return false
      const layout = layoutName(route.meta, layouts)
      const coverings = [
        layout === undefined ? undefined : layouts[layout],
        appRootOf(appRoot, route.meta),
        ...match.chain.flatMap((record) => [record.error, record.notFound, record.template]),
      ]
      if (coverings.some((load) => load !== undefined && peekChunk(load) === undefined)) return false
      if (Object.values(missingFeatures(route, call)).some(Boolean)) return false
      if (targetCss(match.chain, layout).some((url) => !(stylesheet(url) as HTMLLinkElement | undefined)?.sheet))
        return false
      const loaders = loaderChain(match.chain, route.meta)
      if (loaders.some((record) => record.sharedLoader && peekChunk(record.sharedLoader) === undefined)) return false
      return heldData(to, match, route, loaders)
    } catch {
      return false
    }
  }

  /** The data part of `heldNavigation`: what a click's navigation reads in `navigate`, without running or fetching anything. */
  function heldData(
    url: URL,
    match: NonNullable<ReturnType<typeof matchPath>>,
    route: ResolvedRoute,
    loaders: LazyRoute[],
  ): boolean {
    if (!loaders.some((record) => record.hasLoader)) return true
    if (pageOf(url.href) === rendered) return false
    if (isPrerenderedData()) return heldPayloads.ready(payloadURL(baseURL, match.path))
    const file = rendered.split("?", 1)[0] !== url.pathname ? payloadSource(url, match.path) : undefined
    if (file instanceof Promise) return false
    if (loaders.some((record) => marks.has(record.name) || dirty.has(record.name))) return false
    if (file !== undefined && heldPayloads.ready(file)) return true
    const held = (shownPayload.data ?? {}) as Record<string, unknown>
    const kept = new Set<string>()
    let aboveRuns = false
    for (const record of errorPageRendered ? [] : loaders) {
      if (!record.hasLoader) continue
      const loaded = shownLoads[record.name]
      if (
        !shownChain.includes(record) ||
        loaded === undefined ||
        !Object.hasOwn(held, record.name) ||
        fileRoutes.has(record.name)
      ) {
        aboveRuns = true
        continue
      }
      if (!isLayoutRecord(record)) {
        const page = peekChunk(record.component)
        if (!page || typeof page.shouldRefresh === "function") return false
      }
      if (!aboveRuns && loaded === loadedFor(record, match.params, url.search, shownReads[record.name]))
        kept.add(record.name)
      else aboveRuns = true
    }
    const times = cacheTimes(route.meta)
    const cached = new Map<string, unknown>()
    let above: number[] | undefined = []
    for (const record of loaders) {
      if (!record.hasLoader) continue
      if (kept.has(record.name)) {
        const shown = shownEntries.get(record.name)
        above = shown && above ? [...above, shown.id] : undefined
        continue
      }
      const found = loaderCache.get((reads) => cacheKey(record, match.params, url.search, loaders, reads))
      if (!found || !underRuns(found, above) || now() - found.loadedAt >= times.staleTime) break
      cached.set(record.name, found.data)
      above = [...above!, found.id]
    }
    const allKept = loaders.every((record) => !record.hasLoader || kept.has(record.name) || cached.has(record.name))
    if (allKept) return file === undefined || cached.size > 0
    if (file !== undefined) return false
    const keyed = searchLoaders(loaders)
    const pages = keyed && heldModules(loaders.filter((record) => !isLayoutRecord(record)))
    if (keyed && !pages) return false
    const source = sourceKey(loaders, match.path, pages ? narrowedSearch(url.search, keyed!, pages) : url.search)
    const shared = sharedPrefetches.get(source)
    const names = [...kept, ...cached.keys()]
    const value = (name: string) => (cached.has(name) ? cached.get(name) : held[name])
    return (
      dataCache.ready(source) &&
      shared !== undefined &&
      names.length === Object.keys(shared.held).length &&
      names.every((name) => Object.hasOwn(shared.held, name) && shared.held[name] === value(name))
    )
  }

  const takeClick = (event: MouseEvent): boolean => {
    const anchor = anchorOf(event)
    if (!anchor) return false
    clearTimeout(hoverTimers.get(anchor))
    hoverTimers.delete(anchor)
    const decision = decideIntercept(event, anchorLike(anchor), {
      current: appLocation(),
      baseURL,
      paths,
      matchPage,
      hash: hashed,
    })
    if (!decision.intercept) return false
    event.preventDefault()
    let state = linkStateOf(anchor)
    try {
      checkedState(state)
    } catch (error) {
      logClient("error", error)
      state = undefined
    }
    let mask: string | undefined
    try {
      const attribute = anchor.getAttribute("data-hamur-mask")
      if (attribute !== null) mask = checkedTarget(attribute)
    } catch (error) {
      logClient("error", error)
    }
    const linkViewTransition = viewTransitionFromAttribute(linkOption(anchor, VIEW_TRANSITION_ATTRIBUTE))
    const scrollValue = linkOption(anchor, "data-hamur-scroll")
    const linkBefore = linkBeforeNavigateOf(anchor)
    const options = {
      replace: decision.replace,
      type: "link" as const,
      ...(scrollValue === "false" ? { scroll: false } : {}),
      ...(linkBefore ? { linkBefore } : {}),
      ...(linkFlag(anchor, "data-hamur-keepfocus") ? { keepFocus: true } : {}),
      ...(state ? { state } : {}),
      ...(linkViewTransition === undefined ? {} : { viewTransition: linkViewTransition }),
      ...(mask === undefined ? {} : { mask, unmaskOnReload: anchor.getAttribute("data-hamur-unmask") !== "false" }),
    }
    const begin = () => {
      if (!anchor.hasAttribute("data-hamur-trim")) return void go(decision.to, options, false)
      const started = counter
      void trimmedTarget(decision.to)
        .catch(() => decision.to)
        .then((to) => {
          if (counter === started) void go(to, options, false)
        })
    }
    const target = new URL(decision.to, pageURL().href)
    const hashJump =
      options.mask === undefined && pageOf(target.href) === pageOf(pageURL().href) && target.hash !== pageURL().hash
    if (navigation?.repaint === false || typeof requestAnimationFrame !== "function" || hashJump) {
      begin()
      return true
    }
    const click = ++clickCounter
    const page = pageOf(target.href)
    clickPage = page
    const abandon = () => {
      if (destroyed || clickPage !== page) dropSharedPrefetches(page)
    }
    if (
      options.mask === undefined &&
      !anchor.hasAttribute("data-hamur-trim") &&
      heldNavigation(new URL(decision.to, appLocation()), options.viewTransition)
    ) {
      const seen = navigations
      nextTask(() => {
        if (destroyed || click !== clickCounter) return abandon()
        if (seen !== navigations) return dropSharedPrefetches(page)
        begin()
      })
      return true
    }
    void new Promise<void>((resolve) => requestAnimationFrame(() => void setTimeout(resolve, 0))).then(() => {
      if (destroyed || click !== clickCounter) return abandon()
      begin()
    })
    return true
  }
  listen("click", (event) => {
    if (takingClicks) takeClick(event)
  })

  listen("submit", (event) => {
    const form = event.target as HTMLFormElement | null
    if (typeof form?.getAttribute !== "function" || (roots && nearestRoot(event.composedPath(), roots) !== root)) return
    const submitter = event.submitter ?? null
    const decision = decideSubmit(
      event,
      {
        method: form.getAttribute("method"),
        action: form.getAttribute("action"),
        enctype: form.getAttribute("enctype"),
        target: form.getAttribute("target"),
        reload: form.hasAttribute("data-hamur-reload"),
        replace: form.hasAttribute("data-hamur-replace"),
      },
      submitter && {
        formMethod: submitter.getAttribute("formmethod"),
        formAction: submitter.getAttribute("formaction"),
        formEnctype: submitter.getAttribute("formenctype"),
        formTarget: submitter.getAttribute("formtarget"),
        reload: submitter.hasAttribute("data-hamur-reload"),
      },
      { current: pageURL().href, baseURL, paths, matchPage },
    )
    if (!decision.intercept) {
      const target = submitter?.getAttribute("formtarget") ?? form.getAttribute("target")
      if (!event.defaultPrevented && (!target || target === "_self")) nativeSubmit = event
      return
    }
    event.preventDefault()
    const formData = new FormData(form, submitter)
    const enhanced = enhancedOptions(form)
    if (enhanced?.onSubmit) {
      let cancelled = false
      try {
        enhanced.onSubmit({ formData, submitter, cancel: () => void (cancelled = true) })
      } catch (error) {
        logClient("error", error)
      }
      if (cancelled) return
    }
    const action = new URL(decision.action, appLocation())
    const query = urlEncoded(formData).toString()
    const to = `${action.pathname}${query ? `?${query}` : ""}${action.hash}`
    void submitted(startNavigation(to, { replace: decision.replace }, "form")).catch((error) =>
      logClient("error", error),
    )
  })

  /** Gives an entry the navigator did not write (a native `#hash` link) a history key; the scroll listener already kept the previous entry's position. */
  function stamp(): EntryState {
    const stamped = { hamurKey: newKey(), hamurIndex: at + 1 }
    entries.replace(entries.location, { ...(entries.state as object), ...stamped })
    return stamped
  }

  const onPop = (state: unknown) => {
    let popped = entryState(state)
    const expected = restoring
    restoring = undefined
    restoreLanded?.()
    restoreLanded = undefined
    if (replaying && popped.hamurIndex === replaying.index) {
      const { landed } = replaying
      replaying = undefined
      at = popped.hamurIndex
      return landed()
    }
    // A history.go that leaves the session history fires nothing, so only the popstate landing on the rendered entry is ours.
    if (expected !== undefined && popped.hamurIndex === expected && pageOf(appLocation()) === rendered)
      return void (at = expected)
    const fresh = !popped.hamurKey
    if (fresh) popped = stamp()
    at = popped.hamurIndex ?? at
    if (
      popped.hamurShallow !== undefined &&
      (popped.hamurShallow === screenKey || popped.hamurPage === rendered) &&
      !errorPageRendered
    ) {
      cancelPending()
      saveScroll()
      key = popped.hamurKey!
      index = popped.hamurIndex ?? index
      entryType = "pop"
      interception = undefined
      return void showEntryState()
    }
    const mask = popped.hamurMask && new URL(popped.hamurMask.to, appLocation())
    if (mask && (pageOf(mask.href) !== rendered || errorPageRendered)) return void go(mask.href, {}, true, popped)
    if (
      popped.hamurBackground !== undefined &&
      pageOf(new URL(popped.hamurBackground, appLocation()).href) !== rendered
    )
      return void go(popped.hamurBackground, { intercept: appLocation() }, true, popped)
    const target = new URL(appLocation())
    const shown = mask ? undefined : onScreen(target)
    const same =
      shown && (pageOf(target.href) === loadedPage || shallowEntries.get(popped.hamurKey!) === loadedPage)
        ? shown
        : undefined
    if (!same && !mask && (shown || pageOf(appLocation()) !== rendered)) return void go(appLocation(), {}, true, popped)
    cancelPending()
    if (!fresh) saveScroll()
    const direction = popped.hamurIndex !== undefined && popped.hamurIndex < index ? "back" : "forward"
    key = screenKey = popped.hamurKey!
    index = popped.hamurIndex ?? index
    entryType = "pop"
    if (same)
      void shallow(counter, target, same, undefined, undefined, undefined, undefined, direction).catch((error) =>
        logClient("error", error),
      )
    else if (mask) void showEntryState().catch((error) => logClient("error", error))
    if (fresh) return
    const id = counter
    const shownRoute = currentRoute ?? errorRoute(target)
    void scrollFor(
      { ...shownRoute, hash: target.hash, fullPath: `${shownRoute.path}${target.search}${target.hash}` },
      shownRoute,
      { hash: target.hash, saved: scrolls.get(scrollSlot(target.pathname)), popstate: true },
      () => id === counter,
    )
  }
  cleanups.push(entries.listen(onPop))
  // A scoped app writes past every wrapper; a default app's navigator writes through the ones made before it.
  const isNavigatorEntry = (state: unknown) =>
    typeof state === "object" && state !== null && historyField("Key", DEFAULT_APP_ID) in state
  const wrapHistory = (name: "pushState" | "replaceState", original: History["pushState"]) => {
    const wrapped = function (this: History, state: unknown, unused: string, url?: string | URL | null) {
      original.call(history, state, unused, url)
      if (
        destroyed ||
        (scoped && (stripBase(new URL(location.href).pathname, baseURL) === undefined || isNavigatorEntry(state)))
      )
        return
      fromApp(name === "replaceState")
    }
    history[name] = wrapped
    cleanups.push(() => {
      if (history[name] === wrapped) history[name] = original
    })
  }
  // The navigator's own writes go through `entries`, which kept the originals; the wrappers only see calls from the app.
  if (browser) {
    wrapHistory("pushState", history.pushState)
    wrapHistory("replaceState", history.replaceState)
  }

  /** A `history.pushState` or `replaceState` of the app: the entry gets the history key, and the route store follows the new URL. */
  function fromApp(replace: boolean): void {
    saveScroll()
    if (!replace) {
      key = newKey()
      index = at = at + 1
    }
    screenKey = key
    entryType = replace ? "replace" : "push"
    const state = entries.state && typeof entries.state === "object" ? entries.state : {}
    entries.replace(entries.location, { ...state, hamurKey: key, hamurIndex: index })
    const url = new URL(appLocation())
    const same = onScreen(url)
    if (same) return void shallow(counter, url, same).catch((error) => logClient("error", error))
    const path = stripBase(url.pathname, baseURL)
    if (path === undefined || matchPath(url.pathname) || discovery?.unread(path))
      void go(url.href, { replace: true, scroll: false }, false)
  }

  const onHashChange = () => {
    if (entryState(entries.state).hamurKey) return
    const stamped = stamp()
    key = screenKey = stamped.hamurKey!
    index = at = stamped.hamurIndex!
    entryType = "push"
  }
  if (browser) {
    addEventListener("hashchange", onHashChange)
    cleanups.push(() => removeEventListener("hashchange", onHashChange))
  }

  // Not pagehide: Chrome drops a replaceState made there on reload.
  const onBeforeUnload = (event: Event) => {
    entries.replace(entries.location, { ...(entries.state as object), hamurScroll: scrollSnapshot() })
    unloadLetGo = unloading || (nativeSubmit !== undefined && !nativeSubmit.defaultPrevented) || submitting > 0
    nativeSubmit = undefined
    if (unloading) return void (unloading = false)
    const record = openAttempt("leave", undefined, undefined)
    record.nav = {
      ...record.nav,
      from: currentRoute ?? null,
      willUnload: true,
      complete: new Promise<void>(noop),
      cancel: () => record.cancellable && event.preventDefault(),
    }
    beforeNavigate(record)
  }
  if (dom) {
    addEventListener("beforeunload", onBeforeUnload)
    cleanups.push(() => removeEventListener("beforeunload", onBeforeUnload))
  }

  if (first.hamurScroll && (loadType === "reload" || loadType === "back_forward")) {
    const { x, y } = first.hamurScroll
    const slot = scrollSlot(rendered.split("?")[0]!)
    scrolls.save(slot, { x, y, containers: first.hamurScroll.containers })
    const { containers } = scrolls.get(slot)!
    const restore = () => {
      scrollTo(x, y)
      restoreContainers(globalThis.document, containers)
    }
    if (app.hooks) app.hooks.hookOnce("app:mounted", restore)
    else restore()
  }

  let scrollFrame = 0
  const onScroll = () => {
    if (scrollFrame) return
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0
      if (!unpainted) saveScroll()
    })
  }
  if (dom && linkMarks) {
    const unmark = () => linkMarks.clear()
    const remark = (event: Event) => {
      if ((event as PageTransitionEvent).persisted && !destroyed) linkMarks.sync(state)
    }
    addEventListener("pagehide", unmark)
    addEventListener("pageshow", remark)
    cleanups.push(() => {
      removeEventListener("pagehide", unmark)
      removeEventListener("pageshow", remark)
    })
  }
  if (dom) {
    addEventListener("scroll", onScroll, { passive: true })
    cleanups.push(() => removeEventListener("scroll", onScroll))
  }

  const autoPrefetch = () =>
    canAutoPrefetch(
      (globalThis.navigator as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined)?.connection,
    )
  let pressed: Element | undefined
  let hoverPrefetched: Element | undefined
  const onHover = (event: Event) => {
    const anchor = anchorOf(event)
    const href = anchor?.getAttribute("href")
    const mode = anchor && linkOption(anchor, "data-hamur-prefetch")
    if (
      !href ||
      mode == null ||
      !prefetchMode(mode).hover ||
      hoverTimers.has(anchor!) ||
      speculated(anchor!) ||
      !autoPrefetch()
    )
      return
    const delay = prefetchDelayOf(linkOption(anchor!, "data-hamur-prefetch-delay"))
    if (!delay) {
      hoverPrefetched = anchor!
      return void prefetchAnchor(anchor!, href, { data: dataPrefetch })
    }
    hoverTimers.set(
      anchor!,
      setTimeout(() => {
        hoverTimers.delete(anchor!)
        if (!anchor!.isConnected || anchor!.getAttribute("href") !== href) return
        hoverPrefetched = anchor!
        void prefetchAnchor(anchor!, href, { data: dataPrefetch })
      }, delay),
    )
  }
  const onLeave = (event: Event) => {
    const anchor = anchorOf(event)
    const timer = anchor && hoverTimers.get(anchor)
    if (timer === undefined) return
    const next = (event as MouseEvent).relatedTarget as Node | null
    if (next && typeof anchor!.contains === "function" && anchor!.contains(next)) return
    clearTimeout(timer)
    hoverTimers.delete(anchor!)
  }
  listen("mouseover", onHover)
  listen("focusin", (event) => void (anchorOf(event) === pressed || onHover(event)))
  listen("mouseout", onLeave)
  listen("focusout", onLeave)
  // A press focuses the link it is over; the hover has prefetched it, and a second request can only repeat a refused answer before the click.
  listen("mousedown", (event) => void (pressed = anchorOf(event)))
  listen("mouseup", () => void (pressed = undefined))
  cleanups.push(clearHoverTimers)
  // tap predicts the click about 100 ms later and fetches what it would, so canAutoPrefetch does not hold it back; a link the hover prefetched is not asked again.
  const onTap = (event: Event) => {
    const anchor = anchorOf(event)
    const href = anchor?.getAttribute("href")
    const mode = anchor && linkOption(anchor, "data-hamur-prefetch")
    if (href && mode != null && prefetchMode(mode).tap && anchor !== hoverPrefetched && !speculated(anchor!))
      void prefetchAnchor(anchor!, href, { data: dataPrefetch })
  }
  listen(typeof PointerEvent === "function" ? "pointerdown" : "touchstart", onTap)

  if (dom && dataPrefetch && typeof IntersectionObserver !== "undefined") {
    const seen = new WeakSet<Element>()
    const queue = (anchor: Element) => {
      if (anchor.getAttribute("href") && !speculated(anchor) && autoPrefetch()) visibleQueue.add(anchor)
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        visibleQueue.remove(entry.target)
        if (entry.isIntersecting) queue(entry.target)
      }
    })
    visibleStarted = (anchor) => observer.unobserve(anchor)
    const scan = (within: ParentNode) => {
      for (const anchor of within.querySelectorAll<HTMLAnchorElement>(
        "a[data-hamur-prefetch], [data-hamur-prefetch] a[href]",
      )) {
        if (seen.has(anchor) || (roots && nearestRoot(nodePath(anchor), roots) !== root)) continue
        const mode = prefetchMode(linkOption(anchor, "data-hamur-prefetch"))
        if (!mode.render && !mode.visible) continue
        seen.add(anchor)
        if (mode.render) queue(anchor)
        else observer.observe(anchor)
      }
    }
    const scope = roots ? root : document
    scan(scope)
    observeAgain = (anchors) => {
      for (const anchor of anchors) {
        if (!anchor.isConnected) continue
        if (prefetchMode(linkOption(anchor, "data-hamur-prefetch")).render) queue(anchor)
        else {
          observer.unobserve(anchor)
          observer.observe(anchor)
        }
      }
    }
    let scanning = false
    let closed = false
    const mutations = new MutationObserver(() => {
      if (scanning) return
      scanning = true
      requestAnimationFrame(() => {
        scanning = false
        if (!closed) scan(scope)
      })
    })
    mutations.observe(roots ? root : document.body, { childList: true, subtree: true })
    cleanups.push(() => {
      closed = true
      observer.disconnect()
      mutations.disconnect()
    })
  }

  const errorStore: ErrorStore = {
    get: () => errorValue,
    subscribe(listener) {
      errorListeners.add(listener)
      return () => errorListeners.delete(listener)
    },
    show(error) {
      if (updating) {
        shownDuringUpdate = toPageError(error)
        markShown(shownDuringUpdate)
        throw shownDuringUpdate
      }
      if (!isReporting()) appError(error, "navigation")
      const url = pageURL()
      if (errorPage === undefined && resumePending && loadErrorPage) {
        void loadErrorPage().then(
          (page) => {
            errorPage ??= (page as { default?: unknown } | undefined)?.default
            if (!showErrorPage(error, url)) logClient("error", error)
          },
          (pageError: unknown) => logClient("error", pageError),
        )
        return
      }
      if (!showErrorPage(error, url)) logClient("error", error)
    },
    async clear(options = {}) {
      const { redirect } = options
      await (redirect
        ? go(checkedTarget(redirect), {}, false)
        : go(pageURL().href, { replace: true, scroll: false }, false))
      if (errorValue === undefined)
        await app.hooks?.callHook("app:error:cleared", options).catch((error) => logClient("error", error))
    },
  }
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
    block: (fn) => register(blockers, fn),
    unloadLetGo: () => unloadLetGo,
    routeGuard: (kind, entry, fn) => {
      const guard = { fn, kind, entry: entry ?? guardChain?.records.at(-1)?.name }
      routeGuards.push(guard)
      return () => {
        const at = routeGuards.indexOf(guard)
        if (at !== -1) routeGuards.splice(at, 1)
      }
    },
    disableScrollHandling: () => {
      if (!attempt || attempt.done) return false
      attempt.keepScroll = true
      return true
    },
    refresh,
    searchQuery: (next) => trimSearchSync(searchSchemas(), next),
    searchQueryAsync: async (next) => trimSearch(await currentSchemas(), next),
    navigationId: () => counter,
    get: () => state,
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
