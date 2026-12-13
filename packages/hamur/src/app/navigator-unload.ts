import type { ResolvedRoute } from "../adapter/types.ts"
import type { History as SessionHistory } from "./history.ts"
import type { NavigationType } from "./navigation.ts"
import type { EntryState } from "./navigator-history.ts"
import type { Attempt } from "./navigator.ts"
import type { ScrollPosition } from "./scroll.ts"

/** What `beforeunload` reads of `createNavigator`'s closure: `unloading` and `currentRoute` through getters, `unloading` written back through `setUnloading`; whether the unload was let go is private. */
export interface UnloadState {
  readonly entries: SessionHistory
  readonly unloading: boolean
  readonly currentRoute: ResolvedRoute | null | undefined
  setUnloading(value: boolean): void
  scrollSnapshot(): ScrollPosition
  submitUnload(): boolean
  openAttempt(type: NavigationType, pop: EntryState | undefined, parent: Attempt | undefined): Attempt
  beforeNavigate(record: Attempt): boolean
}

export function createUnload(state: UnloadState) {
  const { entries, setUnloading, scrollSnapshot, submitUnload, openAttempt, beforeNavigate } = state
  /** The unload that runs is one the navigator let go, or a form submission's. */
  let unloadLetGo = false

  // Not pagehide: Chrome drops a replaceState made there on reload.
  const onBeforeUnload = (event: Event) => {
    entries.replace(entries.location, { ...(entries.state as object), hamurScroll: scrollSnapshot() })
    const submits = submitUnload()
    unloadLetGo = state.unloading || submits
    if (state.unloading) return void setUnloading(false)
    const record = openAttempt("leave", undefined, undefined)
    record.nav = {
      ...record.nav,
      from: state.currentRoute ?? null,
      willUnload: true,
      complete: new Promise<void>(() => {}),
      cancel: () => record.cancellable && event.preventDefault(),
    }
    beforeNavigate(record)
  }

  return { onBeforeUnload, unloadLetGo: () => unloadLetGo }
}
