import { useContext, useMemo } from "preact/hooks"
import type { MatchedRoute } from "hamur/adapter"
import { requireApp, dataOfLevel, matchesOf } from "hamur/adapter"
import type { DataOf, Reads } from "hamur/app"
import { HAMUR_E4401 } from "../diagnostics/HAMUR_E4401.ts"
import { EntryContext, LevelsContext, RouteContext } from "../contexts.ts"

export function useData<R extends Reads>(reads: R): DataOf<R> {
  const levels = useContext(LevelsContext)
  const id = useContext(EntryContext)
  const route = useContext(RouteContext)
  if (!levels || id === null || !route) requireApp("useData", HAMUR_E4401)
  const { tree, reads: held } = levels
  return useMemo(() => dataOfLevel("useData", reads, { tree, id, reads: held, route }), [reads, tree, id, held, route])
}

export function useMatches(): MatchedRoute[] {
  const route = useContext(RouteContext)
  const reads = useContext(LevelsContext)?.reads
  if (!route) requireApp("useMatches", HAMUR_E4401)
  return useMemo(() => matchesOf(route, reads), [route, reads])
}
