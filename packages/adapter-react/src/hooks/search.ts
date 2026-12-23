import { useCallback, useContext, useMemo, useRef, useSyncExternalStore } from "react"
import type { RouteValue, SetSearch } from "hamur/adapter"
import { requireApp, routerFrom, equalSearch } from "hamur/adapter"
import { HAMUR_E4001 } from "../diagnostics/HAMUR_E4001.ts"
import { SearchContext } from "../contexts.ts"

export function useSearch(): { value: RouteValue["search"]; set: SetSearch }
export function useSearch<S>(select: (search: RouteValue["search"]) => S): { value: S; set: SetSearch }
export function useSearch<S>(select?: (search: RouteValue["search"]) => S): {
  value: S | RouteValue["search"]
  set: SetSearch
} {
  const store = useContext(SearchContext)
  if (!store) requireApp("useSearch", HAMUR_E4001)
  const cache = useRef<{ search: unknown; select: unknown; value: unknown } | undefined>(undefined)
  const snapshot = () => {
    const search = store.get()
    const last = cache.current
    if (last && last.search === search && last.select === select) return last.value
    const value = select ? select(search) : search
    const kept = last && select && equalSearch(last.value, value) ? last.value : value
    cache.current = { search, select, value: kept }
    return kept
  }
  const value = useSyncExternalStore(store.subscribe, snapshot, snapshot)
  const set = useCallback<SetSearch>(
    (next, { replace = true } = {}) => {
      const update = { query: (prev: RouteValue["search"]) => (typeof next === "function" ? next(prev) : next) }
      const router = routerFrom(store.router())
      return replace ? router.replace(update) : router.navigate(update)
    },
    [store],
  )
  return useMemo(() => ({ value: value as S, set }), [value, set])
}
