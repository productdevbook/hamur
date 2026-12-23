import type { Accessor } from "solid-js"
import { useContext } from "solid-js"
import type { RouteValue, RouteFor, RouteName } from "hamur/adapter"
import { resolveRelative } from "hamur/adapter"
import { LevelContext, useAppState } from "../contexts.ts"

export function useRoute<N extends RouteName>(name: N): Accessor<RouteFor<N>>
export function useRoute<N extends RouteName = never>(): Accessor<RouteFor<N>>
export function useRoute(): Accessor<RouteValue>
export function useRoute(name?: string): Accessor<RouteValue> {
  const state = useAppState("useRoute")
  const level = useContext(LevelContext)
  return () => (level ?? { state }).state().route
}

export function useResolvedPath(
  to: string | Accessor<string>,
  { relative }: { relative?: "route" } = {},
): Accessor<string> {
  const route = useRoute()
  return () => resolveRelative(typeof to === "function" ? to() : to, route(), relative)
}
