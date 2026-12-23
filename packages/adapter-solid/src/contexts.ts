import type { Accessor } from "solid-js"
import { createContext, useContext } from "solid-js"
import type { AppContext as HamurApp, ErrorPageProps, Head, RouteLocation } from "hamur/app"
import type {
  ClientContext,
  FormStatusStore,
  NavigationState,
  RenderContext,
  RenderTree,
  RouteValue,
  RouterApi,
  RouterSource,
  Activation,
} from "hamur/adapter"
import { DiagnosticError, requireApp, routeStateOf, islandHref } from "hamur/adapter"
import type { TeleportSink } from "./runtime/portal.ts"
import { HAMUR_E4302 } from "./diagnostics/HAMUR_E4302.ts"

export interface NavigationSource {
  get(): NavigationState
  /** The same state without counting as a read of `pending`; a test double may leave it out. */
  peek?(): NavigationState
  subscribe(listener: () => void): () => void
}

export interface AppState {
  route: RouteValue
  router: RouterApi | RouterSource
  baseURL: string
  href: RenderContext["href"]
  components: RenderTree["components"]
  /** `payload.reads`: the values of `useData(reads)` by the id of the level. */
  reads: Record<string, unknown> | undefined
  handlerState?: unknown
  tree: RenderTree
  /** The whole tree of the page, also in a kept page and in a slot. */
  page: RenderTree
  head: Head
  navigation: NavigationSource
  app: HamurApp
  context: RenderContext | ClientContext
  /** Server: where `Portal` writes; absent in an island's root. */
  teleports?: TeleportSink
}

export interface Level {
  state: Accessor<AppState>
  index: number
  /** The id of the boundary that caught a throw of this level's render. */
  boundary?: string
}

export const AppContext = createContext<Accessor<AppState> | null>(null)

/** The `href` of the `Link` whose children render, read by `useLinkStatus()`. */
export const LinkHrefContext = createContext<Accessor<string> | null>(null)

export const FormStatusContext = createContext<FormStatusStore | null>(null)

export const detachedHref: (to: string | RouteLocation) => string = islandHref(
  { baseURL: "/" },
  (name) => new DiagnosticError(HAMUR_E4302, { name: `Link to the route "${name}"` }),
)

export const LevelContext = createContext<Level | null>(null)

export const OutletValueContext = createContext<Accessor<unknown> | null>(null)

/** `true` below a `"never"` lazy component on the server, so its async data stays out of the payload. */
export const NeverHydratedContext = createContext(false)

export const ActivationContext = createContext<Activation | null>(null)

/** The error of the route boundary the component renders in, read by `useError()`. */
export const ErrorScope = createContext<ErrorPageProps | null>(null)

const idle: NavigationState = { state: "idle", pending: false }

export function navigationOf(navigator: unknown): NavigationSource {
  const source = navigator as Partial<NavigationSource> | undefined
  return {
    get: () => source?.get?.() ?? idle,
    subscribe: (listener) => source?.subscribe?.(listener) ?? (() => {}),
  }
}

export function routeValue(
  ctx: Pick<RenderContext, "route"> & Partial<Pick<RenderContext, "app" | "payload" | "tree">>,
): RouteValue {
  const { route } = ctx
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
    ...routeStateOf(ctx),
  } as RouteValue
}

/** The state of a root but its `head`, which a page gives and an island leaves to the module that reads it. */
export function rootState(
  ctx: Pick<RenderContext | ClientContext, "route" | "tree" | "payload" | "app" | "href"> & {
    navigator?: unknown
    baseURL?: string
  },
  router: RouterApi | RouterSource,
): Omit<AppState, "head"> {
  const { reads } = ctx.payload as { reads?: Record<string, unknown> }
  return {
    route: routeValue(ctx),
    router,
    baseURL: ctx.baseURL ?? "/",
    href: ctx.href,
    components: ctx.tree.components,
    reads,
    handlerState: (ctx.payload as { handlerState?: unknown }).handlerState,
    tree: ctx.tree,
    page: ctx.tree,
    navigation: navigationOf(ctx.navigator),
    app: ctx.app,
    context: ctx as RenderContext | ClientContext,
  }
}

export function errorOf(state: AppState): ErrorPageProps | undefined {
  const stored = state.app.error?.get()
  if (stored) return stored
  return state.route.error
}

export function useAppState(name: string): Accessor<AppState> {
  const state = useContext(AppContext)
  if (!state) requireApp(name, HAMUR_E4302)
  return state
}
