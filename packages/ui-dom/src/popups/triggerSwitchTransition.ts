/**
 * Popover and Menu declare different `instantType` unions, so only the members this class
 * touches are typed.
 */
interface TriggerSwitchStore {
  /**
   * Read raw, because the `instantType` selector deliberately hides `trigger-change` while
   * closed, which is exactly when it has to be cleared.
   */
  readonly state: { readonly instantType: string | undefined }
  set(key: 'instantType', value: 'trigger-change' | undefined): void
  select(key: 'open'): boolean
}

export interface TriggerSwitchTransitionParams {
  store: TriggerSwitchStore
  /** Runs the callback once the positioner's animations finish. */
  runOnceAnimationsFinish: (callback: () => void, signal: AbortSignal) => void
}

/**
 * Lets the positioner animate while a popup moves between detached triggers.
 *
 * The positioner is normally marked instant, so a hand-off from one trigger to another would
 * teleport. Clearing `instantType` for the duration of the move lets it transition, and
 * `trigger-change` is restored once the move finishes.
 *
 * The restoration is deferred until the move's animations finish, so it can outlive the move that
 * scheduled it. The trigger element is retained through the exit transition, so a close alone does
 * not change the anchor and nothing would otherwise abort it: a popup that closes and reopens on
 * the same trigger mid-exit would inherit the stale callback and lose its own transition. Closing
 * therefore cancels the pending restoration explicitly.
 *
 * Applying `trigger-change` to a closed popup is prevented separately, by the stores' `instantType`
 * selector, since a controlled `open={false}` commit reaches the popup without passing through
 * `setOpen`.
 */
export class TriggerSwitchTransition {
  private previousTrigger: Element | null = null
  private pendingSwitch: AbortController | null = null

  constructor(private getParams: () => TriggerSwitchTransitionParams) {}

  /** Run when `open` changes. */
  syncOpen(open: boolean) {
    if (open) {
      return
    }
    const { store } = this.getParams()

    this.pendingSwitch?.abort()
    this.pendingSwitch = null

    // `trigger-change` belongs to the open cycle that scheduled it. The selector stops a closed
    // popup from rendering it, but the value has to be dropped too: a controlled reopen changes
    // only `openProp`, so neither this nor `setOpen` would run again to replace it.
    if (store.state.instantType === 'trigger-change') {
      store.set('instantType', undefined)
    }
  }

  /** Run when the anchor element changes. `moved` is false for a change that is not a move. */
  syncTrigger(domReference: Element | null, moved = true) {
    const { store, runOnceAnimationsFinish } = this.getParams()
    const currentTrigger = domReference
    const previousTrigger = this.previousTrigger

    if (currentTrigger) {
      this.previousTrigger = currentTrigger
    }

    if (!moved || !previousTrigger || !currentTrigger || currentTrigger === previousTrigger) {
      return undefined
    }

    // The trigger element can also change while the popup is closing, when a trigger is replaced
    // by a new element. There is no move to animate, and the cancellation above has already run
    // for this commit, so a restoration scheduled here would survive into whatever opens next.
    if (!store.select('open')) {
      return undefined
    }

    store.set('instantType', undefined)

    const abortController = new AbortController()
    this.pendingSwitch = abortController

    runOnceAnimationsFinish(() => {
      // The abort above covers a committed close, but the animations can finish in the same frame
      // the close commits. Writing `trigger-change` then would leave stale state behind.
      if (store.select('open')) {
        store.set('instantType', 'trigger-change')
      }
    }, abortController.signal)

    return () => {
      abortController.abort()
    }
  }
}
