import { getContext } from "svelte"
import type { DataOf, Reads } from "hamur/app"
import type { MatchedRoute } from "hamur/adapter"
import { dataOfLevel, matchesOf } from "hamur/adapter"
import type { Level } from "../contexts.ts"
import { LEVEL_KEY, useAppState } from "../contexts.ts"

export function useData<R extends Reads>(reads: R): { readonly value: DataOf<R> } {
  const read = useAppState("useData")
  const level = getContext<Level | undefined>(LEVEL_KEY)
  const last = {}
  return {
    get value() {
      const { page: tree, reads: held, route } = read()
      const id = level?.boundary ?? level?.id
      return dataOfLevel("useData", reads, { tree, id, reads: held, route }, last)
    },
  }
}

export function useMatches(): { readonly value: MatchedRoute[] } {
  const read = useAppState("useMatches")
  return {
    get value() {
      const state = read()
      return matchesOf(state.route, state.reads)
    },
  }
}
