import type { AdapterClientEntry, Payload, ResolvedRoute } from "../../adapter/types.ts"
import type { RouteLocation } from "../location.ts"
import type {
  AfterEachHook,
  NavigationFailure,
  NavigationGuard,
  ResolvedLocation,
  RouteListEntry,
  RouterErrorHandler,
} from "../router-api.ts"
import type { PrefetchOptions, PrefetchResult } from "../prefetch.ts"
import type {
  AfterNavigateHook,
  BeforeNavigateHook,
  Navigation,
  NavigateHook,
  NavigationBlocker,
  NavigationType,
  RouteGuardKind,
} from "../navigation.ts"
import type { ViewTransitionCall, ViewTransitionOption } from "../view-transition-option.ts"
import type {
  AppRootLoader,
  FixedSource,
  LayoutMap,
  LazyRoute,
  PageModule,
  StandaloneMeta,
  TableMatch,
} from "../routes.ts"
import type { LoaderModule } from "../loader.ts"
import type { MiddlewareRecord } from "../middleware.ts"
import type { ErrorPageProps } from "../error.ts"
import type { AppContext } from "../app.ts"
import type { Fetcher, PartReader } from "../data.ts"
import type { ClientPaths } from "../client-paths.ts"
import type { TrailingSlash } from "../../shared/url.ts"
import type { History as SessionHistory } from "../history.ts"
import type { RouterOptions } from "../router-options.ts"
import type { AssetAttributes } from "../../shared/csp.ts"
import type { PageTransition } from "../transition.ts"
import type { KeepAliveOption } from "../keepalive-key.ts"
import type { KeepAlive } from "../keepalive.ts"
import type { ClientFeatures } from "../features.ts"
import type { RouteDiscovery } from "../route-manifest.ts"
import type { LinkBeforeNavigate } from "../link.ts"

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
  /** `false` asks no blocker, nor the `beforeunload` one when the target loads as a document; guards still run. */
  block?: boolean
}

export interface NavigationState {
  state: "idle" | "loading"
  /** True once a navigation has loaded `pendingMs`; it stays true until that navigation ends. While the pending state is shown (a pending component on screen, or `pending` read through `Navigator.get()` since the document loaded), its commit waits `pendingMinMs` after it turned true. */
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
  /** Resolves to `undefined` after the commit, the error page included, and to the failure `afterEach` gets when a hook, a guard, a middleware or a blocker stopped it or another navigation took over. */
  navigate(to: string | RouteLocation, options?: NavigateOptions): Promise<NavigationFailure | undefined>
  /** The same function as `navigate`. */
  push(to: string | RouteLocation, options?: NavigateOptions): Promise<NavigationFailure | undefined>
  replace(
    to: string | RouteLocation,
    options?: Omit<NavigateOptions, "replace">,
  ): Promise<NavigationFailure | undefined>
  back(): void
  forward(): void
  /** `history.go(delta)`. */
  go(delta: number): void
  /**
   * Loads the chunks of `to` and, unless `data: false`, runs its `load` files and holds the result for 30 s, or the `staleTime` of the page when that is longer, used once by a navigation.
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
   * re-reads the page: the `load` files and the `reads` on screen, committed with no scroll and no history entry, then
   * every live async-data entry. A call while a navigation runs refreshes the entries once it settled; on the error page it does nothing.
   */
  refresh(): Promise<void>
  /** re-runs the `load` files with that dependency and refreshes those async-data entries. */
  refresh(key: string | readonly string[]): Promise<void>
  /**
   * Runs the reads on screen and the async-data entries of `fn` and `input` again; every input of `fn` with no `input`. A value of
   * them that is kept and not on screen is dropped. A function of `app/` matches nothing, as it does not run as a read.
   */
  refresh(fn: (...args: any[]) => unknown, input?: unknown): Promise<void>
  /** `refresh(fn)` of each. */
  refresh(fns: ReadonlyArray<(...args: any[]) => unknown>): Promise<void>
  /** The query string of `next` without the keys whose removal validates to the same search, by the `search` schemas of the page on screen; a schema that answers with a promise leaves it untrimmed. */
  searchQuery(next: Record<string, unknown>): string
  /** `searchQuery` that also waits for an asynchronous schema. */
  searchQueryAsync(next: Record<string, unknown>): Promise<string>
  /** Changes with every navigation that starts; a write that awaited a trim compares it to drop itself when another navigation began. */
  navigationId(): number
  /** The navigation state; reading its `pending` counts as showing the pending state, which holds a pending navigation's commit for `pendingMinMs`. The same object until the state changes. */
  get(): NavigationState
  /** The navigation state `get()` returns, read without counting as showing the pending state. */
  peek(): NavigationState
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
  /** `cacheDrops()` when the values of `payload` were asked for; a drop since then, or before the navigator was there, keeps them out of the cache. */
  drops?: number
  /** The client app context; the navigator sets `error` to its error store. */
  app: AppContext
  route?: ResolvedRoute
  errorPage?: unknown
  /** The `meta` of the error page's module. */
  errorPageMeta?: StandaloneMeta
  error?: ErrorPageProps
  /** The page on screen shows a route boundary, so its data is not kept for the next navigation. */
  boundary?: boolean
  fetch?: Fetcher
  /** `#hamur/client-paths`: URLs the server answers, which stay normal browser loads. */
  paths?: ClientPaths
  /** `app.trailingSlash`: with `"redirect"` a navigation to `/about/` goes to `/about` when that form matches a page. */
  trailingSlash?: TrailingSlash
  /** The history the navigator reads and writes; without it the browser's, with the document's events. */
  history?: SessionHistory
  /** Config `appId`, default the build's; names the history key fields, and any other than `"hamur"` keeps the navigator to `root`. */
  appId?: string
  /** The URL the app starts at, `startLocation` of the location; an `appId` app outside its base starts at the path the server rendered. */
  start?: URL
  /** The history moved after the app read `start`: the navigator handles the entry on screen as that `popstate`. */
  popped?: boolean
  /** `scrollBehavior` of `app/router.options.ts`. */
  scrollBehavior?: RouterOptions["scrollBehavior"]
  /** The CSS URL of `root`, `layout/<name>` or `route/<name>`, once the chunk graph that names it loaded; without it a navigation leaves stylesheets alone. */
  cssURL?: (key: string) => Promise<string | undefined>
  /** The `integrity` and `crossorigin` of a stylesheet link to one of those URLs. */
  subresource?: (url: string) => AssetAttributes
  /** The prefix of the build's files, `<app.cdnURL or baseURL><app.buildAssetsDir>`, where payload parts are read; `<baseURL>_hamur/` without it. */
  publicPath?: string
  /** The document's part reader, which already holds the parts the document linked; one of its own on `publicPath` without it. */
  readPart?: PartReader
  /** Config `app.data`: the client loader-data cache. */
  data?: DataCacheOptions
  /** `app.offlineRetry`: a data request that failed with a network error waits for `online` and is sent again. */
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
  /** Called when a page is on screen: `page` is its path and query, `undefined` for an error page or a route boundary. The page scripts start in it. */
  pageShown?: (page?: string) => void
  /** Called with `true` as another page, or a pending component in its place, is painted, before its `pageShown`, and with `false` when the page on screen is painted again. `page`: the path and query of that other page. */
  pageLeaving?: (leaving: boolean, page?: string) => void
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

/** One navigation's `pending` timer; `turned` settles when `pending` is true. */
export interface PendingGate {
  turned: Promise<void>
  /** The target's `meta.pendingMs`, known once its chunks loaded; a time already passed turns `pending` true at once. */
  setMs(value: unknown): void
  /** A blocker's dialog is open: the time it takes does not count, and `resume` starts the threshold again from then. */
  pause(): void
  resume(): void
}

/** What a navigation starts for its pending component: the place of the first page not on screen, the component's chunk, and `pending` turning true. */
export interface PendingStart {
  screen: PaintedPage
  at: number
  component: Promise<unknown>
  elapsed: Promise<void>
}

/** The page tree `update` got last: its route names, params and meta; the pending place is cut against it. */
export interface PaintedPage {
  names: string[]
  params: ResolvedRoute["params"]
  meta: ResolvedRoute["meta"]
}

/** One navigation from its `go` to its end; `to` is set once its route is resolved. */
export interface Attempt {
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
  /** What `navigate()` resolves to: the failure this navigation, or the one it redirected to, ended with. */
  failure?: NavigationFailure
  /** `block: false`: no blocker is asked. */
  unblocked?: true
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
export interface HookChain {
  records: LazyRoute[]
  modules: PageModule[]
  route: ResolvedRoute
  search: string
  /** The first page's modules while they load; the first diff waits for them. */
  loading?: Promise<unknown>
}

/** Undoes a pop before a blocker's confirm UI, and repeats it once the blockers let it go. */
export interface PopControl {
  undo(): void
  /** Waits for the undo's popstate, then goes back to the popped entry and waits for that popstate. */
  replay(stale: () => boolean): Promise<void>
}

export type Outcome = { commit: true } | { failure: NavigationFailure } | { error: unknown } | { quiet: true }

/** An intercepting chain and the slot of the page on screen it shows in. */
export interface Intercepted {
  owner: string
  slot: string
  match: TableMatch
}

export interface GoOptions extends NavigateOptions {
  /** Keeps no route's data: a redirect from `refresh()`. */
  fresh?: boolean
  /** `goto` unless set; a pop is always `popstate`. */
  type?: NavigationType
  parent?: Attempt
  /** The redirect of a handler's answer: it loads everything as `refreshAll` does and opens a page, so it moves the focus and is announced. */
  redirected?: true
  /** The `onBeforeNavigate` of the `Link` this click came from. */
  linkBefore?: LinkBeforeNavigate
  /** A click on a link to a hash of the page on screen: only the hash changes, also when it is the one in the address bar. */
  hashOnly?: boolean
  /** A pop to an intercepted entry renders its background first, then shows this href's intercepting route over it. */
  intercept?: string
  /** A pop the browser already animated (`PopStateEvent.hasUAVisualTransition`): no view, page or layout transition runs over it. */
  uaTransition?: boolean
  /** A rewrite renders this navigation under `mask` with no `hamurMask`; the app paths it was asked for so far, the first being the URL. */
  rewrite?: string[]
}
