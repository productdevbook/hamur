import type {
  ClientContext,
  NavigationState,
  RenderContext,
  RenderEntry,
  ResolvedRoute,
  RouteMatch,
} from "hamur/adapter"

/** One level of the tree as the store holds it: what Qwik can serialize into the container's state. */
export interface StoreEntry {
  id: string
  component: unknown
  props?: Record<string, unknown>
  key?: string
}

/** The navigator's state without its promise and its route, which the container's state cannot hold. */
export type StoreNavigation = Pick<NavigationState, "state" | "pending" | "to" | "requested" | "revalidation" | "type">

/** What `HamurQwikApp` provides as `HAMUR_QWIK`; the browser's `update` and the navigator's state write into it. */
export interface HamurQwikStore {
  tree: StoreEntry[]
  route: ResolvedRoute
  data: Record<string, unknown>
  navigation: StoreNavigation
}

/** The detail of the `hamur-update` event `update` dispatches; `done` takes the error when the store could not be written. */
export interface UpdateDetail {
  ctx: ClientContext
  done(error?: unknown): void
}

export const UPDATE_EVENT = "hamur-update"
export const NAVIGATION_EVENT = "hamur-navigation"

const IDLE: StoreNavigation = { state: "idle", pending: false }

/** Data a container's state holds as it is: primitives, arrays, plain objects, `Date` and `URL`, with no function at any depth. */
function plain(value: unknown): boolean {
  if (value === null || typeof value !== "object") return typeof value !== "function" && typeof value !== "symbol"
  if (value instanceof Date || value instanceof URL) return true
  if (Array.isArray(value)) return value.every(plain)
  const proto = Object.getPrototypeOf(value)
  return (proto === Object.prototype || proto === null) && Object.values(value).every(plain)
}

const plainKeys = <T extends object>(value: T | undefined): T =>
  Object.fromEntries(Object.entries(value ?? {}).filter(([, item]) => plain(item))) as T

/** The route with each `meta`, `search` and `state` key whose value a container's state cannot hold left out (a middleware, a schema, a function `key`). */
export function routeValue(route: ResolvedRoute): ResolvedRoute {
  return {
    ...route,
    search: plainKeys(route.search),
    meta: plainKeys(route.meta),
    matched: route.matched.map((match): RouteMatch => ({ ...match, meta: plainKeys(match.meta) })),
    ...(route.state ? { state: plainKeys(route.state) } : {}),
  }
}

export function navigationOf(state: Partial<StoreNavigation> | undefined): StoreNavigation {
  if (!state) return IDLE
  const { state: phase = "idle", pending = false, to, requested, revalidation, type } = state
  return {
    state: phase,
    pending,
    ...(to === undefined ? {} : { to }),
    ...(requested === undefined ? {} : { requested }),
    ...(revalidation === undefined ? {} : { revalidation }),
    ...(type === undefined ? {} : { type }),
  }
}

const entryValue = ({ id, component, props, key }: RenderEntry): StoreEntry => ({
  id,
  component,
  ...(props ? { props } : {}),
  ...(key === undefined ? {} : { key }),
})

/** The store's tree, route and data for a render or an update; `navigation` is written by its own event. */
export function storeValue(
  ctx: Pick<RenderContext | ClientContext, "tree" | "route" | "payload">,
): Omit<HamurQwikStore, "navigation"> {
  const { data = {} } = ctx.payload as { data?: Record<string, unknown> }
  return { tree: ctx.tree.components.map(entryValue), route: routeValue(ctx.route), data }
}

export function storeOf(ctx: RenderContext | ClientContext): HamurQwikStore {
  const navigator = (ctx as Partial<ClientContext>).navigator as { get?(): Partial<StoreNavigation> } | undefined
  return { ...storeValue(ctx), navigation: navigationOf(navigator?.get?.()) }
}
