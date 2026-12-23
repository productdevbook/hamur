/**
 * The hold-or-latch rule of a button that captures sound: the press starts at once, a release
 * after `HOLD_OR_LATCH_DELAY` ends the capture, and a sooner one leaves it on until the next press.
 * What ends a hold by accident does what the component says (`interruptions`).
 */

/** The ms a press lasts before its release ends the capture. */
export const HOLD_OR_LATCH_DELAY = 500

/** What ended the hold besides the release. */
export type HoldInterruption = 'pointercancel' | 'lostpointercapture' | 'blur' | 'escape'

export type HoldEndCause = 'release' | HoldInterruption

/** `stop` ends the capture and keeps it, `latch` leaves it on, `abort` drops it. */
export type HoldEndAction = 'stop' | 'latch' | 'abort'

export type HoldInterruptions = Readonly<Record<HoldInterruption, HoldEndAction>>

export interface HoldEndInput {
  cause: HoldEndCause
  /** The ms since the press. */
  heldFor: number
  /** Whether the capture runs: a permission prompt that took the release latches. */
  active: boolean
  interruptions: HoldInterruptions
}

/** What the end of a hold does. */
export function getHoldEndAction(input: HoldEndInput): HoldEndAction {
  if (input.cause !== 'release') return input.interruptions[input.cause]
  return input.active && input.heldFor >= HOLD_OR_LATCH_DELAY ? 'stop' : 'latch'
}
