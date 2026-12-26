import type { ComponentChildren, VNode } from "preact"
import { createElement, Fragment } from "preact"
import { useContext, useLayoutEffect, useMemo } from "preact/hooks"
import type { ClearErrorOptions, ErrorPageProps } from "hamur/app"
import { markdownPageOf } from "hamur/app"
import type { ClientContext, RenderContext, RenderTree, RouterApi, RouterSource, RenderEntry } from "hamur/adapter"
import { createRouterApi, layoutOf, routeBoundary, activation, detach, setHidden, routeStateOf } from "hamur/adapter"
import type { KeptOutlet } from "./keepalive.ts"
import { Guard, RouteBoundary, rethrown } from "./route-boundary.ts"
import {
  RouteContext,
  RootContext,
  type RootValues,
  EntryContext,
  LevelsContext,
  ErrorContext,
  OutletContext,
  SlotsContext,
  ActivationContext,
} from "./contexts.ts"
import type { Source } from "./root.ts"
import { rootElement, levelsOf, routeValue } from "./root.ts"

export * from "./contexts.ts"
export { islandElement } from "./island-element.ts"
export { routeValue, type Source } from "./root.ts"

export function routerOf(
  navigator: unknown,
  baseURL = "/",
  page?: Omit<RouterSource, "navigator" | "baseURL">,
): RouterApi {
  return createRouterApi({ ...page, navigator, baseURL })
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

export function buildElement(ctx: Source, errorStore = ctx.tree.error && ctx.app.error): VNode<any> {
  return rootElement(
    ctx,
    {
      router: routerOf(ctx.navigator, ctx.baseURL, ctx),
      head: ctx.head,
      layout: layoutOf(ctx.tree),
      markdownPage: markdownPageOf(ctx.tree),
      error: { store: errorStore, initial: routeStateOf({ payload: ctx.payload, tree: ctx.tree }).error },
    },
    ctx.tree.kept === undefined
      ? nest(ctx.tree, ctx)
      : keepAlive()(ctx.tree, ctx.tree.components[0], nest(ctx.tree, ctx), ctx),
  )
}

/** A standalone provider can supply one part of a root and inherit the others. */
function rootPart<K extends keyof RootValues>(key: K) {
  function Provider({ value, children }: { value: RootValues[K]; children?: ComponentChildren }) {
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
