import type { RouteValue, SetSearch } from "hamur/adapter"
import { shown, equalSearch } from "hamur/adapter"
import { useAppState } from "../contexts.ts"
import { useRouter } from "./router.ts"

export function useSearch(): { readonly value: RouteValue["search"]; set: SetSearch }
export function useSearch<S>(select: (search: RouteValue["search"]) => S): { readonly value: S; set: SetSearch }
export function useSearch<S>(select?: (search: RouteValue["search"]) => S): {
  readonly value: S | RouteValue["search"]
  set: SetSearch
} {
  const read = useAppState("useSearch")
  const router = useRouter()
  let shown: { search: unknown; value: S | RouteValue["search"] } | undefined
  const set: SetSearch = (change, { replace = true } = {}) => {
    const update = { query: (prev: RouteValue["search"]) => (typeof change === "function" ? change(prev) : change) }
    return replace ? router.replace(update) : router.navigate(update)
  }
  return {
    get value() {
      const search = read().route.search
      if (shown && shown.search === search) return shown.value
      const next = select ? select(search) : search
      shown = { search, value: shown && equalSearch(shown.value, next) ? shown.value : next }
      return shown.value
    },
    set,
  }
}
