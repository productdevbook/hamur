import {
  DestroyRef,
  afterNextRender,
  assertInInjectionContext,
  computed,
  effect,
  inject,
  signal,
  type Signal,
} from "@angular/core"
import {
  createBlocker,
  layoutOf,
  layoutSegments,
  matchesOf,
  navigationBlocker,
  navigationHook,
  registerSnapshot,
  resolveRelative,
  routeDataOf,
  routeGuard,
  equalSearch,
} from "hamur/adapter"
import { markdownPageOf } from "hamur/app"
import type {
  RenderEntry,
  AfterNavigateHook,
  BeforeNavigateHook,
  Blocker,
  MatchedRoute,
  NavigateHook,
  NavigationBlocker,
  NavigationGuard,
  NavigationHookKind,
  NavigationState,
  RouteDataName,
  RouteDataOf,
  RouteFor,
  RouteGuardKind,
  RouteName,
  RouteValue,
  RouterApi,
  SetSearch,
  ShouldBlock,
  SnapshotOptions,
  UseBlockerOptions,
} from "hamur/adapter"
import {
  HAMUR_NAVIGATION,
  HAMUR_OUTLET_CONTEXT,
  HAMUR_PAYLOAD,
  HAMUR_ROOT_TREE,
  HAMUR_ROUTE,
  HAMUR_ROUTER,
  dataOf,
  entryOf,
  levelEntryOf,
  required,
} from "./context.ts"

/** The route on screen; one signal per component, a new value on every navigation. */
export function injectRoute<N extends RouteName>(name: N): Signal<RouteFor<N>>
export function injectRoute<N extends RouteName = never>(): Signal<RouteFor<N>>
export function injectRoute(): Signal<RouteValue>
export function injectRoute(_name?: string): Signal<RouteValue> {
  assertInInjectionContext(injectRoute)
  return required(HAMUR_ROUTE, "injectRoute")
}

export function injectRouter(): RouterApi {
  assertInInjectionContext(injectRouter)
  return required(HAMUR_ROUTER, "injectRouter")
}

export function injectNavigation(): Signal<NavigationState> {
  assertInInjectionContext(injectNavigation)
  return required(HAMUR_NAVIGATION, "injectNavigation")
}

/** The app path a relative `to` leads to from the route on screen. */
export function injectResolvedPath(
  to: string | (() => string),
  { relative }: { relative?: "route" } = {},
): Signal<string> {
  assertInInjectionContext(injectResolvedPath)
  const route = required(HAMUR_ROUTE, "injectResolvedPath")
  return computed(() => resolveRelative(typeof to === "function" ? to() : to, route(), relative))
}

/** The `context` of the nearest `Outlet` above that has one. */
export function injectOutletContext<T = unknown>(): Signal<T> {
  assertInInjectionContext(injectOutletContext)
  const value = inject(HAMUR_OUTLET_CONTEXT, { optional: true })
  return computed(() => value?.() as T)
}

/** The path segments of the route below the calling level, outermost first. */
export function injectLayoutSegments(slot?: string): Signal<string[]> {
  assertInInjectionContext(injectLayoutSegments)
  const route = required(HAMUR_ROUTE, "injectLayoutSegments")
  const entry = levelEntryOf("injectLayoutSegments")
  return computed(() => layoutSegments(route(), entry()?.id, slot, entry()?.outlets))
}

export function injectLayoutSegment(slot?: string): Signal<string | null> {
  assertInInjectionContext(injectLayoutSegment)
  const segments = injectLayoutSegments(slot)
  return computed(() => segments()[0] ?? null)
}

/** The layout the page renders in and its props; `{ name: false, props: {} }` when it renders none. */
export function injectLayout(): Signal<ReturnType<typeof layoutOf>> {
  assertInInjectionContext(injectLayout)
  const tree = required(HAMUR_ROOT_TREE, "injectLayout")
  return computed(() => layoutOf(tree()))
}

/** The frontmatter, headings and table of contents of the Markdown page on screen; `undefined` when the page is not a Markdown page. */
export function injectMarkdownPage(): Signal<RenderEntry["markdownPage"]> {
  assertInInjectionContext(injectMarkdownPage)
  const tree = required(HAMUR_ROOT_TREE, "injectMarkdownPage")
  return computed(() => markdownPageOf(tree()))
}

/** The matched routes, outermost first, each with its params and loader data. */
export function injectMatches(): Signal<MatchedRoute[]> {
  assertInInjectionContext(injectMatches)
  const route = required(HAMUR_ROUTE, "injectMatches")
  const payload = required(HAMUR_PAYLOAD, "injectMatches")
  return computed(() => matchesOf(route(), dataOf(payload), payload().reads as Record<string, unknown> | undefined))
}

/** The loader data of route `name` while it is in the matched chain, else `undefined`. */
export function injectRouteData<N extends RouteDataName>(name: N): Signal<RouteDataOf<N>> {
  assertInInjectionContext(injectRouteData)
  const route = required(HAMUR_ROUTE, "injectRouteData")
  const payload = required(HAMUR_PAYLOAD, "injectRouteData")
  return computed(() => routeDataOf(route(), dataOf(payload), name) as RouteDataOf<N>)
}

/** The validated search params of the route and a setter that replaces the entry, or pushes one with `{ replace: false }`. */
export function injectSearch(): { value: Signal<RouteValue["search"]>; set: SetSearch }
export function injectSearch<S>(select: (search: RouteValue["search"]) => S): { value: Signal<S>; set: SetSearch }
export function injectSearch<S>(select?: (search: RouteValue["search"]) => S): {
  value: Signal<S | RouteValue["search"]>
  set: SetSearch
} {
  assertInInjectionContext(injectSearch)
  const route = required(HAMUR_ROUTE, "injectSearch")
  const router = required(HAMUR_ROUTER, "injectSearch")
  const value = computed<S | RouteValue["search"]>(() => (select ? select(route().search) : route().search), {
    equal: equalSearch,
  })
  const set: SetSearch = (change, { replace = true } = {}) => {
    const update = { query: (prev: RouteValue["search"]) => (typeof change === "function" ? change(prev) : change) }
    return replace ? router.replace(update) : router.navigate(update)
  }
  return { value, set }
}

function whileAlive(register: () => () => void): void {
  inject(DestroyRef).onDestroy(register())
}

function hook(kind: NavigationHookKind, fn: (...args: never[]) => unknown): void {
  whileAlive(() => navigationHook(kind, fn as never))
}

/** Runs `fn` before a navigation; removed when the component is destroyed. */
export function onBeforeNavigate(fn: BeforeNavigateHook): void {
  assertInInjectionContext(onBeforeNavigate)
  hook("before", fn)
}

export function onNavigate(fn: NavigateHook): void {
  assertInInjectionContext(onNavigate)
  hook("navigate", fn)
}

export function onAfterNavigate(fn: AfterNavigateHook): void {
  assertInInjectionContext(onAfterNavigate)
  hook("after", fn)
}

function guard(kind: RouteGuardKind, fn: NavigationGuard, name: string): void {
  const entry = entryOf(name)
  whileAlive(() => routeGuard(kind, entry(), fn))
}

/** Runs `fn` when the navigation leaves this page; removed when the component is destroyed. */
export function onBeforeRouteLeave(fn: NavigationGuard): void {
  assertInInjectionContext(onBeforeRouteLeave)
  guard("leave", fn, "onBeforeRouteLeave")
}

/** Runs `fn` when the navigation keeps this page and changes its params or query. */
export function onBeforeRouteUpdate(fn: NavigationGuard): void {
  assertInInjectionContext(onBeforeRouteUpdate)
  guard("update", fn, "onBeforeRouteUpdate")
}

/** `fn` answers whether a navigation is stopped; removed when the component is destroyed. */
export function injectPreventNavigate(fn: NavigationBlocker): void {
  assertInInjectionContext(injectPreventNavigate)
  whileAlive(() => navigationBlocker(fn))
}

/** A blocker held while the component lives; its state is a signal. */
export function injectBlocker(options: ShouldBlock | UseBlockerOptions): Signal<Blocker> {
  assertInInjectionContext(injectBlocker)
  const store = createBlocker(options)
  const value = signal(store.get())
  const unsubscribe = store.subscribe(() => value.set(store.get()))
  const stop = store.start()
  effect(() => store.sync())
  inject(DestroyRef).onDestroy(() => {
    stop()
    unsubscribe()
  })
  return value.asReadonly()
}

/** Keeps `capture()` per history entry and calls `restore` when back or a reload returns to it, from the first render until the component is destroyed. */
export function injectSnapshot<T>(key: string, options: SnapshotOptions<T>): void {
  assertInInjectionContext(injectSnapshot)
  const destroy = inject(DestroyRef)
  afterNextRender(() => destroy.onDestroy(registerSnapshot(key, options)))
}
