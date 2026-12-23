import type { Accessor } from "solid-js"
import { createMemo } from "solid-js"
import type { RouteValue, SetSearch } from "hamur/adapter"
import { equalSearch } from "hamur/adapter"
import { useAppState } from "../contexts.ts"
import { useRouter } from "./router.ts"

export function useSearch(): { value: Accessor<RouteValue["search"]>; set: SetSearch }
export function useSearch<S>(select: (search: RouteValue["search"]) => S): { value: Accessor<S>; set: SetSearch }
export function useSearch<S>(select?: (search: RouteValue["search"]) => S): {
  value: Accessor<S | RouteValue["search"]>
  set: SetSearch
} {
  const state = useAppState("useSearch")
  const router = useRouter()
  const value = createMemo<S | RouteValue["search"]>(
    () => (select ? select(state().route.search) : state().route.search),
    { equals: equalSearch },
  )
  const set: SetSearch = (change, { replace = true } = {}) => {
    const update = { query: (prev: RouteValue["search"]) => (typeof change === "function" ? change(prev) : change) }
    return replace ? router.replace(update) : router.navigate(update)
  }
  return { value, set }
}
