/// <reference path="./webmcp.d.ts" />
import {
  computed,
  customRef,
  defineComponent,
  getCurrentInstance,
  getCurrentScope,
  h,
  hasInjectionContext,
  inject,
  isRef,
  onActivated,
  onBeforeUpdate,
  onDeactivated,
  onMounted,
  onScopeDispose,
  onServerPrefetch,
  reactive,
  shallowReactive,
  shallowRef,
  toValue,
  useId,
  watch,
  watchEffect,
  onUnmounted,
} from "vue"
import { reportWebVitals, syncedState } from "hamur/app"
import type { SyncedStateOptions } from "hamur/app"
import {
  asyncDataArguments,
  asyncDataKey,
  checkTransitionName,
  stateArguments,
  fetchKey,
  TIME_PROPS,
  timeView,
  watchTime,
  LOADING_INDICATOR_PROPS,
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
  requireApp,
  DiagnosticError,
  routerFrom,
  wholeApp,
} from "hamur/adapter"
import type { AppHooks, WebVitalMetric } from "hamur/app"
import { whenAppReady } from "hamur/adapter"
import type { RenderEntry } from "hamur/adapter"
import type {
  ComputedRef,
  DefineSetupFnComponent,
  FunctionalComponent,
  MaybeRef,
  MaybeRefOrGetter,
  Ref,
  ShallowRef,
  WatchSource,
} from "vue"
import { clearAsyncData, createForm, useCookie as cookieOf, withoutBase } from "hamur/app"
import type { RouteLocation } from "hamur/app"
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
import type { StateKey as StateKeyOf } from "hamur/app"
import type { HamurEvent } from "hamur/server"
import {
  layoutSegments,
  IDLE_FORM_STATUS,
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
} from "hamur/adapter"
import type {
  AnnouncerActions,
  AnnouncerPoliteness,
  RouteAnnouncerActions,
  RouteAnnouncerPoliteness,
  LoadingIndicatorActions,
  LoadingIndicatorProps,
  LoadingIndicatorOptions,
  TimeInput,
} from "hamur/adapter"
import { prehydrate } from "hamur/adapter"
import type {
  ActionOptions,
  ActionRunner,
  ActionValue,
  FailureOf,
  FormStatus,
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
  ShouldBlock,
  UseBlockerOptions,
  SnapshotOptions,
} from "hamur/adapter"
import type { HandlerForm } from "hamur/app"
import {
  linkPending,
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
import type { CheckedTarget, LinkDefaults, LinkSlot, UseLinkOptions } from "hamur/adapter"
import type {
  AsyncDataHandler,
  GetCachedData,
  GetCachedDataCause,
  HandlerReference,
  NavigationState,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
import type {
  AppContext,
  PendingRun,
  PickFrom,
  AsyncDataEntry,
  ClientRuntimeConfig,
  SiteConfig,
  FetchData,
  AsyncDataOptions,
  AsyncDataStatus,
  UseCookieOptions,
  ErrorPageProps,
  Head,
  HeadInput,
  HeadSafeInput,
  SeoMetaInput,
  HamurError,
  DataOf,
  Reads,
} from "hamur/app"
import {
  AppKey,
  EntryKey,
  ReadsKey,
  TreeKey,
  SlotTreesKey,
  ErrorKey,
  FormStatusKey,
  HeadKey,
  HrefKey,
  LayoutKey,
  MarkdownPageKey,
  SubmittedKey,
  BaseURLKey,
  HeadPatchesKey,
  LinkHrefKey,
  NavigationKey,
  NeverHydratedKey,
  OutletValueKey,
  RouteKey,
  RouterKey,
  StateKey,
  detachedHref,
} from "./keys.ts"
import { $fetch } from "hamur/app"
import type { FetchOptions } from "hamur/app"
import { deepToValue, hasReactive } from "./async-data.ts"
import { defaultGetCachedData, keepCached, refreshCached, signalOf } from "hamur/adapter"
import { HAMUR_E4104 } from "./diagnostics/HAMUR_E4104.ts"
import { HAMUR_E4106 } from "./diagnostics/HAMUR_E4106.ts"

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
import { dataOfLevel, matchesOf } from "hamur/adapter"
import { equalSearch, isOnline, pollInterval, resolveRelative, startPoll, subscribeOnline } from "hamur/adapter"
import type { SetSearch } from "hamur/adapter"
import { APP_UPDATE_OFF, createAppUpdate } from "hamur/adapter"
import type { AppUpdateActions, AppUpdateState } from "hamur/adapter"
import type { MatchedRoute, RouteError, RouteFor, RouteName } from "hamur/adapter"
export type { MatchedRoute } from "hamur/adapter"
export type { DataOf, NavigateToOptions, PickFrom, Read, ReadContext, ReadInput, ReadSource, Reads } from "hamur/app"
export { default as Link } from "./components/Link.vue"
import LinkComponent from "./components/Link.vue"
export { default as Form } from "./components/Form.vue"
export { default as Outlet } from "./components/Outlet.vue"
export { default as ClientFallback } from "./components/ClientFallback.vue"
export { default as ClientOnly } from "./components/ClientOnly.vue"
export { default as DevOnly } from "./components/DevOnly.vue"
export { default as Await } from "./components/Await.vue"
export { default as Navigate } from "./components/Navigate.vue"
export { default as ErrorBoundary } from "./components/ErrorBoundary.vue"
export { default as DefaultErrorPage } from "./components/DefaultErrorPage.vue"
export type { Blocker, BlockerArgs, SnapshotOptions, UseBlockerOptions } from "hamur/adapter"
export type {
  AfterNavigateHook,
  AsyncDataHandler,
  BeforeNavigateHook,
  ErrorBoundaryFallbackProps,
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

export function useDeferred<T>(promise: T): Promise<Awaited<T>> {
  return Promise.resolve(promise) as Promise<Awaited<T>>
}

export function useRoute<N extends RouteName>(name: N): RouteFor<N>
export function useRoute<N extends RouteName = never>(): RouteFor<N>
export function useRoute(): RouteValue
export function useRoute(name?: string): RouteValue {
  const route = inject(RouteKey, null)
  if (!route) requireApp("useRoute", HAMUR_E4104)
  return route
}

export function useResolvedPath(
  to: MaybeRefOrGetter<string>,
  { relative }: { relative?: "route" } = {},
): ComputedRef<string> {
  const route = useRoute()
  return computed(() => resolveRelative(toValue(to), route, relative))
}

export function useOutletContext<T = unknown>(): ComputedRef<T> {
  const value = inject(OutletValueKey, null)
  return computed(() => value?.() as T)
}

export function useLayoutSegments(slot?: string): ComputedRef<string[]> {
  const route = inject(RouteKey, null)
  const entry = inject(EntryKey, null)
  const trees = inject(SlotTreesKey, null)
  if (!route || !entry) requireApp("useLayoutSegments", HAMUR_E4104)
  return computed(() => layoutSegments(route, entry(), slot, trees?.()))
}

export function useLayoutSegment(slot?: string): ComputedRef<string | null> {
  const segments = useLayoutSegments(slot)
  return computed(() => segments.value[0] ?? null)
}

export function useLayout(): ComputedRef<{ name: string | false; props: Record<string, unknown> }> {
  const layout = inject(LayoutKey, null)
  if (!layout) requireApp("useLayout", HAMUR_E4104)
  return layout
}

export function useMarkdownPage(): ComputedRef<RenderEntry["markdownPage"]> {
  const page = inject(MarkdownPageKey, null)
  if (!page) requireApp("useMarkdownPage", HAMUR_E4104)
  return page
}

function heldRouter(): RouterApi | null {
  const held = inject(RouterKey, null)
  return held && routerFrom(held)
}

export function useRouter(): RouterApi {
  const router = heldRouter()
  if (!router) requireApp("useRouter", HAMUR_E4104)
  return router
}

export function useData<R extends Reads>(reads: R): ComputedRef<DataOf<R>> {
  const tree = inject(TreeKey, null)
  const id = inject(EntryKey, null)
  const held = inject(ReadsKey, null)
  const route = inject(RouteKey, null)
  if (!tree || !id || !held || !route) requireApp("useData", HAMUR_E4104)
  const last = {}
  const found = computed<{ data: DataOf<R> } | { error: unknown }>((was) => {
    try {
      const data = dataOfLevel("useData", reads, { tree: tree.value, id: id(), reads: held.value, route }, last)
      return was && "data" in was && was.data === data ? was : { data }
    } catch (error) {
      return { error }
    }
  })
  // Vue gives `undefined` for a computed that threw and is read again, so each read throws here.
  return customRef(() => ({
    get() {
      const now = found.value
      if ("error" in now) throw now.error
      return now.data
    },
    set() {},
  })) as unknown as ComputedRef<DataOf<R>>
}

export function useMatches(): ComputedRef<MatchedRoute[]> {
  const route = inject(RouteKey, null)
  const reads = inject(ReadsKey, null)
  if (!route || !reads) requireApp("useMatches", HAMUR_E4104)
  return computed(() => matchesOf(route, reads.value))
}

export function useApp(): AppContext {
  const app = wholeApp(inject(AppKey, null))
  if (!app) requireApp("useApp", HAMUR_E4104)
  return app
}

export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void {
  onScopeDispose(useApp().hooks.hook(name, fn))
}

export function useReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void {
  onScopeDispose(reportWebVitals(useApp(), fn))
}

export function onAppReady(fn: () => void | Promise<unknown>): void {
  whenAppReady(useApp(), fn)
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

export function useResponseHeader(name: string): Ref<string | undefined> {
  const header = responseHeaderOf(useApp(), name)
  return customRef<string | undefined>((track) => ({
    get() {
      track()
      return header.get()
    },
    set: header.set,
  }))
}

export const HttpStatusCode: FunctionalComponent<{ code: number; text?: string }> = (props) => {
  setResponseStatus(props.code, props.text)
  return null
}
HttpStatusCode.props = ["code", "text"]

export const HttpHeader: FunctionalComponent<{ name: string; value: string }> = (props) => {
  responseHeaderOf(useApp(), props.name).set(props.value)
  return null
}
HttpHeader.props = ["name", "value"]

export const Time = defineComponent(
  (props: TimeInput) => {
    const app = useApp()
    const route = useRoute()
    const now = shallowRef<number | undefined>()
    const view = computed(() => timeView(app, route.path, props, now.value))
    let stop: (() => void) | undefined
    onMounted(() =>
      watch(
        () => view.value.interval,
        (interval) => {
          stop?.()
          stop = interval === undefined ? undefined : watchTime(interval, (next) => (now.value = next))
        },
        { immediate: true },
      ),
    )
    onUnmounted(() => stop?.())
    return () =>
      h(
        "time",
        { datetime: view.value.iso, "data-locale": view.value.locale, "data-time-zone": view.value.timeZone },
        view.value.text,
      )
  },
  {
    name: "Time",
    props: [...TIME_PROPS],
  },
)

export type { LoadingIndicatorProps } from "hamur/adapter"

export function useLoadingIndicator(options?: LoadingIndicatorOptions): {
  progress: Readonly<Ref<number>>
  isLoading: Readonly<Ref<boolean>>
  error: Readonly<Ref<boolean>>
} & LoadingIndicatorActions {
  const store = createLoadingIndicator(useApp(), options)
  const navigation = useNavigation()
  const state = shallowRef(store.get())
  whileMounted(() => {
    state.value = store.get()
    const stopState = store.subscribe(() => (state.value = store.get()))
    const stopFollow = store.follow({
      get: () => navigation.value,
      subscribe: (listener) => watch(navigation, listener, { flush: "sync" }),
    })
    return () => {
      stopState()
      stopFollow()
    }
  })
  return {
    progress: computed(() => state.value.progress),
    isLoading: computed(() => state.value.isLoading),
    error: computed(() => state.value.error),
    start: store.start,
    finish: store.finish,
    set: store.set,
    clear: store.clear,
  }
}

export function useAppUpdate(): { [K in keyof AppUpdateState]: Readonly<Ref<AppUpdateState[K]>> } & AppUpdateActions {
  const store = createAppUpdate(useApp())
  const state = shallowRef<AppUpdateState>(APP_UPDATE_OFF)
  whileMounted(() => {
    state.value = store.get()
    return store.subscribe(() => (state.value = store.get()))
  })
  return {
    available: computed(() => state.value.available),
    buildId: computed(() => state.value.buildId),
    time: computed(() => state.value.time),
    check: store.check,
  }
}

export const LoadingIndicator = defineComponent(
  (props: LoadingIndicatorProps) => {
    const { progress, isLoading, error } = useLoadingIndicator(loadingIndicatorOptions(props))
    const element = shallowRef<HTMLElement | null>(null)
    onMounted(() =>
      watch(
        () => [progress.value, isLoading.value, error.value, props.color, props.errorColor, props.height],
        () =>
          element.value &&
          paintLoadingIndicator(
            element.value,
            { progress: progress.value, isLoading: isLoading.value, error: error.value },
            { color: props.color, errorColor: props.errorColor, height: props.height },
          ),
        { immediate: true, flush: "post" },
      ),
    )
    return () => h("div", { ref: element, "data-hamur-loading-indicator": "", "aria-hidden": "true" })
  },
  {
    name: "LoadingIndicator",
    props: [...LOADING_INDICATOR_PROPS],
  },
)

export function useRouteAnnouncer(): {
  message: Readonly<Ref<string>>
  politeness: Readonly<Ref<RouteAnnouncerPoliteness>>
} & RouteAnnouncerActions {
  const store = createRouteAnnouncer(useApp())
  const state = shallowRef(store.get())
  whileMounted(() => {
    state.value = store.get()
    return store.subscribe(() => (state.value = store.get()))
  })
  return {
    message: computed(() => state.value.message),
    politeness: computed(() => state.value.politeness),
    set: store.set,
    polite: store.polite,
    assertive: store.assertive,
  }
}

export const RouteAnnouncer = defineComponent(
  (props: { politeness?: RouteAnnouncerPoliteness }, { attrs }) => {
    const store = createRouteAnnouncer(useApp())
    const { message, politeness } = useRouteAnnouncer()
    const element = shallowRef<HTMLElement | null>(null)
    const key = {}
    const tick = shallowRef(0)
    const owner = computed(() => (tick.value, store.claim(key, () => tick.value++)))
    let unmount: (() => void) | undefined
    let stop: (() => void) | undefined
    onMounted(() => {
      stop = watch(
        owner,
        (owns) => {
          unmount?.()
          unmount = undefined
          if (!owns) return
          unmount = store.mount()
          if (!attrs.class && !attrs.style && element.value) hideAnnouncer(element.value)
        },
        { immediate: true, flush: "post" },
      )
    })
    onUnmounted(() => {
      stop?.()
      unmount?.()
      store.release(key)
    })
    return () => {
      if (!owner.value) return h("div", { "aria-live": "off", "aria-atomic": "true" })
      const live = props.politeness ?? politeness.value
      return h(
        "div",
        { ref: element, id: ROUTE_ANNOUNCER_ID, "aria-live": live, "aria-atomic": "true", role: announcerRole(live) },
        message.value,
      )
    }
  },
  {
    name: "RouteAnnouncer",
    props: ["politeness"],
  },
)

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): {
  message: Readonly<Ref<string>>
  politeness: Readonly<Ref<AnnouncerPoliteness>>
} & AnnouncerActions {
  const store = createAnnouncer(useApp())
  const state = shallowRef(store.get())
  whileMounted(() => {
    state.value = store.get()
    return store.subscribe(() => (state.value = store.get()))
  })
  return {
    message: computed(() => state.value.message),
    politeness: computed(() => state.value.politeness),
    ...announcerActions(store, politeness),
  }
}

export const Announcer = defineComponent(
  () => {
    const store = createAnnouncer(useApp())
    const state = shallowRef(store.get())
    const polite = shallowRef<HTMLElement | null>(null)
    const assertive = shallowRef<HTMLElement | null>(null)
    onMounted(() => {
      for (const element of [polite.value, assertive.value]) if (element) hideAnnouncer(element)
    })
    whileMounted(() => {
      state.value = store.get()
      const stop = store.subscribe(() => (state.value = store.get()))
      const unmount = store.mount()
      return () => {
        stop()
        unmount()
      }
    })
    return () => [
      h(
        "div",
        { ref: polite, id: ANNOUNCER_POLITE_ID, "aria-live": "polite", "aria-atomic": "true", role: "status" },
        state.value.regions.polite,
      ),
      h(
        "div",
        { ref: assertive, id: ANNOUNCER_ASSERTIVE_ID, "aria-live": "assertive", "aria-atomic": "true", role: "alert" },
        state.value.regions.assertive,
      ),
    ]
  },
  { name: "Announcer" },
)

export function useAsyncDataEntry<T = unknown>(key: string): { data: Ref<T | undefined> }
export function useAsyncDataEntry<I, O>(fn: Handler<I, O>, input?: I): { data: Ref<O | undefined> }
export function useAsyncDataEntry<T = unknown>(
  target: string | HandlerReference,
  input?: unknown,
): { data: Ref<T | undefined> } {
  const store = useApp().asyncData
  const key =
    typeof target === "string" ? target : asyncDataKey(target, deepToValue(input as MaybeRefOrGetter<unknown>))
  const data = customRef<T | undefined>((track, trigger) => {
    if (getCurrentScope()) onScopeDispose(store.subscribe(key, trigger))
    return {
      get() {
        track()
        return store.get<T>(key)?.data
      },
      set(next) {
        store.setData(key, next)
      },
    }
  })
  return { data }
}

export const useNuxtData = useAsyncDataEntry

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

export function useNavigation(): Readonly<ShallowRef<NavigationState>> {
  const navigation = inject(NavigationKey, null)
  if (!navigation) requireApp("useNavigation", HAMUR_E4104)
  return navigation
}

/** A `Link` with `defaults` over `app.link`; a prop of the element wins. */
export function defineLink(defaults: LinkDefaults): typeof LinkComponent {
  return defineComponent({
    name: "Link",
    inheritAttrs: false,
    setup:
      (_, { attrs, slots }) =>
      () =>
        h(LinkComponent as never, { ...attrs, defaults }, slots),
  }) as never
}

/** The `LinkSlot` of a link to `to`, for an element that renders its own `<a>`; `app.link` sets its defaults. */
export function useLink<T extends string = string>(
  to: MaybeRefOrGetter<CheckedTarget<T> | RouteLocation>,
  options?: MaybeRefOrGetter<UseLinkOptions>,
): ComputedRef<LinkSlot> {
  const baseURL = inject(BaseURLKey, "/")
  const resolve = inject(HrefKey, detachedHref)
  const route = inject(RouteKey, null)
  const app = wholeApp(inject(AppKey, null))
  const router = heldRouter()
  const navigation = inject(NavigationKey, null)
  return computed(() => {
    const given = toValue(options) ?? {}
    const defaults = linkDefaultsOf(app)
    const base = toValue(to) as string | RouteLocation
    const searched = route ? searchTarget(relativeTarget(base, route, given.relative), route, given.query) : base
    const { to: target } = resolveLinkTarget(app, searched, given, resolve, given.external)
    const href = resolve(target)
    const state = route
      ? linkState(typeof target === "string" ? target : withoutBase(href, baseURL), route)
      : { active: false, exact: false }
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
        ariaCurrent: state.exact ? "page" : undefined,
        prefetchedClass: defaults.prefetchedClass,
        scroll: given.scroll,
        keepFocus: given.keepFocus,
        prefetchDelay: defaults.prefetchDelay,
        externalRelAttribute: defaults.externalRelAttribute,
      }),
      active: state.active,
      exact: state.exact,
      pending: navigation !== null && linkPending(href, navigation.value, baseURL),
      external: given.external,
      options: {
        replace: given.replace,
        state: given.state,
        viewTransition: given.viewTransition,
        scroll: given.scroll === false ? false : undefined,
        keepFocus: given.keepFocus,
      },
      router,
    })
  })
}

/** Inside a `Link`'s slot, whether a navigation to that link is in flight; `pending` is false anywhere else. */
export function useLinkStatus(): { pending: ComputedRef<boolean> } {
  const href = inject(LinkHrefKey, null)
  const navigation = inject(NavigationKey, null)
  const baseURL = inject(BaseURLKey, "/")
  return {
    pending: computed(() => href !== null && navigation !== null && linkPending(href.value, navigation.value, baseURL)),
  }
}

function navigationHookWhileMounted(kind: NavigationHookKind, fn: (navigation: Navigation) => unknown): void {
  let off: (() => void) | undefined
  onMounted(() => (off = navigationHook(kind, fn as never)))
  onUnmounted(() => off?.())
}

export const onBeforeNavigate = (fn: BeforeNavigateHook): void => navigationHookWhileMounted("before", fn)
export const onNavigate = (fn: NavigateHook): void => navigationHookWhileMounted("navigate", fn)
export const onAfterNavigate = (fn: AfterNavigateHook): void => navigationHookWhileMounted("after", fn)

// `ShapeFlags.COMPONENT_SHOULD_KEEP_ALIVE` of @vue/runtime-core 3.5.44: set on the vnode `KeepAlive` caches; `onActivated` never runs for one it leaves out.
const SHOULD_KEEP_ALIVE = 256

function keptByKeepAlive(): boolean {
  for (let instance = getCurrentInstance(); instance?.parent; instance = instance.parent) {
    if ((instance.parent.vnode.type as { __isKeepAlive?: boolean }).__isKeepAlive)
      return (instance.vnode.shapeFlag & SHOULD_KEEP_ALIVE) !== 0
  }
  return false
}

/** Runs `fn` after the component mounts and each time its kept page is shown again (`onActivated`). */
export function onPageActivated(fn: () => void): void {
  if (keptByKeepAlive()) onActivated(fn)
  else onMounted(fn)
}

/** Runs `fn` each time its kept page is hidden and when the component unmounts (`onDeactivated`). */
export function onPageDeactivated(fn: () => void): void {
  if (keptByKeepAlive()) onDeactivated(fn)
  else onUnmounted(fn)
}

function whileMounted(register: () => () => void): void {
  let off: (() => void) | undefined
  onMounted(() => (off = register()))
  onUnmounted(() => off?.())
}

function routeGuardWhileMounted(kind: RouteGuardKind, fn: NavigationGuard): void {
  const entry = inject(EntryKey, null)
  whileMounted(() => routeGuard(kind, entry?.(), fn))
}

export const onBeforeRouteLeave = (fn: NavigationGuard): void => routeGuardWhileMounted("leave", fn)
export const onBeforeRouteUpdate = (fn: NavigationGuard): void => routeGuardWhileMounted("update", fn)

export function usePreventNavigate(fn: NavigationBlocker): void {
  whileMounted(() => navigationBlocker(fn))
}

export function useBlocker(options: ShouldBlock | UseBlockerOptions): Readonly<ShallowRef<Blocker>> {
  const store = createBlocker(options)
  const value = shallowRef(store.get())
  whileMounted(() => {
    const unsubscribe = store.subscribe(() => void (value.value = store.get()))
    const stop = store.start()
    const stopSync = watchEffect(() => store.sync())
    return () => (stopSync(), stop(), unsubscribe())
  })
  return value
}

export function useSnapshot<T>(key: string, options: SnapshotOptions<T>): void {
  whileMounted(() => registerSnapshot(key, options))
}

export function useSearch(): { value: ComputedRef<RouteValue["search"]>; set: SetSearch }
export function useSearch<S>(select: (search: RouteValue["search"]) => S): { value: ComputedRef<S>; set: SetSearch }
export function useSearch<S>(select?: (search: RouteValue["search"]) => S): {
  value: ComputedRef<S | RouteValue["search"]>
  set: SetSearch
} {
  const route = inject(RouteKey, null)
  const router = heldRouter()
  if (!route || !router) requireApp("useSearch", HAMUR_E4104)
  const value = computed<S | RouteValue["search"]>((previous) => {
    const next = select ? select(route.search) : route.search
    return previous !== undefined && equalSearch(previous, next) ? previous : next
  })
  const set: SetSearch = (change, { replace = true } = {}) => {
    const update = { query: (prev: RouteValue["search"]) => (typeof change === "function" ? change(prev) : change) }
    return replace ? router.replace(update) : router.navigate(update)
  }
  return { value, set }
}

export function usePoll(ms: number, options: { keys?: string[] } = {}): void {
  pollInterval(ms)
  const router = useRouter()
  let stop: (() => void) | undefined
  onMounted(() => (stop = startPoll(ms, () => (options.keys ? router.refresh(options.keys) : router.refresh()))))
  onUnmounted(() => stop?.())
}

export function useOnline(): Readonly<Ref<boolean>> {
  const online = shallowRef(true)
  let off: (() => void) | undefined
  onMounted(() => {
    online.value = isOnline()
    off = subscribeOnline((value) => (online.value = value))
  })
  onUnmounted(() => off?.())
  return online
}

export function useSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): Ref<T> {
  const state = syncedState(key, initial, options)
  const value = shallowRef(initial) as Ref<T>
  let off: (() => void) | undefined
  onMounted(() => {
    value.value = state.get()
    off = state.subscribe((next) => (value.value = next))
  })
  onUnmounted(() => off?.())
  return computed({ get: () => value.value, set: (next: T) => state.set(next) })
}

export { useId }

export function useHydrated(): Readonly<Ref<boolean>> {
  const app = useApp()
  const hydrated = shallowRef(typeof document !== "undefined" && !app.asyncData.hydrating)
  let off: (() => void) | undefined
  onMounted(() => {
    hydrated.value = !app.asyncData.hydrating
    off = app.hooks.hook("app:mounted", () => void (hydrated.value = true))
  })
  onUnmounted(() => off?.())
  return hydrated
}

export function useFormStatus(): Readonly<FormStatus> {
  const store = inject(FormStatusKey, null)
  const status = shallowReactive<FormStatus>({ ...(store ? store.get() : IDLE_FORM_STATUS) })
  if (store) onScopeDispose(store.subscribe(() => Object.assign(status, store.get())))
  return status
}

export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O> {
  const submitted = inject(SubmittedKey, null)
  const version = shallowRef(0)
  const form = createForm(fn, {
    app: wholeApp(inject(AppKey, null)),
    submitted: () => submitted?.value ?? {},
    track: () => void version.value,
  })
  onScopeDispose(form.subscribe(() => (version.value = form.version())))
  return form
}

export interface UseActionResult<I, O> {
  readonly run: ActionRunner<I, O>["run"]
  readonly state: ActionValue<O> | undefined
  readonly pending: boolean
  readonly error: HamurError | undefined
  readonly failure: FailureOf<O> | undefined
  reset(): void
}

export function useAction<I, O>(
  fn: Handler<I, O>,
  options: ActionOptions<O> & { instance?: string | number } = {},
): UseActionResult<I, O> {
  const router = useRouter()
  const { handlerState } = inject(SubmittedKey, null)?.value ?? {}
  const { instance } = options
  const app = wholeApp(inject(AppKey, null))
  const runner = createActionRunner(fn, {
    app,
    instance,
    options: () => options,
    refresh: () => router.refresh(),
    restored: restoredResult<O>(handlerState, fn.id, instance),
  })
  const action = shallowReactive({ ...runner.get(), run: runner.run, reset: runner.reset })
  onScopeDispose(runner.subscribe(() => Object.assign(action, runner.get())))
  const below = inject(FormStatusKey, null)
  if (below) onScopeDispose(below.owner.link(fn.id, runner, instance))
  else if (app) onScopeDispose(linkActionRunner(app, fn.id, runner, instance))
  return action as UseActionResult<I, O>
}

export function useOptimistic<T, A = PendingRun>(
  value: MaybeRefOrGetter<T>,
  reduce: (current: T, pending: A[]) => T,
): ComputedRef<T> {
  const source = optimisticSource(wholeApp(inject(AppKey, null)))
  const pending = shallowRef(source.get())
  onScopeDispose(source.subscribe(() => (pending.value = source.get())))
  return computed(() =>
    pending.value.length ? reduce(toValue(value), pending.value as unknown as A[]) : toValue(value),
  )
}

export function useError(): ShallowRef<RouteError | undefined>
export function useError(): ShallowRef<ErrorPageProps | undefined> {
  const source = inject(ErrorKey, null)
  if (!source) requireApp("useError", HAMUR_E4104)
  const { store, shown } = source
  const initial = shown.value
  const error = shallowRef(store?.get() ?? initial)
  if (store) onScopeDispose(store.subscribe(() => (error.value = store.get() ?? initial)))
  else watch(shown, (next) => (error.value = next), { flush: "sync" })
  return error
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

type MaybeRefOrGetterDeep<T> = MaybeRefOrGetter<
  T extends (...args: never[]) => unknown
    ? T
    : T extends readonly (infer U)[]
      ? MaybeRefOrGetterDeep<U>[]
      : T extends object
        ? { [K in keyof T]: MaybeRefOrGetterDeep<T[K]> }
        : T
>

const headValue = <T>(input: MaybeRefOrGetterDeep<T>) => deepToValue(input, true) as T

export function useHead(input: MaybeRefOrGetterDeep<HeadInput>): void {
  const head = inject(HeadKey, null) ?? wholeApp(inject(AppKey, null))?.head
  if (!head) requireApp("useHead", HAMUR_E4104)
  const entry = head.push(headValue<HeadInput>(input))
  if (hasReactive(input)) inject(HeadPatchesKey, null)?.push(() => entry.patch(headValue<HeadInput>(input)))
  onMounted(() => scheduleApply(head))
  watch(
    () => headValue<HeadInput>(input),
    (next) => {
      entry.patch(next)
      scheduleApply(head)
    },
    { deep: true },
  )
  if (getCurrentScope()) {
    onScopeDispose(() => {
      entry.dispose()
      if (typeof document !== "undefined") scheduleApply(head)
    })
  }
}

export function useSeoMeta(input: MaybeRefOrGetterDeep<SeoMetaInput>): void {
  useHead(() => seoMetaToHead(headValue<SeoMetaInput>(input)))
}

type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">

export function useHeadSafe(input: MaybeRefOrGetterDeep<HeadSafeInput>): void {
  useHead(() => sanitizeHead(headValue<HeadSafeInput>(input)))
}

type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number]

// The attributes are not reactive; a snapshot taken before each update lets the getter of useHead track them.
function headAttrsComponent<P extends Record<string, any>>(
  name: string,
  toInput: (attrs: Record<string, unknown>) => HeadInput,
): DefineSetupFnComponent<P> {
  return defineComponent(
    (_props: P, { attrs }) => {
      const snapshot = shallowRef({ ...attrs })
      onBeforeUpdate(() => (snapshot.value = { ...attrs }))
      useHead(() => toInput(snapshot.value))
      return () => null
    },
    { name, inheritAttrs: false },
  ) as unknown as DefineSetupFnComponent<P>
}

export const HeadTitle = defineComponent(
  (props: { title: string; template?: string }) => {
    useHead(() => ({ title: props.title, titleTemplate: props.template }))
    return () => null
  },
  { name: "HeadTitle", props: ["title", "template"] },
)
export const HeadMeta = headAttrsComponent<HeadProps<"meta">>("HeadMeta", (attrs) => ({
  meta: [attrs as HeadProps<"meta">],
}))
export const HeadLink = headAttrsComponent<HeadProps<"link">>("HeadLink", (attrs) => ({
  link: [attrs as HeadProps<"link">],
}))
export const HeadScript = headAttrsComponent<HeadProps<"script">>("HeadScript", (attrs) => ({
  script: [attrs as HeadProps<"script">],
}))
export const HeadStyle = headAttrsComponent<HeadProps<"style">>("HeadStyle", (attrs) => ({
  style: [attrs as HeadProps<"style">],
}))
export const HtmlAttrs = headAttrsComponent<Record<string, string>>("HtmlAttrs", (attrs) => ({
  htmlAttrs: attrs as Record<string, string>,
}))
export const BodyAttrs = headAttrsComponent<Record<string, string>>("BodyAttrs", (attrs) => ({
  bodyAttrs: attrs as Record<string, string>,
}))

export function useServerHead(input: MaybeRefOrGetterDeep<ServerHeadInput>): void {
  if (typeof document !== "undefined") return
  const head = inject(HeadKey, null) ?? wholeApp(inject(AppKey, null))?.head
  if (!head) requireApp("useServerHead", HAMUR_E4104)
  const entry = head.push(headValue<ServerHeadInput>(input), { server: true })
  if (hasReactive(input)) inject(HeadPatchesKey, null)?.push(() => entry.patch(headValue<ServerHeadInput>(input)))
}

export function useServerSeoMeta(input: MaybeRefOrGetterDeep<ServerSeoMetaInput>): void {
  useServerHead(() => seoMetaToHead(headValue<ServerSeoMetaInput>(input)))
}

export function useState<T>(key: StateKeyOf<T>): Ref<T>
export function useState<T>(key: string, init?: T | (() => T)): Ref<T>
export function useState<T>(...args: unknown[]): Ref<T> {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const state = inject(StateKey, null)
  if (!state) requireApp("useState", HAMUR_E4104)
  state.use(key, init)
  return customRef<T>((track, trigger) => {
    if (getCurrentScope()) onScopeDispose(state.subscribe(key, trigger))
    return {
      get() {
        track()
        return state.get<T>(key) as T
      },
      set(value) {
        state.set(key, value)
      },
    }
  })
}

export interface UseCookieWatchOptions {
  /** `true` (default): a change inside an object value writes the cookie; `"shallow"`: only `.value = …` writes; `false`: nothing writes, `.value = …` is kept in the ref only. */
  watch?: boolean | "shallow"
}

export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & UseCookieWatchOptions & { default: () => T },
): Ref<T>
export function useCookie<T = string>(
  name: string,
  options?: Omit<UseCookieOptions<T>, "app"> & UseCookieWatchOptions,
): Ref<T | undefined>
export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & UseCookieWatchOptions = {},
): Ref<T | undefined> {
  const app = hasInjectionContext() ? wholeApp(inject(AppKey, null)) : null
  if (!app && typeof document === "undefined") throw new DiagnosticError(HAMUR_E4106, { name })
  const { watch: mode = true, ...rest } = options
  const cookie = cookieOf<T>(name, { ...rest, ...(app ? { app } : {}) })
  const encode = (value: T | undefined): string | undefined => {
    if (value === undefined) return undefined
    try {
      return rest.encode ? rest.encode(value) : JSON.stringify(value)
    } catch {
      return undefined
    }
  }
  let seen: T | undefined
  let baseline: string | undefined
  let local: { value: T | undefined } | undefined
  const ref = customRef<T | undefined>((track, trigger) => {
    if (getCurrentScope())
      onScopeDispose(
        cookie.subscribe(() => {
          local = undefined
          trigger()
        }),
      )
    return {
      get() {
        track()
        if (local) return local.value
        const value = cookie.get()
        if (value !== seen) {
          seen = value
          baseline = encode(value)
        }
        return mode === true && typeof value === "object" && value !== null ? (reactive(value) as T) : value
      },
      set(value) {
        if (mode === false) {
          local = { value }
          trigger()
        } else cookie.set(value)
      },
    }
  })
  if (mode === true && getCurrentScope())
    watch(
      ref,
      () => {
        const value = cookie.get()
        const now = encode(value)
        if (now === baseline) return
        baseline = now
        cookie.set(value)
      },
      { deep: true },
    )
  return ref
}

export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
  AsyncDataOptions<T, R, D>,
  "pick"
> {
  /** Sources that re-run the handler when they change. In `useFetch`, `false` also stops `url`, `query` and `body` from re-fetching on change. */
  watch?: WatchSource[] | false
  getCachedData?: GetCachedData<NoInfer<T>>
  /** Top-level keys of an object result to keep. */
  pick?: readonly K[]
  /** `true` makes `data` deeply reactive; the default `false` keeps it a shallow ref, tracked by replacement only. */
  deep?: boolean
}

export interface UseAsyncDataResult<T, D = undefined> {
  data: ComputedRef<T | D>
  error: ComputedRef<HamurError | undefined>
  status: ComputedRef<AsyncDataStatus>
  /** `status === "pending"`, or `idle` without data under `app.asyncData.pendingWhenIdle`. */
  pending: ComputedRef<boolean>
  refresh(): Promise<void>
  /** The same function as `refresh`. */
  execute(): Promise<void>
  /** Resets the entry of the current key to `idle` (`clearAsyncData`). */
  clear(): void
}

/** What a call returns: the values at once, and `await` gives them once the run it started has ended. */
interface AsyncDataCall<T, D = undefined> extends UseAsyncDataResult<T, D>, PromiseLike<UseAsyncDataResult<T, D>> {}

export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
  extends Omit<FetchOptions, "query" | "body">, UseAsyncDataOptions<T, R, K, D> {
  /** The store key, instead of the one derived from the url and the request. */
  key?: string
  query?: MaybeRefOrGetter<Record<string, MaybeRef<unknown>> | undefined>
  body?: MaybeRefOrGetter<unknown>
}

export function useAsyncData<I, R, T = R, K extends keyof T & string = never, D = T>(
  fn: Handler<I, R>,
  input: MaybeRefOrGetter<NoInfer<I>> | undefined,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): AsyncDataCall<PickFrom<T, K>, D>
export function useAsyncData<I, R, T = R, K extends keyof T & string = never>(
  fn: Handler<I, R>,
  input?: MaybeRefOrGetter<NoInfer<I>>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): AsyncDataCall<PickFrom<T, K>>
export function useAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
  key: MaybeRefOrGetter<string>,
  handler: AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): AsyncDataCall<PickFrom<T, K>, D>
export function useAsyncData<R, T = R, K extends keyof T & string = never>(
  key: MaybeRefOrGetter<string>,
  handler: AsyncDataHandler<R>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): AsyncDataCall<PickFrom<T, K>>
export function useAsyncData(...args: unknown[]): AsyncDataCall<any, any> {
  const [first, second, given] = asyncDataArguments("useAsyncData", args, isRef) as [
    MaybeRefOrGetter<string> | HandlerReference,
    unknown,
    UseAsyncDataOptions<any, any, any, any> | undefined,
  ]
  const options = given ?? {}
  if (!isHandlerReference(first))
    return keyedAsyncData(first as MaybeRefOrGetter<string>, () => second as AsyncDataHandler<unknown>, options)
  return handlerAsyncData(first as HandlerReference, second as MaybeRefOrGetter<unknown>, options)
}

/** `input` is read deeply inside the watch of the key, so a ref or getter in it re-keys the entry. */
function handlerAsyncData(
  fn: HandlerReference,
  input: MaybeRefOrGetter<unknown>,
  options: UseAsyncDataOptions<any, any, any, any>,
): AsyncDataCall<any, any> {
  const app = useApp()
  const inputs = new Map<string, unknown>()
  const keyOf = () => {
    const value = deepToValue(input)
    const name = asyncDataKey(fn, value)
    inputs.set(name, value)
    return name
  }
  const handlerFor = (name: string): AsyncDataHandler<unknown> => {
    const value = inputs.has(name) ? inputs.get(name) : deepToValue(input)
    return ({ signal }) =>
      (fn as (input: unknown, init: { signal: AbortSignal; event: AppContext["event"] }) => Promise<unknown>)(value, {
        signal,
        event: app.event,
      })
  }
  if (getCurrentScope()) onScopeDispose(() => inputs.clear())
  return keyedAsyncData(keyOf, handlerFor, options, (name) => inputs.delete(name))
}

function keyedAsyncData<T, R, K extends keyof T & string = never, D = T>(
  key: MaybeRefOrGetter<string>,
  handlerFor: (key: string) => AsyncDataHandler<R>,
  options: UseAsyncDataOptions<T, R, K, D>,
  release?: (key: string) => void,
): AsyncDataCall<PickFrom<T, K>, D> {
  const app = wholeApp(inject(AppKey, null))
  if (!app) requireApp("useAsyncData", HAMUR_E4104)
  const store = app.asyncData
  const never = inject(NeverHydratedKey, false)
  const {
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    deep,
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
  const first = (name: string) => {
    store.neverHydrated(name, never)
    keepCached(app, name, getCachedData)
    return store.fetch<T, R>(name, handlerFor(name), {
      ...settings,
      cached: getCachedData(name, app, { cause: "initial" }),
    })
  }
  const active = shallowRef(toValue(key))
  let entry = first(active.value)
  const changes = shallowRef(0)
  const changed = () => void changes.value++
  const scoped = getCurrentScope() !== undefined
  let unsubscribe = scoped ? store.subscribe(active.value, changed) : () => {}
  let unhook = scoped ? store.onRefresh(active.value, () => again("refresh:hook")) : () => {}
  let disposed = false
  if (scoped) onScopeDispose(() => ((disposed = true), unsubscribe(), unhook()))
  if (typeof key !== "string") {
    watch(
      () => toValue(key),
      (next, previous) => {
        unsubscribe()
        unhook()
        entry = first(next)
        if (scoped) {
          unsubscribe = store.subscribe(next, changed)
          unhook = store.onRefresh(next, () => again("refresh:hook"))
        }
        active.value = next
        if (previous !== next) release?.(previous)
      },
    )
  }
  const snapshot = computed<AsyncDataEntry<T>>(() => {
    void changes.value
    return store.get<T>(active.value) ?? entry
  })
  // Vue starts a new useId() prefix below a component with this hook, so the browser needs it too, pending or not.
  if (getCurrentInstance()) {
    const { promise } = entry
    onServerPrefetch(() => promise)
  }
  const again = async (cause: GetCachedDataCause) => {
    const name = active.value
    // A disposed instance holds the key only for the run, so the purge rule removes an entry nobody reads.
    const hold = disposed ? store.subscribe(name, () => {}) : undefined
    try {
      await refreshCached(app, name, handlerFor(name), settings, getCachedData, cause)
    } finally {
      hold?.()
    }
  }
  if (Array.isArray(sources) && sources.length) watch(sources, () => void again("watch"))
  const refresh = () => again("refresh:manual")
  const result: UseAsyncDataResult<PickFrom<T, K>, D> = {
    data: computed(() => {
      const value = snapshot.value.data
      return (deep === true && value !== null && typeof value === "object" ? reactive(value) : value) as
        PickFrom<T, K> | D
    }),
    error: computed(() => snapshot.value.error),
    status: computed(() => snapshot.value.status),
    pending: computed(() => isPending(app, snapshot.value)),
    refresh,
    execute: refresh,
    clear: () => clearAsyncData(app, active.value),
  }
  // The server renders the data of a lazy call too, so only the browser goes on without it.
  const ended = async () => {
    if (lazy && typeof document !== "undefined") return result
    for (let run = entry.promise; run; run = store.get(active.value)?.promise) await run
    return result
  }
  // Not enumerable, so a copy of the values (`{ ...useFetch(url) }`) is no promise.
  return Object.defineProperty({ ...result }, "then", {
    value: (...then: Parameters<Promise<typeof result>["then"]>) => ended().then(...then),
  }) as AsyncDataCall<PickFrom<T, K>, D>
}

type DeepRef<T> = T extends
  | Date
  | Blob
  | ArrayBufferView
  | ArrayBuffer
  | FormData
  | URLSearchParams
  | ReadableStream
  | ((...args: never[]) => unknown)
  ? T
  : MaybeRef<T extends readonly (infer E)[] ? DeepRef<E>[] : T extends object ? { [K in keyof T]: DeepRef<T[K]> } : T>
/** What a literal `useFetch` call is checked against; any other call stays loose. `query` and `body` take refs, getters and refs inside, as `deepToValue` resolves them. */
type FetchInput<X> = X extends { key: infer K extends string; input: infer I }
  ? FetchInputField<I, K, MaybeRefOrGetter<DeepRef<I>>>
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
  url: MaybeRefOrGetter<U>,
  options?: Unkeyed<UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D>, FetchCheckedInput<U, M, B>> &
    FetchCall<U, M, B>,
): AsyncDataCall<PickFrom<FetchData<U, M>, K>, D>
export function useFetch<
  T = unknown,
  R = T,
  K extends keyof T & string = never,
  D = T,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  url: MaybeRefOrGetter<U>,
  options: Unkeyed<UseFetchOptions<T, R, K, D>, FetchCheckedInput<U, M, B>> & { default: () => D } & FetchCall<U, M, B>,
): AsyncDataCall<PickFrom<T, K>, D>
export function useFetch<
  T = unknown,
  R = T,
  K extends keyof T & string = never,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  url: MaybeRefOrGetter<U>,
  options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
): AsyncDataCall<PickFrom<T, K>>
export function useFetch<T = unknown, R = T, K extends keyof T & string = never, D = T>(
  url: MaybeRefOrGetter<string>,
  options: UseFetchOptions<T, R, K, D> = {},
): AsyncDataCall<PickFrom<T, K>, D> {
  return fetchWith<T, R, K, D>(undefined, url, options)
}

function fetchWith<T, R, K extends keyof T & string, D>(
  client: $Fetch | undefined,
  url: MaybeRefOrGetter<string>,
  options: UseFetchOptions<T, R, K, D>,
): AsyncDataCall<PickFrom<T, K>, D> {
  const {
    key: fixedKey,
    server,
    lazy,
    default: init,
    transform,
    immediate,
    dedupe,
    pick,
    deep,
    watch: sources,
    getCachedData,
    query,
    body,
    ...rest
  } = options
  const request = (): FetchOptions => {
    const resolved: FetchOptions = { ...rest }
    const resolvedQuery = deepToValue(query) as FetchOptions["query"]
    const resolvedBody = deepToValue(body)
    if (resolvedQuery !== undefined) resolved.query = resolvedQuery
    if (resolvedBody !== undefined) resolved.body = resolvedBody
    return resolved
  }
  const fetcher = client ?? useApp().fetch ?? $fetch
  const requests = new Map<string, { url: string; request: FetchOptions }>()
  const keyOf = () => {
    const target = toValue(url)
    const resolved = request()
    const name = fetchKey(target, resolved)
    requests.set(name, { url: target, request: resolved })
    return name
  }
  const fixed = fixedKey !== undefined || sources === false
  const handlerFor = (name: string): AsyncDataHandler<R> => {
    const { url: target, request: resolved } = (!fixed && requests.get(name)) || {
      url: toValue(url),
      request: request(),
    }
    return ({ signal }) => fetcher<R>(target, { ...resolved, signal: signalOf(resolved.signal, signal) })
  }
  if (getCurrentScope()) onScopeDispose(() => requests.clear())
  const key = fixed ? (fixedKey ?? fetchKey(toValue(url), request())) : keyOf
  const watched =
    fixedKey !== undefined && sources !== false
      ? [...(sources ?? []), () => fetchKey(toValue(url), request())]
      : sources
  return keyedAsyncData<T, R, K, D>(
    key,
    handlerFor,
    { server, lazy, default: init, transform, immediate, dedupe, pick, deep, watch: watched, getCachedData },
    (name) => requests.delete(name),
  )
}

/** `createUseFetch` defaults change what a call sends (method, body, query, baseURL), so its calls check nothing. */
interface UseFetchLoose {
  <U extends string, M extends string = "GET", K extends keyof FetchData<U, M> & string = never, D = undefined>(
    url: MaybeRefOrGetter<U>,
    options?: UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D> & { method?: M },
  ): AsyncDataCall<PickFrom<FetchData<U, M>, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never, D = T>(
    url: MaybeRefOrGetter<string>,
    options: UseFetchOptions<T, R, K, D> & { default: () => D },
  ): AsyncDataCall<PickFrom<T, K>, D>
  <T = unknown, R = T, K extends keyof T & string = never>(
    url: MaybeRefOrGetter<string>,
    options?: UseFetchOptions<T, R, K, undefined>,
  ): AsyncDataCall<PickFrom<T, K>>
}

type AnyFetchOptions = UseFetchOptions<any, any, any, any>

/** `useFetch` with `defaults` under every call's options; `$fetch` replaces the request-bound client, e.g. a `$fetch.create` one. */
export function createUseFetch(
  defaults: AnyFetchOptions | ((options: AnyFetchOptions) => AnyFetchOptions),
  { $fetch: client }: { $fetch?: $Fetch } = {},
): UseFetchLoose {
  return ((url: MaybeRefOrGetter<string>, options?: AnyFetchOptions) =>
    fetchWith(
      client,
      url,
      resolveCallOptions(defaults, options, (value) => deepToValue(value)),
    )) as unknown as UseFetchLoose
}

/** `useAsyncData` with `defaults` under every call's options. */
export function createUseAsyncData(
  defaults:
    | UseAsyncDataOptions<any, any, any, any>
    | ((options: UseAsyncDataOptions<any, any, any, any>) => UseAsyncDataOptions<any, any, any, any>),
): typeof useAsyncData {
  return ((...args: unknown[]) => {
    const [first, second, options] = asyncDataArguments("useAsyncData", args, isRef)
    return useAsyncData(
      first as never,
      second as never,
      resolveCallOptions(defaults, options as UseAsyncDataOptions<any, any, any, any> | undefined),
    )
  }) as typeof useAsyncData
}

export const useLazyFetch: typeof useFetch = ((url: MaybeRefOrGetter<string>, options?: AnyFetchOptions) =>
  useFetch(url, { ...options, lazy: true })) as typeof useFetch

export const useLazyAsyncData: typeof useAsyncData = ((...args: unknown[]) => {
  const [first, second, options] = asyncDataArguments("useLazyAsyncData", args, isRef)
  return useAsyncData(first as never, second as never, {
    ...(options as UseAsyncDataOptions<any, any, any, any>),
    lazy: true,
  })
}) as typeof useAsyncData

export function transitionName(name: string): { style: { viewTransitionName: string } } {
  return { style: { viewTransitionName: checkTransitionName(name) } }
}
