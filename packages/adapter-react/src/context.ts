import {
  Activity,
  useMemo,
  useContext,
  createElement,
  Fragment,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from "react"
import { Guard, RouteBoundaryBase, Unrescued, rethrown } from "./error-boundary.ts"
import type { ClearErrorOptions, ErrorPageProps } from "hamur/app"
import type { ClientContext, RenderContext, RenderEntry, RenderTree, RouterApi, RouterSource } from "hamur/adapter"
import { createRouterApi, layoutOf, routeBoundary, routeStateOf } from "hamur/adapter"
import { markdownPageOf } from "hamur/app"
import type { KeptOutlet } from "./keepalive.ts"
import {
  RootContext,
  type RootValues,
  EntryContext,
  ErrorContext,
  LevelsContext,
  OutletContext,
  RouteContext,
  SlotsContext,
} from "./contexts.ts"
import { levelsOf, rootElement, routeValue, type Source } from "./root.ts"

export * from "./contexts.ts"
export { routeValue, type Source } from "./root.ts"

const detached = new Map<string, RouterApi>()

export function routerOf(
  navigator: unknown,
  baseURL = "/",
  page?: Omit<RouterSource, "navigator" | "baseURL">,
): RouterApi {
  if (navigator != null || page) return createRouterApi({ ...page, navigator, baseURL })
  let router = detached.get(baseURL)
  if (!router) detached.set(baseURL, (router = createRouterApi({ baseURL })))
  return router
}

function boundaryView(ctx: Source, entry: RenderEntry, error: unknown): ReactNode {
  if (typeof error === "object" && error !== null && rethrown.has(error)) throw error
  const caught = routeBoundary(ctx as RenderContext | ClientContext, entry, error)
  if (!caught) throw error
  if (caught.component instanceof Promise) return caught.component
  const clearError = (options?: ClearErrorOptions) => ctx.app.error?.clear(options) ?? Promise.resolve()
  const type = caught.component as ComponentType<Record<string, unknown>>
  return createElement(
    Guard,
    null,
    createElement(
      EntryContext.Provider,
      { value: caught.id },
      createElement(
        ErrorContext.Provider,
        { value: { initial: caught.error } },
        createElement(type, { error: caught.error, clearError }),
      ),
    ),
  )
}

/** An intercepting chain reads the intercepted route with the history entry of the page kept. */
function intercepted(slot: RenderTree, ctx: Source, node: ReactNode): ReactNode {
  if (!slot.route) return node ?? null
  const { state, key, navigationType } = ctx.route
  return createElement(
    RouteContext.Provider,
    { value: routeValue({ ...ctx, route: { ...slot.route, state, key, navigationType }, tree: slot }) },
    node,
  )
}

let keptOutlet: KeptOutlet | undefined

/** The core's keep-alive feature loads the outlet (`Adapter.keepAliveOutlet`) and hands it to `installKeepAlive` before the first tree that holds kept units; it takes what it needs from the object it is built with, so its chunk imports nothing from the base. */
export function installKeepAlive(module: typeof import("./keepalive.ts")): void {
  keptOutlet ??= module.createKeptOutlet({
    createElement,
    Activity,
    RouteContext,
    LevelsContext,
    levelsOf,
    routeValue,
    nest,
  })
}

function keepAlive(): KeptOutlet {
  if (!keptOutlet)
    throw new Error("A tree with kept pages was rendered before the keep-alive part of the React adapter was installed")
  return keptOutlet
}

function nest(tree: RenderTree, ctx: Source): ReactNode | undefined {
  let child: ReactNode | undefined
  for (let index = tree.components.length - 1; index >= 0; index--) {
    const entry = tree.components[index]!
    const { id, component, props } = entry
    if (entry.kept !== undefined) child = keepAlive()(entry, tree.components[index + 1], child, ctx)
    const type = component as ComponentType<Record<string, unknown>>
    let element: ReactNode = child === undefined ? createElement(type, props) : createElement(type, props, child)
    if (entry.caught)
      element = createElement(
        Unrescued,
        null,
        createElement(ErrorContext.Provider, { value: { initial: props?.error as ErrorPageProps } }, element),
      )
    const slots = entry.outlets
      ? {
          trees: entry.outlets,
          nodes: Object.fromEntries(
            Object.entries(entry.outlets).map(([name, slot]) => [name, intercepted(slot, ctx, nest(slot, ctx))]),
          ),
        }
      : null
    child = createElement(
      EntryContext.Provider,
      { value: id },
      createElement(
        SlotsContext.Provider,
        { value: slots },
        createElement(OutletContext.Provider, { value: child ?? null }, element),
      ),
    )
    if (entry.boundary)
      child = createElement(
        RouteBoundaryBase,
        { resetOn: entry, route: entry, fallback: ({ error }) => boundaryView(ctx, entry, error) },
        child,
      )
    if (entry.key !== undefined) child = createElement(Fragment, { key: entry.key }, child)
  }
  return child
}

export function buildElement(ctx: Source): ReactElement {
  const page =
    ctx.tree.kept === undefined
      ? nest(ctx.tree, ctx)
      : keepAlive()(ctx.tree, ctx.tree.components[0], nest(ctx.tree, ctx), ctx)
  return rootElement(
    ctx,
    {
      router: routerOf(ctx.navigator, ctx.baseURL, ctx),
      head: ctx.head,
      layout: layoutOf(ctx.tree),
      markdownPage: markdownPageOf(ctx.tree),
      initialError: routeStateOf({ payload: ctx.payload, tree: ctx.tree }).error,
    },
    page,
  )
}

/** A standalone provider can supply one part of a root and inherit the others. */
function rootPart<K extends keyof RootValues>(key: K) {
  function Provider({ value, children }: { value: RootValues[K]; children?: ReactNode }) {
    const parent = useContext(RootContext)
    const root = useMemo(() => ({ ...parent, [key]: value }), [parent, value])
    return createElement(RootContext.Provider, { value: root }, children)
  }
  return { Provider }
}

export const AppContextContext = /* @__PURE__ */ rootPart("app")
export const HeadContext = /* @__PURE__ */ rootPart("head")
export const StateContext = /* @__PURE__ */ rootPart("state")
export const NavigationContext = /* @__PURE__ */ rootPart("navigation")
export const BaseURLContext = /* @__PURE__ */ rootPart("baseURL")
