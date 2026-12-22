import { Component, createContext, createElement, Fragment } from "preact"
import type { ComponentChildren, Context, VNode } from "preact"
import { useContext, useLayoutEffect, useMemo } from "preact/hooks"
import type { AppContext, ClearErrorOptions, ErrorPageProps, ErrorStore, Head, State } from "hamur/app"
import type {
  ClientContext,
  FormStatusStore,
  IslandContext,
  NavigationState,
  RenderContext,
  RenderTree,
  ResolvedRoute,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
import {
  DiagnosticError,
  createRouterApi,
  layoutOf,
  reportClientError,
  reportIslandError,
  routeBoundary,
  type RouterSource,
} from "hamur/adapter"
import type { LevelSource, RenderEntry } from "hamur/adapter"
import type { KeptOutlet } from "./keepalive.ts"
import { activation, detach, setHidden, type Activation } from "hamur/adapter"
import { Guard, RouteBoundary, rethrown } from "./route-boundary.ts"
import { pathTarget, routeStateOf, setServerHTML, emptyServerHTML, SLOT_ELEMENT } from "hamur/adapter"
import { markdownPageOf, withBase } from "hamur/app"
import type { RouteLocation } from "hamur/app"
import { HAMUR_E4401 } from "./diagnostics/HAMUR_E4401.ts"
import { HAMUR_E4402 } from "./diagnostics/HAMUR_E4402.ts"

export const RouteContext: Context<RouteValue | null> = createContext<RouteValue | null>(null)
export const RouterContext = createContext<RouterApi | null>(null)
/** `true` below a `"never"` lazy component, so its async data stays out of the payload. */
export const NeverHydratedContext = createContext(false)

export interface SearchStore {
  get(): RouteValue["search"]
  subscribe(listener: () => void): () => void
  router(): RouterApi
}

/** One store per app, so `useSearch(select)` reads the search without the route context that re-renders every reader. */
export const SearchContext = createContext<SearchStore | null>(null)
const searchStores = new WeakMap<
  object,
  { store: SearchStore; set(search: RouteValue["search"], router: RouterApi): void }
>()

function searchStoreOf(app: object, search: RouteValue["search"], router: RouterApi): SearchStore {
  let entry = searchStores.get(app)
  if (!entry) {
    let current = search
    let currentRouter = router
    const listeners = new Set<() => void>()
    entry = {
      store: {
        get: () => current,
        router: () => currentRouter,
        subscribe: (listener) => (listeners.add(listener), () => void listeners.delete(listener)),
      },
      set(next, nextRouter) {
        currentRouter = nextRouter
        if (next === current) return
        current = next
        for (const listener of [...listeners]) listener()
      },
    }
    searchStores.set(app, entry)
  }
  entry.set(search, router)
  return entry.store
}
export const BaseURLContext = createContext("/")
export const HrefContext = createContext<RenderContext["href"]>((to) => {
  const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4401, { name: `Link to the route "${name}"` }))
  return withBase(path, "/")
})
export const DataContext = createContext<Record<string, unknown>>({})
export const EntryContext = createContext<string | null>(null)
/** What `useData(reads)` finds its level in: the whole tree of the page, also in a kept page and in a slot, and `payload.reads`. */
export const LevelsContext = createContext<Pick<LevelSource, "tree" | "reads"> | null>(null)
export interface ErrorSource {
  /** Set below an error page and in an island's root; any other page reads `initial` alone, as the navigator empties the store only after that page rendered. */
  store?: ErrorStore
  initial?: ErrorPageProps
}

export const ErrorContext = createContext<ErrorSource>({})
export const HeadContext = createContext<Head | null>(null)
export const StateContext = createContext<State | null>(null)
export const OutletContext = createContext<ComponentChildren>(null)
export const SlotsContext = createContext<{
  trees: NonNullable<RenderEntry["outlets"]>
  nodes: Record<string, ComponentChildren>
} | null>(null)
export const OutletValueContext = createContext<unknown>(undefined)
export const LayoutContext = createContext<ReturnType<typeof layoutOf> | null>(null)
/** `null` outside an app; `undefined` inside one when the page on screen is not a Markdown or MDX page. */
export const MarkdownPageContext: Context<RenderEntry["markdownPage"] | null> = createContext<
  RenderEntry["markdownPage"] | null
>(null)
export const ActivationContext = createContext<Activation | undefined>(undefined)

export interface NavigationSource {
  get(): NavigationState
  /** The same state without counting as a read of `pending`; a test double may leave it out. */
  peek?(): NavigationState
  subscribe(listener: () => void): () => void
}

export interface Submitted {
  /** The `{ id, instance?, value | failure | error }` of a no-JS post to a page. */
  handlerState?: unknown
}

export const SubmittedContext = createContext<Submitted>({})
export const FormStatusContext = createContext<FormStatusStore | null>(null)
export const AppContextContext = createContext<AppContext | null>(null)
export const NavigationContext = createContext<NavigationSource | null>(null)

/** The `href` of the `Link` whose children render, read by `useLinkStatus()`. */
export const LinkHrefContext = createContext<string | null>(null)

function navigationOf(navigator: unknown): NavigationSource | null {
  const source = navigator as Partial<NavigationSource> | undefined
  return typeof source?.get === "function" && typeof source.subscribe === "function"
    ? (source as NavigationSource)
    : null
}

export function routerOf(
  navigator: unknown,
  baseURL = "/",
  page?: Omit<RouterSource, "navigator" | "baseURL">,
): RouterApi {
  return createRouterApi({ ...page, navigator, baseURL })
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

function boundaryView(ctx: Source, entry: RenderEntry, error: unknown): VNode | Promise<unknown> {
  if (typeof error === "object" && error !== null && rethrown.has(error)) throw error
  const caught = routeBoundary(ctx as RenderContext | ClientContext, entry, error)
  if (!caught) throw error
  if (caught.component instanceof Promise) return caught.component
  const clearError = (options?: ClearErrorOptions) => ctx.app.error?.clear(options) ?? Promise.resolve()
  return createElement(
    Guard as never,
    null,
    createElement(
      EntryContext.Provider as never,
      { value: caught.id },
      createElement(
        ErrorContext.Provider as never,
        { value: { initial: caught.error } },
        createElement(caught.component as never, { error: caught.error, clearError }),
      ),
    ),
  ) as VNode
}

/** An intercepting chain reads the intercepted route with the history entry of the page kept. */
function intercepted(slot: RenderTree, ctx: Source, node: ComponentChildren | undefined): ComponentChildren {
  if (!slot.route) return node ?? null
  const { state, key, navigationType } = ctx.route
  return createElement(
    RouteContext.Provider as never,
    { value: routeValue({ ...ctx, route: { ...slot.route, state, key, navigationType }, tree: slot }) },
    node,
  ) as VNode
}

let keptOutlet: KeptOutlet | undefined

/** The core's keep-alive feature loads the outlet (`Adapter.keepAliveOutlet`) and hands it to `installKeepAlive` before the first tree that holds kept units; it takes what it needs from the object it is built with, so its chunk imports nothing from the base. */
export function installKeepAlive(module: typeof import("./keepalive.ts")): void {
  keptOutlet ??= module.createKeptOutlet({
    createElement,
    Fragment,
    useContext,
    useMemo,
    useLayoutEffect,
    ActivationContext,
    activation,
    detach,
    setHidden,
    RouteContext,
    DataContext,
    LevelsContext,
    levelsOf,
    routeValue,
    nest,
  })
}

function keepAlive(): KeptOutlet {
  if (!keptOutlet)
    throw new Error(
      "A tree with kept pages was rendered before the keep-alive part of the Preact adapter was installed",
    )
  return keptOutlet
}

function nest(tree: RenderTree, ctx: Source): ComponentChildren | undefined {
  let child: ComponentChildren | undefined
  for (let index = tree.components.length - 1; index >= 0; index--) {
    const entry = tree.components[index]!
    const { id, component, props } = entry
    if (entry.kept !== undefined) child = keepAlive()(entry, tree.components[index + 1], child, ctx)
    let element = (
      child === undefined
        ? createElement(component as never, props ?? null)
        : createElement(component as never, props ?? null, child)
    ) as VNode
    if (entry.caught)
      element = createElement(
        Guard as never,
        null,
        createElement(ErrorContext.Provider as never, { value: { initial: props?.error as ErrorPageProps } }, element),
      ) as VNode
    const slots = entry.outlets
      ? {
          trees: entry.outlets,
          nodes: Object.fromEntries(
            Object.entries(entry.outlets).map(([name, slot]) => [name, intercepted(slot, ctx, nest(slot, ctx))]),
          ),
        }
      : null
    child = createElement(
      EntryContext.Provider as never,
      { value: id },
      createElement(
        SlotsContext.Provider as never,
        { value: slots },
        createElement(OutletContext.Provider as never, { value: child ?? null }, element),
      ),
    ) as VNode
    if (entry.boundary)
      child = createElement(
        RouteBoundary as never,
        { resetOn: entry, fallback: (error: unknown) => boundaryView(ctx, entry, error) },
        child,
      ) as VNode
    if (entry.key !== undefined) child = createElement(Fragment, { key: entry.key }, child) as VNode
  }
  return child
}

export type Source = Pick<RenderContext | ClientContext, "route" | "tree"> &
  Pick<RenderContext, "app" | "head"> &
  Partial<Pick<RenderContext, "payload" | "baseURL">> &
  Pick<RenderContext, "href"> & {
    navigator?: unknown
    /** Set in a kept page, whose `tree` is its own: the whole tree of the page. */
    page?: RenderTree
  }

function levelsOf(ctx: Source): Pick<LevelSource, "tree" | "reads"> {
  return { tree: ctx.page ?? ctx.tree, reads: ctx.payload?.reads as LevelSource["reads"] }
}

const EMPTY: Record<string, unknown> = {}

export function buildElement(ctx: Source, errorStore = ctx.tree.error && ctx.app.error): VNode<any> {
  const error: ErrorSource = {
    store: errorStore,
    initial: routeStateOf({ payload: ctx.payload, tree: ctx.tree }).error,
  }
  const route = routeValue(ctx)
  const router = routerOf(ctx.navigator, ctx.baseURL, ctx)
  const page = createElement(
    LevelsContext.Provider,
    { value: levelsOf(ctx) },
    ctx.tree.kept === undefined
      ? nest(ctx.tree, ctx)
      : keepAlive()(ctx.tree, ctx.tree.components[0], nest(ctx.tree, ctx), ctx),
  )
  return createElement(
    RouteContext.Provider,
    { value: route },
    createElement(
      SearchContext.Provider,
      { value: searchStoreOf(ctx.app, route.search, router) },
      createElement(
        RouterContext.Provider,
        { value: router },
        createElement(
          DataContext.Provider,
          { value: (ctx.payload?.data as Record<string, unknown> | undefined) ?? EMPTY },
          createElement(
            ErrorContext.Provider,
            { value: error },
            createElement(
              HeadContext.Provider,
              { value: ctx.head },
              createElement(
                StateContext.Provider,
                { value: ctx.app.state },
                createElement(
                  AppContextContext.Provider,
                  { value: ctx.app },
                  createElement(
                    SubmittedContext.Provider,
                    { value: { handlerState: ctx.payload?.handlerState } },
                    createElement(
                      NavigationContext.Provider,
                      { value: navigationOf(ctx.navigator) },
                      createElement(
                        BaseURLContext.Provider,
                        { value: ctx.baseURL ?? "/" },
                        createElement(
                          HrefContext.Provider,
                          { value: ctx.href },
                          createElement(
                            LayoutContext.Provider,
                            { value: layoutOf(ctx.tree) },
                            createElement(MarkdownPageContext.Provider, { value: markdownPageOf(ctx.tree) }, page),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  )
}

interface RootBoundaryProps {
  app: AppContext
  /** The island's element when the root is an island's: its failure is the island's, and the page stays. */
  island?: Element
  children: ComponentChildren
}

/** The root boundary: renders nothing for the tree that threw and reports it once the diff is done. */
export class RootBoundary extends Component<RootBoundaryProps, { failed?: ComponentChildren }> {
  override componentDidCatch(error: unknown): void {
    this.setState({ failed: this.props.children })
    const { app, island } = this.props
    queueMicrotask(() =>
      island
        ? reportIslandError(app, island, error, { render: true })
        : reportClientError(app, error, { render: true }),
    )
  }

  override render() {
    return this.state.failed === this.props.children ? null : this.props.children
  }
}

const ISLAND_ENTRY = "island"
let keptSlot: { __html: string } | undefined

/**
 * The island's children, in the slot element `uid` names: the server writes their HTML; Preact does not apply an empty
 * `dangerouslySetInnerHTML` while hydrating, so the browser keeps the nodes the server wrote and writes the same HTML only into a
 * slot element it creates anew.
 */
function slotElement(uid: string, html: string): VNode {
  if (typeof window === "undefined")
    return createElement(SLOT_ELEMENT, { uid, dangerouslySetInnerHTML: { __html: html } }) as VNode
  // Preact assigns `__html` to `innerHTML` on a new element, which Trusted Types refuses as a string.
  keptSlot ??= { __html: emptyServerHTML() as string }
  const fill = (node: Element | null) => {
    if (node && html && !node.hasChildNodes()) setServerHTML(node, html)
  }
  return createElement(SLOT_ELEMENT, { uid, dangerouslySetInnerHTML: keptSlot, ref: fill }) as VNode
}

/** An island as a root of its own: the app's route, state and head contexts around one entry, its `useId` values under the island's `uid`; a `Link` takes a path, as no route table ships. */
export function islandElement(
  component: unknown,
  props: Record<string, unknown>,
  ctx: {
    app: AppContext
    route: ResolvedRoute
    baseURL: string
    href?(path: string): string
    idPrefix: string
    slots?: { default?: string }
    navigator?: IslandContext["navigator"]
  },
): VNode {
  const href = (to: string | RouteLocation) => {
    const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4402, { name }))
    return ctx.href ? ctx.href(path) : withBase(path, ctx.baseURL)
  }
  const slot = ctx.slots?.default
  const entryProps = slot === undefined ? props : { ...props, children: slotElement(`s${ctx.idPrefix}`, slot) }
  const root: VNode & { __m?: [string, number] } = buildElement(
    {
      app: ctx.app,
      head: ctx.app.head,
      route: ctx.route,
      baseURL: ctx.baseURL,
      navigator: ctx.navigator,
      href,
      tree: { components: [{ id: ISLAND_ENTRY, component, props: entryProps }] },
    },
    ctx.app.error,
  )
  // Preact's `useId` counts from the nearest vnode holding its mangled `_mask`, else the root; seeding it gives each island `P<uid>-<n>`.
  root.__m = [ctx.idPrefix, 0]
  return root
}
