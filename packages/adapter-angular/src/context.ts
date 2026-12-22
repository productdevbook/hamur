import { InjectionToken, PLATFORM_ID, inject, signal } from "@angular/core"
import type { EnvironmentInjector, EnvironmentProviders, Provider, Signal, WritableSignal } from "@angular/core"
import { DiagnosticError, createRouterApi, pathTarget, routeStateOf, requireApp } from "hamur/adapter"
import type {
  ClientContext,
  IslandContext,
  NavigationState,
  RenderContext,
  RenderEntry,
  RenderTree,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
import { withBase } from "hamur/app"
import type { AppContext, ErrorPageProps, RouteLocation } from "hamur/app"
import { HAMUR_E4610 } from "./diagnostics/HAMUR_E4610.ts"
import { HAMUR_E4611 } from "./diagnostics/HAMUR_E4611.ts"

/** `app.adapter`, handed to `app:adapter` before the application is created; a plugin pushes Angular providers. */
export interface AngularSetup {
  providers: Array<Provider | EnvironmentProviders>
  /** The application's injector, set once it is bootstrapped. */
  readonly injector: EnvironmentInjector | undefined
}

type Source = Pick<RenderContext | ClientContext, "route" | "tree" | "payload" | "app"> &
  Partial<Pick<RenderContext, "baseURL" | "href" | "url">> & { navigator?: unknown }
type Payload = RenderContext["payload"]

/** Dev-only diagnostics read it; a test sets it, as the build defines `import.meta.dev`. */
export const mode = { dev: (import.meta as { dev?: boolean }).dev === true }

export const HAMUR_APP = new InjectionToken<AppContext>("hamur app")
export const HAMUR_TREE = new InjectionToken<Signal<RenderTree>>("hamur tree")
/** The tree of the page; `HAMUR_TREE` is the chain of a slot below an `Outlet name`. */
export const HAMUR_ROOT_TREE = new InjectionToken<Signal<RenderTree>>("hamur root tree")
export const HAMUR_ROUTER = new InjectionToken<RouterApi>("hamur router")
export const HAMUR_NAVIGATION = new InjectionToken<Signal<NavigationState>>("hamur navigation")
export const HAMUR_BASE_URL = new InjectionToken<string>("hamur base url")
export const HAMUR_HREF = new InjectionToken<RenderContext["href"]>("hamur href")
/** The value an `Outlet` above hands to the entries it renders. */
export const HAMUR_OUTLET_CONTEXT = new InjectionToken<Signal<unknown>>("hamur outlet context")
export const HAMUR_ROUTE: InjectionToken<Signal<RouteValue>> = new InjectionToken("hamur route")
export const HAMUR_PAYLOAD: InjectionToken<Signal<Payload>> = new InjectionToken("hamur payload")
/** What a level does with a throw of the entry it creates: recorded for `render` on the server, the error page in the browser. */
export const HAMUR_FAIL = new InjectionToken<(error: unknown) => void>("hamur fail")
/** Hands an error to the level above, for one that reaches it outside a check of Angular's. */
export const HAMUR_RAISE = new InjectionToken<(error: unknown) => void>("hamur raise")
/** The page's render or client context as `routeBoundary` reads it, built from the latest tree the state was given. */
export const HAMUR_CONTEXT = new InjectionToken<() => RenderContext | ClientContext>("hamur context")
/** The error a route boundary or not-found component shows: set on the injector of an entry the core marks `caught`. */
export const HAMUR_CAUGHT = new InjectionToken<ErrorPageProps>("hamur caught error")
/** The id of the entry whose injector this is when it stands in the place of a page: `HAMUR_TREE` may still hold the page. */
export const HAMUR_COVERING = new InjectionToken<string | undefined>("hamur covering")
/** The index in `tree.components` of the entry whose injector this is; the `Outlet` below it renders the next one. */
export const HAMUR_LEVEL = new InjectionToken<number>("hamur level")
/**
 * Registers a cleanup run when the level's entry is dropped. A view that throws while `@boundary` creates it is never destroyed, so its
 * `DestroyRef` never fires; what it registered goes with the level (K32).
 */
export const HAMUR_LEVEL_DISPOSE = new InjectionToken<(dispose: () => void) => void>("hamur level dispose")

/** Whether the component renders on the server; a bare injector with no platform has no `document` there, as on the server. */
export function onServer(): boolean {
  const platform = inject(PLATFORM_ID, { optional: true })
  return platform === null ? typeof document === "undefined" : platform === "server"
}

export function required<T>(token: InjectionToken<T>, name: string): T {
  const value = inject(token, { optional: true })
  if (value === null) requireApp(name, HAMUR_E4610)
  return value
}

/** The id of the tree entry whose component calls the inject function, read when asked: the entry's data and its guards are its own. */
export function entryOf(name: string): () => string | undefined {
  const entry = levelEntryOf(name)
  return () => entry()?.id
}

/** The tree entry itself of `entryOf`. */
export function levelEntryOf(name: string): () => RenderEntry | undefined {
  const tree = required(HAMUR_TREE, name)
  const level = inject(HAMUR_LEVEL, { optional: true })
  if (level === null) requireApp(name, HAMUR_E4610)
  return () => tree().components[level]
}

export const dataOf = (payload: Signal<{ data?: unknown }>) =>
  (payload().data as Record<string, unknown> | undefined) ?? {}

export function routeValue({ route, app, payload, tree }: Source): RouteValue {
  return {
    path: route.path,
    fullPath: route.fullPath,
    params: route.params,
    query: route.query,
    search: route.search,
    hash: route.hash,
    name: route.name,
    meta: route.meta,
    matched: route.matched,
    groups: route.groups ?? [],
    ...routeStateOf({ route, app, payload, tree }),
  } as RouteValue
}

interface NavigationSource {
  get(): NavigationState
  subscribe(listener: () => void): () => void
}

function navigationOf(navigator: unknown): WritableSignal<NavigationState> {
  const source = navigator as Partial<NavigationSource> | undefined
  if (typeof source?.get !== "function" || typeof source.subscribe !== "function")
    return signal<NavigationState>({ state: "idle", pending: false })
  const navigation = signal(source.get())
  source.subscribe(() => navigation.set((source as NavigationSource).get()))
  return navigation
}

/** A `Link` in an island takes a path, as no route table ships there. */
export function islandHref(ctx: { baseURL: string; href?(path: string): string }): RenderContext["href"] {
  return (to: string | RouteLocation) => {
    const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4611, { name }))
    return ctx.href ? ctx.href(path) : withBase(path, ctx.baseURL)
  }
}

const ISLAND_ENTRY = "island"

/** The state source of an island's own application: one entry, and the context's navigator for the router. */
export function islandSource(component: unknown, props: Record<string, unknown>, ctx: IslandContext) {
  return {
    app: ctx.app,
    route: ctx.route,
    payload: {},
    tree: { components: [{ id: ISLAND_ENTRY, component, props }] },
    baseURL: ctx.baseURL,
    href: islandHref(ctx),
    navigator: ctx.navigator,
  }
}

export function detachedHref(to: string | RouteLocation): string {
  const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4610, { name: `Link to the route "${name}"` }))
  return withBase(path, "/")
}

export interface HamurState {
  tree: WritableSignal<RenderTree>
  route: WritableSignal<RouteValue>
  payload: WritableSignal<Payload>
  navigation: Signal<NavigationState>
  router: RouterApi
  baseURL: string
  href: RenderContext["href"]
  context(): RenderContext | ClientContext
  write(source: Source): void
}

export function createState(source: Source): HamurState {
  const baseURL = source.baseURL ?? "/"
  const href = source.href ?? detachedHref
  let current = source
  const state: HamurState = {
    tree: signal(source.tree),
    route: signal(routeValue(source)),
    payload: signal(source.payload),
    navigation: navigationOf(source.navigator).asReadonly(),
    router: createRouterApi({ navigator: source.navigator, baseURL, href, route: source.route, url: source.url }),
    baseURL,
    href,
    context: () =>
      ({
        ...current,
        url: current.url ?? new URL(current.route.fullPath, "http://localhost"),
        baseURL,
      }) as RenderContext | ClientContext,
    write(next) {
      current = next
      state.route.set(routeValue(next))
      state.payload.set(next.payload)
      state.tree.set(next.tree)
    },
  }
  return state
}

export function hamurProviders(app: AppContext, state: HamurState, fail: (error: unknown) => void): Provider[] {
  return [
    { provide: HAMUR_APP, useValue: app },
    { provide: HAMUR_TREE, useValue: state.tree.asReadonly() },
    { provide: HAMUR_ROOT_TREE, useValue: state.tree.asReadonly() },
    { provide: HAMUR_ROUTE, useValue: state.route.asReadonly() },
    { provide: HAMUR_PAYLOAD, useValue: state.payload.asReadonly() },
    { provide: HAMUR_ROUTER, useValue: state.router },
    { provide: HAMUR_NAVIGATION, useValue: state.navigation },
    { provide: HAMUR_BASE_URL, useValue: state.baseURL },
    { provide: HAMUR_HREF, useValue: state.href },
    { provide: HAMUR_FAIL, useValue: fail },
    { provide: HAMUR_CONTEXT, useValue: state.context },
  ]
}

const setups = new WeakMap<object, { setup: AngularSetup; injector?: EnvironmentInjector }>()

/** One `AngularSetup` per app context: a request on the server, a page load in the browser. */
export function setupOf(app: AppContext): { setup: AngularSetup; bootstrapped(injector: EnvironmentInjector): void } {
  let held = setups.get(app)
  if (!held) {
    const own: { setup: AngularSetup; injector?: EnvironmentInjector } = {
      setup: {
        providers: [],
        get injector() {
          return own.injector
        },
      },
    }
    setups.set(app, (held = own))
  }
  const current = held
  return { setup: current.setup, bootstrapped: (injector) => void (current.injector = injector) }
}
