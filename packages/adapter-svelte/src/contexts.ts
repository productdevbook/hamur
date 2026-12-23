import { getContext } from "svelte"
import type { AppContext as HamurApp, ErrorPageProps, Head, RouteLocation } from "hamur/app"
import type {
  ClientContext,
  NavigationState,
  RenderContext,
  RenderTree,
  RouteValue,
  RouterApi,
  RouterSource,
} from "hamur/adapter"
import { DiagnosticError, requireApp, routeStateOf, islandHref } from "hamur/adapter"
import type { Source } from "./store.ts"
import { track } from "./store.ts"
import { HAMUR_E4202 } from "./diagnostics/HAMUR_E4202.ts"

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
}

export interface Level {
  readonly id: string | undefined
  readonly components: RenderTree["components"]
  readonly index: number
  readonly route?: RouteValue
  /** The id of the component that stands in the place of this level, below it. */
  readonly boundary?: string
}

export const APP_KEY = Symbol("hamur.app")

/** The list a server render's `Island`s record the islands still rendering in; Svelte's render may run after `render` returns. */
export const PENDING_ISLANDS_KEY = Symbol("hamur.pendingIslands")

export const LEVEL_KEY = Symbol("hamur.level")

/** `true` in the context of a `"never"` lazy part rendered on the server, so its async data stays out of the payload. */
export const NEVER_HYDRATED_KEY = Symbol("hamur.never-hydrated")

export const OUTLET_VALUE_KEY = Symbol("hamur.outlet-value")

export const FORM_STATUS_KEY = Symbol("hamur.form-status")

export const ERROR_KEY = Symbol("hamur.error")

export const LINK_KEY = Symbol("hamur.link")

export const ACTIVATION_KEY = Symbol("hamur.activation")

export const IDS_KEY = Symbol("hamur.ids")

/** The ids of one render root; a lazy part takes one id of its parent for its own `base`, so ids stay equal whatever renders on the server or the client. */
export interface Ids {
  readonly base: string
  next: number
}

export const rootIds = (prefix = ""): Ids => ({ base: `${prefix}s-`, next: 0 })

export function nextId(ids: Ids): string {
  return `${ids.base}${ids.next++}`
}

export const detachedHref: (to: string | RouteLocation) => string = islandHref(
  { baseURL: "/" },
  (name) => new DiagnosticError(HAMUR_E4202, { name: `Link to the route "${name}"` }),
)

const idle = { state: "idle", pending: false } as const

/** The navigation state without counting as a read of `pending`, for a reader that never shows it. */
export function peekNavigation(source: NavigationSource): NavigationState {
  return source.peek?.() ?? source.get()
}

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

export function useAppState(name: string): () => AppState {
  const source = getContext<Source<AppState> | undefined>(APP_KEY)
  if (!source) requireApp(name, HAMUR_E4202)
  return track(source)
}
