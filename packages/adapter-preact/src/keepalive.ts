import type { ComponentChildren, Context, VNode, createElement, Fragment } from "preact"
import type { useContext, useLayoutEffect, useMemo } from "preact/hooks"
import type { KeptUnit, LevelSource, RenderEntry, RenderTree, RouteValue } from "hamur/adapter"
import type { Activation, activation, detach, setHidden } from "hamur/adapter"
import type { Source, routeValue } from "./context.ts"

/** What the outlet takes from the adapter's base: this module imports nothing at run time, so loading it splits no chunk of the base. */
export interface KeepAliveBase {
  createElement: typeof createElement
  Fragment: typeof Fragment
  useContext: typeof useContext
  useMemo: typeof useMemo
  useLayoutEffect: typeof useLayoutEffect
  ActivationContext: Context<Activation | undefined>
  activation: typeof activation
  detach: typeof detach
  setHidden: typeof setHidden
  RouteContext: Context<RouteValue | null>
  DataContext: Context<Record<string, unknown>>
  LevelsContext: Context<Pick<LevelSource, "tree" | "reads"> | null>
  levelsOf(ctx: Source): Pick<LevelSource, "tree" | "reads">
  routeValue: typeof routeValue
  nest(tree: RenderTree, ctx: Source): ComponentChildren | undefined
}

export type KeptOutlet = (
  holder: { kept?: KeptUnit[] },
  below: RenderEntry | undefined,
  child: ComponentChildren | undefined,
  ctx: Source,
) => VNode[]

const SHOWN = "\0shown"
const EMPTY: Record<string, unknown> = {}

/** The outlet of `holder` (an entry, or the tree's top level): each kept unit hidden under its own route, payload and tree, then the current child, keyed by the keep-alive key, so a page keeps its instance between the two. */
export function createKeptOutlet({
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
}: KeepAliveBase): KeptOutlet {
  const keptRoutes = new WeakMap<KeptUnit, RouteValue>()

  /** A keep-alive page's wrapper, `display:contents` while shown and `hidden` while kept; it tells the pages below when it is shown and hidden. */
  function KeptPage(props: { name: string; hidden: boolean; children?: ComponentChildren }): VNode {
    const parent = useContext(ActivationContext)
    const own = useMemo(() => activation(parent, props.hidden), [])
    useLayoutEffect(() => setHidden(own, props.hidden), [props.hidden])
    useLayoutEffect(() => () => detach(own), [])
    const attributes = props.hidden
      ? { "data-hamur-keepalive": props.name, hidden: true }
      : { "data-hamur-keepalive": props.name, style: "display:contents" }
    return createElement(
      ActivationContext.Provider as never,
      { value: own },
      createElement("div", attributes, props.children),
    ) as VNode
  }

  const scoped = (route: RouteValue, ctx: Source, node: ComponentChildren): VNode =>
    createElement(
      RouteContext.Provider as never,
      { value: route },
      createElement(
        DataContext.Provider as never,
        { value: (ctx.payload?.data as Record<string, unknown> | undefined) ?? EMPTY },
        createElement(LevelsContext.Provider as never, { value: levelsOf(ctx) }, node),
      ),
    ) as VNode

  return (holder, below, child, ctx) => {
    const units = (holder.kept ?? []).map((unit) => {
      const own: Source = {
        ...ctx,
        page: ctx.page ?? ctx.tree,
        route: unit.route,
        payload: unit.payload,
        tree: unit.tree,
      }
      let route = keptRoutes.get(unit)
      if (!route) keptRoutes.set(unit, (route = routeValue(own)))
      return createElement(
        KeptPage,
        { key: unit.key, name: unit.key, hidden: true },
        scoped(route, own, nest(unit.tree, own)),
      ) as VNode
    })
    if (child === undefined) return units
    const shown = scoped(routeValue(ctx), ctx, child)
    const key = below?.keepalive
    return [
      ...units,
      (key === undefined
        ? createElement(Fragment, { key: SHOWN }, shown)
        : createElement(KeptPage, { key, name: key, hidden: false }, shown)) as VNode,
    ]
  }
}
