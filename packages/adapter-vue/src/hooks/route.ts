import type { ComputedRef, MaybeRefOrGetter } from "vue"
import { computed, inject, toValue } from "vue"
import type { RouteValue, RouteFor, RouteName } from "hamur/adapter"
import { requireApp, resolveRelative } from "hamur/adapter"
import { RouteKey } from "../keys.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"

export function useRoute<N extends RouteName>(name: N): RouteFor<N>
export function useRoute<N extends RouteName = never>(): RouteFor<N>
export function useRoute(): RouteValue
export function useRoute(name?: string): RouteValue {
  const route = inject(RouteKey, null)
  if (!route) requireApp("useRoute", HAMUR_E4104)
  return route
}

export function useResolvedPath(
  to: MaybeRefOrGetter<string>,
  { relative }: { relative?: "route" } = {},
): ComputedRef<string> {
  const route = useRoute()
  return computed(() => resolveRelative(toValue(to), route, relative))
}
