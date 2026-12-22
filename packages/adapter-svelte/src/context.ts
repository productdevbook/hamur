import { createRawSnippet, getContext } from "svelte"
import type { Component } from "svelte"
import type { AppContext as HamurApp, ErrorPageProps, Head } from "hamur/app"
import type {
  ClientContext,
  IslandContext,
  NavigationState,
  RenderContext,
  RenderTree,
  ResolvedRoute,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
import { DiagnosticError, createRouterApi, type RouterSource, requireApp } from "hamur/adapter"
import { pathTarget, routeStateOf, setServerHTML, SLOT_ELEMENT } from "hamur/adapter"
import { createSource, track } from "./store.ts"
import type { Source } from "./store.ts"
import Slotted from "./Slotted.svelte"
import { activation, detach, setHidden } from "hamur/adapter"
import type { KeepAliveBase } from "./keepalive.ts"
import { withBase } from "hamur/app"
import type { RouteLocation } from "hamur/app"
import { HAMUR_E4202 } from "./diagnostics/HAMUR_E4202.ts"
import { HAMUR_E4203 } from "./diagnostics/HAMUR_E4203.ts"

export interface NavigationSource {
  get(): NavigationState
  /** The same state without counting as a read of `pending`; a test double may leave it out. */
  peek?(): NavigationState
  subscribe(listener: () => void): () => void
}

export interface AppState {
  route: RouteValue
  router: RouterApi
  baseURL: string
  href: RenderContext["href"]
  components: RenderTree["components"]
  data: Record<string, unknown>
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

export function detachedHref(to: string | RouteLocation): string {
  const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4202, { name: `Link to the route "${name}"` }))
  return withBase(path, "/")
}

export function routerOf(
  navigator: unknown,
  baseURL = "/",
  page?: Omit<RouterSource, "navigator" | "baseURL">,
): RouterApi {
  return createRouterApi({ ...page, navigator, baseURL })
}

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

export function appState(
  ctx: Pick<RenderContext | ClientContext, "route" | "tree" | "payload" | "app" | "head" | "href"> & {
    navigator?: unknown
    baseURL?: string
  },
): AppState {
  const { data = {}, reads } = ctx.payload as { data?: Record<string, unknown>; reads?: Record<string, unknown> }
  return {
    route: routeValue(ctx),
    router: routerOf(ctx.navigator, ctx.baseURL, ctx),
    baseURL: ctx.baseURL ?? "/",
    href: ctx.href,
    components: ctx.tree.components,
    data,
    reads,
    handlerState: (ctx.payload as { handlerState?: unknown }).handlerState,
    tree: ctx.tree,
    page: ctx.tree,
    head: ctx.head,
    navigation: navigationOf(ctx.navigator),
    app: ctx.app,
    context: ctx as RenderContext | ClientContext,
  }
}

let keptComponent: Component<any> | undefined

/** The core's keep-alive feature loads the outlet (`Adapter.keepAliveOutlet`) and hands it to `installKeepAlive` before the first tree that holds kept units; it takes what it needs from the object it is built with, so its chunk imports nothing from the base. */
export function installKeepAlive(module: { default: Component<any> }): void {
  keptComponent ??= module.default
}

export function keptOutlet(): Component<any> {
  if (!keptComponent)
    throw new Error(
      "A tree with kept pages was rendered before the keep-alive part of the Svelte adapter was installed",
    )
  return keptComponent
}

export const keepAliveBase: KeepAliveBase = { APP_KEY, ACTIVATION_KEY, routeValue, activation, detach, setHidden }

/** An intercepting chain reads the intercepted route with the history entry of the page kept. */
export function interceptedRoute(page: AppState, slot: RenderTree): RouteValue {
  const { state, key, navigationType } = page.route
  return routeValue({ ...page.context, route: { ...slot.route!, state, key, navigationType }, tree: slot })
}

export function errorOf(state: AppState): ErrorPageProps | undefined {
  const stored = state.app.error?.get()
  if (stored) return stored
  return state.route.error
}

export function appSource(ctx: Parameters<typeof appState>[0]): Source<AppState> {
  return createSource(appState(ctx))
}

const ISLAND_ENTRY = "island"

/** The app state of an island's own root: one entry; a `Link` takes a path, as no route table ships. */
/**
 * The island's children as its `children` snippet: the server writes their HTML; while hydrating, Svelte adopts the
 * slot element the server wrote with its nodes, and the same HTML is written only into one Svelte creates anew.
 */
function slotSnippet(uid: string, html: string) {
  if (typeof document === "undefined")
    return createRawSnippet(() => ({ render: () => `<${SLOT_ELEMENT} uid="${uid}">${html}</${SLOT_ELEMENT}>` }))
  return createRawSnippet(() => ({
    render: () => `<${SLOT_ELEMENT} uid="${uid}"></${SLOT_ELEMENT}>`,
    setup(node: Element) {
      if (html && !node.hasChildNodes()) setServerHTML(node, html)
    },
  }))
}

export function islandSource(
  component: unknown,
  props: Record<string, unknown>,
  ctx: {
    app: HamurApp
    route: ResolvedRoute
    baseURL: string
    href?(path: string): string
    idPrefix: string
    slots?: { default?: string }
    navigator?: IslandContext["navigator"]
  },
  kept: { slot?: ReturnType<typeof slotSnippet> } = {},
): Source<AppState> {
  const href = (to: string | RouteLocation) => {
    const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4203, { name }))
    return ctx.href ? ctx.href(path) : withBase(path, ctx.baseURL)
  }
  const slot = ctx.slots?.default
  // The entry's own `children` are the tree's, so the island gets its slot from `Slotted`.
  const entry =
    slot === undefined
      ? { id: ISLAND_ENTRY, component, props }
      : {
          id: ISLAND_ENTRY,
          component: Slotted,
          props: { component, props, slot: (kept.slot ??= slotSnippet(`s${ctx.idPrefix}`, slot)) },
        }
  return appSource({
    app: ctx.app,
    head: ctx.app.head,
    route: ctx.route,
    baseURL: ctx.baseURL,
    navigator: ctx.navigator,
    href,
    tree: { components: [entry] },
    payload: {},
  })
}

export function useAppState(name: string): () => AppState {
  const source = getContext<Source<AppState> | undefined>(APP_KEY)
  if (!source) requireApp(name, HAMUR_E4202)
  return track(source)
}
