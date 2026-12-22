import { logClient } from "../client-log.ts"
import { deciding } from "../deciding.ts"
import { setBlockedNavigation, type BlockerArgs, type NavigationBlocker } from "../navigation.ts"
import type { Attempt, NavigationState, PendingGate, PopControl } from "./index.ts"
import type { NavigatorState } from "./state.ts"

/** What navigation blockers read of `createNavigator`'s closure: the navigation state on the navigator state, written back through `setState`; the list of blockers is private. */
export interface BlockersState {
  readonly state: NavigatorState
  setState(next: Omit<NavigationState, "pending"> & { pending?: boolean }): void
  register(list: Array<{ fn: NavigationBlocker }>, fn: NavigationBlocker): () => void
}

export function createBlockers(context: BlockersState) {
  const { setState, register, state } = context
  const blockers: Array<{ fn: NavigationBlocker }> = []

  /** Asks each blocker in turn (none for a form's navigation or one with `block: false`); true when one blocked or the navigation went stale. A pop is undone before a blocker's promise is awaited and repeated once all let it go. */
  async function blocked(
    record: Attempt,
    stale: () => boolean,
    pop: PopControl | undefined,
    gate?: PendingGate,
  ): Promise<boolean> {
    if (record.nav.type === "form" || record.parent || record.unblocked || !blockers.length) return false
    const args: BlockerArgs = { from: record.from, to: record.nav.to, type: record.nav.type }
    setBlockedNavigation(args, record.nav.complete)
    let waited = false
    for (const { fn } of [...blockers]) {
      let answer: boolean | Promise<boolean>
      try {
        answer = deciding(() => fn(args))
      } catch (error) {
        logClient("error", error)
        continue
      }
      if (typeof answer !== "boolean") {
        pop?.undo()
        waited = true
        const shown = state.navigationState
        if (shown.state === "loading") setState({ state: "idle" })
        gate?.pause()
        answer = await Promise.resolve(answer).catch((error) => (logClient("error", error), false))
        if (stale()) return true
        if (answer !== true && shown.state === "loading") setState(shown)
        if (answer !== true) gate?.resume()
      }
      if (answer === true) return true
    }
    if (waited && pop) await pop.replay(stale)
    return stale()
  }

  const block = (fn: NavigationBlocker) => register(blockers, fn)

  return { blocked, block, hasBlockers: () => blockers.length > 0 }
}
