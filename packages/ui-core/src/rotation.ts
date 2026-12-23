import { REASONS } from './events'

/**
 * The rules of content that moves on by itself (Carousel's rotation, Stories' playback): what
 * starts it, what stops it, and what only holds it. Nothing here reads the DOM or the clock.
 */

export interface RotationState {
  /** Whether it is on. A hold does not change it. */
  playing: boolean
  /** Whether its control started it, so keyboard focus no longer stops it. */
  userStarted: boolean
}

/** `Hold` names the holds of a component, each a boolean of its state. */
export type RotationEvent<Hold extends string = string, Navigation extends string = string> =
  | { type: 'hold'; hold: Hold; held: boolean }
  | { type: 'focus-visible-in' }
  | { type: 'control-press' }
  | { type: 'reduced-motion' }
  | { type: 'autoplay-stop' }
  | { type: 'user-navigation'; reason: Navigation }
  | { type: 'play' }
  | { type: 'stop' }
  | { type: 'sync'; playing: boolean }

export type RotationChangeReason =
  | typeof REASONS.autoplayPress
  | typeof REASONS.focusIn
  | typeof REASONS.initial
  | typeof REASONS.autoplay
  | typeof REASONS.imperativeAction

export interface RotationResult<State extends RotationState, Navigation extends string = never> {
  state: State
  /** The `onPlayingChange` call the event asks for, or `null`. */
  change: { playing: boolean; reason: RotationChangeReason | Navigation } | null
}

function setPlaying<State extends RotationState, Reason extends string>(
  state: State,
  playing: boolean,
  reason: Reason,
  userStarted = false,
): { state: State; change: { playing: boolean; reason: Reason } | null } {
  if (state.playing === playing) {
    return { state, change: null }
  }
  return { state: { ...state, playing, userStarted }, change: { playing, reason } }
}

/**
 * Holds freeze it without changing `playing`; keyboard focus entering the Root stops it
 * (`focus-in`) unless its control started it; its control toggles it (`autoplay-press`); reduced
 * motion stops it at start (`initial`); its own end, or a browser that does not let it play, stops
 * it (`autoplay`); navigation stops it with its own reason, where a component sends that; `play`
 * and `stop` are `actionsRef`'s (`imperative-action`); `sync` takes a controlled `playing`.
 */
export function reduceRotation<
  State extends RotationState,
  Hold extends string = never,
  Navigation extends string = never,
>(state: State, event: RotationEvent<Hold, Navigation>): RotationResult<State, Navigation> {
  switch (event.type) {
    case 'hold':
      return { state: { ...state, [event.hold]: event.held }, change: null }
    case 'focus-visible-in':
      return state.userStarted ? { state, change: null } : setPlaying(state, false, REASONS.focusIn)
    case 'control-press':
      return setPlaying(state, !state.playing, REASONS.autoplayPress, !state.playing)
    case 'reduced-motion':
      return setPlaying(state, false, REASONS.initial)
    case 'autoplay-stop':
      return setPlaying(state, false, REASONS.autoplay)
    case 'user-navigation':
      return setPlaying(state, false, event.reason)
    case 'play':
      return setPlaying(state, true, REASONS.imperativeAction)
    case 'stop':
      return setPlaying(state, false, REASONS.imperativeAction)
    case 'sync':
      return state.playing === event.playing
        ? { state, change: null }
        : { state: { ...state, playing: event.playing, userStarted: false }, change: null }
    default:
      return { state, change: null }
  }
}

export interface RotationStatus {
  /** Whether the timer runs. */
  rotating: boolean
  /** On but held (`data-paused`). */
  paused: boolean
  /** The live region's `aria-live`: `off` while the timer runs, `polite` otherwise. */
  ariaLive: 'off' | 'polite'
}

export function getRotationStatus(on: boolean, held: boolean): RotationStatus {
  const rotating = on && !held
  return { rotating, paused: on && held, ariaLive: rotating ? 'off' : 'polite' }
}
