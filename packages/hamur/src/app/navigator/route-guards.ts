import type { ResolvedRoute } from "../../adapter/types.ts"
import { deciding } from "../deciding.ts"
import type { RouteLocation } from "../location.ts"
import type { RouteGuardKind } from "../navigation.ts"
import type { Attempt, HookChain } from "./index.ts"
import { redirect as redirectTo, type HamurRedirect } from "../redirect.ts"
import type { NavigationGuard } from "../router-api.ts"
import type { LazyRoute } from "../routes.ts"
import type { NavigatorState } from "./state.ts"

/** What leave and update guards read of `createNavigator`'s closure: `guardChain` on the navigator state. */
export interface RouteGuardsState {
  readonly state: NavigatorState
  isLocation(value: unknown): value is RouteLocation
  stayChanged(
    record: LazyRoute,
    previous: Pick<HookChain, "route" | "search">,
    next: Pick<HookChain, "route" | "search">,
  ): boolean
}

export function createRouteGuards(context: RouteGuardsState) {
  const { isLocation, stayChanged, state } = context
  const routeGuards: Array<{ fn: NavigationGuard; kind: RouteGuardKind; entry: string | undefined }> = []

  /** The leave guards of the records on screen that `records` drops, innermost first, then the update guards of those it keeps with new own params or query, outermost first. */
  async function routeGuardSteps(
    record: Attempt,
    records: LazyRoute[],
    to: ResolvedRoute,
    search: string,
    stale: () => boolean,
  ): Promise<HamurRedirect | false | undefined> {
    const shown = state.guardChain
    if (!shown || !routeGuards.length) return undefined
    const leaving = shown.records.filter((entry) => !records.includes(entry)).reverse()
    const staying = records.filter(
      (entry) => shown.records.includes(entry) && stayChanged(entry, shown, { route: to, search }),
    )
    for (const [kind, list] of [
      ["leave", leaving],
      ["update", staying],
    ] as const) {
      for (const entry of list) {
        for (const guard of routeGuards.filter((guard) => guard.kind === kind && guard.entry === entry.name)) {
          const answer = await deciding(() => guard.fn(to, record.from))
          if (stale() || answer === false) return false
          if (typeof answer === "string" || isLocation(answer)) return redirectTo(answer)
        }
      }
    }
    return undefined
  }

  function routeGuard(kind: RouteGuardKind, entry: string | undefined, fn: NavigationGuard): () => void {
    const guard = { fn, kind, entry: entry ?? state.guardChain?.records.at(-1)?.name }
    routeGuards.push(guard)
    return () => {
      const at = routeGuards.indexOf(guard)
      if (at !== -1) routeGuards.splice(at, 1)
    }
  }

  return { routeGuardSteps, routeGuard, hasRouteGuards: () => routeGuards.length > 0 }
}
