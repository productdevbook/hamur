import type { ComputedRef } from "vue"
import { computed, customRef, inject } from "vue"
import type { MatchedRoute } from "hamur/adapter"
import { requireApp, dataOfLevel, matchesOf } from "hamur/adapter"
import type { DataOf, Reads } from "hamur/app"
import { EntryKey, ReadsKey, TreeKey, RouteKey } from "../keys.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"

export function useData<R extends Reads>(reads: R): ComputedRef<DataOf<R>> {
  const tree = inject(TreeKey, null)
  const id = inject(EntryKey, null)
  const held = inject(ReadsKey, null)
  const route = inject(RouteKey, null)
  if (!tree || !id || !held || !route) requireApp("useData", HAMUR_E4104)
  const last = {}
  const found = computed<{ data: DataOf<R> } | { error: unknown }>((was) => {
    try {
      const data = dataOfLevel("useData", reads, { tree: tree.value, id: id(), reads: held.value, route }, last)
      return was && "data" in was && was.data === data ? was : { data }
    } catch (error) {
      return { error }
    }
  })
  // Vue gives `undefined` for a computed that threw and is read again, so each read throws here.
  return customRef(() => ({
    get() {
      const now = found.value
      if ("error" in now) throw now.error
      return now.data
    },
    set() {},
  })) as unknown as ComputedRef<DataOf<R>>
}

export function useMatches(): ComputedRef<MatchedRoute[]> {
  const route = inject(RouteKey, null)
  const reads = inject(ReadsKey, null)
  if (!route || !reads) requireApp("useMatches", HAMUR_E4104)
  return computed(() => matchesOf(route, reads.value))
}
