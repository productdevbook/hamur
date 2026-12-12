import {
  addRouteMiddleware,
  clearAsyncData,
  $fetch,
  clearError,
  createForm,
  disableScrollHandling,
  forbidden,
  navigateTo,
  notFound,
  permanentRedirect,
  redirect,
  refreshCookie,
  setPageLayout,
  showError,
  unauthorized,
  useCookie as useCookieRef,
  withoutBase,
} from "hamur/app"
import { markdownPageOf, reportWebVitals, syncedState } from "hamur/app"
import type { AppHooks, WebVitalMetric } from "hamur/app"
import { DiagnosticError, deferPartId, whenAppReady } from "hamur/adapter"
import type { SyncedStateOptions } from "hamur/app"
import {
  asyncDataArguments,
  asyncDataKey,
  stateArguments,
  fetchKey,
  timeAttributes,
  timeView,
  createLoadingIndicator,
  createRouteAnnouncer,
  createAnnouncer,
  announcerActions,
  announcerRole,
  ROUTE_ANNOUNCER_ID,
  ANNOUNCER_POLITE_ID,
  ANNOUNCER_ASSERTIVE_ID,
  isHandlerReference,
  isPending,
  resolveCallOptions,
  settledOf,
} from "hamur/adapter"
import {
  callOnce as callOnceOf,
  clearState as clearStateOf,
  setResponseStatus as setResponseStatusOf,
  useResponseHeader as responseHeaderOf,
  useRequestEvent as requestEventOf,
  useRequestFetch as requestFetchOf,
  useRequestHeader as requestHeaderOf,
  useRequestHeaders as requestHeadersOf,
  useRequestURL as requestURLOf,
  usePreviewMode as previewModeOf,
} from "hamur/app"
import type { PreviewMode } from "hamur/app"
import type { $Fetch, FetchCheckedInput, FetchInputField } from "hamur/app"
import type { StateKey } from "hamur/app"
import type { HamurEvent } from "hamur/server"
import {
  assertFormMethod,
  createActionRunner,
  functionFormAction,
  publicError,
  restoredResult,
  runtimeConfigOf,
  siteConfigOf,
  sanitizeHead,
  seoMetaToHead,
  LINK_DEFAULTS,
  createLinkSlot,
  linkAttributes,
  linkDefaultsOf,
  linkExtraAttributes,
  linkPending,
  linkPrefetchProps,
  linkState,
  warnRemovedLinkProps,
  relativeTarget,
  resolveLinkTarget,
  resolveRelative,
  prefetchAttribute,
  viewTransitionAttribute,
  checkTransitionName,
  navigationHook,
  navigationBlocker,
  routeGuard,
  createBlocker,
  registerSnapshot,
} from "hamur/adapter"
import type { LinkDefaults, LinkSlot, Navigation, ResolvedLinkDefaults, UseLinkOptions } from "hamur/adapter"
import { diagnosticURL, noteOutlet, prehydrate } from "hamur/adapter"
import type { DiagnosticCode } from "hamur/adapter"
import type {
  Settled,
  AnnouncerActions,
  AnnouncerPoliteness,
  AnnouncerState,
  RouteAnnouncerActions,
  RouteAnnouncerProps,
  RouteAnnouncerState,
  LoadingIndicatorActions,
  LoadingIndicatorProps as LoadingIndicatorCoreProps,
  LoadingIndicatorOptions,
  LoadingIndicatorState,
  TimeInput,
} from "hamur/adapter"
import type {
  ActionOptions,
  ActionRunner,
  ActionValue,
  FailureOf,
  PrefetchOn,
  Handler,
  AfterNavigateHook,
  BeforeNavigateHook,
  NavigateHook,
  NavigationBlocker,
  NavigationGuard,
  Blocker,
  ShouldBlock,
  UseBlockerOptions,
  SnapshotOptions,
} from "hamur/adapter"
import type { HandlerForm, HamurLinkProps } from "hamur/app"
import type {
  AppContext,
  PickFrom,
  RouteLocation,
  AsyncData,
  ClientRuntimeConfig,
  SiteConfig,
  ErrorPageProps,
  FetchData,
  AsyncDataEntry,
  AsyncDataOptions,
  AsyncDataStatus,
  HeadInput,
  HeadSafeInput,
  SeoMetaInput,
  UseCookieOptions,
  HamurError,
} from "hamur/app"
import { markWaiting } from "hamur/adapter"
import type {
  RouteLoaderData,
  UseDataArgs,
  AsyncDataHandler,
  ErrorBoundaryFallbackProps,
  FetchRequest,
  GetCachedData,
  CheckedTarget,
  HandlerReference,
  NavigationState,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
import { devHydration } from "./runtime/hydration.ts"
import {
  callHandler,
  defaultGetCachedData,
  keepCached,
  refreshCached,
  requestOf,
  signalOf,
  valueOf,
} from "./async-data.ts"
import {
  RERUN_STATE_KEY,
  CLIENT_MARKERS,
  LINK_STATE_ATTRIBUTE,
  currentRoute,
  currentState,
  followNavigation,
  keepAnnouncerClaim,
  markAnnouncerRendered,
  markIndicatorRendered,
  linkStateKey,
  detachedHref,
  isRepaintingWithData,
  paintCount,
  renderIn,
  repaintPage,
  repaintWithData,
  routerOf,
  settle,
} from "./context.ts"
import type { HeadPending, HtmlChildren, HtmlProps, LinkEntry } from "./context.ts"

export {
  addRouteMiddleware,
  clearError,
  disableScrollHandling,
  forbidden,
  navigateTo,
  notFound,
  permanentRedirect,
  refreshCookie,
  setPageLayout,
  showError,
  unauthorized,
}
export { defineLazyHydrationComponent } from "./lazy-hydration.ts"
export { defineIsland, island, serverIsland } from "./island.ts"
export type { HtmlIsland, IslandOptions, ServerIslandOptions } from "./island.ts"
export { MarkdownRenderer } from "./markdown.ts"
export type { MarkdownRendererProps } from "./markdown.ts"
import { layoutOf, layoutSegments, matchesOf, routeDataOf } from "hamur/adapter"
import type { RenderEntry } from "hamur/adapter"
import { isOnline, pollInterval, searchTarget, startPoll } from "hamur/adapter"
import type { SetSearch } from "hamur/adapter"
import { createAppUpdate } from "hamur/adapter"
import type { AppUpdateActions, AppUpdateState } from "hamur/adapter"
import type { MatchedRoute, RouteDataName, RouteDataOf, RouteError, RouteFor, RouteName } from "hamur/adapter"
export type { MatchedRoute, RouteDataName, RouteDataOf } from "hamur/adapter"
export type { NavigateToOptions, PickFrom } from "hamur/app"
export type { HtmlChildren, HtmlProps }
export type { Blocker, BlockerArgs, SnapshotOptions, UseBlockerOptions } from "hamur/adapter"
export type {
  AfterNavigateHook,
  AsyncDataHandler,
  BeforeNavigateHook,
  ErrorBoundaryFallbackProps,
  FetchRequest,
  GetCachedData,
  GetCachedDataCause,
  NavigateHook,
  NavigateOptions,
  Navigation,
  NavigationState,
  NavigationType,
  RouteValue,
  RouterApi,
} from "hamur/adapter"

export type { LinkDefaults, LinkSlot, UseLinkOptions } from "hamur/adapter"

interface LinkBaseProps extends Record<string, unknown>, HamurLinkProps {
  replace?: boolean
  prefetch?: boolean
  prefetchOn?: PrefetchOn
  /** Removed: write `to`. */
  href?: never
  /** Removed: write `prefetch={false}`. */
  noPrefetch?: never
  /** The query as a function of the validated search of the page on screen. */
  query?: (prev: RouteValue["search"]) => RouteValue["search"]
  /** A serializable object kept in the history entry the click pushes, read as `useRoute().state`. */
  state?: Record<string, unknown>
  /** `"route"` resolves a relative `to` against the path of the route, its pattern filled with its params, not the URL. */
  relative?: "route"
  /** The app path the address bar shows while `to` renders. */
  mask?: string
  /** `false` renders `to` again after a reload of the masked entry. */
  unmaskOnReload?: boolean
  /** `true` or `{ types }` runs this navigation in a view transition, `false` turns it off. */
  viewTransition?: boolean | { types: readonly string[] }
  activeClass?: string
  exactActiveClass?: string
  /** The class the navigator adds to this anchor while a navigation to it is in flight; `""` adds none. */
  pendingClass?: string
  ariaCurrentValue?: "page" | "step" | "location" | "date" | "time" | "true"
  /** A plain link the navigator never intercepts, with no prefetch and `rel="external"`. */
  external?: boolean
  /** No `rel` is added for a `target="_blank"` or an other-origin `to`. */
  noRel?: boolean
  /** The class the navigator adds to this anchor once its prefetch finished. */
  prefetchedClass?: string
  /** `false` keeps the scroll position for the navigation the click starts. */
  scroll?: boolean
  /** ms a hover or focus waits before it prefetches; one that ends sooner prefetches nothing. */
  prefetchDelay?: number
  /** Runs for a navigation this anchor started, after the `onBeforeNavigate` hooks; `nav.cancel()` stops it. Kept like `state`, through `data-hamur-link`. */
  onBeforeNavigate?: (nav: Navigation) => void
  /** A function renders the link itself: it is given the `LinkSlot` and `Link` returns what it returns. */
  children?: string | ((link: LinkSlot) => string)
}

/** `T` is the string `to`, which is checked against the route table. */
export type LinkProps<T extends string = string> = LinkBaseProps & { to: CheckedTarget<T> | RouteLocation }

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }

function escapeAttribute(value: unknown): string {
  return String(value).replace(/[&<>"]/g, (char) => ESCAPES[char]!)
}

function attributeString(attributes: Array<[string, unknown]>): string {
  let out = ""
  for (const [name, value] of attributes) {
    if (value === undefined || value === null || value === false) continue
    out += value === true ? ` ${name}` : ` ${name}="${escapeAttribute(value)}"`
  }
  return out
}

function keepLinkState(states: Map<string, LinkEntry>, href: string, entry: LinkEntry): number {
  let occurrence = 0
  while (states.has(linkStateKey(href, occurrence))) occurrence++
  states.set(linkStateKey(href, occurrence), entry)
  return occurrence
}

function resolveLink<A extends object>(props: LinkProps, attrs: A) {
  warnRemovedLinkProps(props)
  const { to: target, query, relative, mask, external } = props
  const current = currentState()
  const searched = current
    ? searchTarget(relativeTarget(target, current.route, relative), current.route, query)
    : target
  const { to, props: rest } = resolveLinkTarget(current?.app, searched, attrs, current?.href, external)
  const href = current ? current.href(to) : detachedHref(to)
  const state = current
    ? linkState(typeof to === "string" ? to : withoutBase(href, current.baseURL), current.route)
    : undefined
  return {
    current,
    to,
    href,
    state,
    rest,
    maskHref: mask === undefined ? undefined : current ? current.href(mask) : detachedHref(mask),
  }
}

function slotOf(
  props: LinkProps,
  d: ResolvedLinkDefaults,
  { current, to, href, state, maskHref }: ReturnType<typeof resolveLink>,
): LinkSlot {
  const {
    state: entryState,
    query,
    mask,
    unmaskOnReload,
    viewTransition,
    replace,
    prefetch,
    prefetchOn,
    pendingClass = d.pendingClass,
    ariaCurrentValue = "page",
    external,
    noRel,
    prefetchedClass = d.prefetchedClass,
    scroll,
    prefetchDelay = d.prefetchDelay,
    rel,
    target,
  } = props
  return createLinkSlot({
    href,
    to,
    attrs: linkAttributes({
      href,
      external,
      ...linkPrefetchProps({ prefetch, prefetchOn }, d),
      replace,
      viewTransition,
      pendingClass,
      trim: !!query,
      mask: maskHref,
      unmaskOnReload,
      ariaCurrent: state?.exact ? ariaCurrentValue : undefined,
      rel,
      target,
      noRel,
      prefetchedClass,
      scroll,
      prefetchDelay,
      externalRelAttribute: d.externalRelAttribute,
    }),
    active: !!state?.active,
    exact: !!state?.exact,
    pending:
      !!current?.navigator?.get &&
      linkPending(href, current.navigator.peek?.() ?? current.navigator.get(), current.baseURL),
    external,
    options: {
      replace,
      state: entryState,
      mask,
      unmaskOnReload,
      viewTransition,
      scroll: scroll === false ? false : undefined,
    },
    router: current ? routerOf(current.navigator, current.baseURL, current) : null,
  })
}

const NO_DEFAULTS: LinkDefaults = {}

function linkOf(
  props: LinkProps & { children?: string | ((link: LinkSlot) => string) },
  defaults: LinkDefaults,
): string {
  const {
    to: _to,
    href: _href,
    noPrefetch: _noPrefetch,
    query,
    state: entryState,
    relative: _relative,
    mask,
    unmaskOnReload,
    viewTransition,
    replace,
    prefetch,
    prefetchOn,
    activeClass,
    exactActiveClass,
    pendingClass,
    ariaCurrentValue = "page",
    external,
    noRel,
    prefetchedClass,
    scroll,
    prefetchDelay,
    onBeforeNavigate,
    children,
    ...attrs
  } = props
  const resolved = resolveLink(props, attrs)
  const { current, href, state, maskHref, rest } = resolved
  const d = linkDefaultsOf(current?.app, defaults)
  if (typeof children === "function") return children(slotOf(props, d, resolved))
  const mode = external ? "false" : prefetchAttribute(linkPrefetchProps({ prefetch, prefetchOn }, d))
  const pending = pendingClass ?? d.pendingClass
  const { class: own, ...others } = rest
  const classes = [
    own,
    state?.active && (activeClass ?? d.activeClass),
    state?.exact && (exactActiveClass ?? d.exactActiveClass),
  ]
    .filter(Boolean)
    .join(" ")
  const entry: LinkEntry = { state: entryState, onBeforeNavigate }
  const extras = linkExtraAttributes({
    href,
    external,
    noRel,
    rel: rest.rel,
    target: rest.target,
    prefetchedClass: prefetchedClass ?? d.prefetchedClass,
    scroll,
    prefetchDelay: prefetchDelay ?? d.prefetchDelay,
    externalRelAttribute: d.externalRelAttribute,
  })
  const attributes: Array<[string, unknown]> = [
    ["class", classes || undefined],
    ...Object.entries(others).filter(([name]) => !(name === "rel" && extras.rel !== undefined)),
    ...(state?.exact && others["aria-current"] === undefined
      ? [["aria-current", ariaCurrentValue] as [string, unknown]]
      : []),
    ["href", href],
    ["data-hamur-prefetch", mode],
    ["data-hamur-view-transition", viewTransitionAttribute(viewTransition)],
    ["data-hamur-mask", maskHref],
    ["data-hamur-unmask", mask !== undefined && unmaskOnReload === false ? "false" : undefined],
    [
      LINK_STATE_ATTRIBUTE,
      (entryState !== undefined || onBeforeNavigate !== undefined) && current
        ? keepLinkState((current.linkStates ??= new Map()), href, entry)
        : undefined,
    ],
    ["data-hamur-pending-class", pending === LINK_DEFAULTS.pendingClass ? undefined : pending],
    ...Object.entries(extras),
  ]
  return `<a${attributeString(attributes)}${replace ? " data-hamur-replace" : ""}${query ? " data-hamur-trim" : ""}>${children ?? ""}</a>`
}

export function Link<T extends string = string>(props: LinkProps<T>): string {
  return linkOf(props as LinkProps, NO_DEFAULTS)
}

/** A `Link` with `defaults` over `app.link`; a prop of the element wins. */
export function defineLink(defaults: LinkDefaults): typeof Link {
  return ((props: LinkProps) => linkOf(props, defaults)) as typeof Link
}

/** The `LinkSlot` of a link to `to`, a plain object read while the page is painted; `app.link` sets its defaults. */
export function useLink<T extends string = string>(
  to: CheckedTarget<T> | RouteLocation,
  options?: UseLinkOptions,
): LinkSlot {
  const props = { to, ...options } as LinkProps
  return slotOf(props, linkDefaultsOf(currentState()?.app), resolveLink(props, props))
}

export interface NavigateProps<T extends string = string> {
  to: CheckedTarget<T, false> | RouteLocation
  replace?: boolean
}

const navigatedTrees = new WeakSet<object>()

/** Navigates to `to` once after the page is painted; during SSR it throws the redirect `navigateTo` throws there. */
export function Navigate<T extends string = string>({ to, replace }: NavigateProps<T>): string {
  const target = to as string | RouteLocation
  if (isServer) throw redirect<string>(target)
  const tree = currentState()?.tree
  if (tree && navigatedTrees.has(tree)) return ""
  if (tree) navigatedTrees.add(tree)
  queueMicrotask(() => void navigateTo<string>(target, { replace }))
  return ""
}

interface FormBaseProps extends Record<string, unknown> {
  encType?: "application/x-www-form-urlencoded" | "multipart/form-data"
  replace?: boolean
  reset?: boolean
  reloadDocument?: boolean
  refresh?: boolean
  /** With a server function: the store of `useAction(fn, { instance })` this form belongs to. */
  instance?: string | number
  restore?: boolean
}

export type FormProps<N extends string = string> = FormBaseProps &
  /** A server function posts to this page with `?_fn=<id>`; the post is a document post, as a hydrated html page runs no component code. */
  (
    | { action: ((...args: never[]) => unknown) & { readonly url: string }; method?: "post" }
    | { action?: string | (RouteLocation & { name: N }); method?: "get" }
  )

export function Form<N extends string = string>(
  { action, method, encType, replace, reset, reloadDocument, refresh, instance, restore, ...rest }: FormProps<N>,
  body = "",
): string {
  assertFormMethod(action, method)
  const current = currentState()
  const page = current ? current.route.fullPath.replace(/#.*$/, "") : undefined
  const target =
    typeof action === "function"
      ? functionFormAction(action as never, current ? current.href(page!) : "/", instance)
      : action !== undefined
        ? current
          ? current.href(action as string | RouteLocation)
          : detachedHref(action as string | RouteLocation)
        : current
          ? current.href(page!)
          : undefined
  const attributes: Array<[string, unknown]> = [
    ...Object.entries(rest),
    ["method", typeof action === "function" ? "post" : "get"],
    ["action", target],
    ["enctype", encType],
    ["data-hamur-form", ""],
    ["data-hamur-replace", replace ? "" : undefined],
    ["data-hamur-reset", reset ? "" : undefined],
    ["data-hamur-reload", reloadDocument || typeof action === "function" ? "" : undefined],
    ["data-hamur-refresh", refresh === false ? "false" : undefined],
    ["data-hamur-restore", restore === false ? "false" : undefined],
  ]
  return `<form${attributeString(attributes)}>${body}</form>`
}

export type TimeProps = TimeInput & Record<string, unknown>

export function Time(props: TimeProps): string {
  const current = currentState()
  if (!current) throw new DiagnosticError("HAMUR_E4501", "Time() must be called inside a Hamur app")
  const view = timeView(current.app, current.route.path, props)
  const attributes: Array<[string, unknown]> = [
    ...Object.entries(timeAttributes(props)),
    ["datetime", view.iso],
    ["data-locale", view.locale],
    ["data-time-zone", view.timeZone],
  ]
  return `<time${attributeString(attributes)}>${escapeAttribute(view.text)}</time>`
}

/** `estimatedProgress` is a function and cannot cross the server's string; pass it to `useLoadingIndicator(options)`. */
export type LoadingIndicatorProps = Omit<LoadingIndicatorCoreProps, "estimatedProgress">

export function LoadingIndicator(props: LoadingIndicatorProps = {}): string {
  markIndicatorRendered()
  const attributes: Array<[string, unknown]> = [
    ["data-hamur-loading-indicator", true],
    ["aria-hidden", "true"],
    ["data-hamur-color", props.color],
    ["data-hamur-error-color", props.errorColor],
    ["data-hamur-height", props.height],
    ["data-hamur-duration", props.duration],
    ["data-hamur-throttle", props.throttle],
  ]
  return `<div${attributeString(attributes)}></div>`
}

export function useLoadingIndicator(
  options?: LoadingIndicatorOptions,
): LoadingIndicatorState & LoadingIndicatorActions {
  const current = currentState()
  if (!current) throw new DiagnosticError("HAMUR_E4501", "useLoadingIndicator() must be called inside a Hamur app")
  const store = createLoadingIndicator(current.app, options)
  followNavigation(current.app, current.navigator)
  return {
    get progress() {
      return store.get().progress
    },
    get isLoading() {
      return store.get().isLoading
    },
    get error() {
      return store.get().error
    },
    start: store.start,
    finish: store.finish,
    set: store.set,
    clear: store.clear,
  }
}

export function useAppUpdate(): AppUpdateState & AppUpdateActions & { subscribe(listener: () => void): () => void } {
  rerunOnHydrate()
  const store = createAppUpdate(useApp())
  return {
    get available() {
      return store.get().available
    },
    get buildId() {
      return store.get().buildId
    },
    get time() {
      return store.get().time
    },
    subscribe: store.subscribe,
    check: store.check,
  }
}

export type { RouteAnnouncerProps }

export function RouteAnnouncer(props: RouteAnnouncerProps = {}): string {
  const current = currentState()
  if (!current) throw new DiagnosticError("HAMUR_E4501", "RouteAnnouncer() must be called inside a Hamur app")
  markAnnouncerRendered()
  const store = createRouteAnnouncer(current.app)
  const key = {}
  const claimed = store.claim(key)
  keepAnnouncerClaim(() => store.release(key))
  if (!claimed)
    return `<div${attributeString([
      ["aria-live", "off"],
      ["aria-atomic", "true"],
    ])}></div>`
  const live = props.politeness ?? store.get().politeness
  const attributes: Array<[string, unknown]> = [
    ["id", ROUTE_ANNOUNCER_ID],
    ["data-hamur-announcer", "route"],
    ["aria-live", live],
    ["aria-atomic", "true"],
    ["role", announcerRole(live)],
    ["data-hamur-politeness", props.politeness],
    ["class", props.class],
    ["style", props.style],
  ]
  return `<div${attributeString(attributes)}></div>`
}

export function useRouteAnnouncer(): RouteAnnouncerState & RouteAnnouncerActions {
  const current = currentState()
  if (!current) throw new DiagnosticError("HAMUR_E4501", "useRouteAnnouncer() must be called inside a Hamur app")
  const store = createRouteAnnouncer(current.app)
  return {
    get message() {
      return store.get().message
    },
    get politeness() {
      return store.get().politeness
    },
    set: store.set,
    polite: store.polite,
    assertive: store.assertive,
  }
}

export function Announcer(): string {
  if (!currentState()) throw new DiagnosticError("HAMUR_E4501", "Announcer() must be called inside a Hamur app")
  markAnnouncerRendered()
  return [
    `<div${attributeString([
      ["id", ANNOUNCER_POLITE_ID],
      ["data-hamur-announcer", "polite"],
      ["aria-live", "polite"],
      ["aria-atomic", "true"],
      ["role", "status"],
    ])}></div>`,
    `<div${attributeString([
      ["id", ANNOUNCER_ASSERTIVE_ID],
      ["data-hamur-announcer", "assertive"],
      ["aria-live", "assertive"],
      ["aria-atomic", "true"],
      ["role", "alert"],
    ])}></div>`,
  ].join("")
}

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): Pick<
  AnnouncerState,
  "message" | "politeness"
> &
  AnnouncerActions {
  const current = currentState()
  if (!current) throw new DiagnosticError("HAMUR_E4501", "useAnnouncer() must be called inside a Hamur app")
  const store = createAnnouncer(current.app)
  return {
    get message() {
      return store.get().message
    },
    get politeness() {
      return store.get().politeness
    },
    ...announcerActions(store, politeness),
  }
}

export function useRoute<N extends RouteName>(name: N): RouteFor<N>
export function useRoute<N extends RouteName = never>(): RouteFor<N>
export function useRoute(): RouteValue
export function useRoute(name?: string): RouteValue {
  const route = currentRoute()
  if (!route) throw new DiagnosticError("HAMUR_E4501", "useRoute() must be called inside a Hamur app")
  return route
}

export function useResolvedPath(to: string, { relative }: { relative?: "route" } = {}): string {
  return resolveRelative(to, useRoute(), relative)
}

export function useRouter(): RouterApi {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useRouter() must be called inside a Hamur app")
  return routerOf(state.navigator, state.baseURL, state)
}

export function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): RouteLoaderData<T> {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useData() must be called inside a Hamur app")
  const id = state.id
  return (id === undefined ? null : (state.data[id] ?? null)) as RouteLoaderData<T>
}

export function useError(): RouteError | undefined
export function useError(): ErrorPageProps | undefined {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useError() must be called inside a Hamur app")
  if (state.boundaryError) return state.boundaryError
  const stored = state.app.error?.get()
  if (stored) return stored
  return state.tree.error ? state.route.error : undefined
}

export function useRouteData<N extends RouteDataName>(name: N): RouteDataOf<N> {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useRouteData() must be called inside a Hamur app")
  return routeDataOf(state.route, state.data, name) as RouteDataOf<N>
}

export function useMatches(): MatchedRoute[] {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useMatches() must be called inside a Hamur app")
  return matchesOf(state.route, state.data)
}

const isDev = (import.meta as { dev?: boolean }).dev === true
const warnedSlots = new Set<string>()

export function Outlet({ context, name }: { context?: unknown; name?: string } = {}): string {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "Outlet() must be called inside a Hamur app")
  const render = (): string => {
    if (name === undefined) {
      if (isDev) noteOutlet(state.id)
      return state.outlet?.() ?? ""
    }
    const slot = state.slots?.[name]
    if (!slot && isDev && !warnedSlots.has(`${state.id}:${name}`)) {
      warnedSlots.add(`${state.id}:${name}`)
      console.warn(`Outlet name "${name}" has no slot in ${state.id}`)
    }
    return slot?.() ?? ""
  }
  if (context === undefined) return render()
  const above = state.outletValue
  state.outletValue = context
  try {
    return render()
  } finally {
    state.outletValue = above
  }
}

export function useOutletContext<T = unknown>(): T {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useOutletContext() must be called inside a Hamur app")
  return state.outletValue as T
}

export function useLayoutSegments(): string[] {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useLayoutSegments() must be called inside a Hamur app")
  return layoutSegments(state.route, state.id)
}

export function useLayoutSegment(): string | null {
  return useLayoutSegments()[0] ?? null
}

export function useLayout(): { name: string | false; props: Record<string, unknown> } {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useLayout() must be called inside a Hamur app")
  return layoutOf(state.tree)
}

export function useMarkdownPage(): RenderEntry["markdownPage"] {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useMarkdownPage() must be called inside a Hamur app")
  return markdownPageOf(state.tree)
}

export interface ErrorBoundaryProps {
  children: () => string | HtmlChildren
  fallback: (props: ErrorBoundaryFallbackProps) => string
}

export function ErrorBoundary({ children, fallback }: ErrorBoundaryProps): string {
  const parts = currentState()?.deferred
  const kept = parts?.length ?? 0
  try {
    return settle(children())
  } catch (error) {
    if (parts) parts.length = kept
    const app = currentState()?.app
    return fallback({ error: app ? publicError(app, error) : error, reset: repaintPage })
  }
}

export interface AwaitOptions<T> {
  fallback?: string
  then: (value: Awaited<T>) => string
  error?: (error: Error) => string
}

const learned = new WeakMap<object, Settled>()
const watching = new WeakSet<object>()

/** The browser's own promise carries no status: the outcome is kept on the side and the page paints again once it is known. */
function learnOutcome(promise: PromiseLike<unknown>): void {
  if (watching.has(promise)) return
  watching.add(promise)
  const settle = (outcome: Settled) => {
    learned.set(promise, outcome)
    queueMicrotask(() => repaintWithData(paintCount()))
  }
  promise.then(
    (value) => settle({ status: "fulfilled", value }),
    (reason) => settle({ status: "rejected", reason }),
  )
}

export function Await<T>(promise: T, { fallback = "", then, error }: AwaitOptions<T>): string {
  const shown = (outcome: Settled): string => {
    if (outcome.status === "fulfilled") return then(outcome.value as Awaited<T>)
    if (error) return error(outcome.reason as Error)
    throw outcome.reason
  }
  const outcome: Settled | undefined =
    typeof (promise as { then?: unknown } | null)?.then === "function"
      ? (settledOf(promise as PromiseLike<unknown>) ?? learned.get(promise as object))
      : { status: "fulfilled", value: promise }
  if (outcome) return shown(outcome)
  if (!isServer) learnOutcome(promise as PromiseLike<unknown>)
  const state = currentState()
  if (!state?.deferred) return fallback
  const id = state.deferred.length
  const value = Promise.resolve(promise as PromiseLike<unknown>)
  value.catch(() => {})
  const captured = { ...state }
  state.deferred.push({
    id,
    value,
    render: (settled) =>
      renderIn(captured, () =>
        shown(
          "error" in settled
            ? { status: "rejected", reason: settled.error }
            : { status: "fulfilled", value: settled.value },
        ),
      ),
  })
  return `<hamur-defer id="${deferPartId(id)}">${fallback}</hamur-defer>`
}

/** The server writes `fallback` and, after it, the children in a `<template>` that the client entry swaps in once the app mounted; a script-free page keeps the fallback. The browser paints the children at once. */
export function ClientOnly(children: () => string, { fallback = "" }: { fallback?: string } = {}): string {
  if (!isServer) return children()
  if (currentState()?.route.meta.scripts === false) return fallback
  return `<!--${CLIENT_MARKERS[0]}-->${fallback}<!--${CLIENT_MARKERS[1]}--><template data-hamur-client>${children()}</template>`
}

/** The children under `import.meta.dev` or in the `hamur dev` client, `fallback` otherwise; the production build rewrites the call to `DevOnly(undefined, …)` so the children's code is gone. */
export function DevOnly(children: (() => string) | undefined, { fallback = "" }: { fallback?: string } = {}): string {
  return (isDev || devHydration.devClient === true) && children ? children() : fallback
}

export function DefaultErrorPage({ error }: { error: ErrorPageProps }): string {
  const code =
    isDev && error.code
      ? `<p><a href="${escapeAttribute(diagnosticURL(error.code as DiagnosticCode))}" target="_blank" rel="noopener">${escapeAttribute(error.code)}</a></p>`
      : ""
  const stack = error.stack ? `<pre>${escapeAttribute(error.stack)}</pre>` : ""
  return `<main style="font-family:system-ui,sans-serif;text-align:center;padding:4rem 1rem"><h1 style="font-size:4rem;margin:0">${error.status}</h1><p>${escapeAttribute(error.message)}</p>${code}${stack}${Link({ to: "/", children: "Back home" })}</main>`
}

export function useApp(): AppContext {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useApp() must be called inside a Hamur app")
  return state.app
}

export function useId(): string {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useId() must be called inside a Hamur app")
  return `s-${state.ids.next++}`
}

export function useHydrated(): () => boolean {
  const app = useApp()
  return () => !isServer && !app.asyncData.hydrating
}

export function useRequestEvent(): HamurEvent | undefined {
  return requestEventOf(useApp())
}

/** Preview mode: enabled by the payload's `draft` or by `?preview=true` on the first URL; `state` is the app's own store for preview values. */
export function usePreviewMode(): PreviewMode {
  return previewModeOf(useApp())
}

export function useRequestHeaders(names?: readonly string[]): Record<string, string> {
  return requestHeadersOf(useApp(), names)
}

export function useRequestHeader(name: string): string | undefined {
  return requestHeaderOf(useApp(), name)
}

export function useRequestURL(): URL {
  return requestURLOf(useApp())
}

export function useRequestFetch(): $Fetch {
  return requestFetchOf(useApp())
}

export function setResponseStatus(status: number, statusText?: string): void {
  setResponseStatusOf(useApp(), status, statusText)
}

export function useResponseHeader(name: string): { value: string | undefined } {
  const header = responseHeaderOf(useApp(), name)
  return {
    get value() {
      return header.get()
    },
    set value(next: string | undefined) {
      header.set(next)
    },
  }
}

export function useAsyncDataEntry<T = unknown>(key: string): { data: T | undefined }
export function useAsyncDataEntry<I, O>(fn: Handler<I, O>, input?: I): { data: O | undefined }
export function useAsyncDataEntry<T = unknown>(
  target: string | HandlerReference,
  input?: unknown,
): { data: T | undefined } {
  const key = typeof target === "string" ? target : asyncDataKey(target, input)
  const store = useApp().asyncData
  return {
    get data() {
      return store.get<T>(key)?.data
    },
    set data(next: T | undefined) {
      store.setData(key, next)
    },
  }
}

export function clearState(keys?: Parameters<typeof clearStateOf>[1], options?: { reset?: boolean }): void {
  clearStateOf(useApp(), keys, options)
}

export function callOnce(
  key: string,
  fn: () => unknown | Promise<unknown>,
  options?: { mode?: "render" | "navigation" },
): Promise<void> {
  return callOnceOf(useApp(), key, fn, options)
}

export function useRuntimeConfig(): ClientRuntimeConfig {
  return runtimeConfigOf(useApp())
}

export function useSiteConfig(): SiteConfig {
  return siteConfigOf(useApp())
}

export function onPrehydrate(fn: (el: Element) => void): string {
  const id = prehydrate(useApp(), fn)
  return id === undefined ? "" : `data-hamur-p="${id}"`
}

export const onBeforeNavigate = (fn: BeforeNavigateHook): (() => void) => navigationHook("before", fn)
export const onNavigate = (fn: NavigateHook): (() => void) => navigationHook("navigate", fn)
export const onAfterNavigate = (fn: AfterNavigateHook): (() => void) => navigationHook("after", fn)
/** Called while a page renders in the browser, the registration lasts until the next paint (the page leaves or repaints). */
function scoped(remove: () => void): () => void {
  currentState()?.scoped?.push(remove)
  return remove
}

export const onBeforeRouteLeave = (fn: NavigationGuard): (() => void) =>
  scoped(routeGuard("leave", currentState()?.id, fn))
export const onBeforeRouteUpdate = (fn: NavigationGuard): (() => void) =>
  scoped(routeGuard("update", currentState()?.id, fn))
export const usePreventNavigate = (fn: NavigationBlocker): (() => void) => scoped(navigationBlocker(fn))
export const useSnapshot = <T>(key: string, options: SnapshotOptions<T>): (() => void) =>
  scoped(registerSnapshot(key, options))

/** Registered while the page renders in the browser and removed before the next paint, so before the next page's `adapter.update`. */
export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void {
  scoped(useApp().hooks.hook(name, fn))
}

/** Registered while the page renders in the browser and removed before the next paint. */
export function useReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void {
  scoped(reportWebVitals(useApp(), fn))
}

interface ReadyVisit {
  render: unknown
  index: number
  scheduled: number
}

const readyOfApp = new WeakMap<AppContext, ReadyVisit>()

/** The page function runs again on each repaint: the calls of one render are counted, and only those beyond the count already scheduled in this visit run. A navigation starts a new visit. */
export function onAppReady(fn: () => void | Promise<void>): void {
  if (typeof window === "undefined") return
  const app = useApp()
  let visit = readyOfApp.get(app)
  if (!visit) {
    const created: ReadyVisit = (visit = { render: undefined, index: 0, scheduled: 0 })
    readyOfApp.set(app, created)
    navigationHook("navigate", () => {
      created.scheduled = 0
    })
  }
  const render = currentState()?.scoped
  if (visit.render !== render) {
    visit.render = render
    visit.index = 0
  }
  const index = visit.index++
  if (index < visit.scheduled) return
  visit.scheduled = index + 1
  whenAppReady(app, fn)
}

/** Registers at once (during a render, until the next paint); `subscribe` tells a page script when the state changes, `remove()` unregisters. */
export function useBlocker(
  options: ShouldBlock | UseBlockerOptions,
): Blocker & { subscribe(listener: () => void): () => void; remove(): void } {
  const store = createBlocker(options)
  const remove = scoped(store.start())
  return {
    get state() {
      return store.get().state
    },
    get location() {
      return store.get().location
    },
    proceed: () => store.get().proceed(),
    reset: () => store.get().reset(),
    subscribe: store.subscribe,
    remove,
  }
}

export function useNavigation(): NavigationState {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useNavigation() must be called inside a Hamur app")
  if (state.completesNavigation) return { state: "idle", pending: false }
  return state.navigator?.get?.() ?? { state: "idle", pending: false }
}

export function useSearch(): { readonly value: RouteValue["search"]; set: SetSearch }
export function useSearch<S>(select: (search: RouteValue["search"]) => S): { readonly value: S; set: SetSearch }
export function useSearch<S>(select?: (search: RouteValue["search"]) => S): {
  readonly value: S | RouteValue["search"]
  set: SetSearch
} {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useSearch() must be called inside a Hamur app")
  const router = useRouter()
  const value = select ? select(state.route.search) : state.route.search
  const set: SetSearch = (change, { replace = true } = {}) => {
    const update = { query: (prev: RouteValue["search"]) => (typeof change === "function" ? change(prev) : change) }
    return replace ? router.replace(update) : router.navigate(update)
  }
  return { value, set }
}

interface PagePoll {
  stop(): void
  page: string
}

const pollsOfApp = new WeakMap<object, Map<string, PagePoll>>()

export function usePoll(ms: number, options: { keys?: string[] } = {}): () => void {
  pollInterval(ms)
  const router = useRouter()
  if (typeof document === "undefined") return () => {}
  const state = currentState()!
  let polls = pollsOfApp.get(state.app)
  if (!polls) {
    const registry = (polls = new Map<string, PagePoll>())
    pollsOfApp.set(state.app, registry)
    navigationHook("after", ({ to }) => {
      for (const [, poll] of [...registry]) if (poll.page !== to?.name) poll.stop()
    })
  }
  const id = JSON.stringify([ms, options.keys ?? null])
  const running = polls.get(id)
  if (running) return running.stop
  const registry = polls
  const stop = startPoll(ms, () => (options.keys ? router.refresh(options.keys) : router.refresh()))
  const poll: PagePoll = {
    page: state.route.name,
    stop() {
      stop()
      registry.delete(id)
    },
  }
  registry.set(id, poll)
  return poll.stop
}

export function useOnline(): { readonly value: boolean } {
  return {
    get value() {
      return isOnline()
    },
  }
}

/** During a server render, asks `hydrate` to run the page again in the browser, for a composable whose work happens only there. */
export function rerunOnHydrate(): void {
  if (typeof document === "undefined") currentState()?.app.state.set(RERUN_STATE_KEY, true)
}

export function useSyncedState<T>(
  key: string,
  initial: T,
  options: SyncedStateOptions = {},
): { get(): T; set(value: T): void; subscribe(callback: (value: T) => void): () => void } {
  rerunOnHydrate()
  const { get, set, subscribe } = syncedState(key, initial, options)
  return { get, set, subscribe }
}

const handlerForms = new WeakMap<AppContext, WeakMap<object, HandlerForm<any, any>>>()

export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O> {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useForm() must be called inside a Hamur app")
  let byFunction = handlerForms.get(state.app)
  if (!byFunction) handlerForms.set(state.app, (byFunction = new WeakMap()))
  let form = byFunction.get(fn)
  if (!form) {
    byFunction.set(fn, (form = createForm(fn, { app: state.app, submitted: () => currentState() ?? state })))
    form.subscribe(repaintPage)
  }
  return form
}

const actions = new WeakMap<
  AppContext,
  WeakMap<object, Map<string | undefined, { runner: ActionRunner<any, any>; options: ActionOptions<any> }>>
>()

export function useAction<I, O>(
  fn: Handler<I, O>,
  options: ActionOptions<O> & { instance?: string | number } = {},
): {
  run: ActionRunner<I, O>["run"]
  readonly state: ActionValue<O> | undefined
  readonly pending: boolean
  readonly error: HamurError | undefined
  readonly failure: FailureOf<O> | undefined
  reset(): void
  subscribe(listener: () => void): () => void
} {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", "useAction() must be called inside a Hamur app")
  let byFunction = actions.get(state.app)
  if (!byFunction) actions.set(state.app, (byFunction = new WeakMap()))
  let instances = byFunction.get(fn)
  if (!instances) byFunction.set(fn, (instances = new Map()))
  const { instance } = options
  const key = instance === undefined ? undefined : String(instance)
  let entry = instances.get(key)
  if (!entry) {
    const created = { options, runner: undefined as unknown as ActionRunner<I, O> }
    created.runner = createActionRunner(fn, {
      app: state.app,
      instance,
      options: () => created.options,
      refresh: () => routerOf(state.navigator, state.baseURL).refresh(),
      restored: restoredResult<O>(state.handlerState, fn.id, instance),
    })
    instances.set(key, (entry = created))
  }
  entry.options = options
  const { runner } = entry as { runner: ActionRunner<I, O> }
  return {
    run: runner.run,
    reset: runner.reset,
    subscribe: runner.subscribe,
    get state() {
      return runner.get().state
    },
    get pending() {
      return runner.get().pending
    },
    get error() {
      return runner.get().error
    },
    get failure() {
      return runner.get().failure
    },
  }
}

function pushHead(name: string, input: HeadInput, options?: HeadPending["options"]): void {
  const state = currentState()
  if (!state) throw new DiagnosticError("HAMUR_E4501", `${name}() must be called inside a Hamur app`)
  if (!options?.server && typeof document === "undefined") state.app.state?.set(RERUN_STATE_KEY, true)
  if (state.pending) {
    state.pending.push({ input, options })
    return
  }
  const entry = state.head.push(input, options)
  state.entries?.push(entry)
}

export function useHead(input: HeadInput): void {
  pushHead("useHead", input)
}

export function useSeoMeta(input: SeoMetaInput): void {
  useHead(seoMetaToHead(input))
}

type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">

export function useHeadSafe(input: HeadSafeInput): void {
  useHead(sanitizeHead(input))
}

export function useServerHead(input: ServerHeadInput): void {
  if (typeof document === "undefined") pushHead("useServerHead", input, { server: true })
}

export function useServerSeoMeta(input: ServerSeoMetaInput): void {
  if (typeof document === "undefined") useServerHead(seoMetaToHead(input))
}

export function useState<T>(key: StateKey<T>): { value: T }
export function useState<T = unknown>(key: string, init?: T | (() => T)): { value: T }
export function useState<T = unknown>(...args: unknown[]): { value: T } {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const store = currentState()?.app.state
  if (!store) throw new DiagnosticError("HAMUR_E4501", "useState() must be called inside a Hamur app")
  store.use(key, init)
  return {
    get value() {
      return store.get<T>(key) as T
    },
    set value(next: T) {
      store.set(key, next)
    },
  }
}

export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & { default: () => T },
): { value: T }
export function useCookie<T = string>(
  name: string,
  options?: Omit<UseCookieOptions<T>, "app">,
): { value: T | undefined }
export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> = {},
): { value: T | undefined } {
  const cookie = useCookieRef<T>(name, { ...options, app: useApp() })
  return {
    get value() {
      return cookie.get()
    },
    set value(next: T | undefined) {
      cookie.set(next)
    },
  }
}

export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
  AsyncDataOptions<T, R, D>,
  "pick"
> {
  /** Accepted for the same options in every adapter and ignored: nothing watches. */
  watch?: false
  getCachedData?: GetCachedData<NoInfer<T>>
  /** Top-level keys of an object result to keep. */
  pick?: readonly K[]
}

export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
  extends FetchRequest, UseAsyncDataOptions<T, R, K, D> {
  /** The store key, instead of the one derived from the url and the request. */
  key?: string
}

export interface UseAsyncDataResult<T, D = undefined> {
  readonly data: T | D
  readonly error: HamurError | undefined
  readonly status: AsyncDataStatus
  /** `status === "pending"`, or `idle` without data under `app.asyncData.pendingWhenIdle`. */
  readonly pending: boolean
  refresh(): Promise<void>
  /** The same function as `refresh`. */
  execute(): Promise<void>
  /** Resets the entry of this key to `idle` (`clearAsyncData`). */
  clear(): void
  /** A browser render that left the entry pending paints the page again when it settles; for other changes, such as `refresh()`, render from the listener. */
  subscribe(listener: () => void): () => void
}

const isServer = typeof document === "undefined"

interface Hold {
  paint: number
  store: AsyncData
  key: string
  waiting: boolean
  stop: () => void
}

let holds: Hold[] = []

// Every key a paint read stays subscribed until a later paint has subscribed its own, so the store never purges an
// entry the page still shows; the earlier paint's keys are let go only then, purged and their runs aborted.
function holdForPaint(store: AsyncData, key: string, pending: boolean): void {
  const paint = paintCount()
  let hold = holds.find((item) => item.paint === paint && item.store === store && item.key === key)
  if (!hold) {
    const created: Hold = { paint, store, key, waiting: false, stop: () => {} }
    created.stop = store.subscribe(key, () => {
      const status = store.get(key)?.status
      if (!created.waiting || status === "pending" || status === "idle") return
      created.waiting = false
      queueMicrotask(() => repaintWithData(paint))
    })
    holds.push((hold = created))
  }
  if (pending) hold.waiting = true
  const earlier = holds.filter((item) => item.paint !== paint)
  if (!earlier.length) return
  holds = holds.filter((item) => item.paint === paint)
  for (const item of earlier) item.stop()
}

export function useAsyncData<I, R, T = R, K extends keyof T & string = never, D = T>(
  fn: Handler<I, R>,
  input: NoInfer<I> | (() => NoInfer<I>) | undefined,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useAsyncData<I, R, T = R, K extends keyof T & string = never>(
  fn: Handler<I, R>,
  input?: NoInfer<I> | (() => NoInfer<I>),
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
  keyOrGetter: string | (() => string),
  handler: AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useAsyncData<R, T = R, K extends keyof T & string = never>(
  keyOrGetter: string | (() => string),
  handler: AsyncDataHandler<R>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useAsyncData(...args: unknown[]): UseAsyncDataResult<any, any> {
  const [first, second, given] = asyncDataArguments("useAsyncData", args) as [
    string | (() => string) | HandlerReference,
    unknown,
    UseAsyncDataOptions<any, any, any, any> | undefined,
  ]
  const options = given ?? {}
  if (!isHandlerReference(first))
    return keyedAsyncData(first as string | (() => string), second as AsyncDataHandler<unknown>, options)
  const input = valueOf(second)
  return keyedAsyncData(
    asyncDataKey(first as HandlerReference, input),
    callHandler(useApp(), first as HandlerReference, input),
    options,
  )
}

function keyedAsyncData<T, R, K extends keyof T & string, D>(
  keyOrGetter: string | (() => string),
  handler: AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D>,
): UseAsyncDataResult<PickFrom<T, K>, D> {
  const key = valueOf(keyOrGetter)
  const app = useApp()
  const store = app.asyncData
  const {
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    getCachedData = defaultGetCachedData,
  } = options
  const settings = {
    server,
    lazy,
    default: init as AsyncDataOptions<T, R>["default"],
    transform,
    immediate,
    dedupe,
    pick,
  }
  const again = !isServer && isRepaintingWithData()
  keepCached(app, key, getCachedData)
  const entry: AsyncDataEntry<T> = store.fetch<T, R>(
    key,
    handler,
    again ? settings : { ...settings, cached: getCachedData(key, app, { cause: "initial" }) },
  )
  if (isServer) {
    if (entry.status === "pending") markWaiting(store)
  } else
    holdForPaint(
      store,
      key,
      entry.status === "pending" ||
        (store.hydrating && server === false && immediate !== false && entry.status === "idle"),
    )
  const read = () => store.get<T>(key) ?? entry
  const refresh = () => refreshCached(app, key, handler, settings, getCachedData, "refresh:manual")
  if (!isServer && !store.refreshHook(key))
    store.onRefresh(key, () => refreshCached(app, key, handler, settings, getCachedData, "refresh:hook"))
  return {
    get data() {
      return read().data as PickFrom<T, K> | D
    },
    get error() {
      return read().error
    },
    get status() {
      return read().status
    },
    get pending() {
      return isPending(app, read())
    },
    refresh,
    execute: refresh,
    clear: () => clearAsyncData(app, key),
    subscribe: (listener) => store.subscribe(key, listener),
  }
}

/** What a literal `useFetch` call is checked against; any other call stays loose. */
type FetchInput<X> = X extends { key: infer K extends string; input: infer I }
  ? FetchInputField<I, K, I | (() => I)>
  : unknown
type Unkeyed<O, X> = X extends { key: infer K extends string } ? Omit<O, K> : O
type FetchCall<U extends string, M extends string, B extends string | undefined> = {
  method?: M | string
  baseURL?: B | string
} & FetchInput<FetchCheckedInput<U, M, B>>

export function useFetch<
  U extends string,
  M extends string = "GET",
  K extends keyof FetchData<U, M> & string = never,
  D = undefined,
  B extends string | undefined = undefined,
>(
  url: U | (() => U),
  options?: Unkeyed<UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D>, FetchCheckedInput<U, M, B>> &
    FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
export function useFetch<
  T = unknown,
  R = T,
  K extends keyof T & string = never,
  D = T,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  urlOrGetter: U | (() => U),
  options: Unkeyed<UseFetchOptions<T, R, K, D>, FetchCheckedInput<U, M, B>> & { default: () => D } & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useFetch<
  T = unknown,
  R = T,
  K extends keyof T & string = never,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  urlOrGetter: U | (() => U),
  options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useFetch<T = unknown, R = T, K extends keyof T & string = never, D = T>(
  urlOrGetter: string | (() => string),
  options: UseFetchOptions<T, R, K, D> = {},
): UseAsyncDataResult<PickFrom<T, K>, D> {
  return fetchWith<T, R, K, D>(undefined, urlOrGetter, options)
}

function fetchWith<T, R, K extends keyof T & string, D>(
  client: $Fetch | undefined,
  urlOrGetter: string | (() => string),
  options: UseFetchOptions<T, R, K, D>,
): UseAsyncDataResult<PickFrom<T, K>, D> {
  const {
    key,
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    watch: _watch,
    getCachedData,
    ...rest
  } = options
  const url = valueOf(urlOrGetter)
  const request = requestOf(rest)
  const fetcher = client ?? useApp().fetch ?? $fetch
  return useAsyncData<R, T, K, D>(
    key ?? fetchKey(url, request),
    ({ signal }) => fetcher<R>(url, { ...request, signal: signalOf(request.signal, signal) }),
    { server, lazy, default: init as () => D, transform, immediate, dedupe, pick, getCachedData },
  )
}

/** `createUseFetch` defaults change what a call sends (method, body, query, baseURL), so its calls check nothing. */
interface UseFetchLoose {
  <U extends string, M extends string = "GET", K extends keyof FetchData<U, M> & string = never, D = undefined>(
    url: U | (() => U),
    options?: UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D> & { method?: M },
  ): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never, D = T>(
    url: string | (() => string),
    options: UseFetchOptions<T, R, K, D> & { default: () => D },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never>(
    url: string | (() => string),
    options?: UseFetchOptions<T, R, K, undefined>,
  ): UseAsyncDataResult<PickFrom<T, K>>
}

type AnyFetchOptions = UseFetchOptions<any, any, any, any>

/** `useFetch` with `defaults` under every call's options; `$fetch` replaces the request-bound client, e.g. a `$fetch.create` one. */
export function createUseFetch(
  defaults: AnyFetchOptions | ((options: AnyFetchOptions) => AnyFetchOptions),
  { $fetch: client }: { $fetch?: $Fetch } = {},
): UseFetchLoose {
  return ((url: string | (() => string), options?: AnyFetchOptions) =>
    fetchWith(client, url, resolveCallOptions(defaults, options))) as unknown as UseFetchLoose
}

/** `useAsyncData` with `defaults` under every call's options. */
export function createUseAsyncData(
  defaults:
    | UseAsyncDataOptions<any, any, any, any>
    | ((options: UseAsyncDataOptions<any, any, any, any>) => UseAsyncDataOptions<any, any, any, any>),
): typeof useAsyncData {
  return ((...args: unknown[]) => {
    const [first, second, options] = asyncDataArguments("useAsyncData", args)
    return useAsyncData(
      first as never,
      second as never,
      resolveCallOptions(defaults, options as UseAsyncDataOptions<any, any, any, any> | undefined),
    )
  }) as typeof useAsyncData
}

export const useLazyFetch: typeof useFetch = ((url: string | (() => string), options?: AnyFetchOptions) =>
  useFetch(url, { ...options, lazy: true })) as typeof useFetch

export const useLazyAsyncData: typeof useAsyncData = ((...args: unknown[]) => {
  const [first, second, options] = asyncDataArguments("useLazyAsyncData", args)
  return useAsyncData(first as never, second as never, {
    ...(options as UseAsyncDataOptions<any, any, any, any>),
    lazy: true,
  })
}) as typeof useAsyncData

export function transitionName(name: string): string {
  return `view-transition-name: ${checkTransitionName(name)}`
}
