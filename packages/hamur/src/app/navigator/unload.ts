import type { History as SessionHistory } from "../history.ts"
import type { NavigationType } from "../navigation.ts"
import type { EntryState } from "./history.ts"
import type { Attempt } from "./index.ts"
import type { NavigatorState } from "./state.ts"

/** What `beforeunload` reads of `createNavigator`'s closure: `unloading` and `currentRoute` on the navigator state, which takes `unloading` back; whether the unload was let go is private. */
export interface UnloadState {
  readonly entries: SessionHistory
  readonly state: NavigatorState
  persistScroll(): void
  scrollRestoration(mode: ScrollRestoration): void
  submitUnload(): boolean
  openAttempt(type: NavigationType, pop: EntryState | undefined, parent: Attempt | undefined): Attempt
  beforeNavigate(record: Attempt): boolean
}

export function createUnload(context: UnloadState) {
  const { entries, persistScroll, scrollRestoration, submitUnload, openAttempt, beforeNavigate, state } = context
  /** The unload that runs is one the navigator let go, or a form submission's. */
  let unloadLetGo = false

  function browserRestores(): void {
    // An entry without a key is the one `loadHref` wrote for the document that loads now, which starts at its `#hash`.
    if ((entries.state as EntryState | null)?.hamurKey !== undefined) scrollRestoration("auto")
  }

  // Safari on iOS fires no beforeunload. A storage write here, unlike a history write, keeps the page in the back/forward cache.
  const onPageHide = () => {
    persistScroll()
    browserRestores()
  }
  const onPageShow = (event: PageTransitionEvent) => {
    if (!event.persisted) return
    scrollRestoration("manual")
    state.unloading = false
  }

  const onBeforeUnload = (event: Event) => {
    browserRestores()
    const submits = submitUnload()
    unloadLetGo = state.unloading || submits
    if (state.unloading) return void (state.unloading = false)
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

  return { onBeforeUnload, onPageHide, onPageShow, unloadLetGo: () => unloadLetGo }
}
