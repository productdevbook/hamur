import type { Accessor } from "solid-js"
import { useContext } from "solid-js"
import type { DataOf, Reads } from "hamur/app"
import type { MatchedRoute } from "hamur/adapter"
import { dataOfLevel, matchesOf } from "hamur/adapter"
import { LevelContext, useAppState } from "../contexts.ts"

export function useData<R extends Reads>(reads: R): Accessor<DataOf<R>> {
  const state = useAppState("useData")
  const level = useContext(LevelContext)
  const last = {}
  return () => {
    const { page: tree, reads: held, route } = state()
    const id = level?.boundary ?? level?.state().components[level.index]?.id
    return dataOfLevel("useData", reads, { tree, id, reads: held, route }, last)
  }
}

export function useMatches(): Accessor<MatchedRoute[]> {
  const state = useAppState("useMatches")
  return () => matchesOf(state().route, state().reads)
}
