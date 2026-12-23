import { useContext } from "preact/hooks"
import type { RouteValue, RouteFor, RouteName } from "hamur/adapter"
import { requireApp, resolveRelative } from "hamur/adapter"
import { HAMUR_E4401 } from "../diagnostics/HAMUR_E4401.ts"
import { RouteContext } from "../contexts.ts"

export function useRoute<N extends RouteName>(name: N): RouteFor<N>
export function useRoute<N extends RouteName = never>(): RouteFor<N>
export function useRoute(): RouteValue
export function useRoute(name?: string): RouteValue {
  const route = useContext(RouteContext)
  if (!route) requireApp("useRoute", HAMUR_E4401)
  return route
}

export function useResolvedPath(to: string, { relative }: { relative?: "route" } = {}): string {
  return resolveRelative(to, useRoute(), relative)
}
