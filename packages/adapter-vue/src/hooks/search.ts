import type { ComputedRef } from "vue"
import { computed, inject } from "vue"
import type { RouteValue, SetSearch } from "hamur/adapter"
import { requireApp, equalSearch } from "hamur/adapter"
import { RouteKey } from "../keys.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"
import { heldRouter } from "./held-router.ts"

export function useSearch(): { value: ComputedRef<RouteValue["search"]>; set: SetSearch }
export function useSearch<S>(select: (search: RouteValue["search"]) => S): { value: ComputedRef<S>; set: SetSearch }
export function useSearch<S>(select?: (search: RouteValue["search"]) => S): {
  value: ComputedRef<S | RouteValue["search"]>
  set: SetSearch
} {
  const route = inject(RouteKey, null)
  const router = heldRouter()
  if (!route || !router) requireApp("useSearch", HAMUR_E4104)
  const value = computed<S | RouteValue["search"]>((previous) => {
    const next = select ? select(route.search) : route.search
    return previous !== undefined && equalSearch(previous, next) ? previous : next
  })
  const set: SetSearch = (change, { replace = true } = {}) => {
    const update = { query: (prev: RouteValue["search"]) => (typeof change === "function" ? change(prev) : change) }
    return replace ? router.replace(update) : router.navigate(update)
  }
  return { value, set }
}
