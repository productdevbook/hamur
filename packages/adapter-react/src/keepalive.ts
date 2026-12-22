import type { Activity, Context, ReactNode, createElement } from "react"
import type { KeptUnit, RenderEntry, RenderTree, RouteValue } from "hamur/adapter"
import type { Source, routeValue } from "./context.ts"

/** What the outlet takes from the adapter's base: this module imports nothing at run time, so loading it splits no chunk of the base. */
export interface KeepAliveBase {
  createElement: typeof createElement
  Activity: typeof Activity
  RouteContext: Context<RouteValue | null>
  DataContext: Context<Record<string, unknown>>
  ReadsContext: Context<Readonly<Record<string, unknown>> | undefined>
  routeValue: typeof routeValue
  nest(tree: RenderTree, ctx: Source): ReactNode | undefined
}

export type KeptOutlet = (
  holder: { kept?: KeptUnit[] },
  below: RenderEntry | undefined,
  child: ReactNode | undefined,
  ctx: Source,
) => ReactNode

const SHOWN = "\0shown"
const EMPTY: Record<string, unknown> = {}

/** The outlet of `holder` (an entry, or the tree's top level): each kept unit in a hidden `Activity` under its own route, payload and tree, the current child in a visible one, keyed by the keep-alive key, so a page keeps its instance between the two. */
export function createKeptOutlet({
  createElement,
  Activity,
  RouteContext,
  DataContext,
  ReadsContext,
  routeValue,
  nest,
}: KeepAliveBase): KeptOutlet {
  const keptRoutes = new WeakMap<KeptUnit, RouteValue>()

  const scoped = (route: RouteValue, payload: Source["payload"], node: ReactNode): ReactNode =>
    createElement(
      RouteContext.Provider,
      { value: route },
      createElement(
        DataContext.Provider,
        { value: (payload?.data as Record<string, unknown> | undefined) ?? EMPTY },
        createElement(ReadsContext.Provider, { value: payload?.reads as Record<string, unknown> | undefined }, node),
      ),
    )

  return (holder, below, child, ctx) => {
    const units = (holder.kept ?? []).map((unit) => {
      const own: Source = { ...ctx, route: unit.route, payload: unit.payload, tree: unit.tree }
      let route = keptRoutes.get(unit)
      if (!route) keptRoutes.set(unit, (route = routeValue(own)))
      return createElement(Activity, {
        key: unit.key,
        mode: "hidden",
        children: scoped(route, unit.payload, nest(unit.tree, own)),
      })
    })
    if (child === undefined) return units
    return [
      ...units,
      createElement(Activity, {
        key: below?.keepalive ?? SHOWN,
        mode: "visible",
        children: scoped(routeValue(ctx), ctx.payload, child),
      }),
    ]
  }
}
