/// <reference path="./webmcp.d.ts" />
import type { NavigateOptions } from "hamur/adapter"
import {
  Errored,
  Loading,
  createComponent,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  merge,
  omit,
  onCleanup,
  onSettled,
  untrack,
  useContext,
} from "solid-js"
import { markdownPageOf, reportWebVitals, syncedState } from "hamur/app"
import type { SyncedStateOptions } from "hamur/app"
import type { Accessor, Component, Setter } from "solid-js"
import type { AppHooks, WebVitalMetric } from "hamur/app"
import { whenAppReady } from "hamur/adapter"
import { dynamic, isServer } from "@solidjs/web"
import type { JSX } from "@solidjs/web"
import { clientFallback } from "hamur/adapter"
import { clientFallbackIds } from "hamur/adapter"
import {
  TIME_PROPS,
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
  settledOf,
} from "hamur/adapter"
import type {
  Settled,
  AnnouncerActions,
  AnnouncerPoliteness,
  RouteAnnouncerActions,
  RouteAnnouncerPoliteness,
  LoadingIndicatorActions,
  LoadingIndicatorProps,
  LoadingIndicatorOptions,
  TimeInput,
} from "hamur/adapter"
import { diagnosticURL, prehydrate } from "hamur/adapter"
import type { DiagnosticCode, RenderEntry } from "hamur/adapter"
import {
  clearAsyncData,
  createForm,
  enhance,
  navigateTo,
  redirect,
  useCookie as useCookieRef,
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
  layoutOf,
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
  isQueryLocation,
  formAttributes,
  linkAttributes,
  linkState,
  warnRemovedLinkProps,
  relativeTarget,
  resolveRelative,
  checkTransitionName,
  optimisticSource,
  navigationHook,
  navigationBlocker,
  routeGuard,
  createBlocker,
  registerSnapshot,
  setLinkState,
  linkDefaultsOf,
  linkPrefetchProps,
} from "hamur/adapter"
import type { LinkDefaults, LinkSlot, Navigation, UseLinkOptions } from "hamur/adapter"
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
  NavigationBlocker,
  NavigationGuard,
  RouteGuardKind,
  Blocker,
  ShouldBlock,
  UseBlockerOptions,
  SnapshotOptions,
} from "hamur/adapter"
import type { FieldsOf, HamurLinkProps, HandlerFormInstance } from "hamur/app"
import { linkPending } from "hamur/adapter"
import type {
  AppContext,
  FormSubmitArgs,
  PendingRun,
  PickFrom,
  RouteLocation,
  AsyncDataOptions,
  ClientRuntimeConfig,
  SiteConfig,
  ErrorPageProps,
  FetchData,
  AsyncDataStatus,
  CookieRef,
  HeadInput,
  HeadSafeInput,
  SeoMetaInput,
  UseCookieOptions,
  HamurError,
  DataOf,
  Reads,
} from "hamur/app"
import {
  asyncDataArguments,
  asyncDataKey,
  stateArguments,
  isHandlerReference,
  isPending,
  markWaiting,
  resolveCallOptions,
} from "hamur/adapter"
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
import { defaultGetCachedData, fetchSlots, handlerSlots, keepCached, refreshCached, valueOf } from "hamur/adapter"
import { later, shown } from "hamur/adapter"
import { ClientOnlyContext } from "./client-component.ts"
import {
  ActivationContext,
  AppContext as AppStateContext,
  NeverHydratedContext,
  ErrorScope,
  FormStatusContext,
  LevelContext,
  LinkHrefContext,
  OutletValueContext,
  detachedHref,
  Outlet as OutletComponent,
  errorOf,
  originalOf,
  useAppState,
} from "./context.ts"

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
  resolveLinkTarget,
  equalSearch,
  isOnline,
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
export const Outlet = OutletComponent as (props?: { context?: unknown; name?: string }) => JSX.Element

/** The elements the adapter's own components render, each a constant tag. */
const element = (tag: string) => dynamic(() => tag, { static: true }) as Component<Record<string, unknown>>
const Anchor = element("a")
const FormElement = element("form")
const TimeElement = element("time")
const Div = element("div")
const Main = element("main")
const H1 = element("h1")
const P = element("p")
const Pre = element("pre")

/** The value of an outside store, read again at the first settle and kept current until the owner is disposed. */
function external<T>(get: () => T, subscribe: (listener: () => void) => () => void): Accessor<T> {
  const [value, setValue] = createSignal<T>(() => get())
  onSettled(() => {
    setValue(() => get())
    return subscribe(() => setValue(() => get()))
  })
  return value
}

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
  /** A function renders the link itself: it is given the `LinkSlot` and `Link` renders only what it returns; a function literal given as the child (a data property, not a getter) is the one detected, so no child is evaluated twice. */
  children?: JSX.Element | ((link: LinkSlot) => JSX.Element)
}

interface LinkBaseProps extends Record<string, unknown>, LinkOwnProps {}

/** `T` is the string `to`, which is checked against the route table. */
export type LinkProps<T extends string = string> = LinkBaseProps &
  Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkOwnProps | "href" | "children"> & {
    to: CheckedTarget<T> | RouteLocation
  }

const NO_DEFAULTS: LinkDefaults = {}

function linkElement(props: LinkProps, defaults: LinkDefaults): JSX.Element {
  const own = Object.getOwnPropertyDescriptor(props, "children")
  return createComponent(typeof own?.value === "function" ? CustomLink : AnchorLink, { link: props, defaults })
}

export function Link<T extends string = string>(props: LinkProps<T>): JSX.Element {
  return linkElement(props as LinkProps, NO_DEFAULTS)
}

/** A `Link` with `defaults` over `app.link`; a prop of the element wins. */
export function defineLink(defaults: LinkDefaults): typeof Link {
  return ((props: LinkProps) => linkElement(props, defaults)) as typeof Link
}

export interface NavigateProps<T extends string = string> {
  to: CheckedTarget<T, false> | RouteLocation
  replace?: boolean
  /** Navigation state kept in the history entry; the target reads it as `useRoute().state`. A first request is answered with a 302, which carries none. */
  state?: NavigateOptions["state"]
}

/** Navigates to `to` once after mount; during SSR it throws the redirect `navigateTo` throws there. */
export function Navigate<T extends string = string>(props: NavigateProps<T>): JSX.Element {
  if (typeof document === "undefined") throw redirect<string>(props.to as string | RouteLocation)
  onSettled(
    () => void navigateTo<string>(props.to as string | RouteLocation, { replace: props.replace, state: props.state }),
  )
  return null
}

/** The `LinkSlot` of a link to `to`, for an element that renders its own `<a>`; `to` and `options` may be accessors. `app.link` sets its defaults. */
export function useLink<T extends string = string>(
  to: CheckedTarget<T> | RouteLocation | Accessor<CheckedTarget<T> | RouteLocation>,
  options?: UseLinkOptions | Accessor<UseLinkOptions>,
): Accessor<LinkSlot> {
  const given = (): UseLinkOptions => (typeof options === "function" ? options() : options) ?? {}
  const value = (key: PropertyKey) =>
    key === "to" ? (typeof to === "function" ? to() : to) : (given() as Record<PropertyKey, unknown>)[key]
  const own = (key: PropertyKey) => key === "to" || Object.hasOwn(given(), key)
  // A proxy, so every option and registry prop stays an accessor read when used, as Solid props are.
  const props = new Proxy(
    {},
    {
      get: (_, key) => value(key),
      has: (_, key) => own(key),
      ownKeys: () => ["to", ...Reflect.ownKeys(given()).filter((key) => key !== "to")],
      getOwnPropertyDescriptor: (_, key) =>
        own(key) ? { configurable: true, enumerable: true, get: () => value(key) } : undefined,
    },
  )
  return linkSlotOf(props as unknown as LinkProps, NO_DEFAULTS)
}

function linkParts(props: LinkProps) {
  const base = useContext(AppStateContext)
  const level = useContext(LevelContext)
  untrack(() => warnRemovedLinkProps(props))
  const given = createMemo(() => props.to)
  const resolved = createMemo(() => {
    const searched = base
      ? searchTarget(
          relativeTarget(given(), (level ?? { state: base }).state().route, props.relative),
          base().route,
          props.query,
        )
      : given()
    return resolveLinkTarget(base?.().app, searched, props, base?.().href, props.external)
  })
  const target = () => resolved().to
  const href = createMemo(() => (base ? base().href(target()) : detachedHref(target())))
  const state = createMemo(() =>
    base
      ? linkState(
          typeof target() === "string" ? (target() as string) : withoutBase(href(), base().baseURL),
          base().route,
        )
      : { active: false, exact: false },
  )
  return { base, target, href, state }
}

function AnchorLink(own: { link: LinkProps; defaults: LinkDefaults }): JSX.Element {
  const props = own.link
  const { base, href, state } = linkParts(props)
  const app = base ? untrack(base).app : undefined
  const kept = resolveLinkTarget(app, "/", props, undefined, true).props
  const owned = Object.keys(props).filter((name) => !(name in kept))
  const rest = omit(
    props,
    "to",
    "href",
    "query",
    "state",
    "relative",
    "mask",
    "unmaskOnReload",
    "viewTransition",
    "replace",
    "prefetch",
    "prefetchOn",
    "noPrefetch",
    "activeClass",
    "exactActiveClass",
    "pendingClass",
    "ariaCurrentValue",
    "external",
    "noRel",
    "prefetchedClass",
    "scroll",
    "keepFocus",
    "prefetchDelay",
    "onBeforeNavigate",
    "children",
    ...(owned as never[]),
  )
  const d = linkDefaultsOf(app, own.defaults)
  const classes = () => {
    const { active, exact } = state()
    return (
      [
        rest.class,
        active && (props.activeClass ?? d.activeClass),
        exact && (props.exactActiveClass ?? d.exactActiveClass),
      ]
        .filter(Boolean)
        .join(" ") || undefined
    )
  }
  const written = () =>
    linkAttributes({
      href: href(),
      external: props.external,
      ...linkPrefetchProps(props, d),
      replace: props.replace,
      viewTransition: props.viewTransition,
      pendingClass: props.pendingClass ?? d.pendingClass,
      trim: !!props.query || isQueryLocation(props.to),
      mask: props.mask === undefined ? undefined : base ? base().href(props.mask) : detachedHref(props.mask),
      unmaskOnReload: props.unmaskOnReload,
      ariaCurrent: rest["aria-current"] === undefined && state().exact ? (props.ariaCurrentValue ?? "page") : undefined,
      rel: rest.rel,
      target: rest.target,
      noRel: props.noRel,
      prefetchedClass: props.prefetchedClass ?? d.prefetchedClass,
      scroll: props.scroll,
      keepFocus: props.keepFocus,
      prefetchDelay: props.prefetchDelay ?? d.prefetchDelay,
      externalRelAttribute: d.externalRelAttribute,
    })
  let anchor: HTMLAnchorElement | undefined
  createEffect(
    () => [props.state, props.onBeforeNavigate] as const,
    ([entryState, before]) => {
      const element = anchor
      if (!element || (entryState === undefined && !before)) return
      setLinkState(element, entryState, before ? (nav) => props.onBeforeNavigate?.(nav) : undefined)
      return () => setLinkState(element, undefined)
    },
  )
  return createComponent(
    Anchor,
    merge(
      rest,
      {
        ref(element: HTMLAnchorElement) {
          anchor = element
          if (typeof rest.ref === "function") (rest.ref as (element: HTMLAnchorElement) => void)(element)
        },
        get children() {
          return createComponent(LinkHrefContext, {
            value: href,
            get children() {
              return props.children as JSX.Element
            },
          })
        },
      },
      written,
      // Solid's server renderer writes `class=""` for any `class` key, so the key exists only when there is a class.
      isServer && !classes()
        ? {}
        : {
            get class() {
              return classes()
            },
          },
    ),
  )
}

function linkSlotOf(props: LinkProps, defaults: LinkDefaults): Accessor<LinkSlot> {
  const { base, target, href, state } = linkParts(props)
  const d = linkDefaultsOf(base ? untrack(base).app : undefined, defaults)
  const router = base ? useRouter() : null
  const navigation = base ? navigationSignal(true) : undefined
  return createMemo(() => {
    const { active, exact } = state()
    return createLinkSlot({
      href: href(),
      to: target(),
      attrs: linkAttributes({
        href: href(),
        external: props.external,
        ...linkPrefetchProps(props, d),
        replace: props.replace,
        viewTransition: props.viewTransition,
        pendingClass: props.pendingClass ?? d.pendingClass,
        trim: !!props.query || isQueryLocation(props.to),
        mask: props.mask === undefined ? undefined : base ? base().href(props.mask) : detachedHref(props.mask),
        unmaskOnReload: props.unmaskOnReload,
        ariaCurrent: exact ? (props.ariaCurrentValue ?? "page") : undefined,
        rel: props.rel,
        target: props.target,
        noRel: props.noRel,
        prefetchedClass: props.prefetchedClass ?? d.prefetchedClass,
        scroll: props.scroll,
        keepFocus: props.keepFocus,
        prefetchDelay: props.prefetchDelay ?? d.prefetchDelay,
        externalRelAttribute: d.externalRelAttribute,
      }),
      active,
      exact,
      pending: !!navigation && linkPending(href(), navigation(), base?.().baseURL),
      external: props.external,
      options: {
        replace: props.replace,
        state: props.state,
        mask: props.mask,
        unmaskOnReload: props.unmaskOnReload,
        viewTransition: props.viewTransition,
        scroll: props.scroll === false ? false : undefined,
        keepFocus: props.keepFocus,
      },
      router,
    })
  })
}

function CustomLink(own: { link: LinkProps; defaults: LinkDefaults }): JSX.Element {
  const props = own.link
  const slot = linkSlotOf(props, own.defaults)
  return createComponent(LinkHrefContext, {
    value: () => slot().href,
    get children() {
      return (props.children as (link: LinkSlot) => JSX.Element)(slot())
    },
  })
}

export function useRoute<N extends RouteName>(name: N): Accessor<RouteFor<N>>
export function useRoute<N extends RouteName = never>(): Accessor<RouteFor<N>>
export function useRoute(): Accessor<RouteValue>
export function useRoute(name?: string): Accessor<RouteValue> {
  const state = useAppState("useRoute")
  const level = useContext(LevelContext)
  return () => (level ?? { state }).state().route
}

export function useResolvedPath(
  to: string | Accessor<string>,
  { relative }: { relative?: "route" } = {},
): Accessor<string> {
  const route = useRoute()
  return () => resolveRelative(typeof to === "function" ? to() : to, route(), relative)
}

export function useRouter(): RouterApi {
  const state = useAppState("useRouter")
  return new Proxy({} as RouterApi, {
    get(_, name) {
      const router = state().router
      const value = Reflect.get(router, name)
      return typeof value === "function" ? value.bind(router) : value
    },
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
  children?: JSX.Element
}

export type FormProps<N extends string = string> = FormBaseProps &
  /** A server function posts to this page with `?_fn=<id>`. */
  (
    | { action: ((...args: never[]) => unknown) & { readonly url: string }; method?: "post" }
    | { action?: string | (RouteLocation & { name: N }); method?: "get" }
  )

export function Form<N extends string = string>(props: FormProps<N>): JSX.Element {
  const rest = omit(
    props,
    "action",
    "method",
    "encType",
    "replace",
    "reset",
    "reloadDocument",
    "refresh",
    "instance",
    "restore",
    "scroll",
    "keepFocus",
    "viewTransition",
    "onSubmit",
    "children",
  )
  assertFormMethod(props.action, props.method)
  const base = useContext(AppStateContext)
  let element: HTMLFormElement | undefined
  const status = createFormStatus()
  onSettled(() =>
    enhance(element!, {
      onSubmit: (args) => {
        status.submitted(args.formData)
        props.onSubmit?.(args)
      },
      ...(typeof props.action === "function" && base
        ? {
            call: (input: Record<string, unknown>, formData: FormData) =>
              runFunctionForm(
                untrack(base).app,
                props.action as never,
                input,
                formData,
                () => untrack(base).router.refresh(),
                status,
                { refresh: props.refresh, instance: props.instance },
              ),
          }
        : {}),
    }),
  )
  const target = () => {
    const action = props.action
    if (typeof action === "function")
      return functionFormAction(
        action as never,
        base ? base().href(base().route.fullPath.replace(/#.*$/, "")) : "/",
        props.instance,
      )
    if (action !== undefined) return base ? base().href(action) : detachedHref(action)
    return base ? base().href(base().route.fullPath.replace(/#.*$/, "")) : undefined
  }
  return createComponent(FormStatusContext, {
    value: status,
    get children() {
      return createComponent(
        FormElement,
        merge(rest, {
          ref(node: HTMLFormElement) {
            element = node
            ;(rest.ref as ((node: HTMLFormElement) => void) | undefined)?.(node)
          },
          get method() {
            return typeof props.action === "function" ? "post" : "get"
          },
          get action() {
            return target()
          },
          get enctype() {
            return props.encType
          },
          "data-hamur-form": "",
          get "data-hamur-replace"() {
            return props.replace ? "" : undefined
          },
          get "data-hamur-reset"() {
            return props.reset ? "" : undefined
          },
          get "data-hamur-reload"() {
            return props.reloadDocument ? "" : undefined
          },
          get "data-hamur-refresh"() {
            return props.refresh === false ? "false" : undefined
          },
          get "data-hamur-restore"() {
            return props.restore === false ? "false" : undefined
          },
          get "data-hamur-scroll"() {
            return formAttributes(props)["data-hamur-scroll"]
          },
          get "data-hamur-keepfocus"() {
            return formAttributes(props)["data-hamur-keepfocus"]
          },
          get "data-hamur-view-transition"() {
            return formAttributes(props)["data-hamur-view-transition"]
          },
          get children() {
            return props.children
          },
        }),
      )
    },
  })
}

export function useFormStatus(): {
  pending: Accessor<boolean>
  data: Accessor<FormData | null>
  action: Accessor<string | null>
} {
  const store = useContext(FormStatusContext)
  const status: Accessor<FormStatus> = store ? external(store.get, store.subscribe) : () => IDLE_FORM_STATUS
  return { pending: () => status().pending, data: () => status().data, action: () => status().action }
}

interface UseFormInstance<I, O> {
  readonly fields: FieldsOf<I>
  pending: Accessor<boolean>
  result: Accessor<O | undefined>
}

export function useForm<I, O>(
  fn: Handler<I, O>,
): UseFormInstance<I, O> & { for(key: string | number): UseFormInstance<I, O> } {
  const read = useAppState("useForm")
  const [version, setVersion] = createSignal(0)
  const form = createForm(fn, { app: untrack(read).app, submitted: () => untrack(read), track: version })
  onSettled(() => form.subscribe(() => setVersion(form.version())))
  const accessors = (instance: HandlerFormInstance<I, O>) => ({
    get fields() {
      return instance.fields
    },
    pending: () => instance.pending,
    result: () => instance.result,
  })
  return { ...accessors(form), for: (key) => accessors(form.for(key)) }
}

export function useAction<I, O>(
  fn: Handler<I, O>,
  options: ActionOptions<O> & { instance?: string | number } = {},
): {
  run: ActionRunner<I, O>["run"]
  state: Accessor<ActionValue<O> | undefined>
  pending: Accessor<boolean>
  error: Accessor<HamurError | undefined>
  failure: Accessor<FailureOf<O> | undefined>
  reset(): void
} {
  const router = useRouter()
  const app = untrack(useAppState("useAction")).app
  const below = useContext(FormStatusContext)
  const { handlerState } = untrack(useAppState("useAction"))
  const { instance } = options
  const runner = createActionRunner(fn, {
    app,
    instance,
    options: () => options,
    refresh: () => router.refresh(),
    restored: restoredResult<O>(handlerState, fn.id, instance),
  })
  const snapshot = external(runner.get, runner.subscribe)
  onSettled(() => (below ? below.owner.link(fn.id, runner, instance) : linkActionRunner(app, fn.id, runner, instance)))
  return {
    run: runner.run,
    reset: runner.reset,
    state: () => snapshot().state,
    pending: () => snapshot().pending,
    error: () => snapshot().error,
    failure: () => snapshot().failure,
  }
}

export function ClientOnly(props: { children?: JSX.Element; fallback?: JSX.Element }): JSX.Element {
  const [hydrated, setHydrated] = createSignal(false)
  onSettled(() => {
    setHydrated(true)
  })
  return createMemo(() =>
    hydrated()
      ? createComponent(ClientOnlyContext, {
          value: {
            get fallback() {
              return props.fallback ?? null
            },
          },
          get children() {
            return props.children
          },
        })
      : (props.fallback ?? null),
  ) as unknown as JSX.Element
}

export function useId(): string {
  return createUniqueId()
}

export function useHydrated(): Accessor<boolean> {
  const app = useApp()
  const [hydrated, setHydrated] = createSignal(!isServer && !app.asyncData.hydrating)
  onSettled(() => {
    setHydrated(!app.asyncData.hydrating)
    return app.hooks.hook("app:mounted", () => {
      setHydrated(true)
    })
  })
  return hydrated
}

export interface ClientFallbackProps {
  fallback?: JSX.Element
  keepFallback?: boolean
  onSsrError?: (error: unknown) => unknown
  children?: JSX.Element
}

/** A throw in `children` during SSR renders `fallback` in the HTML; the browser renders `children` again from scratch. */
export function ClientFallback(props: ClientFallbackProps): JSX.Element {
  const id = createUniqueId()
  const app = isServer ? useContext(AppStateContext)?.().app : undefined
  const rendered = !isServer && clientFallbackIds.delete(id)
  let retried = false
  return createComponent(Errored, {
    fallback: (error: Accessor<unknown>, reset: () => void) => {
      if (app) clientFallback(app, id, originalOf(untrack(error)), props.onSsrError)
      else if (rendered && !retried) {
        retried = true
        queueMicrotask(reset)
      }
      return props.fallback ?? null
    },
    get children() {
      return rendered && props.keepFallback
        ? createComponent(Loading, {
            get fallback() {
              return props.fallback
            },
            get children() {
              return props.children
            },
          })
        : props.children
    },
  })
}

export function DevOnly(props: { children?: JSX.Element; fallback?: JSX.Element }): JSX.Element {
  return ((import.meta as { dev?: boolean }).dev === true ? props.children : (props.fallback ?? null)) as JSX.Element
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

export interface AwaitProps<T> {
  resolve: T
  fallback?: JSX.Element
  error?: (error: Error) => JSX.Element
  children: (value: Awaited<T>) => JSX.Element
}

let warnedAwait = false

function showOutcome<T>(props: Omit<AwaitProps<T>, "fallback">, outcome: Settled): JSX.Element {
  if (outcome.status === "rejected") {
    if (props.error) return props.error(outcome.reason as Error)
    throw outcome.reason
  }
  if (typeof props.children !== "function") {
    if ((import.meta as { dev?: boolean }).dev === true && !warnedAwait) {
      warnedAwait = true
      console.warn("Await has nothing to render for its value")
    }
    return undefined
  }
  return props.children(outcome.value as Awaited<T>)
}

const settledNow = (value: unknown): Settled | undefined =>
  isThenable(value) ? settledOf(value) : { status: "fulfilled", value }

const settle = (value: unknown): Settled | Promise<Settled> =>
  settledNow(value) ??
  Promise.resolve(value).then(
    (fulfilled): Settled => ({ status: "fulfilled", value: fulfilled }),
    (reason): Settled => ({ status: "rejected", reason }),
  )

/** An async memo under `Loading`, so the server streams the fallback and the client hydrates the settled outcome; a settled value renders in place on both sides. */
export function Await<T>(props: AwaitProps<T>): JSX.Element {
  return createComponent(Loading, {
    get fallback() {
      return props.fallback
    },
    // Without it the page of a navigation, whose value is on its way, would wait behind the old one.
    get on() {
      return props.resolve
    },
    get children() {
      const outcome = createMemo(() => settle(props.resolve))
      return createMemo(() => {
        const settled = outcome()
        return untrack(() => showOutcome(props, settled))
      }) as unknown as JSX.Element
    },
  })
}

export function useDeferred<T>(promise: T): Accessor<Awaited<T> | undefined> {
  const outcome = settledNow(promise)
  if (outcome) {
    return () => {
      if (outcome.status === "rejected") throw outcome.reason
      return outcome.value as Awaited<T>
    }
  }
  return createMemo(() => Promise.resolve(promise) as Promise<Awaited<T>>)
}

export type TimeProps = TimeInput & Omit<JSX.HTMLAttributes<HTMLTimeElement>, keyof TimeInput>

export function Time(props: TimeProps): JSX.Element {
  const rest = omit(props, ...TIME_PROPS)
  const app = useApp()
  const route = useRoute()
  const [now, setNow] = createSignal<number>()
  const view = createMemo(() =>
    timeView(
      app,
      route().path,
      Object.fromEntries(TIME_PROPS.map((name) => [name, props[name]])) as unknown as TimeInput,
      now(),
    ),
  )
  createEffect(
    () => view().interval,
    (every) => (every === undefined ? undefined : watchTime(every, setNow)),
  )
  return createComponent(
    TimeElement,
    merge(rest, {
      get datetime() {
        return view().iso
      },
      get "data-locale"() {
        return view().locale
      },
      get "data-time-zone"() {
        return view().timeZone
      },
      get children() {
        return view().text
      },
    }),
  )
}

export type { LoadingIndicatorProps } from "hamur/adapter"

export function useLoadingIndicator(
  options?: LoadingIndicatorOptions,
): { progress: Accessor<number>; isLoading: Accessor<boolean>; error: Accessor<boolean> } & LoadingIndicatorActions {
  const store = createLoadingIndicator(useApp(), options)
  const navigation = untrack(useAppState("useLoadingIndicator")).navigation
  const [state, setState] = createSignal(store.get())
  onSettled(() => {
    setState(() => store.get())
    const unsubscribe = store.subscribe(() => setState(() => store.get()))
    const unfollow = store.follow(navigation)
    return () => {
      unsubscribe()
      unfollow()
    }
  })
  return {
    progress: () => state().progress,
    isLoading: () => state().isLoading,
    error: () => state().error,
    start: store.start,
    finish: store.finish,
    set: store.set,
    clear: store.clear,
  }
}

export function useAppUpdate(): { [K in keyof AppUpdateState]: Accessor<AppUpdateState[K]> } & AppUpdateActions {
  const store = createAppUpdate(useApp())
  const [state, setState] = createSignal<AppUpdateState>(APP_UPDATE_OFF)
  onSettled(() => {
    setState(() => store.get())
    return store.subscribe(() => setState(() => store.get()))
  })
  return {
    available: () => state().available,
    buildId: () => state().buildId,
    time: () => state().time,
    check: store.check,
  }
}

export function LoadingIndicator(props: LoadingIndicatorProps): JSX.Element {
  const indicator = useLoadingIndicator(untrack(() => loadingIndicatorOptions(props)))
  let element: HTMLElement | undefined
  createEffect(
    () => ({
      state: { progress: indicator.progress(), isLoading: indicator.isLoading(), error: indicator.error() },
      style: { color: props.color, errorColor: props.errorColor, height: props.height },
    }),
    ({ state, style }) => {
      if (element) paintLoadingIndicator(element, state, style)
    },
  )
  return createComponent(Div, {
    "data-hamur-loading-indicator": "",
    "aria-hidden": "true",
    ref: (node: HTMLElement) => (element = node),
  })
}

export function useRouteAnnouncer(): {
  message: Accessor<string>
  politeness: Accessor<RouteAnnouncerPoliteness>
} & RouteAnnouncerActions {
  const store = createRouteAnnouncer(useApp())
  const [state, setState] = createSignal(store.get())
  onSettled(() => {
    setState(() => store.get())
    return store.subscribe(() => setState(() => store.get()))
  })
  return {
    message: () => state().message,
    politeness: () => state().politeness,
    set: store.set,
    polite: store.polite,
    assertive: store.assertive,
  }
}

export function RouteAnnouncer(props: {
  politeness?: RouteAnnouncerPoliteness
  class?: string
  style?: string | JSX.CSSProperties
}): JSX.Element {
  const store = createRouteAnnouncer(useApp())
  const announcer = useRouteAnnouncer()
  const key = {}
  const [tick, setTick] = createSignal(0)
  const owner = createMemo(() => (tick(), store.claim(key, () => setTick((count) => count + 1))))
  const live = () => props.politeness ?? announcer.politeness()
  let element: HTMLElement | undefined
  onSettled(() => () => store.release(key))
  createEffect(
    () => (owner() ? !props.class && !props.style : undefined),
    (hide) => {
      if (hide === undefined) return
      if (hide && element) hideAnnouncer(element)
      return store.mount()
    },
  )
  return createComponent(Div, {
    get id() {
      return owner() ? ROUTE_ANNOUNCER_ID : undefined
    },
    get "aria-live"() {
      return owner() ? live() : "off"
    },
    "aria-atomic": "true",
    get role() {
      return owner() ? announcerRole(live()) : undefined
    },
    ...(props.class === undefined ? {} : { class: props.class }),
    ...(props.style === undefined ? {} : { style: props.style }),
    get children() {
      return owner() ? announcer.message() : ""
    },
    ref: (node: HTMLElement) => (element = node),
  })
}

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): {
  message: Accessor<string>
  politeness: Accessor<AnnouncerPoliteness>
} & AnnouncerActions {
  const store = createAnnouncer(useApp())
  const [state, setState] = createSignal(store.get())
  onSettled(() => {
    setState(() => store.get())
    return store.subscribe(() => setState(() => store.get()))
  })
  return {
    message: () => state().message,
    politeness: () => state().politeness,
    ...announcerActions(store, politeness),
  }
}

export function Announcer(): JSX.Element {
  const store = createAnnouncer(useApp())
  const [state, setState] = createSignal(store.get())
  const elements: HTMLElement[] = []
  onSettled(() => {
    setState(() => store.get())
    return store.subscribe(() => setState(() => store.get()))
  })
  onSettled(() => {
    for (const element of elements) hideAnnouncer(element)
    return store.mount()
  })
  const region = (id: string, kind: "polite" | "assertive") =>
    createComponent(Div, {
      id,
      "aria-live": kind,
      "aria-atomic": "true",
      role: kind === "polite" ? "status" : "alert",
      get children() {
        return state().regions[kind]
      },
      ref: (node: HTMLElement) => void elements.push(node),
    })
  return [region(ANNOUNCER_POLITE_ID, "polite"), region(ANNOUNCER_ASSERTIVE_ID, "assertive")] as unknown as JSX.Element
}

export function useData<R extends Reads>(reads: R): Accessor<DataOf<R>>
export function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): Accessor<RouteLoaderData<T>>
export function useData(...args: unknown[]): unknown {
  const state = useAppState("useData")
  const level = useContext(LevelContext)
  if (args.length > 0) {
    const last = {}
    return () => {
      const { page: tree, reads, route } = state()
      const id = level?.boundary ?? level?.state().components[level.index]?.id
      return dataOfLevel("useData", args[0] as Reads, { tree, id, reads, route }, last)
    }
  }
  return () => {
    const current = state()
    const id = level ? level.state().components[level.index]?.id : undefined
    return id === undefined ? null : (current.data[id] ?? null)
  }
}

export function useOutletContext<T = unknown>(): Accessor<T> {
  const value = useContext(OutletValueContext)
  return () => value?.() as T
}

export function useLayoutSegments(slot?: string): Accessor<string[]> {
  const state = useAppState("useLayoutSegments")
  const level = useContext(LevelContext)
  return createMemo(
    () => {
      const entry = level?.state().components[level.index]
      return layoutSegments(state().route, entry?.id, slot, entry?.outlets)
    },
    { equals: (a, b) => a.length === b.length && a.every((segment, index) => segment === b[index]) },
  )
}

export function useLayoutSegment(slot?: string): Accessor<string | null> {
  const segments = useLayoutSegments(slot)
  return () => segments()[0] ?? null
}

export function useLayout(): Accessor<{ name: string | false; props: Record<string, unknown> }> {
  const state = useAppState("useLayout")
  return createMemo(() => layoutOf(state()), { equals: (a, b) => a.name === b.name && a.props === b.props })
}

export function useMarkdownPage(): Accessor<RenderEntry["markdownPage"]> {
  const state = useAppState("useMarkdownPage")
  return createMemo(() => markdownPageOf(state()))
}

export function useRouteData<N extends RouteDataName>(name: N): Accessor<RouteDataOf<N>> {
  const state = useAppState("useRouteData")
  return () => routeDataOf(state().route, state().data, name) as RouteDataOf<N>
}

export function useMatches(): Accessor<MatchedRoute[]> {
  const state = useAppState("useMatches")
  return () => matchesOf(state().route, state().data, state().reads)
}

export function useSearch(): { value: Accessor<RouteValue["search"]>; set: SetSearch }
export function useSearch<S>(select: (search: RouteValue["search"]) => S): { value: Accessor<S>; set: SetSearch }
export function useSearch<S>(select?: (search: RouteValue["search"]) => S): {
  value: Accessor<S | RouteValue["search"]>
  set: SetSearch
} {
  const state = useAppState("useSearch")
  const router = useRouter()
  const value = createMemo<S | RouteValue["search"]>(
    () => (select ? select(state().route.search) : state().route.search),
    { equals: equalSearch },
  )
  const set: SetSearch = (change, { replace = true } = {}) => {
    const update = { query: (prev: RouteValue["search"]) => (typeof change === "function" ? change(prev) : change) }
    return replace ? router.replace(update) : router.navigate(update)
  }
  return { value, set }
}

export function usePoll(ms: number, options: { keys?: string[] } = {}): void {
  pollInterval(ms)
  const router = useRouter()
  onSettled(() => startPoll(ms, () => (options.keys ? router.refresh(options.keys) : router.refresh())))
}

export function useOnline(): Accessor<boolean> {
  const [online, setOnline] = createSignal(true)
  onSettled(() => {
    setOnline(isOnline())
    return subscribeOnline(setOnline)
  })
  return online
}

export function useSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): [Accessor<T>, Setter<T>] {
  const state = syncedState(key, initial, options)
  const [value, setValue] = createSignal<T>(initial as Exclude<T, Function>)
  onSettled(() => {
    setValue(() => state.get())
    return state.subscribe((next) => setValue(() => next))
  })
  const set = (next: T | ((previous: T) => T)) => {
    const resolved = typeof next === "function" ? (next as (previous: T) => T)(state.get()) : next
    state.set(resolved)
    return resolved
  }
  return [value, set as Setter<T>]
}

export function useOptimistic<T, A = PendingRun>(
  value: T | Accessor<T>,
  reduce: (current: T, pending: A[]) => T,
): Accessor<T> {
  const source = optimisticSource(untrack(useAppState("useOptimistic")).app)
  const [pending, setPending] = createSignal(source.get())
  onSettled(() => {
    setPending(source.get)
    return source.subscribe(() => setPending(source.get))
  })
  return () => {
    const current = typeof value === "function" ? (value as Accessor<T>)() : value
    const list = pending()
    return list.length ? reduce(current, list as unknown as A[]) : current
  }
}

export function useError(): Accessor<RouteError | undefined>
export function useError(): Accessor<ErrorPageProps | undefined> {
  const state = useAppState("useError")
  const own = useContext(ErrorScope)
  return () => own ?? errorOf(state())
}

export function ErrorBoundary(props: {
  fallback: (props: ErrorBoundaryFallbackProps) => JSX.Element
  children?: JSX.Element
}): JSX.Element {
  return createComponent(Errored, {
    fallback: (error: Accessor<unknown>, reset: () => void) =>
      props.fallback({
        get error() {
          return error()
        },
        reset,
      }),
    get children() {
      return props.children
    },
  })
}

export function DefaultErrorPage(props: { error: ErrorPageProps }): JSX.Element {
  return createComponent(Main, {
    style: "font-family:system-ui,sans-serif;text-align:center;padding:4rem 1rem",
    get children() {
      return [
        createComponent(H1, { style: "font-size:4rem;margin:0", children: String(props.error.status) }),
        createComponent(P, { children: props.error.message }),
        (import.meta as { dev?: boolean }).dev === true && props.error.code
          ? createComponent(P, {
              get children() {
                return createComponent(Anchor, {
                  href: diagnosticURL(props.error.code as DiagnosticCode),
                  target: "_blank",
                  rel: "noopener",
                  children: props.error.code,
                })
              },
            })
          : null,
        props.error.stack ? createComponent(Pre, { children: props.error.stack }) : null,
        createComponent(Link, { to: "/", children: "Back home" }),
      ]
    },
  })
}

export function useApp(): AppContext {
  return untrack(useAppState("useApp")).app
}

export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void {
  onCleanup(useApp().hooks.hook(name, fn))
}

export function useReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void {
  onCleanup(reportWebVitals(useApp(), fn))
}

export function onAppReady(fn: () => void | Promise<unknown>): void {
  const app = useApp()
  onSettled(() => void whenAppReady(app, fn))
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

export function useResponseHeader(name: string): [Accessor<string | undefined>, (value: string | undefined) => void] {
  const header = responseHeaderOf(useApp(), name)
  return [() => header.get(), header.set]
}

export function HttpStatusCode(props: { code: number; text?: string }): JSX.Element {
  setResponseStatus(props.code, props.text)
  return null as unknown as JSX.Element
}

export function HttpHeader(props: { name: string; value: string }): JSX.Element {
  responseHeaderOf(useApp(), props.name).set(props.value)
  return null as unknown as JSX.Element
}

export function useAsyncDataEntry<T = unknown>(key: string): { data: Accessor<T | undefined>; setData(data: T): void }
export function useAsyncDataEntry<I, O>(
  fn: Handler<I, O>,
  input?: I,
): { data: Accessor<O | undefined>; setData(data: O): void }
export function useAsyncDataEntry<T = unknown>(
  target: string | HandlerReference,
  input?: unknown,
): { data: Accessor<T | undefined>; setData(data: T): void } {
  const key = typeof target === "string" ? target : asyncDataKey(target, input)
  const store = useApp().asyncData
  const [data, setLocal] = createSignal<T | undefined>(store.get<T>(key)?.data as Exclude<T, Function> | undefined)
  onSettled(() => {
    setLocal(() => store.get<T>(key)?.data)
    return store.subscribe(key, () => setLocal(() => store.get<T>(key)?.data))
  })
  return { data, setData: (next: T) => store.setData(key, next) }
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

export const onBeforeNavigate = (fn: BeforeNavigateHook): void => onSettled(() => navigationHook("before", fn))
export const onNavigate = (fn: NavigateHook): void => onSettled(() => navigationHook("navigate", fn))
export const onAfterNavigate = (fn: AfterNavigateHook): void => onSettled(() => navigationHook("after", fn))

/** Runs `fn` after the component mounts and each time its kept page is shown again. */
export function onPageActivated(fn: () => void): void {
  if (isServer) return
  const own = useContext(ActivationContext)
  onSettled(() => {
    if (shown(own ?? undefined)) later(true, fn)
    own?.on.add(fn)
  })
  onCleanup(() => void own?.on.delete(fn))
}

/** Runs `fn` each time its kept page is hidden and when the component unmounts on screen. */
export function onPageDeactivated(fn: () => void): void {
  if (isServer) return
  const own = useContext(ActivationContext)
  let mounted = false
  onSettled(() => {
    mounted = true
    own?.off.add(fn)
  })
  onCleanup(() => {
    own?.off.delete(fn)
    if (mounted && shown(own ?? undefined)) later(false, fn)
  })
}

function routeGuardWhileMounted(kind: RouteGuardKind, fn: NavigationGuard): void {
  const level = useContext(LevelContext)
  const entry = level ? level.state().components[level.index]?.id : undefined
  onSettled(() => routeGuard(kind, entry, fn))
}

export const onBeforeRouteLeave = (fn: NavigationGuard): void => routeGuardWhileMounted("leave", fn)
export const onBeforeRouteUpdate = (fn: NavigationGuard): void => routeGuardWhileMounted("update", fn)
export const usePreventNavigate = (fn: NavigationBlocker): void => onSettled(() => navigationBlocker(fn))

export function useBlocker(options: ShouldBlock | UseBlockerOptions): Accessor<Blocker> {
  const store = createBlocker(options)
  const [value, setValue] = createSignal(store.get())
  onSettled(() => {
    const unsubscribe = store.subscribe(() => setValue(() => store.get()))
    const stop = store.start()
    store.sync()
    return () => {
      unsubscribe()
      stop()
    }
  })
  return value
}

export const useSnapshot = <T>(key: string, options: SnapshotOptions<T>): void =>
  onSettled(() => registerSnapshot(key, options))

export function useNavigation(): Accessor<NavigationState> {
  return navigationSignal(false)
}

/** `useNavigation()`, or with `peeked` the same state read without counting as a read of `pending`. */
function navigationSignal(peeked: boolean): Accessor<NavigationState> {
  const navigation = untrack(useAppState("useNavigation")).navigation
  const read = () => (peeked && navigation.peek?.()) || navigation.get()
  const [value, setValue] = createSignal(read())
  onSettled(() => {
    setValue(read)
    return navigation.subscribe(() => setValue(read))
  })
  return value
}

/** Inside a `Link`'s children, whether a navigation to that link is in flight; `pending` is false anywhere else. */
export function useLinkStatus(): { pending: Accessor<boolean> } {
  const href = useContext(LinkHrefContext)
  const base = useContext(AppStateContext)
  const navigation = base ? navigationSignal(true) : undefined
  return { pending: () => !!href && !!navigation && linkPending(href(), navigation(), base?.().baseURL) }
}

export function useHead(input: HeadInput | (() => HeadInput)): void {
  const state = useAppState("useHead")
  const resolve = () => (typeof input === "function" ? input() : input)
  const head = state().head
  const entry = head.push(untrack(resolve))
  if (!isServer) {
    onCleanup(() => {
      entry.dispose()
      head.apply()
    })
  }
  createEffect(resolve, (next) => {
    entry.patch(next)
    head.apply()
  })
}

export function useSeoMeta(input: SeoMetaInput | (() => SeoMetaInput)): void {
  useHead(() => seoMetaToHead(typeof input === "function" ? input() : input))
}

type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">

export function useHeadSafe(input: HeadSafeInput | (() => HeadSafeInput)): void {
  useHead(() => sanitizeHead(typeof input === "function" ? input() : input))
}

type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number] & {
  children?: never
}
type HeadAttrsProps = Record<string, string> & { children?: never }

export function HeadTitle(props: { title: string; template?: string; children?: never }): JSX.Element {
  useHead(() => ({ title: props.title, titleTemplate: props.template }))
  return null as unknown as JSX.Element
}

export function HeadMeta(props: HeadProps<"meta">): JSX.Element {
  useHead(() => ({ meta: [{ ...props }] }))
  return null as unknown as JSX.Element
}

export function HeadLink(props: HeadProps<"link">): JSX.Element {
  useHead(() => ({ link: [{ ...props }] }))
  return null as unknown as JSX.Element
}

export function HeadScript(props: HeadProps<"script">): JSX.Element {
  useHead(() => ({ script: [{ ...props }] }))
  return null as unknown as JSX.Element
}

export function HeadStyle(props: HeadProps<"style">): JSX.Element {
  useHead(() => ({ style: [{ ...props }] }))
  return null as unknown as JSX.Element
}

export function HtmlAttrs(props: HeadAttrsProps): JSX.Element {
  useHead(() => ({ htmlAttrs: { ...props } }))
  return null as unknown as JSX.Element
}

export function BodyAttrs(props: HeadAttrsProps): JSX.Element {
  useHead(() => ({ bodyAttrs: { ...props } }))
  return null as unknown as JSX.Element
}

export function useServerHead(input: ServerHeadInput | (() => ServerHeadInput)): void {
  if (!isServer) return
  untrack(useAppState("useServerHead")).head.push(
    untrack(() => (typeof input === "function" ? input() : input)),
    { server: true },
  )
}

export function useServerSeoMeta(input: ServerSeoMetaInput | (() => ServerSeoMetaInput)): void {
  useServerHead(() => seoMetaToHead(typeof input === "function" ? input() : input))
}

export function useState<T>(key: StateKey<T>): [Accessor<T>, (next: T | ((prev: T) => T)) => T]
export function useState<T = unknown>(
  key: string,
  init?: T | (() => T),
): [Accessor<T>, (next: T | ((prev: T) => T)) => T]
export function useState<T = unknown>(...args: unknown[]): [Accessor<T>, (next: T | ((prev: T) => T)) => T] {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const store = untrack(useAppState("useState")).app.state
  if (!store) throw new Error("useState() needs the app state store")
  const [value, setValue] = createSignal<T>(store.use<T>(key, init) as Exclude<T, Function>)
  onSettled(() => {
    setValue(() => store.get<T>(key) as T)
    return store.subscribe(key, (next) => setValue(() => next as T))
  })
  const set = (next: T | ((prev: T) => T)): T => {
    const resolved = typeof next === "function" ? (next as (prev: T) => T)(store.get<T>(key) as T) : next
    store.set(key, resolved)
    return resolved
  }
  return [value, set]
}

export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & { default: () => T },
): [Accessor<T>, (next: T | undefined) => void]
export function useCookie<T = string>(
  name: string,
  options?: Omit<UseCookieOptions<T>, "app">,
): [Accessor<T | undefined>, (next: T | undefined) => void]
export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> = {},
): [Accessor<T | undefined>, (next: T | undefined) => void] {
  const cookie: CookieRef<T> = useCookieRef<T>(name, { ...options, app: useApp() })
  const [value, setValue] = createSignal<T | undefined>(cookie.get() as Exclude<T, Function> | undefined)
  onSettled(() => {
    setValue(() => cookie.get())
    return cookie.subscribe((next) => setValue(() => next))
  })
  return [value, (next) => cookie.set(next)]
}

export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
  AsyncDataOptions<T, R, D>,
  "pick"
> {
  /** Accessors whose change re-runs the handler. `false` is accepted and does nothing: nothing watches implicitly. */
  watch?: ReadonlyArray<() => unknown> | false
  getCachedData?: GetCachedData<NoInfer<T>>
  /** Top-level keys of an object result to keep. */
  pick?: readonly K[]
}

export interface UseAsyncDataResult<T, D = undefined> {
  data: Accessor<T | D>
  error: Accessor<HamurError | undefined>
  status: Accessor<AsyncDataStatus>
  /** `status === "pending"`, or `idle` without data under `app.asyncData.pendingWhenIdle`. */
  pending: Accessor<boolean>
  refresh(): Promise<void>
  /** The same function as `refresh`. */
  execute(): Promise<void>
  /** Resets the entry of the current key to `idle` (`clearAsyncData`). */
  clear(): void
}

export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
  extends FetchRequest, UseAsyncDataOptions<T, R, K, D> {
  /** The store key, instead of the one derived from the url and the request. */
  key?: string
}

export function useAsyncData<I, R, T = R, K extends keyof T & string = never, D = T>(
  fn: Handler<I, R>,
  input: NoInfer<I> | Accessor<NoInfer<I>> | undefined,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useAsyncData<I, R, T = R, K extends keyof T & string = never>(
  fn: Handler<I, R>,
  input?: NoInfer<I> | Accessor<NoInfer<I>>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
  key: string | Accessor<string>,
  handler: AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useAsyncData<R, T = R, K extends keyof T & string = never>(
  key: string | Accessor<string>,
  handler: AsyncDataHandler<R>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useAsyncData(...args: unknown[]): UseAsyncDataResult<any, any> {
  const [first, second, given] = asyncDataArguments("useAsyncData", args) as [
    string | Accessor<string> | HandlerReference,
    unknown,
    UseAsyncDataOptions<any, any, any, any> | undefined,
  ]
  const options = given ?? {}
  if (!isHandlerReference(first))
    return keyedAsyncData(first as string | Accessor<string>, () => second as AsyncDataHandler<unknown>, options)
  const { keyOf, handlerFor } = handlerSlots<unknown>(useApp(), first as HandlerReference, second)
  return keyedAsyncData(keyOf, handlerFor, options)
}

function keyedAsyncData<T, R, K extends keyof T & string = never, D = T>(
  key: string | Accessor<string>,
  handlerFor: (key: string) => AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D>,
): UseAsyncDataResult<PickFrom<T, K>, D> {
  const app = useApp()
  const store = app.asyncData
  const never = useContext(NeverHydratedContext)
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
  const first = (name: string) => {
    store.neverHydrated(name, never)
    keepCached(app, name, getCachedData)
    return store.fetch<T, R>(name, handlerFor(name), {
      ...settings,
      cached: getCachedData(name, app, { cause: "initial" }),
    })
  }
  let entry = first(untrack(() => valueOf(key)))
  let name = untrack(() => valueOf(key))
  const active = createMemo(() => {
    const next = valueOf(key)
    if (next !== name) {
      name = next
      entry = untrack(() => first(next))
    }
    return next
  })
  const again = (cause: GetCachedDataCause) => {
    const name = untrack(active)
    return refreshCached(app, name, handlerFor(name), settings, getCachedData, cause)
  }
  const read = () => store.get<T>(active()) ?? entry
  const [snapshot, setSnapshot] = createSignal(entry)
  const current = () => (isServer ? read() : snapshot())
  createEffect(active, (name) => {
    setSnapshot(() => store.get<T>(name) ?? entry)
    const unsubscribe = store.subscribe(name, () => setSnapshot(() => store.get<T>(name) ?? entry))
    const unhook = store.onRefresh(name, () => again("refresh:hook"))
    return () => {
      unsubscribe()
      unhook()
    }
  })
  if (watch && watch.length) {
    createEffect(
      () => watch.map((source) => source()),
      () => void again("watch"),
      { defer: true },
    )
  }
  if (isServer && entry.status === "pending") markWaiting(store)
  const refresh = () => again("refresh:manual")
  return {
    data: () => current().data as PickFrom<T, K> | D,
    error: () => current().error,
    status: () => current().status,
    pending: () => isPending(app, current()),
    refresh,
    execute: refresh,
    clear: () => clearAsyncData(app, untrack(active)),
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
  url: U | Accessor<U>,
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
  url: U | Accessor<U>,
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
  url: U | Accessor<U>,
  options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useFetch<T = unknown, R = T, K extends keyof T & string = never, D = T>(
  url: string | Accessor<string>,
  options: UseFetchOptions<T, R, K, D> = {},
): UseAsyncDataResult<PickFrom<T, K>, D> {
  return fetchWith<T, R, K, D>(undefined, url, options)
}

function fetchWith<T, R, K extends keyof T & string, D>(
  client: $Fetch | undefined,
  url: string | Accessor<string>,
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
  const { keyOf, handlerFor } = fetchSlots<R>(url, rest, client ?? useApp().fetch, key)
  return keyedAsyncData<T, R, K, D>(keyOf, handlerFor, {
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    watch,
    getCachedData,
  })
}

/** `createUseFetch` defaults change what a call sends (method, body, query, baseURL), so its calls check nothing. */
interface UseFetchLoose {
  <U extends string, M extends string = "GET", K extends keyof FetchData<U, M> & string = never, D = undefined>(
    url: U | Accessor<U>,
    options?: UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D> & { method?: M },
  ): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never, D = T>(
    url: string | Accessor<string>,
    options: UseFetchOptions<T, R, K, D> & { default: () => D },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never>(
    url: string | Accessor<string>,
    options?: UseFetchOptions<T, R, K, undefined>,
  ): UseAsyncDataResult<PickFrom<T, K>>
}

type AnyFetchOptions = UseFetchOptions<any, any, any, any>

/** `useFetch` with `defaults` under every call's options; `$fetch` replaces the request-bound client, e.g. a `$fetch.create` one. */
export function createUseFetch(
  defaults: AnyFetchOptions | ((options: AnyFetchOptions) => AnyFetchOptions),
  { $fetch: client }: { $fetch?: $Fetch } = {},
): UseFetchLoose {
  return ((url: string | Accessor<string>, options?: AnyFetchOptions) =>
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

export const useLazyFetch: typeof useFetch = ((url: string | Accessor<string>, options?: AnyFetchOptions) =>
  useFetch(url, { ...options, lazy: true })) as typeof useFetch

export const useLazyAsyncData: typeof useAsyncData = ((...args: unknown[]) => {
  const [first, second, options] = asyncDataArguments("useLazyAsyncData", args)
  return useAsyncData(first as never, second as never, {
    ...(options as UseAsyncDataOptions<any, any, any, any>),
    lazy: true,
  })
}) as typeof useAsyncData

export function transitionName(name: string): { style: { "view-transition-name": string } } {
  return { style: { "view-transition-name": checkTransitionName(name) } }
}
