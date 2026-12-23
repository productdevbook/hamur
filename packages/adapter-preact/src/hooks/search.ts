import { useCallback, useContext, useEffect, useMemo, useRef, useState as useLocalState } from "preact/hooks"
import type { RouteValue, SetSearch } from "hamur/adapter"
import { requireApp, shown, equalSearch, routerFrom } from "hamur/adapter"
import { HAMUR_E4401 } from "../diagnostics/HAMUR_E4401.ts"
import { SearchContext } from "../contexts.ts"

export function useSearch(): { value: RouteValue["search"]; set: SetSearch }
export function useSearch<S>(select: (search: RouteValue["search"]) => S): { value: S; set: SetSearch }
export function useSearch<S>(select?: (search: RouteValue["search"]) => S): {
  value: S | RouteValue["search"]
  set: SetSearch
} {
  const store = useContext(SearchContext)
  if (!store) requireApp("useSearch", HAMUR_E4401)
  const read = () => (select ? select(store.get()) : store.get())
  const latest = useRef(read)
  latest.current = read
  const shown = useRef<unknown>(undefined)
  const next = read()
  if (shown.current === undefined || !equalSearch(shown.current, next)) shown.current = next
  const [, force] = useLocalState(0)
  useEffect(
    () => store.subscribe(() => !equalSearch(shown.current, latest.current()) && force((count) => count + 1)),
    [store],
  )
  const set = useCallback<SetSearch>(
    (change, { replace = true } = {}) => {
      const update = { query: (prev: RouteValue["search"]) => (typeof change === "function" ? change(prev) : change) }
      const router = routerFrom(store.router())
      return replace ? router.replace(update) : router.navigate(update)
    },
    [store],
  )
  return useMemo(() => ({ value: shown.current as S, set }), [shown.current, set])
}
