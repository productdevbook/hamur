import { linkState, routeStateOf } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import type {
  ClientContext,
  LinkDefaults,
  NavigationState,
  RenderContext,
  RenderEntry,
  RenderTree,
  ResolvedRoute,
  RouteMatch,
  RouteValue,
} from "hamur/adapter"

/** One level of the tree as the store holds it: what Qwik can serialize into the container's state. */
export interface StoreEntry {
  id: string
  component: unknown
  props?: Record<string, unknown>
  key?: string
  /** The entry's props carried a `clearError` function, which a container's state cannot hold; `Level` gives the component a QRL in its place. */
  clears?: true
  /** The tree of each named slot of the entry, which `Outlet name="<slot>"` renders. */
  outlets?: Record<string, StoreTree>
  /** The route boundary and not-found component covering the entry, which a render error below it shows. */
  boundary?: RenderEntry["boundary"]
  /** The page's frontmatter, headings and table of contents when it is a Markdown or MDX page. */
  markdownPage?: RenderEntry["markdownPage"]
  /** The entry shows a caught error, its props' `error`, which `useError()` below it returns. */
  caught?: RenderEntry["caught"]
  /** What the build read of the `reads` of the page or layout, which `useData(reads)` finds its level by. */
  reads?: RenderEntry["reads"]
}

/** A slot's tree; `route` is set when the slot shows another route than the page (an intercepted one). */
export interface StoreTree {
  components: StoreEntry[]
  route?: RouteValue
  /** What the slot matched, for `useLayoutSegments(slot)`. */
  match?: RenderTree["match"]
}

/** One step from a tree into a named slot of its entry `index`. */
export interface TreeStep {
  index: number
  name: string
}

/** The navigator's state without its promise and its route, which the container's state cannot hold. */
export type StoreNavigation = Pick<NavigationState, "state" | "pending" | "to" | "requested" | "revalidation" | "type">

/** What `HamurQwikApp` provides as `HAMUR_QWIK`; the browser's `update` and the navigator's state write into it. */
export interface HamurQwikStore {
  tree: StoreEntry[]
  route: RouteValue
  /** `payload.reads`: the values of `useData(reads)` by the id of the level. */
  reads: Record<string, unknown> | undefined
  navigation: StoreNavigation
  baseURL: string
  /** `app.link` of the config, which every `Link` reads its defaults from. */
  link: LinkDefaults
  /** The match of each app path a `Link` of the page's route renders, as `linkMatch` gives it; a navigation writes only those that change. */
  links: Record<string, number>
}

/** The detail of the `hamur-update` event `update` dispatches; `done` takes the error when the store could not be written. */
export interface UpdateDetail {
  ctx: ClientContext
  done(error?: unknown): void
}

/** The detail of the `hamur-navigation` event the client module dispatches: the root of the app whose navigator changed, and its state. */
export interface NavigationDetail {
  root: Element
  navigation: StoreNavigation
}

/** Whether `element`, the one qwikloader found a document listener on, is inside `root`: with two apps on one document, an event reaches both roots' listeners and each must ignore the other's. */
export const inRoot = (root: Element, element: Element | undefined): boolean => !element || root.contains(element)

export const UPDATE_EVENT = "hamur-update"
export const NAVIGATION_EVENT = "hamur-navigation"
/** Dispatched on `document` with `{ root }` when the client of a resumed page started. */
export const START_EVENT = "hamur-start"

/** The detail of the `hamur-start` event. */
export interface StartDetail {
  root: Element
}

const IDLE: StoreNavigation = { state: "idle", pending: false }

/** Data a container's state holds as it is: primitives, arrays, plain objects, `Date` and `URL`, with no function at any depth and no cycle. */
function plain(value: unknown, path: object[] = []): boolean {
  if (value === null || typeof value !== "object") return typeof value !== "function" && typeof value !== "symbol"
  if (value instanceof Date || value instanceof URL) return true
  if (path.includes(value)) return false
  const inside = [...path, value]
  if (Array.isArray(value)) return value.every((item) => plain(item, inside))
  const proto = Object.getPrototypeOf(value)
  return (proto === Object.prototype || proto === null) && Object.values(value).every((item) => plain(item, inside))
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

type StoreSource = Pick<RenderContext | ClientContext, "tree" | "route" | "payload" | "baseURL"> & {
  app?: Pick<AppContext, "config" | "error">
}

/** What `useRoute()` reads: the route as the store holds it, with the status, error, render mode and history entry of the render. */
export function routeOf(
  ctx: Pick<StoreSource, "route" | "payload" | "app"> & { tree?: Pick<RenderTree, "error"> },
): RouteValue {
  const route = routeValue(ctx.route)
  return {
    ...route,
    groups: route.groups ?? [],
    ...routeStateOf({ route, payload: ctx.payload, tree: ctx.tree, app: ctx.app }),
  } as RouteValue
}

function treeValue(tree: RenderTree, ctx: StoreSource): StoreTree {
  const components = tree.components.map((entry) => entryValue(entry, ctx))
  if (!tree.route) return { components, ...(tree.match ? { match: tree.match } : {}) }
  const { state, key, navigationType } = ctx.route
  return { components, route: routeOf({ ...ctx, route: { ...tree.route, state, key, navigationType }, tree }) }
}

function entryValue(
  { id, component, props, key, outlets, boundary, markdownPage, caught, reads }: RenderEntry,
  ctx: StoreSource,
): StoreEntry {
  const { clearError, ...rest } = props ?? {}
  return {
    id,
    component,
    ...(props ? { props: rest } : {}),
    ...(typeof clearError === "function" ? { clears: true as const } : {}),
    ...(key === undefined ? {} : { key }),
    ...(boundary ? { boundary } : {}),
    ...(markdownPage ? { markdownPage } : {}),
    ...(caught ? { caught } : {}),
    ...(reads ? { reads } : {}),
    ...(outlets
      ? { outlets: Object.fromEntries(Object.entries(outlets).map(([name, slot]) => [name, treeValue(slot, ctx)])) }
      : {}),
  }
}

/** The store's tree, route and reads for a render or an update; `navigation` is written by its own event, `links` by the links. */
export function storeValue(ctx: StoreSource): Omit<HamurQwikStore, "navigation" | "links"> {
  const { reads } = ctx.payload as { reads?: Record<string, unknown> }
  return {
    tree: treeValue(ctx.tree, ctx).components,
    route: routeOf(ctx),
    reads,
    baseURL: ctx.baseURL ?? "/",
    link: plainKeys<LinkDefaults>(ctx.app?.config?.link),
  }
}

/** The tree of slot `name` of `entry`; a name that is not an own key of its slots, such as `constructor`, has none. */
export function slotOf(entry: StoreEntry | undefined, name: string): StoreTree | undefined {
  const outlets = entry?.outlets
  return outlets && Object.prototype.hasOwnProperty.call(outlets, name) ? outlets[name] : undefined
}

/** The tree the level at `path` renders in: the page's, or a named slot's. */
export function treeAt(store: Pick<HamurQwikStore, "tree">, path: readonly TreeStep[]): StoreTree | undefined {
  let tree: StoreTree | undefined = { components: store.tree }
  for (const step of path) tree = slotOf(tree?.components[step.index], step.name)
  return tree
}

/** The route `useRoute()` gives at `path`: the innermost slot's that shows another route, else the page's. */
export function routeAt(store: Pick<HamurQwikStore, "tree" | "route">, path: readonly TreeStep[]): RouteValue {
  let route = store.route
  let tree: StoreTree | undefined = { components: store.tree }
  for (const step of path) {
    tree = slotOf(tree?.components[step.index], step.name)
    if (tree?.route) route = tree.route
  }
  return route
}

/** Equal by value and type: a `Date` is never a string, a `bigint` compares by value, and nothing is serialized. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== "object" || a === null || typeof b !== "object" || b === null) return false
  if (a instanceof Date || b instanceof Date)
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  if (a instanceof URL || b instanceof URL) return a instanceof URL && b instanceof URL && a.href === b.href
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, index) => same(item, b[index]))
    )
  const left = Object.keys(a)
  const right = b as Record<string, unknown>
  return (
    left.length === Object.keys(b).length &&
    left.every((key) => key in right && same((a as Record<string, unknown>)[key], right[key]))
  )
}

/** Writes `next` into `target` key by key, so a reader that holds `target` (`useRoute()`, `useNavigation()`) sees the change; an equal value is left. */
export function writeInto<T extends object>(target: T, next: T): void {
  const own = target as Record<string, unknown>
  const given = next as Record<string, unknown>
  for (const key of Object.keys(own)) if (!(key in given)) delete own[key]
  for (const [key, value] of Object.entries(given)) if (!same(own[key], value)) own[key] = value
}

/** Moves the route of each slot of `previous` into `next` at the same place, written with the new route, so a component in a slot that holds it sees each change. */
export function keepSlotRoutes(previous: readonly StoreEntry[] | undefined, next: readonly StoreEntry[]): void {
  next.forEach((entry, index) => {
    for (const [name, slot] of Object.entries(entry.outlets ?? {})) {
      const before = slotOf(previous?.[index], name)
      if (before?.route && slot.route) {
        writeInto(before.route, slot.route)
        slot.route = before.route
      }
      keepSlotRoutes(before?.components, slot.components)
    }
  })
}

export function storeOf(ctx: RenderContext | ClientContext): HamurQwikStore {
  const navigator = (ctx as Partial<ClientContext>).navigator as { get?(): Partial<StoreNavigation> } | undefined
  return { ...storeValue(ctx), navigation: navigationOf(navigator?.get?.()), links: {} }
}

/** `linkState` of `path` on `route` as one number: 2 exact, 1 active, 0 neither. */
export function linkMatch(path: string, route: RouteValue): number {
  const { active, exact } = linkState(path, route)
  return exact ? 2 : active ? 1 : 0
}

/** Writes the match of each path of `store.links` on the store's route where it changed. */
export function refreshLinks(store: Pick<HamurQwikStore, "links" | "route">): void {
  for (const path of Object.keys(store.links)) {
    const match = linkMatch(path, store.route)
    if (store.links[path] !== match) store.links[path] = match
  }
}

const owners = new WeakMap<object, Map<string, number>>()

/** Links in the resumed document can still read their matches without ever rendering in the browser. */
export function linkOwners(links: Record<string, number>): Map<string, number> {
  let counts = owners.get(links)
  if (!counts) {
    counts = new Map(Object.keys(links).map((path) => [path, 1]))
    owners.set(links, counts)
  }
  return counts
}

export function holdLink(links: Record<string, number>, path: string): () => void {
  const counts = linkOwners(links)
  counts.set(path, (counts.get(path) ?? 0) + 1)
  return () => {
    const left = counts.get(path)! - 1
    if (left) counts.set(path, left)
    else {
      counts.delete(path)
      delete links[path]
    }
  }
}
