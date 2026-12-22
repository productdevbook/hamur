/// <reference path="./webmcp.d.ts" />
import { getContext, onDestroy, onMount, untrack } from "svelte"
import type { AppHooks, WebVitalMetric } from "hamur/app"
import { whenAppReady, requireApp } from "hamur/adapter"
import { reportWebVitals, syncedState } from "hamur/app"
import type { SyncedStateOptions } from "hamur/app"
import { createSubscriber } from "svelte/reactivity"
import { clearAsyncData, createForm, markdownPageOf, useCookie as useCookieRef, withoutBase } from "hamur/app"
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
  IDLE_FORM_STATUS,
  checkTransitionName,
  createLoadingIndicator,
  createRouteAnnouncer,
  createAnnouncer,
  announcerActions,
  createActionRunner,
  linkActionRunner,
  restoredResult,
  optimisticSource,
  runtimeConfigOf,
  siteConfigOf,
  sanitizeHead,
  seoMetaToHead,
  navigationHook,
  navigationBlocker,
  routeGuard,
  createBlocker,
  registerSnapshot,
  linkPending,
} from "hamur/adapter"
import type {
  AnnouncerActions,
  AnnouncerPoliteness,
  AnnouncerState,
  RouteAnnouncerActions,
  RouteAnnouncerState,
  LoadingIndicatorActions,
  LoadingIndicatorOptions,
  LoadingIndicatorState,
  ActionOptions,
  ActionRunner,
  ActionValue,
  FailureOf,
  FormStatus,
  FormStatusStore,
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
import type { HandlerForm } from "hamur/app"
import {
  createLinkSlot,
  isQueryLocation,
  linkAttributes,
  linkDefaultsOf,
  linkPrefetchProps,
  linkState,
  relativeTarget,
  resolveLinkTarget,
  searchTarget,
} from "hamur/adapter"
import { prehydrate } from "hamur/adapter"
import type { CheckedTarget, LinkDefaults, LinkSlot, UseLinkOptions } from "hamur/adapter"
import type {
  AppContext,
  RouteLocation,
  PendingRun,
  PickFrom,
  AsyncDataEntry,
  ClientRuntimeConfig,
  SiteConfig,
  ErrorPageProps,
  FetchData,
  AsyncDataOptions,
  AsyncDataStatus,
  HeadEntry,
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
  FetchRequest,
  GetCachedData,
  GetCachedDataCause,
  HandlerReference,
  NavigationState,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
import { defaultGetCachedData, fetchSlots, handlerSlots, keepCached, refreshCached, valueOf } from "hamur/adapter"
import { watch, watchPre } from "./effect.svelte.ts"
import {
  ACTIVATION_KEY,
  ERROR_KEY,
  FORM_STATUS_KEY,
  IDS_KEY,
  LEVEL_KEY,
  LINK_KEY,
  APP_KEY,
  NEVER_HYDRATED_KEY,
  OUTLET_VALUE_KEY,
  detachedHref,
  errorOf,
  nextId,
  peekNavigation,
  useAppState,
} from "./context.ts"
import { later, shown } from "hamur/adapter"
import type { Activation } from "hamur/adapter"
import { HAMUR_E4202 } from "./diagnostics/HAMUR_E4202.ts"
import type { AppState, Ids, Level } from "./context.ts"
import { track, type Source } from "./store.ts"

export { default as Link } from "./Link.svelte"
import LinkComponent from "./Link.svelte"
export { default as Form } from "./Form.svelte"
export { default as ClientFallback } from "./ClientFallback.svelte"
export { default as ClientOnly } from "./ClientOnly.svelte"
export { default as DevOnly } from "./DevOnly.svelte"
export { default as Await } from "./Await.svelte"
export { useDeferred } from "./deferred.svelte.ts"
export type { Deferred } from "./deferred.svelte.ts"
export { default as Navigate } from "./Navigate.svelte"
export { default as Time } from "./Time.svelte"
export { default as LoadingIndicator } from "./LoadingIndicator.svelte"
export { default as RouteAnnouncer } from "./RouteAnnouncer.svelte"
export { default as Announcer } from "./Announcer.svelte"
export { default as HttpHeader } from "./HttpHeader.svelte"
export { default as HeadTitle } from "./HeadTitle.svelte"
export { default as HeadMeta } from "./HeadMeta.svelte"
export { default as HeadLink } from "./HeadLink.svelte"
export { default as HeadScript } from "./HeadScript.svelte"
export { default as HeadStyle } from "./HeadStyle.svelte"
export { default as HtmlAttrs } from "./HtmlAttrs.svelte"
export { default as BodyAttrs } from "./BodyAttrs.svelte"
export { default as HttpStatusCode } from "./HttpStatusCode.svelte"
export { default as Outlet } from "./Outlet.svelte"
export { default as ErrorBoundary } from "./ErrorBoundary.svelte"
export { default as DefaultErrorPage } from "./DefaultErrorPage.svelte"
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
export { default as Island } from "./Island.svelte"
export { default as ServerIsland } from "./ServerIsland.svelte"
import { dataOfLevel, layoutOf, layoutSegments, matchesOf, routeDataOf } from "hamur/adapter"
import type { RenderEntry } from "hamur/adapter"
import { equalSearch, isOnline, pollInterval, resolveRelative, startPoll, subscribeOnline } from "hamur/adapter"
import type { SetSearch } from "hamur/adapter"
import { createAppUpdate } from "hamur/adapter"
import type { AppUpdateActions, AppUpdateState } from "hamur/adapter"
import type { MatchedRoute, RouteDataName, RouteDataOf, RouteError, RouteFor, RouteName } from "hamur/adapter"
export type { MatchedRoute, RouteDataName, RouteDataOf } from "hamur/adapter"
export type { DataOf, NavigateToOptions, PickFrom, Read, ReadContext, ReadInput, ReadSource, Reads } from "hamur/app"
export type { LoadingIndicatorProps } from "hamur/adapter"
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

export function useRoute<N extends RouteName>(name: N): RouteFor<N>
export function useRoute<N extends RouteName = never>(): RouteFor<N>
export function useRoute(): RouteValue
export function useRoute(name?: string): RouteValue {
  const read = useAppState("useRoute")
  const level = getContext<Level | undefined>(LEVEL_KEY)
  const route = () => level?.route ?? read().route
  return {
    get path() {
      return route().path
    },
    get fullPath() {
      return route().fullPath
    },
    get params() {
      return route().params
    },
    get query() {
      return route().query
    },
    get search() {
      return route().search
    },
    get hash() {
      return route().hash
    },
    get name() {
      return route().name
    },
    get meta() {
      return route().meta
    },
    get matched() {
      return route().matched
    },
    get groups() {
      return route().groups ?? []
    },
    get status() {
      return route().status
    },
    get error() {
      return route().error
    },
    get renderMode() {
      return route().renderMode
    },
    get state() {
      return route().state
    },
    get key() {
      return route().key
    },
    get navigationType() {
      return route().navigationType
    },
    get mask() {
      return route().mask
    },
  } as RouteValue
}

export function useRouter(): RouterApi {
  const read = useAppState("useRouter")
  return new Proxy({} as RouterApi, {
    get(_, name) {
      const router = read().router
      const value = Reflect.get(router, name)
      return typeof value === "function" ? value.bind(router) : value
    },
  })
}

export function useData<R extends Reads>(reads: R): { readonly value: DataOf<R> }
export function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): { readonly value: RouteLoaderData<T> }
export function useData(...args: unknown[]): unknown {
  const read = useAppState("useData")
  const level = getContext<Level | undefined>(LEVEL_KEY)
  if (args.length > 0) {
    const last = {}
    return {
      get value() {
        const { page: tree, reads, route } = read()
        const id = level?.boundary ?? level?.id
        return dataOfLevel("useData", args[0] as Reads, { tree, id, reads, route }, last)
      },
    }
  }
  return {
    get value() {
      const state = read()
      const id = level?.id
      return id === undefined ? null : (state.data[id] ?? null)
    },
  }
}

export function useRouteData<N extends RouteDataName>(name: N): { readonly value: RouteDataOf<N> } {
  const read = useAppState("useRouteData")
  return {
    get value() {
      const state = read()
      return routeDataOf(state.route, state.data, name) as RouteDataOf<N>
    },
  }
}

export function useOutletContext<T = unknown>(): { readonly value: T } {
  const above = getContext<{ readonly value: unknown } | undefined>(OUTLET_VALUE_KEY)
  return {
    get value() {
      return above?.value as T
    },
  }
}

export function useLayoutSegments(slot?: string): { readonly value: string[] } {
  const read = useAppState("useLayoutSegments")
  const level = getContext<Level | undefined>(LEVEL_KEY)
  return {
    get value() {
      return layoutSegments(read().route, level?.id, slot, level?.components[level.index]?.outlets)
    },
  }
}

export function useLayoutSegment(slot?: string): { readonly value: string | null } {
  const segments = useLayoutSegments(slot)
  return {
    get value() {
      return segments.value[0] ?? null
    },
  }
}

export function useLayout(): { readonly value: { name: string | false; props: Record<string, unknown> } } {
  const read = useAppState("useLayout")
  return {
    get value() {
      return layoutOf(read())
    },
  }
}

export function useMarkdownPage(): { readonly value: RenderEntry["markdownPage"] } {
  const read = useAppState("useMarkdownPage")
  return {
    get value() {
      return markdownPageOf(read())
    },
  }
}

export function useMatches(): { readonly value: MatchedRoute[] } {
  const read = useAppState("useMatches")
  return {
    get value() {
      const state = read()
      return matchesOf(state.route, state.data, state.reads)
    },
  }
}

export function useError(): { readonly value: RouteError | undefined }
export function useError(): { readonly value: ErrorPageProps | undefined } {
  const read = useAppState("useError")
  const own = getContext<ErrorPageProps | undefined>(ERROR_KEY)
  return {
    get value() {
      return own ?? errorOf(read())
    },
  }
}

export function useApp(): AppContext {
  return useAppState("useApp")().app
}

export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void {
  onDestroy(useApp().hooks.hook(name, fn))
}

export function useReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void {
  onDestroy(reportWebVitals(useApp(), fn))
}

export function onAppReady(fn: () => void | Promise<unknown>): void {
  const app = useApp()
  onMount(() => whenAppReady(app, fn))
}

export function onPrehydrate(fn: (el: Element) => void): string | undefined {
  return prehydrate(useApp(), fn)
}

export function useRouteAnnouncer(): RouteAnnouncerState & RouteAnnouncerActions {
  const store = createRouteAnnouncer(useApp())
  const subscribe = createSubscriber((update) => store.subscribe(update))
  const read = <K extends keyof RouteAnnouncerState>(key: K): RouteAnnouncerState[K] => {
    subscribe()
    return store.get()[key]
  }
  return {
    get message() {
      return read("message")
    },
    get politeness() {
      return read("politeness")
    },
    set: store.set,
    polite: store.polite,
    assertive: store.assertive,
  }
}

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): Pick<
  AnnouncerState,
  "message" | "politeness"
> &
  AnnouncerActions {
  const store = createAnnouncer(useApp())
  const subscribe = createSubscriber((update) => store.subscribe(update))
  const read = <K extends "message" | "politeness">(key: K): AnnouncerState[K] => {
    subscribe()
    return store.get()[key]
  }
  return {
    get message() {
      return read("message")
    },
    get politeness() {
      return read("politeness")
    },
    ...announcerActions(store, politeness),
  }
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
  const subscribe = createSubscriber((update) => store.subscribe(key, update))
  return {
    get data() {
      subscribe()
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

export const onBeforeNavigate = (fn: BeforeNavigateHook): void => onMount(() => navigationHook("before", fn))
export const onNavigate = (fn: NavigateHook): void => onMount(() => navigationHook("navigate", fn))
export const onAfterNavigate = (fn: AfterNavigateHook): void => onMount(() => navigationHook("after", fn))

/** Runs `fn` after the component mounts and each time its kept page is shown again. */
export function onPageActivated(fn: () => void): void {
  const own = getContext<Activation | undefined>(ACTIVATION_KEY)
  onMount(() => {
    if (shown(own)) later(true, fn)
    own?.on.add(fn)
    return () => void own?.on.delete(fn)
  })
}

/** Runs `fn` each time its kept page is hidden and when the component unmounts on screen. */
export function onPageDeactivated(fn: () => void): void {
  const own = getContext<Activation | undefined>(ACTIVATION_KEY)
  onMount(() => {
    own?.off.add(fn)
    return () => {
      own?.off.delete(fn)
      if (shown(own)) later(false, fn)
    }
  })
}

export function onBeforeRouteLeave(fn: NavigationGuard): void {
  const level = getContext<Level | undefined>(LEVEL_KEY)
  onMount(() => routeGuard("leave", level?.id, fn))
}

export function onBeforeRouteUpdate(fn: NavigationGuard): void {
  const level = getContext<Level | undefined>(LEVEL_KEY)
  onMount(() => routeGuard("update", level?.id, fn))
}

export const usePreventNavigate = (fn: NavigationBlocker): void => onMount(() => navigationBlocker(fn))

export function useBlocker(options: ShouldBlock | UseBlockerOptions): Blocker {
  const store = createBlocker(options)
  const subscribe = createSubscriber((update) => store.subscribe(update))
  onMount(() => store.start())
  watch(() => store.sync())
  return {
    get state() {
      subscribe()
      return store.get().state
    },
    get location() {
      subscribe()
      return store.get().location
    },
    proceed: () => store.get().proceed(),
    reset: () => store.get().reset(),
  }
}

export const useSnapshot = <T>(key: string, options: SnapshotOptions<T>): void =>
  onMount(() => registerSnapshot(key, options))

export function useLoadingIndicator(
  options?: LoadingIndicatorOptions,
): LoadingIndicatorState & LoadingIndicatorActions {
  const store = createLoadingIndicator(useApp(), options)
  const navigation = useAppState("useLoadingIndicator")().navigation
  const subscribe = createSubscriber((update) => store.subscribe(update))
  onMount(() => store.follow(navigation))
  const read = <K extends keyof LoadingIndicatorState>(key: K): LoadingIndicatorState[K] => {
    subscribe()
    return store.get()[key]
  }
  return {
    get progress() {
      return read("progress")
    },
    get isLoading() {
      return read("isLoading")
    },
    get error() {
      return read("error")
    },
    start: store.start,
    finish: store.finish,
    set: store.set,
    clear: store.clear,
  }
}

export function useAppUpdate(): AppUpdateState & AppUpdateActions {
  const store = createAppUpdate(useApp())
  const subscribe = createSubscriber((update) => store.subscribe(update))
  const read = <K extends keyof AppUpdateState>(key: K): AppUpdateState[K] => {
    subscribe()
    return store.get()[key]
  }
  return {
    get available() {
      return read("available")
    },
    get buildId() {
      return read("buildId")
    },
    get time() {
      return read("time")
    },
    check: store.check,
  }
}

export function useNavigation(): NavigationState {
  const navigation = useAppState("useNavigation")().navigation
  const subscribe = createSubscriber((update) => navigation.subscribe(update))
  const read = <K extends keyof NavigationState>(key: K): NavigationState[K] => {
    subscribe()
    return navigation.get()[key]
  }
  return {
    get state() {
      return read("state")
    },
    get to() {
      return read("to")
    },
    get type() {
      return read("type")
    },
    get from() {
      return read("from")
    },
    get complete() {
      return read("complete")
    },
    get revalidation() {
      return read("revalidation")
    },
    get pending() {
      return read("pending")
    },
  }
}

/** A `Link` with `defaults` over `app.link`; a prop of the element wins. */
export function defineLink(defaults: LinkDefaults): typeof LinkComponent {
  const bound = (anchor: unknown, props: object) =>
    (LinkComponent as unknown as (anchor: unknown, props: object) => unknown)(
      anchor,
      new Proxy(props, {
        get: (target, key, receiver) => (key === "defaults" ? defaults : Reflect.get(target, key, receiver)),
      }),
    )
  return bound as never
}

/** The `LinkSlot` of a link to `to` as getters, for an element that renders its own `<a>`; `to` and `options` may be functions. `app.link` sets its defaults. */
export function useLink<T extends string = string>(
  to: CheckedTarget<T> | RouteLocation | (() => CheckedTarget<T> | RouteLocation),
  options?: UseLinkOptions | (() => UseLinkOptions),
): Readonly<LinkSlot> {
  const source = getContext<Source<AppState> | undefined>(APP_KEY)
  const read = source && track(source)
  const level = getContext<Level | undefined>(LEVEL_KEY)
  const subscribeNavigation = createSubscriber((update) => source?.get().navigation?.subscribe(update) ?? (() => {}))
  const slot = (): LinkSlot => {
    subscribeNavigation()
    const app = read?.()
    const given = (typeof options === "function" ? options() : options) ?? {}
    const base = (typeof to === "function" ? to() : to) as string | RouteLocation
    const searched = app
      ? searchTarget(relativeTarget(base, level?.route ?? app.route, given.relative), app.route, given.query as never)
      : base
    const { to: target } = resolveLinkTarget(app?.app, searched, given, app?.href, given.external)
    const href = app ? app.href(target) : detachedHref(target)
    const current = app
      ? linkState(typeof target === "string" ? target : withoutBase(href, app.baseURL), app.route)
      : { active: false, exact: false }
    const defaults = linkDefaultsOf(app?.app)
    return createLinkSlot({
      href,
      to: target,
      attrs: linkAttributes({
        href,
        external: given.external,
        ...linkPrefetchProps({}, defaults),
        replace: given.replace,
        viewTransition: given.viewTransition,
        pendingClass: defaults.pendingClass,
        trim: !!given.query || isQueryLocation(base),
        ariaCurrent: current.exact ? "page" : undefined,
        prefetchedClass: defaults.prefetchedClass,
        scroll: given.scroll,
        keepFocus: given.keepFocus,
        prefetchDelay: defaults.prefetchDelay,
        externalRelAttribute: defaults.externalRelAttribute,
      }),
      active: current.active,
      exact: current.exact,
      pending: !!app && linkPending(href, peekNavigation(app.navigation), app.baseURL),
      external: given.external,
      options: {
        replace: given.replace,
        state: given.state,
        viewTransition: given.viewTransition,
        scroll: given.scroll === false ? false : undefined,
        keepFocus: given.keepFocus,
      },
      router: app?.router ?? null,
    })
  }
  return {
    get href() {
      return slot().href
    },
    get attrs() {
      return slot().attrs
    },
    get active() {
      return slot().active
    },
    get exact() {
      return slot().exact
    },
    get pending() {
      return slot().pending
    },
    navigate: (event) => slot().navigate(event),
    prefetch: () => slot().prefetch(),
  }
}

/** Inside a `Link`'s children, whether a navigation to that link is in flight; `pending` is false anywhere else. */
export function useLinkStatus(): { readonly pending: boolean } {
  const href = getContext<(() => string) | undefined>(LINK_KEY)
  const app = getContext<Source<AppState> | undefined>(APP_KEY)?.get()
  const navigation = app?.navigation
  const subscribe = createSubscriber((update) => navigation?.subscribe(update) ?? (() => {}))
  return {
    get pending() {
      subscribe()
      return !!href && !!navigation && linkPending(href(), peekNavigation(navigation), app?.baseURL ?? "/")
    },
  }
}

export function useResolvedPath(
  to: string | (() => string),
  { relative }: { relative?: "route" } = {},
): { readonly value: string } {
  const route = useRoute()
  return {
    get value() {
      return resolveRelative(typeof to === "function" ? to() : to, route, relative)
    },
  }
}

export function useSearch(): { readonly value: RouteValue["search"]; set: SetSearch }
export function useSearch<S>(select: (search: RouteValue["search"]) => S): { readonly value: S; set: SetSearch }
export function useSearch<S>(select?: (search: RouteValue["search"]) => S): {
  readonly value: S | RouteValue["search"]
  set: SetSearch
} {
  const read = useAppState("useSearch")
  const router = useRouter()
  let shown: { search: unknown; value: S | RouteValue["search"] } | undefined
  const set: SetSearch = (change, { replace = true } = {}) => {
    const update = { query: (prev: RouteValue["search"]) => (typeof change === "function" ? change(prev) : change) }
    return replace ? router.replace(update) : router.navigate(update)
  }
  return {
    get value() {
      const search = read().route.search
      if (shown && shown.search === search) return shown.value
      const next = select ? select(search) : search
      shown = { search, value: shown && equalSearch(shown.value, next) ? shown.value : next }
      return shown.value
    },
    set,
  }
}

export function usePoll(ms: number, options: { keys?: string[] } = {}): void {
  pollInterval(ms)
  const router = useRouter()
  onMount(() => startPoll(ms, () => (options.keys ? router.refresh(options.keys) : router.refresh())))
}

export function useOnline(): { readonly value: boolean } {
  let mounted = false
  const subscribe = createSubscriber((update) => {
    mounted = true
    update()
    return subscribeOnline(() => update())
  })
  onMount(() => void (mounted = true))
  return {
    get value() {
      subscribe()
      return mounted ? isOnline() : true
    },
  }
}

export function useSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): { value: T } {
  const state = syncedState(key, initial, options)
  let mounted = false
  const subscribe = createSubscriber((update) => {
    mounted = true
    const off = state.subscribe(() => update())
    update()
    return off
  })
  onMount(() => void (mounted = true))
  return {
    get value() {
      subscribe()
      return mounted ? state.get() : initial
    },
    set value(next: T) {
      state.set(next)
    },
  }
}

export function useId(): string {
  const ids = getContext<Ids | undefined>(IDS_KEY)
  if (!ids) requireApp("useId", HAMUR_E4202)
  return nextId(ids)
}

export function useHydrated(): { readonly current: boolean } {
  const app = useApp()
  const subscribe = createSubscriber((update) => app.hooks.hook("app:mounted", () => update()))
  return {
    get current() {
      subscribe()
      return !isServer && !app.asyncData.hydrating
    },
  }
}

export function useFormStatus(): Readonly<FormStatus> {
  const store = getContext<FormStatusStore | null | undefined>(FORM_STATUS_KEY)
  const subscribe = createSubscriber((update) => store?.subscribe(update))
  const read = () => {
    subscribe()
    return store ? store.get() : IDLE_FORM_STATUS
  }
  return {
    get pending() {
      return read().pending
    },
    get data() {
      return read().data
    },
    get action() {
      return read().action
    },
  }
}

export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O> {
  const read = useAppState("useForm")
  const form: HandlerForm<I, O> = createForm(fn, {
    app: untrack(read).app,
    submitted: () => untrack(read),
    track: () => subscribe(),
  })
  const subscribe = createSubscriber((update) => form.subscribe(update))
  return form
}

export function useAction<I, O>(
  fn: Handler<I, O>,
  options: ActionOptions<O> & { instance?: string | number } = {},
): {
  readonly run: ActionRunner<I, O>["run"]
  readonly state: ActionValue<O> | undefined
  readonly pending: boolean
  readonly error: HamurError | undefined
  readonly failure: FailureOf<O> | undefined
  reset(): void
} {
  const read = useAppState("useAction")
  const { handlerState } = untrack(read)
  const { instance } = options
  const runner = createActionRunner(fn, {
    app: untrack(read).app,
    instance,
    options: () => options,
    refresh: () => read().router.refresh(),
    restored: restoredResult<O>(handlerState, fn.id, instance),
  })
  const below = getContext<FormStatusStore | null | undefined>(FORM_STATUS_KEY)
  onDestroy(
    below ? below.owner.link(fn.id, runner, instance) : linkActionRunner(untrack(read).app, fn.id, runner, instance),
  )
  const subscribe = createSubscriber((update) => runner.subscribe(update))
  const action = { run: runner.run, reset: runner.reset }
  for (const field of ["state", "pending", "error", "failure"] as const)
    Object.defineProperty(action, field, {
      get: () => {
        subscribe()
        return runner.get()[field]
      },
      enumerable: true,
    })
  return action as ReturnType<typeof useAction<I, O>>
}

export function useOptimistic<T, A = PendingRun>(
  value: T | (() => T),
  reduce: (current: T, pending: A[]) => T,
): { readonly value: T } {
  const source = optimisticSource(useAppState("useOptimistic")().app)
  const subscribe = createSubscriber((update) => source.subscribe(update))
  return {
    get value() {
      subscribe()
      const current = typeof value === "function" ? (value as () => T)() : value
      const pending = source.get()
      return pending.length ? reduce(current, pending as unknown as A[]) : current
    },
  }
}

export function useHead(input: HeadInput | (() => HeadInput)): void {
  const read = useAppState("useHead")
  const resolve = () => (typeof input === "function" ? input() : input)
  const head = read().head
  if (typeof document === "undefined") {
    head.push(resolve())
    return
  }
  let entry: HeadEntry | undefined
  watchPre(() => {
    entry = head.push(untrack(resolve))
    return () => {
      entry?.dispose()
      entry = undefined
      head.apply()
    }
  })
  watch(() => {
    entry?.patch(resolve())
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

export function useServerHead(input: ServerHeadInput | (() => ServerHeadInput)): void {
  if (typeof document !== "undefined") return
  useAppState("useServerHead")().head.push(typeof input === "function" ? input() : input, { server: true })
}

export function useServerSeoMeta(input: ServerSeoMetaInput | (() => ServerSeoMetaInput)): void {
  useServerHead(() => seoMetaToHead(typeof input === "function" ? input() : input))
}

export function useState<T>(key: StateKey<T>): { value: T }
export function useState<T = unknown>(key: string, init?: T | (() => T)): { value: T }
export function useState<T = unknown>(...args: unknown[]): { value: T } {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const store = useAppState("useState")().app.state
  if (!store) throw new Error("useState() needs the app state store")
  store.use(key, init)
  const subscribe = createSubscriber((update) => store.subscribe(key, update))
  return {
    get value() {
      subscribe()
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
  const subscribe = createSubscriber((update) => cookie.subscribe(() => update()))
  return {
    get value() {
      subscribe()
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
  /** Getters whose change re-runs the handler. `false` is accepted and does nothing: nothing watches implicitly. */
  watch?: ReadonlyArray<() => unknown> | false
  getCachedData?: GetCachedData<NoInfer<T>>
  /** Top-level keys of an object result to keep. */
  pick?: readonly K[]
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
  /** Resets the entry of the current key to `idle` (`clearAsyncData`). */
  clear(): void
}

export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
  extends FetchRequest, UseAsyncDataOptions<T, R, K, D> {
  /** The store key, instead of the one derived from the url and the request. */
  key?: string
}

const isServer = typeof document === "undefined"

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
  key: string | (() => string),
  handler: AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
export function useAsyncData<R, T = R, K extends keyof T & string = never>(
  key: string | (() => string),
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
    return keyedAsyncData(first as string | (() => string), () => second as AsyncDataHandler<unknown>, options)
  const { keyOf, handlerFor } = handlerSlots<unknown>(useApp(), first as HandlerReference, second)
  return keyedAsyncData(keyOf, handlerFor, options)
}

function keyedAsyncData<T, R, K extends keyof T & string = never, D = T>(
  key: string | (() => string),
  handlerFor: (key: string) => AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D>,
): UseAsyncDataResult<PickFrom<T, K>, D> {
  const app = useApp()
  const store = app.asyncData
  const never = getContext<boolean | undefined>(NEVER_HYDRATED_KEY) === true
  const {
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    watch: sources,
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
  const fetchWith = (name: string, cached: T | undefined) => {
    store.neverHydrated(name, never)
    keepCached(app, name, getCachedData)
    return store.fetch<T, R>(name, handlerFor(name), { ...settings, cached })
  }
  const initial = (name: string) => fetchWith(name, getCachedData(name, app, { cause: "initial" }))
  const again = (cause: GetCachedDataCause) =>
    refreshCached(app, active, handlerFor(active), settings, getCachedData, cause)
  let active = valueOf(key)
  if (initial(active).status === "pending" && isServer) markWaiting(store)
  const hold = (name: string) => (isServer ? () => {} : store.subscribe(name, () => {}))
  let held = hold(active)
  let unhook = store.onRefresh(active, () => again("refresh:hook"))
  onDestroy(() => unhook())
  if (!isServer) onDestroy(() => held())
  const idle: AsyncDataEntry<T> = {
    data: init?.() as T | undefined,
    error: undefined,
    status: "idle",
    promise: undefined,
  }
  let rekey: (() => void) | undefined
  const subscribe = createSubscriber((update) => {
    let unsubscribe = store.subscribe(active, update)
    rekey = () => {
      unsubscribe()
      unsubscribe = store.subscribe(active, update)
      update()
    }
    return () => {
      unsubscribe()
      rekey = undefined
    }
  })
  const read = () => {
    subscribe()
    return store.get<T>(active) ?? idle
  }
  if (typeof key === "function") {
    watchPre(() => {
      const next = key()
      if (next === active) return
      active = next
      untrack(() => initial(next))
      const previous = held
      held = hold(next)
      unhook()
      unhook = store.onRefresh(next, () => again("refresh:hook"))
      previous()
      rekey?.()
    })
  }
  if (sources && sources.length) {
    let first = true
    watch(() => {
      for (const source of sources) source()
      if (first) first = false
      else void again("watch")
    })
  }
  const refresh = () => again("refresh:manual")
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
    clear: () => clearAsyncData(app, active),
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
  url: U | (() => U),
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
  url: U | (() => U),
  options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<T, K>>
export function useFetch<T = unknown, R = T, K extends keyof T & string = never, D = T>(
  url: string | (() => string),
  options: UseFetchOptions<T, R, K, D> = {},
): UseAsyncDataResult<PickFrom<T, K>, D> {
  return fetchWith<T, R, K, D>(undefined, url, options)
}

function fetchWith<T, R, K extends keyof T & string, D>(
  client: $Fetch | undefined,
  url: string | (() => string),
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
    watch: sources,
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
    watch: sources,
    getCachedData,
  })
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
