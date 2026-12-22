/// <reference path="./webmcp.d.ts" />
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from "react"
import type { NavigateOptions } from "hamur/adapter"
import { reportWebVitals, syncedState } from "hamur/app"
import type { SyncedStateOptions } from "hamur/app"
import {
  asyncDataArguments,
  asyncDataKey,
  stateArguments,
  fetchKey,
  timeAttributes,
  timeView,
  watchTime,
  createLoadingIndicator,
  loadingIndicatorOptions,
  paintLoadingIndicator,
  createRouteAnnouncer,
  createAnnouncer,
  announcerActions,
  announcerRole,
  hideAnnouncer,
  ROUTE_ANNOUNCER_ID,
  ANNOUNCER_POLITE_ID,
  ANNOUNCER_ASSERTIVE_ID,
  isHandlerReference,
  isPending,
  isHeld,
  resolveCallOptions,
  settledOf,
  requireApp,
} from "hamur/adapter"
import { HAMUR_E4001 } from "./diagnostics/HAMUR_E4001.ts"
import {
  Fragment,
  Suspense,
  createElement,
  use,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useOptimistic as useReactOptimistic,
  useReducer,
  useRef,
  useState as useReactState,
  useSyncExternalStore,
} from "react"
import { ClientOnlyContext } from "./client-component.ts"
import {
  clearAsyncData,
  createForm,
  enhance,
  navigateTo,
  redirect,
  useCookie as cookieOf,
  withoutBase,
} from "hamur/app"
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
  layoutSegments,
  IDLE_FORM_STATUS,
  assertFormMethod,
  createActionRunner,
  createFormStatus,
  functionFormAction,
  linkActionRunner,
  restoredResult,
  runFunctionForm,
  runtimeConfigOf,
  siteConfigOf,
  sanitizeHead,
  seoMetaToHead,
  createLinkSlot,
  formAttributes,
  linkAttributes,
  linkState,
  warnRemovedLinkProps,
  relativeTarget,
  resolveLinkTarget,
  resolveRelative,
  optimisticSource,
  checkTransitionName,
  navigationHook,
  navigationBlocker,
  routeGuard,
  createBlocker,
  registerSnapshot,
  setLinkState,
  linkPending,
  linkDefaultsOf,
  linkPrefetchProps,
} from "hamur/adapter"
import type {
  Settled,
  AnnouncerActions,
  AnnouncerPoliteness,
  AnnouncerState,
  RouteAnnouncerActions,
  RouteAnnouncerPoliteness,
  RouteAnnouncerState,
  LoadingIndicatorActions,
  LoadingIndicatorProps,
  LoadingIndicatorOptions,
  LoadingIndicatorState,
  TimeInput,
} from "hamur/adapter"
import { diagnosticURL, noteOutlet, prehydrate } from "hamur/adapter"
import type { DiagnosticCode, RenderEntry } from "hamur/adapter"
import type { LinkDefaults, LinkSlot, ResolvedLinkDefaults, UseLinkOptions } from "hamur/adapter"
import type {
  ActionOptions,
  ActionRunner,
  ActionValue,
  FailureOf,
  FormStatus,
  PrefetchOn,
  Handler,
  AfterNavigateHook,
  BeforeNavigateHook,
  NavigateHook,
  NavigationHookKind,
  Navigation,
  NavigationBlocker,
  NavigationGuard,
  RouteGuardKind,
  Blocker,
  BlockerStore,
  ShouldBlock,
  UseBlockerOptions,
  SnapshotOptions,
} from "hamur/adapter"
import type { HandlerForm, HamurLinkProps } from "hamur/app"
import type {
  RouteLoaderData,
  UseDataArgs,
  AsyncDataHandler,
  FetchRequest,
  GetCachedData,
  GetCachedDataCause,
  CheckedTarget,
  HandlerReference,
  NavigationState,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
import type {
  AppContext,
  FormSubmitArgs,
  PendingRun,
  PickFrom,
  RouteLocation,
  AsyncDataOptions,
  ClientRuntimeConfig,
  SiteConfig,
  FetchData,
  AsyncDataStatus,
  UseCookieOptions,
  ErrorPageProps,
  Head,
  HeadEntry,
  HeadInput,
  HeadSafeInput,
  SeoMetaInput,
  HamurError,
  DataOf,
  Reads,
} from "hamur/app"
import {
  AppContextContext,
  BaseURLContext,
  FormStatusContext,
  HrefContext,
  LinkHrefContext,
  SubmittedContext,
  NavigationContext,
  DataContext,
  EntryContext,
  LevelsContext,
  ErrorContext,
  HeadContext,
  LayoutContext,
  MarkdownPageContext,
  OutletContext,
  LazyPartContext,
  NeverHydratedContext,
  OutletValueContext,
  SlotsContext,
  RouteContext,
  RouterContext,
  SearchContext,
  StateContext,
} from "./context.ts"
import type { AppHooks, WebVitalMetric } from "hamur/app"
import { whenAppReady } from "hamur/adapter"
import { $fetch } from "hamur/app"
import {
  callHandler,
  defaultGetCachedData,
  keepCached,
  refreshCached,
  requestOf,
  signalOf,
  valueOf,
} from "hamur/adapter"
import { mountHead, nextRank } from "./head.ts"
export { ClientFallback, ErrorBoundary } from "./error-boundary.ts"
export type { ClientFallbackProps, ErrorBoundaryProps } from "./error-boundary.ts"

export {
  addRouteMiddleware,
  clearError,
  disableScrollHandling,
  forbidden,
  navigateTo,
  notFound,
  param,
  permanentRedirect,
  read,
  refreshCookie,
  searchParam,
  setPageLayout,
  showError,
  unauthorized,
} from "hamur/app"
export { defineLazyHydrationComponent } from "./lazy-hydration.ts"
import { lazyWaiting } from "./lazy-hydration.ts"
import { HELD } from "./boundary.ts"
export { Island } from "./island.ts"
export type { IslandProps } from "./island.ts"
export { ServerIsland } from "./server-island.ts"
export type { ServerIslandProps } from "./server-island.ts"
import { dataOfLevel, matchesOf, routeDataOf } from "hamur/adapter"
import {
  equalSearch,
  isOnline,
  isQueryLocation,
  pollInterval,
  searchTarget,
  startPoll,
  subscribeOnline,
} from "hamur/adapter"
import type { SetSearch } from "hamur/adapter"
import { APP_UPDATE_OFF, createAppUpdate } from "hamur/adapter"
import type { AppUpdateActions, AppUpdateState } from "hamur/adapter"
import type { MatchedRoute, RouteDataName, RouteDataOf, RouteError, RouteFor, RouteName } from "hamur/adapter"
export type { MatchedRoute, RouteDataName, RouteDataOf } from "hamur/adapter"

export type { DataOf, NavigateToOptions, PickFrom, Read, ReadContext, ReadInput, ReadSource, Reads } from "hamur/app"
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

interface LinkOwnProps extends HamurLinkProps {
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
  /** `true` leaves the focus where it is. */
  keepFocus?: boolean
  /** ms a hover or focus waits before it prefetches; one that ends sooner prefetches nothing. */
  prefetchDelay?: number
  /** Runs for a navigation this anchor started, after the `onBeforeNavigate` hooks; `nav.cancel()` stops it. */
  onBeforeNavigate?: (nav: Navigation) => void
  /** A function renders the link itself: it is given the `LinkSlot` and `Link` renders only what it returns. */
  children?: ReactNode | ((link: LinkSlot) => ReactNode)
}

interface LinkBaseProps extends Record<string, unknown>, LinkOwnProps {}

/** `T` is the string `to`, which is checked against the route table. */
export type LinkProps<T extends string = string> = LinkBaseProps &
  Omit<ComponentPropsWithoutRef<"a">, keyof LinkOwnProps | "href" | "children"> & {
    to: CheckedTarget<T> | RouteLocation
  }

type AppRef = ((element: HTMLAnchorElement | null) => void | (() => void)) | { current: HTMLAnchorElement | null }

const NO_DEFAULTS: LinkDefaults = {}

function linkElement(props: LinkProps, defaults: LinkDefaults) {
  return createElement(typeof props.children === "function" ? CustomLink : AnchorLink, {
    link: props,
    defaults,
  } as never)
}

export function Link<T extends string = string>(props: LinkProps<T>) {
  return linkElement(props as LinkProps, NO_DEFAULTS)
}

/** A `Link` with `defaults` over `app.link`; a prop of the element wins. */
export function defineLink(defaults: LinkDefaults): typeof Link {
  return ((props: LinkProps) => linkElement(props, defaults)) as typeof Link
}

/** The `LinkSlot` of a link to `to`, for an element that renders its own `<a>`; `app.link` sets its defaults. */
export function useLink<T extends string = string>(
  to: CheckedTarget<T> | RouteLocation,
  options?: UseLinkOptions,
): LinkSlot {
  return useLinkSlot({ to, ...options } as never, linkDefaultsOf(useContext(AppContextContext)))
}

export interface NavigateProps<T extends string = string> {
  to: CheckedTarget<T, false> | RouteLocation
  replace?: boolean
  /** Navigation state kept in the history entry; the target reads it as `useRoute().state`. A first request is answered with a 302, which carries none. */
  state?: NavigateOptions["state"]
}

/** Navigates to `to` once after mount; during SSR it throws the redirect `navigateTo` throws there. */
export function Navigate<T extends string = string>({ to, replace, state }: NavigateProps<T>): null {
  const target = to as string | RouteLocation
  if (isServer) throw redirect<string>(target)
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    void navigateTo<string>(target, { replace, state })
  }, [])
  return null
}

function useLinkTarget<A extends object>(props: LinkProps, attrs: A) {
  warnRemovedLinkProps(props)
  const { to: target, query, relative } = props
  const route = useContext(RouteContext)
  const hrefOf = useContext(HrefContext)
  const app = useContext(AppContextContext)
  const searched = route ? searchTarget(relativeTarget(target, route, relative), route, query) : target
  const { to, props: rest } = resolveLinkTarget(app, searched, attrs, hrefOf, props.external)
  return { to, route, hrefOf, href: hrefOf(to), rest }
}

function AnchorLink({ link: props, defaults }: { link: LinkProps; defaults: LinkDefaults }) {
  const d = linkDefaultsOf(useContext(AppContextContext), defaults)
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
    activeClass = d.activeClass,
    exactActiveClass = d.exactActiveClass,
    pendingClass = d.pendingClass,
    ariaCurrentValue = "page",
    external,
    noRel,
    prefetchedClass = d.prefetchedClass,
    scroll,
    keepFocus,
    prefetchDelay = d.prefetchDelay,
    onBeforeNavigate,
    children,
    ...attrs
  } = props as LinkProps & { children?: ReactNode }
  const baseURL = useContext(BaseURLContext)
  const { to, route, hrefOf, href, rest } = useLinkTarget(props, attrs)
  const anchor = useRef<HTMLAnchorElement | null>(null)
  const appRef = rest.ref as AppRef | undefined
  const ref = useCallback(
    (element: HTMLAnchorElement | null) => {
      anchor.current = element
      if (typeof appRef !== "function") return void (appRef && (appRef.current = element))
      const cleanup = appRef(element)
      return typeof cleanup === "function" ? () => void ((anchor.current = null), cleanup()) : undefined
    },
    [appRef],
  )
  const before = useRef(onBeforeNavigate)
  before.current = onBeforeNavigate
  const hasBefore = onBeforeNavigate !== undefined
  useLayoutEffect(() => {
    const element = anchor.current
    if (!element || (entryState === undefined && !hasBefore)) return
    setLinkState(element, entryState, hasBefore ? (nav) => before.current?.(nav) : undefined)
    return () => setLinkState(element, undefined)
  }, [entryState, hasBefore])
  const state = route ? linkState(typeof to === "string" ? to : withoutBase(href, baseURL), route) : undefined
  rest.ref = ref
  if (rest.className || state?.active) {
    const classes = [rest.className, state?.active && activeClass, state?.exact && exactActiveClass]
      .filter(Boolean)
      .join(" ")
    if (classes) rest.className = classes
  }
  Object.assign(
    rest,
    linkAttributes({
      href,
      external,
      ...linkPrefetchProps({ prefetch, prefetchOn }, d),
      replace,
      viewTransition,
      pendingClass,
      trim: !!query || isQueryLocation(props.to),
      mask: mask === undefined ? undefined : hrefOf(mask),
      unmaskOnReload,
      ariaCurrent: state?.exact && rest["aria-current"] === undefined ? ariaCurrentValue : undefined,
      rel: rest.rel,
      target: rest.target,
      noRel,
      prefetchedClass,
      scroll,
      keepFocus,
      prefetchDelay,
      externalRelAttribute: d.externalRelAttribute,
    }),
  )
  return createElement("a", rest, createElement(LinkHrefContext.Provider, { value: href }, children))
}

function CustomLink({ link: props, defaults }: { link: LinkProps; defaults: LinkDefaults }) {
  const slot = useLinkSlot(props, linkDefaultsOf(useContext(AppContextContext), defaults))
  return createElement(
    LinkHrefContext.Provider,
    { value: slot.href },
    (props.children as (link: LinkSlot) => ReactNode)(slot),
  )
}

function useLinkSlot(props: LinkProps, d: ResolvedLinkDefaults): LinkSlot {
  const {
    state: entryState,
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
    keepFocus,
    prefetchDelay = d.prefetchDelay,
    query,
    rel,
    target,
  } = props
  const baseURL = useContext(BaseURLContext)
  const router = useContext(RouterContext)
  const navigation = usePeekedNavigation()
  const { to, route, hrefOf, href } = useLinkTarget(props, props)
  const state = route ? linkState(typeof to === "string" ? to : withoutBase(href, baseURL), route) : undefined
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
      trim: !!query || isQueryLocation(props.to),
      mask: mask === undefined ? undefined : hrefOf(mask),
      unmaskOnReload,
      ariaCurrent: state?.exact ? ariaCurrentValue : undefined,
      rel,
      target,
      noRel,
      prefetchedClass,
      scroll,
      keepFocus,
      prefetchDelay,
      externalRelAttribute: d.externalRelAttribute,
    }),
    active: !!state?.active,
    exact: !!state?.exact,
    pending: linkPending(href, navigation, baseURL),
    external,
    options: {
      replace,
      state: entryState,
      mask,
      unmaskOnReload,
      viewTransition,
      scroll: scroll === false ? false : undefined,
      keepFocus,
    },
    router,
  })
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
  /** `false` keeps the scroll position for the navigation the form starts. */
  scroll?: boolean
  /** `true` leaves the focus where it is. */
  keepFocus?: boolean
  /** `true` or `{ types }` runs this navigation in a view transition, `false` turns it off. */
  viewTransition?: boolean | { types: readonly string[] }
  onSubmit?: (args: FormSubmitArgs) => void
  children?: ReactNode
}

export type FormProps<N extends string = string> = FormBaseProps &
  /** A server function posts to this page with `?_fn=<id>`. */
  (
    | { action: ((...args: never[]) => unknown) & { readonly url: string }; method?: "post" }
    | { action?: string | (RouteLocation & { name: N }); method?: "get" }
  )

export function Form<N extends string = string>({
  action,
  method,
  encType,
  replace,
  reset,
  reloadDocument,
  refresh,
  instance,
  restore,
  scroll,
  keepFocus,
  viewTransition,
  onSubmit,
  children,
  ...rest
}: FormProps<N>) {
  assertFormMethod(action, method)
  const route = useContext(RouteContext)
  const href = useContext(HrefContext)
  const element = useRef<HTMLFormElement>(null)
  const callback = useRef(onSubmit)
  callback.current = onSubmit
  const status = useMemo(createFormStatus, [])
  const app = useContext(AppContextContext)
  const router = useContext(RouterContext)
  const fn = typeof action === "function" ? action : undefined
  useLayoutEffect(
    () =>
      enhance(element.current!, {
        onSubmit: (args) => {
          status.submitted(args.formData)
          callback.current?.(args)
        },
        ...(fn && app
          ? {
              call: (input: Record<string, unknown>, formData: FormData) =>
                runFunctionForm(
                  app,
                  fn as never,
                  input,
                  formData,
                  () => router?.refresh() ?? Promise.resolve(),
                  status,
                  { refresh, instance },
                ),
            }
          : {}),
      }),
    [status, fn, app, router, refresh, instance],
  )
  const page = route ? route.fullPath.replace(/#.*$/, "") : undefined
  const target =
    typeof action === "function"
      ? functionFormAction(action as never, href(page ?? "/"), instance)
      : action !== undefined
        ? href(action as string | RouteLocation)
        : page !== undefined
          ? href(page)
          : undefined
  return createElement(
    FormStatusContext.Provider,
    { value: status },
    createElement(
      "form",
      {
        ...rest,
        ref: element,
        method: fn ? "post" : "get",
        action: target,
        encType,
        "data-hamur-form": "",
        "data-hamur-replace": replace ? "" : undefined,
        "data-hamur-reset": reset ? "" : undefined,
        "data-hamur-reload": reloadDocument ? "" : undefined,
        "data-hamur-refresh": refresh === false ? "false" : undefined,
        "data-hamur-restore": restore === false ? "false" : undefined,
        ...formAttributes({ scroll, keepFocus, viewTransition }),
      },
      children,
    ),
  )
}

export function useFormStatus(): FormStatus {
  const store = useContext(FormStatusContext)
  return useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    store ? store.get : () => IDLE_FORM_STATUS,
    () => IDLE_FORM_STATUS,
  )
}

export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O> {
  const app = useContext(AppContextContext)
  if (!app) requireApp("useForm", HAMUR_E4001)
  const current = useContext(SubmittedContext)
  const submitted = useRef(current)
  submitted.current = current
  const form = useMemo(() => createForm(fn, { app, uncontrolled: true, submitted: () => submitted.current }), [fn, app])
  useSyncExternalStore(form.subscribe, form.version, form.version)
  return form
}

export interface UseActionResult<I, O> {
  run: ActionRunner<I, O>["run"]
  state: ActionValue<O> | undefined
  pending: boolean
  error: HamurError | undefined
  failure: FailureOf<O> | undefined
  reset(): void
}

export function useAction<I, O>(
  fn: Handler<I, O>,
  options: ActionOptions<O> & { instance?: string | number } = {},
): UseActionResult<I, O> {
  const { instance } = options
  const router = useRouter()
  const latest = useRef({ options, router })
  latest.current = { options, router }
  const { handlerState } = useContext(SubmittedContext)
  const app = useContext(AppContextContext)
  const runner = useMemo(
    () =>
      createActionRunner(fn, {
        app,
        instance,
        options: () => latest.current.options,
        refresh: () => latest.current.router.refresh(),
        restored: restoredResult<O>(handlerState, fn.id, instance),
      }),
    [fn, instance, app],
  )
  const below = useContext(FormStatusContext)
  useEffect(
    () =>
      below
        ? below.owner.link(fn.id, runner, instance)
        : app
          ? linkActionRunner(app, fn.id, runner, instance)
          : undefined,
    [app, fn, instance, runner, below],
  )
  const { state, pending, error, failure } = useSyncExternalStore(runner.subscribe, runner.get, runner.get)
  return useMemo(
    () => ({ run: runner.run, state, pending, error, failure, reset: runner.reset }),
    [runner, state, pending, error, failure],
  )
}

export function useRoute<N extends RouteName>(name: N): RouteFor<N>
export function useRoute<N extends RouteName = never>(): RouteFor<N>
export function useRoute(): RouteValue
export function useRoute(name?: string): RouteValue {
  const route = useContext(RouteContext)
  if (!route) requireApp("useRoute", HAMUR_E4001)
  return route
}

export function useResolvedPath(to: string, { relative }: { relative?: "route" } = {}): string {
  return resolveRelative(to, useRoute(), relative)
}

export function useRouter(): RouterApi {
  const router = useContext(RouterContext)
  if (!router) requireApp("useRouter", HAMUR_E4001)
  return router
}

export function useData<R extends Reads>(reads: R): DataOf<R>
export function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): RouteLoaderData<T>
export function useData(...args: unknown[]): unknown {
  if (args.length > 0) return useLevelData(args[0] as Reads)
  const data = useContext(DataContext)
  const key = useContext(EntryContext)
  if (key === null) requireApp("useData", HAMUR_E4001)
  return data[key] ?? null
}

function useLevelData(reads: Reads): unknown {
  const levels = useContext(LevelsContext)
  const id = useContext(EntryContext)
  const route = useContext(RouteContext)
  if (!levels || id === null || !route) requireApp("useData", HAMUR_E4001)
  const { tree, reads: held } = levels
  return useMemo(() => dataOfLevel("useData", reads, { tree, id, reads: held, route }), [reads, tree, id, held, route])
}

export function useRouteData<N extends RouteDataName>(name: N): RouteDataOf<N> {
  const route = useContext(RouteContext)
  const data = useContext(DataContext)
  if (!route) requireApp("useRouteData", HAMUR_E4001)
  return routeDataOf(route, data, name) as RouteDataOf<N>
}

export function useMatches(): MatchedRoute[] {
  const route = useContext(RouteContext)
  const data = useContext(DataContext)
  const reads = useContext(LevelsContext)?.reads
  if (!route) requireApp("useMatches", HAMUR_E4001)
  return useMemo(() => matchesOf(route, data, reads), [route, data, reads])
}

const isDev = (import.meta as { dev?: boolean }).dev === true
const warnedSlots = new Set<string>()

export function Outlet({ context, name }: { context?: unknown; name?: string }): ReactNode {
  const next = useContext(OutletContext) ?? null
  const slots = useContext(SlotsContext)
  const owner = useContext(EntryContext)
  let child = next
  if (isDev && name === undefined) noteOutlet(owner)
  if (name !== undefined) {
    child = slots?.nodes[name] ?? null
    const key = `${owner}:${name}`
    if (isDev && !(slots && name in slots.nodes) && !warnedSlots.has(key)) {
      warnedSlots.add(key)
      console.warn(`Outlet name "${name}" has no slot in ${owner}`)
    }
  }
  return context === undefined ? child : createElement(OutletValueContext.Provider, { value: context }, child)
}

export function useOutletContext<T = unknown>(): T {
  return useContext(OutletValueContext) as T
}

export function useLayoutSegments(slot?: string): string[] {
  const route = useContext(RouteContext)
  const entry = useContext(EntryContext)
  const trees = useContext(SlotsContext)?.trees
  if (!route) requireApp("useLayoutSegments", HAMUR_E4001)
  return useMemo(() => layoutSegments(route, entry, slot, trees), [route, entry, slot, trees])
}

export function useLayoutSegment(slot?: string): string | null {
  return useLayoutSegments(slot)[0] ?? null
}

export function useLayout(): { name: string | false; props: Record<string, unknown> } {
  const layout = useContext(LayoutContext)
  if (!layout) requireApp("useLayout", HAMUR_E4001)
  return layout
}

const noopSubscribe = () => () => {}

export function useMarkdownPage(): RenderEntry["markdownPage"] {
  const page = useContext(MarkdownPageContext)
  if (page === null) requireApp("useMarkdownPage", HAMUR_E4001)
  return page
}

export function ClientOnly({ children, fallback }: { children?: ReactNode; fallback?: ReactNode }): ReactNode {
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
  if (!hydrated) return fallback ?? null
  return createElement(ClientOnlyContext.Provider, { value: { fallback } }, children)
}

export { useId }

export function useHydrated(): boolean {
  const app = useApp()
  const subscribe = useCallback((notify: () => void) => app.hooks.hook("app:mounted", () => notify()), [app])
  return useSyncExternalStore(
    subscribe,
    () => !app.asyncData.hydrating,
    () => false,
  )
}

export function DevOnly({ children, fallback }: { children?: ReactNode; fallback?: ReactNode }): ReactNode {
  return isDev ? children : (fallback ?? null)
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

const outcomes = new WeakMap<object, PromiseLike<Settled>>()

function outcomeOf(promise: PromiseLike<unknown>): PromiseLike<Settled> {
  let outcome = outcomes.get(promise)
  if (!outcome) {
    const known = settledOf(promise)
    if (known) outcome = Object.assign(Promise.resolve(known), { status: "fulfilled", value: known })
    else
      outcome = promise.then(
        (value): Settled => ({ status: "fulfilled", value }),
        (reason): Settled => ({ status: "rejected", reason }),
      )
    outcomes.set(promise, outcome)
  }
  return outcome
}

export interface AwaitProps<T> {
  resolve: T
  fallback?: ReactNode
  error?: (error: Error) => ReactNode
  children: (value: Awaited<T>) => ReactNode
}

let warnedAwait = false

function Resolved<T>({ resolve, error, children }: Omit<AwaitProps<T>, "fallback">): ReactNode {
  if (isHeld(resolve)) throw HELD
  const outcome: Settled = isThenable(resolve) ? use(outcomeOf(resolve)) : { status: "fulfilled", value: resolve }
  if (outcome.status === "rejected") {
    if (error) return error(outcome.reason as Error)
    throw outcome.reason
  }
  if (typeof children !== "function") {
    if (isDev && !warnedAwait) {
      warnedAwait = true
      console.warn("Await has nothing to render for its value")
    }
    return null
  }
  return children(outcome.value as Awaited<T>)
}

export function Await<T>({ fallback, ...props }: AwaitProps<T>): ReactNode {
  return createElement(
    Suspense,
    { fallback: fallback ?? null },
    createElement(Resolved as (props: Omit<AwaitProps<T>, "fallback">) => ReactNode, props),
  )
}

export function useDeferred<T>(promise: T): Awaited<T> {
  if (isHeld(promise)) throw HELD
  return (isThenable(promise) ? use(promise) : promise) as Awaited<T>
}

export type TimeProps = TimeInput & Omit<ComponentPropsWithoutRef<"time">, "dateTime" | keyof TimeInput>

export function Time(props: TimeProps): ReactNode {
  const app = useApp()
  const [now, setNow] = useReactState<number | undefined>()
  const view = timeView(app, useRoute().path, props, now)
  const { interval } = view
  useEffect(() => (interval === undefined ? undefined : watchTime(interval, setNow)), [interval])
  return createElement(
    "time",
    { ...timeAttributes(props), dateTime: view.iso, "data-locale": view.locale, "data-time-zone": view.timeZone },
    view.text,
  )
}

export type { LoadingIndicatorProps } from "hamur/adapter"

export function useLoadingIndicator(
  options?: LoadingIndicatorOptions,
): LoadingIndicatorState & LoadingIndicatorActions {
  const store = createLoadingIndicator(useApp(), options)
  const source = useContext(NavigationContext)
  useEffect(() => (source ? store.follow(source) : undefined), [store, source])
  const state = useSyncExternalStore(store.subscribe, store.get, store.get)
  return { ...state, start: store.start, finish: store.finish, set: store.set, clear: store.clear }
}

export function useAppUpdate(): AppUpdateState & AppUpdateActions {
  const store = createAppUpdate(useApp())
  const state = useSyncExternalStore(store.subscribe, store.get, () => APP_UPDATE_OFF)
  return { ...state, check: store.check }
}

export function LoadingIndicator(props: LoadingIndicatorProps): ReactNode {
  const { color, errorColor, height } = props
  const state = useLoadingIndicator(loadingIndicatorOptions(props))
  const element = useRef<HTMLDivElement>(null)
  const { progress, isLoading, error } = state
  useEffect(() => {
    if (element.current)
      paintLoadingIndicator(element.current, { progress, isLoading, error }, { color, errorColor, height })
  }, [progress, isLoading, error, color, errorColor, height])
  return createElement("div", { ref: element, "data-hamur-loading-indicator": "", "aria-hidden": "true" })
}

export function useRouteAnnouncer(): RouteAnnouncerState & RouteAnnouncerActions {
  const store = createRouteAnnouncer(useApp())
  const state = useSyncExternalStore(store.subscribe, store.get, store.get)
  return { ...state, set: store.set, polite: store.polite, assertive: store.assertive }
}

export function RouteAnnouncer({
  politeness,
  className,
  style,
}: {
  politeness?: RouteAnnouncerPoliteness
  className?: string
  style?: CSSProperties
}): ReactNode {
  const store = createRouteAnnouncer(useApp())
  const state = useSyncExternalStore(store.subscribe, store.get, store.get)
  const element = useRef<HTMLDivElement>(null)
  const key = useId()
  const [, promote] = useReducer((count: number) => count + 1, 0)
  const owner = store.claim(key, promote)
  const styled = !!className || !!style
  useEffect(() => () => store.release(key), [store, key])
  useEffect(() => (owner ? store.mount() : undefined), [store, owner])
  useEffect(() => {
    if (owner && !styled && element.current) hideAnnouncer(element.current)
  }, [owner, styled])
  if (!owner) return createElement("div", { "aria-live": "off", "aria-atomic": "true" })
  const live = politeness ?? state.politeness
  return createElement(
    "div",
    {
      ref: element,
      id: ROUTE_ANNOUNCER_ID,
      "aria-live": live,
      "aria-atomic": "true",
      role: announcerRole(live),
      className,
      style,
    },
    state.message,
  )
}

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): Pick<
  AnnouncerState,
  "message" | "politeness"
> &
  AnnouncerActions {
  const store = createAnnouncer(useApp())
  const { message, politeness: last } = useSyncExternalStore(store.subscribe, store.get, store.get)
  const actions = useMemo(() => announcerActions(store, politeness), [store, politeness])
  return { message, politeness: last, ...actions }
}

export function Announcer(): ReactNode {
  const store = createAnnouncer(useApp())
  const { regions } = useSyncExternalStore(store.subscribe, store.get, store.get)
  const polite = useRef<HTMLDivElement>(null)
  const assertive = useRef<HTMLDivElement>(null)
  useEffect(() => store.mount(), [store])
  useEffect(() => {
    for (const element of [polite.current, assertive.current]) if (element) hideAnnouncer(element)
  }, [])
  return createElement(
    Fragment,
    null,
    createElement(
      "div",
      { ref: polite, id: ANNOUNCER_POLITE_ID, "aria-live": "polite", "aria-atomic": "true", role: "status" },
      regions.polite,
    ),
    createElement(
      "div",
      { ref: assertive, id: ANNOUNCER_ASSERTIVE_ID, "aria-live": "assertive", "aria-atomic": "true", role: "alert" },
      regions.assertive,
    ),
  )
}

export function useApp(): AppContext {
  const app = useContext(AppContextContext)
  if (!app) requireApp("useApp", HAMUR_E4001)
  return app
}

export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void {
  const app = useApp()
  const latest = useRef(fn)
  latest.current = fn
  useEffect(
    () =>
      app.hooks.hook(name, ((...args: unknown[]) =>
        (latest.current as (...rest: unknown[]) => unknown)(...args)) as AppHooks[K]),
    [app, name],
  )
}

export function useReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void {
  const app = useApp()
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => reportWebVitals(app, (metric) => latest.current(metric)), [app])
}

export function onAppReady(fn: () => void | Promise<unknown>): void {
  const app = useApp()
  const latest = useRef(fn)
  latest.current = fn
  const scheduled = useRef(false)
  useEffect(() => {
    if (scheduled.current) return
    scheduled.current = true
    whenAppReady(app, () => latest.current())
  }, [app])
}

export function onPrehydrate(fn: (el: Element) => void): string | undefined {
  return prehydrate(useApp(), fn)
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

export function useResponseHeader(name: string): [string | undefined, (value: string | undefined) => void] {
  const header = responseHeaderOf(useApp(), name)
  return [header.get(), header.set]
}

export function HttpStatusCode({ code, text }: { code: number; text?: string }): null {
  setResponseStatus(code, text)
  return null
}

export function HttpHeader({ name, value }: { name: string; value: string }): null {
  responseHeaderOf(useApp(), name).set(value)
  return null
}

export function useAsyncDataEntry<T = unknown>(key: string): { data: T | undefined; setData(data: T): void }
export function useAsyncDataEntry<I, O>(fn: Handler<I, O>, input?: I): { data: O | undefined; setData(data: O): void }
export function useAsyncDataEntry<T = unknown>(
  target: string | HandlerReference,
  input?: unknown,
): { data: T | undefined; setData(data: T): void } {
  const key = typeof target === "string" ? target : asyncDataKey(target, input)
  const app = useApp()
  const subscribe = useCallback((listener: () => void) => app.asyncData.subscribe(key, listener), [app, key])
  const read = () => app.asyncData.get<T>(key)?.data
  const data = useSyncExternalStore(subscribe, read, read)
  const setData = useCallback((next: T) => app.asyncData.setData(key, next), [app, key])
  return { data, setData }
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

const IDLE: NavigationState = { state: "idle", pending: false }

export function useNavigation(): NavigationState {
  const source = useContext(NavigationContext)
  return useSyncExternalStore(source ? source.subscribe : noopSubscribe, source ? source.get : () => IDLE, () => IDLE)
}

/** `useNavigation()` for a reader that never shows `pending`, so it does not hold a pending navigation's commit. */
function usePeekedNavigation(): NavigationState {
  const source = useContext(NavigationContext)
  return useSyncExternalStore(
    source ? source.subscribe : noopSubscribe,
    source ? (source.peek ?? source.get) : () => IDLE,
    () => IDLE,
  )
}

const NOT_PENDING = { pending: false }

/** Inside a `Link`'s children, whether a navigation to that link is in flight; `{ pending: false }` anywhere else. */
export function useLinkStatus(): { pending: boolean } {
  const href = useContext(LinkHrefContext)
  const baseURL = useContext(BaseURLContext)
  const state = usePeekedNavigation()
  return href !== null && linkPending(href, state, baseURL) ? { pending: true } : NOT_PENDING
}

function useNavigationHook(kind: NavigationHookKind, fn: (navigation: Navigation) => unknown): void {
  const latest = useRef(fn)
  latest.current = fn
  useLayoutEffect(() => navigationHook(kind, ((navigation: Navigation) => latest.current(navigation)) as never), [kind])
}

export const onBeforeNavigate = (fn: BeforeNavigateHook): void => useNavigationHook("before", fn)
export const onNavigate = (fn: NavigateHook): void => useNavigationHook("navigate", fn)
export const onAfterNavigate = (fn: AfterNavigateHook): void => useNavigationHook("after", fn)

/** Runs `fn` after the component mounts and each time its kept page is shown again; a hidden `Activity` unmounts its effects, so this is the effect's setup. */
export function onPageActivated(fn: () => void): void {
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => void latest.current(), [])
}

/** Runs `fn` each time its kept page is hidden and when the component unmounts: the effect's cleanup. */
export function onPageDeactivated(fn: () => void): void {
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => () => latest.current(), [])
}

function useRouteGuard(kind: RouteGuardKind, fn: NavigationGuard): void {
  const entry = useContext(EntryContext)
  const latest = useRef(fn)
  latest.current = fn
  useLayoutEffect(() => routeGuard(kind, entry ?? undefined, (to, from) => latest.current(to, from)), [kind, entry])
}

export const onBeforeRouteLeave = (fn: NavigationGuard): void => useRouteGuard("leave", fn)
export const onBeforeRouteUpdate = (fn: NavigationGuard): void => useRouteGuard("update", fn)

export function usePreventNavigate(fn: NavigationBlocker): void {
  const latest = useRef(fn)
  latest.current = fn
  useLayoutEffect(() => navigationBlocker((args) => latest.current(args)), [])
}

export function useBlocker(options: ShouldBlock | UseBlockerOptions): Blocker {
  const store = useRef<BlockerStore | null>(null)
  store.current ??= createBlocker(options)
  store.current.setOptions(options)
  const blocker = store.current
  useLayoutEffect(() => blocker.start(), [blocker])
  useLayoutEffect(() => blocker.sync())
  return useSyncExternalStore(blocker.subscribe, blocker.get, blocker.get)
}

export function useSnapshot<T>(key: string, options: SnapshotOptions<T>): void {
  const latest = useRef(options)
  latest.current = options
  useLayoutEffect(
    () =>
      registerSnapshot<T>(key, {
        capture: () => latest.current.capture(),
        restore: (value) => latest.current.restore(value),
      }),
    [key],
  )
}

export function useSearch(): { value: RouteValue["search"]; set: SetSearch }
export function useSearch<S>(select: (search: RouteValue["search"]) => S): { value: S; set: SetSearch }
export function useSearch<S>(select?: (search: RouteValue["search"]) => S): {
  value: S | RouteValue["search"]
  set: SetSearch
} {
  const store = useContext(SearchContext)
  if (!store) requireApp("useSearch", HAMUR_E4001)
  const cache = useRef<{ search: unknown; select: unknown; value: unknown } | undefined>(undefined)
  const snapshot = () => {
    const search = store.get()
    const last = cache.current
    if (last && last.search === search && last.select === select) return last.value
    const value = select ? select(search) : search
    const kept = last && select && equalSearch(last.value, value) ? last.value : value
    cache.current = { search, select, value: kept }
    return kept
  }
  const value = useSyncExternalStore(store.subscribe, snapshot, snapshot)
  const set = useCallback<SetSearch>(
    (next, { replace = true } = {}) => {
      const update = { query: (prev: RouteValue["search"]) => (typeof next === "function" ? next(prev) : next) }
      return replace ? store.router().replace(update) : store.router().navigate(update)
    },
    [store],
  )
  return useMemo(() => ({ value: value as S, set }), [value, set])
}

export function usePoll(ms: number, options: { keys?: string[] } = {}): void {
  pollInterval(ms)
  const current = useRouter()
  const router = useRef(current)
  router.current = current
  const keys = useRef(options.keys)
  keys.current = options.keys
  useEffect(
    () => startPoll(ms, () => (keys.current ? router.current.refresh(keys.current) : router.current.refresh())),
    [ms],
  )
}

const subscribeOnlineStore = (notify: () => void) => subscribeOnline(notify)

export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnlineStore, isOnline, () => true)
}

export function useSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): [T, (value: T) => void] {
  const state = useMemo(() => syncedState(key, initial, options), [key, options.room])
  const value = useSyncExternalStore(state.subscribe, state.get, () => initial)
  return [value, state.set]
}

const NO_ENTRIES: readonly PendingRun[] = []

export function useOptimistic<T, A = PendingRun>(value: T, reduce: (current: T, pending: A[]) => T): T {
  const app = useContext(AppContextContext)
  const source = useMemo(() => optimisticSource(app), [app])
  const pending = useSyncExternalStore(source.subscribe, source.get, () => NO_ENTRIES)
  const [optimistic] = useReactOptimistic(pending.length ? reduce(value, pending as unknown as A[]) : value)
  return optimistic
}

export function useError(): RouteError | undefined
export function useError(): ErrorPageProps | undefined {
  const { store, initial } = useContext(ErrorContext)
  return useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    store ? () => store.get() ?? initial : () => initial,
    () => initial,
  )
}

export function DefaultErrorPage({ error }: { error: ErrorPageProps }) {
  return createElement(
    "main",
    { style: { fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1rem" } },
    createElement("h1", { style: { fontSize: "4rem", margin: 0 } }, String(error.status)),
    createElement("p", null, error.message),
    isDev && error.code
      ? createElement(
          "p",
          null,
          createElement(
            "a",
            { href: diagnosticURL(error.code as DiagnosticCode), target: "_blank", rel: "noopener" },
            error.code,
          ),
        )
      : null,
    error.stack ? createElement("pre", { style: { textAlign: "left", overflow: "auto" } }, error.stack) : null,
    createElement(Link, { to: "/" }, "Back home"),
  )
}

const pendingApply = new WeakSet<Head>()

function scheduleApply(head: Head) {
  if (pendingApply.has(head)) return
  pendingApply.add(head)
  queueMicrotask(() => {
    pendingApply.delete(head)
    head.apply()
  })
}

const pushed = new WeakMap<Head, Map<string, HeadEntry>>()
const isServer = typeof window === "undefined"

// Both paths call useId: the ids a component creates after useHead must come out the same on the server and the client.
function useHeadOnServer(head: Head, input: HeadInput, options?: { server: true }): void {
  const id = useId()
  const ids = pushed.get(head) ?? new Map<string, HeadEntry>()
  pushed.set(head, ids)
  const entry = ids.get(id)
  if (entry) entry.patch(input)
  else ids.set(id, head.push(input, options))
}

function useClientHead(head: Head, input: HeadInput): void {
  useId()
  const rank = useRef(0)
  rank.current ||= nextRank()
  const entry = useRef<HeadEntry | undefined>(undefined)
  useLayoutEffect(() => {
    entry.current = mountHead(head, rank.current, input)
    scheduleApply(head)
    return () => {
      entry.current?.dispose()
      entry.current = undefined
      scheduleApply(head)
    }
  }, [head])
  useLayoutEffect(() => {
    entry.current?.patch(input)
    scheduleApply(head)
  })
}

export function useHead(input: HeadInput): void {
  const head = useContext(HeadContext)
  if (!head) requireApp("useHead", HAMUR_E4001)
  if (isServer) useHeadOnServer(head, input)
  else useClientHead(head, input)
}

export function useSeoMeta(input: SeoMetaInput): void {
  useHead(seoMetaToHead(input))
}

type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">

export function useHeadSafe(input: HeadSafeInput): void {
  useHead(sanitizeHead(input))
}

type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number] & {
  children?: never
}
type HeadAttrsProps = Record<string, string> & { children?: never }

export function HeadTitle({ title, template }: { title: string; template?: string; children?: never }): null {
  useHead({ title, titleTemplate: template })
  return null
}

export function HeadMeta(props: HeadProps<"meta">): null {
  useHead({ meta: [{ ...props }] })
  return null
}

export function HeadLink(props: HeadProps<"link">): null {
  useHead({ link: [{ ...props }] })
  return null
}

export function HeadScript(props: HeadProps<"script">): null {
  useHead({ script: [{ ...props }] })
  return null
}

export function HeadStyle(props: HeadProps<"style">): null {
  useHead({ style: [{ ...props }] })
  return null
}

export function HtmlAttrs(props: HeadAttrsProps): null {
  useHead({ htmlAttrs: { ...props } })
  return null
}

export function BodyAttrs(props: HeadAttrsProps): null {
  useHead({ bodyAttrs: { ...props } })
  return null
}

/** The client build leaves the call without its arguments; it still calls `useId`, as the server does. */
export function useServerHead(input: ServerHeadInput): void {
  const head = useContext(HeadContext)
  if (!head) requireApp("useServerHead", HAMUR_E4001)
  if (isServer) useHeadOnServer(head, input, { server: true })
  else useId()
}

export function useServerSeoMeta(input: ServerSeoMetaInput): void {
  useServerHead(isServer ? seoMetaToHead(input) : {})
}

export function useState<T>(key: StateKey<T>): [T, (value: T | ((previous: T) => T)) => void]
export function useState<T>(key: string, init?: T | (() => T)): [T, (value: T | ((previous: T) => T)) => void]
export function useState<T>(...args: unknown[]): [T, (value: T | ((previous: T) => T)) => void] {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const state = useContext(StateContext)
  if (!state) requireApp("useState", HAMUR_E4001)
  state.use(key, init)
  const subscribe = useCallback((listener: () => void) => state.subscribe(key, listener), [state, key])
  const value = useSyncExternalStore(
    subscribe,
    () => state.get<T>(key) as T,
    () => state.get<T>(key) as T,
  )
  const set = useCallback(
    (next: T | ((previous: T) => T)) =>
      state.set(key, typeof next === "function" ? (next as (previous: T) => T)(state.get<T>(key) as T) : next),
    [state, key],
  )
  return [value, set]
}

export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & { default: () => T },
): [T, (value: T | undefined) => void]
export function useCookie<T = string>(
  name: string,
  options?: Omit<UseCookieOptions<T>, "app">,
): [T | undefined, (value: T | undefined) => void]
export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> = {},
): [T | undefined, (value: T | undefined) => void] {
  const app = useContext(AppContextContext)
  const live = useRef<UseCookieOptions<T>>({}).current
  for (const key of Object.keys(live)) delete live[key as keyof typeof live]
  Object.assign(live, options, app ? { app } : {})
  const cookie = useMemo(() => cookieOf<T>(name, live), [name, app])
  const value = useSyncExternalStore(cookie.subscribe, cookie.get, cookie.get)
  const set = useCallback((next: T | undefined) => cookie.set(next), [cookie])
  return [value, set]
}

export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
  AsyncDataOptions<T, R, D>,
  "pick"
> {
  /** Values that re-run the handler when they change. `false` is accepted and does nothing: nothing watches implicitly. */
  watch?: readonly unknown[] | false
  getCachedData?: GetCachedData<NoInfer<T>>
  /** Top-level keys of an object result to keep. */
  pick?: readonly K[]
}

export interface UseAsyncDataResult<T, D = undefined> {
  data: T | D
  error: HamurError | undefined
  status: AsyncDataStatus
  /** `status === "pending"`, or `idle` without data under `app.asyncData.pendingWhenIdle`. */
  pending: boolean
  refresh(): Promise<void>
  /** The same function as `refresh`. */
  execute(): Promise<void>
  /** Resets the entry of this key to `idle` (`clearAsyncData`). */
  clear(): void
}

export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
  extends FetchRequest, UseAsyncDataOptions<T, R, K, D> {
  /** The store key, instead of the one derived from the url and the request. */
  key?: string
}

// Keys whose first call ran in a render that has not committed yet, with the promise it suspended on: a suspended render
// is retried with fresh refs and must call use() with that promise again, or React warns about a conditional use().
const mounting = new WeakMap<object, Map<string, Promise<void> | undefined>>()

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
  const app = useApp()
  if (!isHandlerReference(first))
    return keyedAsyncData(first as string | (() => string), second as AsyncDataHandler<unknown>, options)
  const input = valueOf(second)
  return keyedAsyncData(
    asyncDataKey(first as HandlerReference, input),
    callHandler(app, first as HandlerReference, input),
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
  store.neverHydrated(key, useContext(NeverHydratedContext))
  const inLazyPart = useContext(LazyPartContext)
  const {
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    watch,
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
  let pending = mounting.get(store)
  if (!pending) mounting.set(store, (pending = new Map()))
  const mounted = useRef<string | undefined>(undefined)
  const initial = mounted.current !== key && !pending.has(key)
  if (initial) {
    pending.set(key, undefined)
    keepCached(app, key, getCachedData)
  }
  const entry = store.fetch<T, R>(
    key,
    handler,
    initial ? { ...settings, cached: getCachedData(key, app, { cause: "initial" }) } : settings,
  )
  useEffect(() => {
    mounted.current = key
    mounting.get(store)?.delete(key)
  }, [store, key])
  const shown = useRef(false)
  if (!shown.current) {
    if (entry.status === "pending" && entry.promise && (isServer || (!lazy && server !== false)))
      pending.set(key, entry.promise)
    const suspended = pending.get(key)
    if (suspended) {
      if (inLazyPart && isServer) lazyWaiting.add(store)
      use(suspended)
    }
  }
  shown.current = true
  const subscribe = useCallback((listener: () => void) => store.subscribe(key, listener), [store, key])
  const get = () => store.get<T>(key) ?? entry
  const current = useSyncExternalStore(subscribe, get, get)
  const latest = useRef({ handler, settings, getCachedData })
  latest.current = { handler, settings, getCachedData }
  const again = (cause: GetCachedDataCause) =>
    refreshCached(app, key, latest.current.handler, latest.current.settings, latest.current.getCachedData, cause)
  const refresh = useCallback(() => again("refresh:manual"), [app, key])
  useEffect(() => store.onRefresh(key, () => again("refresh:hook")), [store, key])
  const watched = useRef<readonly unknown[] | undefined>(undefined)
  useEffect(() => {
    const seen = watched.current
    watched.current = watch || []
    if (
      seen &&
      (seen.length !== watched.current.length || watched.current.some((value, index) => !Object.is(value, seen[index])))
    )
      void again("watch")
  }, watch || [])
  const clear = () => clearAsyncData(app, key)
  return {
    data: current.data as PickFrom<T, K> | D,
    error: current.error,
    status: current.status,
    pending: isPending(app, current),
    refresh,
    execute: refresh,
    clear,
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
    watch,
    getCachedData,
    ...rest
  } = options
  const url = valueOf(urlOrGetter)
  const request = requestOf(rest)
  const app = useApp()
  const fetcher = client ?? app.fetch ?? $fetch
  return useAsyncData<R, T, K, D>(
    key ?? fetchKey(url, request),
    ({ signal }) => fetcher<R>(url, { ...request, signal: signalOf(request.signal, signal) }),
    { server, lazy, default: init as () => D, transform, immediate, dedupe, pick, watch, getCachedData },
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

export function transitionName(name: string): { style: { viewTransitionName: string } } {
  return { style: { viewTransitionName: checkTransitionName(name) } }
}
