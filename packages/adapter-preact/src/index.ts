/// <reference path="./webmcp.d.ts" />
import { Component, Fragment, createElement } from "preact"
import type { NavigateOptions } from "hamur/adapter"
import { reportWebVitals, syncedState } from "hamur/app"
import type { SyncedStateOptions } from "hamur/app"
import { Suspense } from "preact/compat"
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
  resolveCallOptions,
  settledOf,
  requireApp,
} from "hamur/adapter"
import { HAMUR_E4401 } from "./diagnostics/HAMUR_E4401.ts"
import type {
  AnchorHTMLAttributes,
  ComponentChildren,
  CSSProperties,
  FunctionComponent,
  TimeHTMLAttributes,
} from "preact"
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState as useLocalState,
} from "preact/hooks"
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
import type { AppHooks, WebVitalMetric } from "hamur/app"
import { whenAppReady } from "hamur/adapter"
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
  publicError,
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
  checkTransitionName,
  optimisticSource,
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
  ErrorBoundaryFallbackProps,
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
  AsyncDataEntry,
  ClientRuntimeConfig,
  SiteConfig,
  FetchData,
  AsyncDataOptions,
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
  ActivationContext,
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
  NeverHydratedContext,
  OutletValueContext,
  SlotsContext,
  RouteContext,
  RouterContext,
  SearchContext,
  StateContext,
} from "./context.ts"
import { $fetch } from "hamur/app"
import { later, shown } from "hamur/adapter"
import { ClientOnlyContext } from "./client-component.ts"
import { clientFallback, markWaiting } from "hamur/adapter"
import { clientFallbackIds } from "hamur/adapter"
import { mountHead, nextRank } from "./head.ts"
import {
  callHandler,
  defaultGetCachedData,
  keepCached,
  refreshCached,
  requestOf,
  signalOf,
  valueOf,
} from "hamur/adapter"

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
  children?: ComponentChildren | ((link: LinkSlot) => ComponentChildren)
}

interface LinkBaseProps extends Record<string, unknown>, LinkOwnProps {}

/** `T` is the string `to`, which is checked against the route table. */
export type LinkProps<T extends string = string> = LinkBaseProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkOwnProps | "href" | "children" | "ref"> & {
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
  } = props as LinkProps & { children?: ComponentChildren }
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
  const key = "className" in rest ? "className" : "class"
  const classes = [rest[key], state?.active && activeClass, state?.exact && exactActiveClass].filter(Boolean).join(" ")
  return createElement(
    "a",
    {
      ...rest,
      ref,
      ...(classes ? { [key]: classes } : {}),
      ...linkAttributes({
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
    },
    createElement(LinkHrefContext.Provider, { value: href }, children),
  )
}

function CustomLink({ link: props, defaults }: { link: LinkProps; defaults: LinkDefaults }) {
  const slot = useLinkSlot(props, linkDefaultsOf(useContext(AppContextContext), defaults))
  return createElement(
    LinkHrefContext.Provider,
    { value: slot.href },
    (props.children as (link: LinkSlot) => ComponentChildren)(slot),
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
  const navigation = useNavigationOf(true)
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
  children?: ComponentChildren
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
        enctype: encType,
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
  const [status, setStatus] = useLocalState(store ? store.get() : IDLE_FORM_STATUS)
  useEffect(() => {
    if (!store) return
    setStatus(store.get())
    return store.subscribe(() => setStatus(store.get()))
  }, [store])
  return status
}

export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O> {
  const app = useContext(AppContextContext)
  if (!app) requireApp("useForm", HAMUR_E4401)
  const current = useContext(SubmittedContext)
  const submitted = useRef(current)
  submitted.current = current
  const form = useMemo(() => createForm(fn, { app, submitted: () => submitted.current }), [fn, app])
  const [, setVersion] = useLocalState(form.version())
  useEffect(() => {
    setVersion(form.version())
    return form.subscribe(() => setVersion(form.version()))
  }, [form])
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
  const [snapshot, setSnapshot] = useLocalState(runner.get())
  const below = useContext(FormStatusContext)
  useEffect(() => {
    setSnapshot(runner.get())
    const unlink = below
      ? below.owner.link(fn.id, runner, instance)
      : app
        ? linkActionRunner(app, fn.id, runner, instance)
        : undefined
    const stop = runner.subscribe(() => setSnapshot(runner.get()))
    return () => {
      stop()
      unlink?.()
    }
  }, [runner, app, below, fn, instance])
  const { state, pending, error, failure } = snapshot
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
  if (!route) requireApp("useRoute", HAMUR_E4401)
  return route
}

export function useResolvedPath(to: string, { relative }: { relative?: "route" } = {}): string {
  return resolveRelative(to, useRoute(), relative)
}

export function useRouter(): RouterApi {
  const router = useContext(RouterContext)
  if (!router) requireApp("useRouter", HAMUR_E4401)
  return router
}

export function useData<R extends Reads>(reads: R): DataOf<R>
export function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): RouteLoaderData<T>
export function useData(...args: unknown[]): unknown {
  if (args.length > 0) return useLevelData(args[0] as Reads)
  const data = useContext(DataContext)
  const key = useContext(EntryContext)
  if (key === null) requireApp("useData", HAMUR_E4401)
  return data[key] ?? null
}

function useLevelData(reads: Reads): unknown {
  const levels = useContext(LevelsContext)
  const id = useContext(EntryContext)
  const route = useContext(RouteContext)
  if (!levels || id === null || !route) requireApp("useData", HAMUR_E4401)
  const { tree, reads: held } = levels
  return useMemo(() => dataOfLevel("useData", reads, { tree, id, reads: held, route }), [reads, tree, id, held, route])
}

export function useRouteData<N extends RouteDataName>(name: N): RouteDataOf<N> {
  const route = useContext(RouteContext)
  const data = useContext(DataContext)
  if (!route) requireApp("useRouteData", HAMUR_E4401)
  return routeDataOf(route, data, name) as RouteDataOf<N>
}

export function useMatches(): MatchedRoute[] {
  const route = useContext(RouteContext)
  const data = useContext(DataContext)
  const reads = useContext(LevelsContext)?.reads
  if (!route) requireApp("useMatches", HAMUR_E4401)
  return useMemo(() => matchesOf(route, data, reads), [route, data, reads])
}

const isDev = (import.meta as { dev?: boolean }).dev === true
const warnedSlots = new Set<string>()

export function Outlet({ context, name }: { context?: unknown; name?: string }) {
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
  return context === undefined ? child : createElement(OutletValueContext.Provider as never, { value: context }, child)
}

export function useOutletContext<T = unknown>(): T {
  return useContext(OutletValueContext) as T
}

export function useLayoutSegments(slot?: string): string[] {
  const route = useContext(RouteContext)
  const entry = useContext(EntryContext)
  const trees = useContext(SlotsContext)?.trees
  if (!route) requireApp("useLayoutSegments", HAMUR_E4401)
  return useMemo(() => layoutSegments(route, entry, slot, trees), [route, entry, slot, trees])
}

export function useLayoutSegment(slot?: string): string | null {
  return useLayoutSegments(slot)[0] ?? null
}

export function useLayout(): { name: string | false; props: Record<string, unknown> } {
  const layout = useContext(LayoutContext)
  if (!layout) requireApp("useLayout", HAMUR_E4401)
  return layout
}

export function useMarkdownPage(): RenderEntry["markdownPage"] {
  const page = useContext(MarkdownPageContext)
  if (page === null) requireApp("useMarkdownPage", HAMUR_E4401)
  return page
}

export function ClientOnly({ children, fallback }: { children?: ComponentChildren; fallback?: ComponentChildren }) {
  const [hydrated, setHydrated] = useLocalState(false)
  useEffect(() => setHydrated(true), [])
  if (!hydrated) return fallback ?? null
  return createElement(ClientOnlyContext.Provider, { value: { fallback } }, children)
}

export { useId }

export function useHydrated(): boolean {
  const app = useApp()
  const [hydrated, setHydrated] = useLocalState(!isServer && !app.asyncData.hydrating)
  useEffect(() => {
    const sync = () => setHydrated(!app.asyncData.hydrating)
    sync()
    return app.hooks.hook("app:mounted", sync)
  }, [app])
  return hydrated
}

export function DevOnly({ children, fallback }: { children?: ComponentChildren; fallback?: ComponentChildren }) {
  return isDev ? children : (fallback ?? null)
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

const outcomes = new WeakMap<object, Settled>()
const waits = new WeakMap<object, PromiseLike<unknown>>()

function outcomeOf(promise: PromiseLike<unknown>): Settled {
  const known = settledOf(promise) ?? outcomes.get(promise)
  if (known) return known
  let wait = waits.get(promise)
  if (!wait) {
    wait = promise.then(
      (value) => void outcomes.set(promise, { status: "fulfilled", value }),
      (reason) => void outcomes.set(promise, { status: "rejected", reason }),
    )
    waits.set(promise, wait)
  }
  throw wait
}

export interface AwaitProps<T> {
  resolve: T
  fallback?: ComponentChildren
  error?: (error: Error) => ComponentChildren
  children: (value: Awaited<T>) => ComponentChildren
}

let warnedAwait = false

function Resolved<T>({ resolve, error, children }: Omit<AwaitProps<T>, "fallback">): ComponentChildren {
  const outcome: Settled = isThenable(resolve) ? outcomeOf(resolve) : { status: "fulfilled", value: resolve }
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

export function Await<T>({ fallback, ...props }: AwaitProps<T>): ComponentChildren {
  return createElement(
    Suspense,
    { fallback: fallback ?? null },
    createElement(Resolved as FunctionComponent<Omit<AwaitProps<T>, "fallback">>, props),
  )
}

export function useDeferred<T>(promise: T): Awaited<T> {
  if (!isThenable(promise)) return promise as Awaited<T>
  const outcome = outcomeOf(promise)
  if (outcome.status === "rejected") throw outcome.reason
  return outcome.value as Awaited<T>
}

export type TimeProps = TimeInput & Omit<TimeHTMLAttributes<HTMLTimeElement>, keyof TimeInput>

export function Time(props: TimeProps) {
  const app = useApp()
  const [now, setNow] = useLocalState<number | undefined>(undefined)
  const view = timeView(app, useRoute().path, props, now)
  const { interval } = view
  useEffect(() => (interval === undefined ? undefined : watchTime(interval, setNow)), [interval])
  return createElement(
    "time",
    { ...timeAttributes(props), datetime: view.iso, "data-locale": view.locale, "data-time-zone": view.timeZone },
    view.text,
  )
}

export type { LoadingIndicatorProps } from "hamur/adapter"

export function useLoadingIndicator(
  options?: LoadingIndicatorOptions,
): LoadingIndicatorState & LoadingIndicatorActions {
  const store = createLoadingIndicator(useApp(), options)
  const source = useContext(NavigationContext)
  const [state, setState] = useLocalState(store.get())
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
  useEffect(() => (source ? store.follow(source) : undefined), [store, source])
  return { ...state, start: store.start, finish: store.finish, set: store.set, clear: store.clear }
}

export function useAppUpdate(): AppUpdateState & AppUpdateActions {
  const store = createAppUpdate(useApp())
  const [state, setState] = useLocalState<AppUpdateState>(APP_UPDATE_OFF)
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
  return { ...state, check: store.check }
}

export function LoadingIndicator(props: LoadingIndicatorProps) {
  const { color, errorColor, height } = props
  const { progress, isLoading, error } = useLoadingIndicator(loadingIndicatorOptions(props))
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (element.current)
      paintLoadingIndicator(element.current, { progress, isLoading, error }, { color, errorColor, height })
  }, [progress, isLoading, error, color, errorColor, height])
  return createElement("div", { ref: element, "data-hamur-loading-indicator": "", "aria-hidden": "true" })
}

export function useRouteAnnouncer(): RouteAnnouncerState & RouteAnnouncerActions {
  const store = createRouteAnnouncer(useApp())
  const [state, setState] = useLocalState(store.get())
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
  return { ...state, set: store.set, polite: store.polite, assertive: store.assertive }
}

export function RouteAnnouncer({
  politeness,
  class: className,
  style,
}: {
  politeness?: RouteAnnouncerPoliteness
  class?: string
  style?: CSSProperties | string
  children?: ComponentChildren
}) {
  const store = createRouteAnnouncer(useApp())
  const { message, politeness: current } = useRouteAnnouncer()
  const element = useRef<HTMLDivElement>(null)
  const key = useId()
  const [, setTick] = useLocalState(0)
  const owner = store.claim(key, () => setTick((count) => count + 1))
  const styled = !!className || !!style
  useEffect(() => () => store.release(key), [store, key])
  useEffect(() => (owner ? store.mount() : undefined), [store, owner])
  useEffect(() => {
    if (owner && !styled && element.current) hideAnnouncer(element.current)
  }, [owner, styled])
  if (!owner) return createElement("div", { "aria-live": "off", "aria-atomic": "true" })
  const live = politeness ?? current
  return createElement(
    "div",
    {
      ref: element,
      id: ROUTE_ANNOUNCER_ID,
      "aria-live": live,
      "aria-atomic": "true",
      role: announcerRole(live),
      class: className,
      style,
    },
    message,
  )
}

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): Pick<
  AnnouncerState,
  "message" | "politeness"
> &
  AnnouncerActions {
  const store = createAnnouncer(useApp())
  const [state, setState] = useLocalState(store.get())
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
  const actions = useMemo(() => announcerActions(store, politeness), [store, politeness])
  return { message: state.message, politeness: state.politeness, ...actions }
}

export function Announcer() {
  const store = createAnnouncer(useApp())
  const [{ regions }, setState] = useLocalState(store.get())
  const polite = useRef<HTMLDivElement>(null)
  const assertive = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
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
  if (!app) requireApp("useApp", HAMUR_E4401)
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
  const [data, setLocal] = useLocalState(() => app.asyncData.get<T>(key)?.data)
  useEffect(() => {
    setLocal(app.asyncData.get<T>(key)?.data)
    return app.asyncData.subscribe(key, () => setLocal(app.asyncData.get<T>(key)?.data))
  }, [app, key])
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
  return useNavigationOf(false)
}

/** `useNavigation()`, or with `peeked` the same state read without counting as a read of `pending`. */
function useNavigationOf(peeked: boolean): NavigationState {
  const source = useContext(NavigationContext)
  const read = () => (source ? (peeked && source.peek?.()) || source.get() : IDLE)
  const [navigation, setNavigation] = useLocalState(read)
  useEffect(() => {
    if (!source) return
    setNavigation(read)
    return source.subscribe(() => setNavigation(read))
  }, [source])
  return navigation
}

const NOT_PENDING = { pending: false }

/** Inside a `Link`'s children, whether a navigation to that link is in flight; `{ pending: false }` anywhere else. */
export function useLinkStatus(): { pending: boolean } {
  const href = useContext(LinkHrefContext)
  const baseURL = useContext(BaseURLContext)
  const state = useNavigationOf(true)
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

/** Runs `fn` after the component mounts and each time its kept page is shown again. */
export function onPageActivated(fn: () => void): void {
  const own = useContext(ActivationContext)
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => {
    const run = () => latest.current()
    if (shown(own)) later(true, run)
    own?.on.add(run)
    return () => void own?.on.delete(run)
  }, [own])
}

/** Runs `fn` each time its kept page is hidden and when the component unmounts on screen. */
export function onPageDeactivated(fn: () => void): void {
  const own = useContext(ActivationContext)
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => {
    const run = () => latest.current()
    own?.off.add(run)
    return () => {
      own?.off.delete(run)
      if (shown(own)) later(false, run)
    }
  }, [own])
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
  const [value, setValue] = useLocalState(blocker.get())
  useLayoutEffect(() => {
    const unsubscribe = blocker.subscribe(() => setValue(blocker.get()))
    const stop = blocker.start()
    return () => (stop(), unsubscribe())
  }, [blocker])
  useLayoutEffect(() => blocker.sync())
  return value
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
  if (!store) requireApp("useSearch", HAMUR_E4401)
  const read = () => (select ? select(store.get()) : store.get())
  const latest = useRef(read)
  latest.current = read
  const shown = useRef<unknown>(undefined)
  const next = read()
  if (shown.current === undefined || !equalSearch(shown.current, next)) shown.current = next
  const [, force] = useLocalState(0)
  useEffect(
    () => store.subscribe(() => !equalSearch(shown.current, latest.current()) && force((count) => count + 1)),
    [store],
  )
  const set = useCallback<SetSearch>(
    (change, { replace = true } = {}) => {
      const update = { query: (prev: RouteValue["search"]) => (typeof change === "function" ? change(prev) : change) }
      return replace ? store.router().replace(update) : store.router().navigate(update)
    },
    [store],
  )
  return useMemo(() => ({ value: shown.current as S, set }), [shown.current, set])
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

export function useOnline(): boolean {
  const [online, setOnline] = useLocalState(true)
  useEffect(() => {
    setOnline(isOnline())
    return subscribeOnline(setOnline)
  }, [])
  return online
}

export function useSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): [T, (value: T) => void] {
  const state = useMemo(() => syncedState(key, initial, options), [key, options.room])
  const [value, setValue] = useLocalState<T>(initial)
  useEffect(() => {
    setValue(() => state.get())
    return state.subscribe((next) => setValue(() => next))
  }, [state])
  return [value, state.set]
}

export function useOptimistic<T, A = PendingRun>(value: T, reduce: (current: T, pending: A[]) => T): T {
  const app = useContext(AppContextContext)
  const source = useMemo(() => optimisticSource(app), [app])
  const [pending, setPending] = useLocalState(source.get)
  useEffect(() => {
    setPending(() => source.get())
    return source.subscribe(() => setPending(() => source.get()))
  }, [source])
  return pending.length ? reduce(value, pending as unknown as A[]) : value
}

export function useError(): RouteError | undefined
export function useError(): ErrorPageProps | undefined {
  const { store, initial } = useContext(ErrorContext)
  const [, setStored] = useLocalState(store?.get())
  useEffect(() => {
    if (!store) return
    setStored(store.get())
    return store.subscribe(() => setStored(store.get()))
  }, [store])
  return store?.get() ?? initial
}

export interface ErrorBoundaryProps {
  fallback: (props: ErrorBoundaryFallbackProps) => ComponentChildren
  children?: ComponentChildren
}

interface BoundaryRecord {
  name: string
  message: string
}

const recordError = ({ name, message }: BoundaryRecord) => Object.assign(new Error(message), { name })

/** Gives its boundary an id and the app; on the client a boundary that failed in the server HTML hydrates the fallback with the server's error. */
function BoundaryChildren({ boundary, children }: { boundary: ErrorBoundary; children?: ComponentChildren }) {
  const key = `$boundary:${useId()}`
  const app = useContext(AppContextContext)
  boundary.key = key
  boundary.app = app
  const seeded = isServer ? undefined : app?.state?.get<BoundaryRecord>(key)
  useLayoutEffect(() => {
    if (!seeded) return
    app!.state.set(key, undefined)
    boundary.setState({ failed: true, error: recordError(seeded) })
  }, [])
  return seeded ? boundary.props.fallback({ error: recordError(seeded), reset: boundary.reset }) : children
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, { failed: boolean; error: unknown }> {
  state = { failed: false, error: undefined as unknown }
  key: string | undefined
  app: AppContext | null = null

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error }
  }

  reset = () => this.setState({ failed: false, error: undefined })

  render() {
    if (!this.state.failed) return createElement(BoundaryChildren, { boundary: this, children: this.props.children })
    if (isServer && this.app) {
      const error = (this.state.error = publicError(this.app, this.state.error))
      if (this.key && error instanceof Error)
        this.app.state?.set(this.key, { name: error.name, message: error.message })
    }
    return this.props.fallback({ error: this.state.error, reset: this.reset })
  }
}

export interface ClientFallbackProps {
  fallback?: ComponentChildren
  keepFallback?: boolean
  onSsrError?: (error: unknown) => unknown
  children?: ComponentChildren
}

/** Gives its boundary an id and the app; on the client a boundary the server rendered as its fallback hydrates it, then renders the children fresh. */
function FallbackChildren({ boundary, children }: { boundary: ClientFallback; children?: ComponentChildren }) {
  const id = useId()
  boundary.id = id
  boundary.app = useContext(AppContextContext)
  const [rendered] = useLocalState(() => !isServer && clientFallbackIds.has(id))
  const [fresh, setFresh] = useLocalState(false)
  useLayoutEffect(() => {
    if (!rendered) return
    clientFallbackIds.delete(id)
    setFresh(true)
  }, [])
  if (rendered && !fresh) return boundary.props.fallback ?? null
  return rendered && boundary.props.keepFallback
    ? createElement(Suspense, { fallback: boundary.props.fallback ?? null }, children)
    : children
}

/** A throw in `children` during SSR renders `fallback` in the HTML; the browser renders `children` again from scratch. */
export class ClientFallback extends Component<ClientFallbackProps, { failed: boolean; error: unknown }> {
  state = { failed: false, error: undefined as unknown }
  id: string | undefined
  app: AppContext | null = null

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error }
  }

  render() {
    if (!this.state.failed) return createElement(FallbackChildren, { boundary: this, children: this.props.children })
    if (isServer && this.app && this.id) clientFallback(this.app, this.id, this.state.error, this.props.onSsrError)
    return this.props.fallback ?? null
  }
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

const isServer = typeof window === "undefined"

function useHeadOnServer(head: Head, input: HeadInput, options?: { server: true }): void {
  const entry = useRef<HeadEntry | undefined>(undefined)
  if (entry.current) entry.current.patch(input)
  else entry.current = head.push(input, options)
}

function useClientHead(head: Head, input: HeadInput): void {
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
  if (!head) requireApp("useHead", HAMUR_E4401)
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

type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number]
type HeadAttrsProps = Record<string, string>

export function HeadTitle({ title, template }: { title: string; template?: string }): null {
  useHead({ title, titleTemplate: template })
  return null
}

export const HeadMeta: FunctionComponent<HeadProps<"meta">> = (props) => {
  useHead({ meta: [{ ...(props as HeadProps<"meta">) }] })
  return null
}

export const HeadLink: FunctionComponent<HeadProps<"link">> = (props) => {
  useHead({ link: [{ ...(props as HeadProps<"link">) }] })
  return null
}

export const HeadScript: FunctionComponent<HeadProps<"script">> = (props) => {
  useHead({ script: [{ ...(props as HeadProps<"script">) }] })
  return null
}

export const HeadStyle: FunctionComponent<HeadProps<"style">> = (props) => {
  useHead({ style: [{ ...(props as HeadProps<"style">) }] })
  return null
}

export const HtmlAttrs: FunctionComponent<HeadAttrsProps> = (props) => {
  useHead({ htmlAttrs: { ...(props as HeadAttrsProps) } })
  return null
}

export const BodyAttrs: FunctionComponent<HeadAttrsProps> = (props) => {
  useHead({ bodyAttrs: { ...(props as HeadAttrsProps) } })
  return null
}

export function useServerHead(input: ServerHeadInput): void {
  if (!isServer) return
  const head = useContext(HeadContext)
  if (!head) requireApp("useServerHead", HAMUR_E4401)
  useHeadOnServer(head, input, { server: true })
}

export function useServerSeoMeta(input: ServerSeoMetaInput): void {
  if (isServer) useServerHead(seoMetaToHead(input))
}

export function useState<T>(key: StateKey<T>): [T, (value: T | ((previous: T) => T)) => void]
export function useState<T>(key: string, init?: T | (() => T)): [T, (value: T | ((previous: T) => T)) => void]
export function useState<T>(...args: unknown[]): [T, (value: T | ((previous: T) => T)) => void] {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const state = useContext(StateContext)
  if (!state) requireApp("useState", HAMUR_E4401)
  state.use(key, init)
  const [value, setValue] = useLocalState(() => state.get<T>(key) as T)
  useEffect(() => {
    setValue(state.get<T>(key) as T)
    return state.subscribe(key, () => setValue(state.get<T>(key) as T))
  }, [state, key])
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
  const [value, setValue] = useLocalState(() => cookie.get())
  useEffect(() => {
    setValue(() => cookie.get())
    return cookie.subscribe((next) => setValue(() => next))
  }, [cookie])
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
  const read = (): AsyncDataEntry<T> =>
    store.get<T>(key) ?? { data: init?.() as T | undefined, error: undefined, status: "idle", promise: undefined }
  const created = useRef<string | undefined>(undefined)
  if (created.current !== key) {
    created.current = key
    keepCached(app, key, getCachedData)
    const started = store.fetch<T, R>(key, handler, {
      ...settings,
      cached: getCachedData(key, app, { cause: "initial" }),
    })
    if (isServer && started.status === "pending") markWaiting(store)
  }
  const [state, setState] = useLocalState(() => ({ key, entry: read() }))
  // A layout effect runs in the commit that unmounts the key's previous user, so the entry is never purged in between.
  useLayoutEffect(() => {
    const sync = () =>
      setState((previous) =>
        previous.key === key && previous.entry === store.get(key) ? previous : { key, entry: read() },
      )
    const unsubscribe = store.subscribe(key, sync)
    sync()
    return unsubscribe
  }, [store, key])
  const entry = state.key === key ? state.entry : read()
  const latest = useRef({ handler, settings, getCachedData })
  latest.current = { handler, settings, getCachedData }
  const again = (cause: GetCachedDataCause) =>
    refreshCached(app, key, latest.current.handler, latest.current.settings, latest.current.getCachedData, cause)
  const refresh = useCallback(() => again("refresh:manual"), [app, key])
  useEffect(() => store.onRefresh(key, () => again("refresh:hook")), [store, key])
  const first = useRef(true)
  useEffect(() => {
    if (first.current) first.current = false
    else void again("watch")
  }, watch || [])
  const clear = () => clearAsyncData(app, key)
  return {
    data: entry.data as PickFrom<T, K> | D,
    error: entry.error,
    status: entry.status,
    pending: isPending(app, entry),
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
