import type { Activity, Context, ReactNode, createElement } from "react"
import type { KeptUnit, LevelSource, RenderEntry, RenderTree, RouteValue } from "hamur/adapter"
import type { Source, routeValue } from "./context.ts"

/** What the outlet takes from the adapter's base: this module imports nothing at run time, so loading it splits no chunk of the base. */
export interface KeepAliveBase {
  createElement: typeof createElement
  Activity: typeof Activity
  RouteContext: Context<RouteValue | null>
  DataContext: Context<Record<string, unknown>>
  LevelsContext: Context<Pick<LevelSource, "tree" | "reads"> | null>
  levelsOf(ctx: Source): Pick<LevelSource, "tree" | "reads">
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
  LevelsContext,
  levelsOf,
  routeValue,
  nest,
}: KeepAliveBase): KeptOutlet {
  const keptRoutes = new WeakMap<KeptUnit, RouteValue>()

  const scoped = (route: RouteValue, ctx: Source, node: ReactNode): ReactNode =>
    createElement(
      RouteContext.Provider,
      { value: route },
      createElement(
        DataContext.Provider,
        { value: (ctx.payload?.data as Record<string, unknown> | undefined) ?? EMPTY },
        createElement(LevelsContext.Provider, { value: levelsOf(ctx) }, node),
      ),
    )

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
      return createElement(Activity, {
        key: unit.key,
        mode: "hidden",
        children: scoped(route, own, nest(unit.tree, own)),
      })
    })
    if (child === undefined) return units
    return [
      ...units,
      createElement(Activity, {
        key: below?.keepalive ?? SHOWN,
        mode: "visible",
        children: scoped(routeValue(ctx), ctx, child),
      }),
    ]
  }
}
