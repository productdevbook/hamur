import { REASONS } from './events'
import type { ChangeEventDetails } from './events'
import {
  SWIPE_FLICK_DISTANCE,
  SWIPE_FLICK_VELOCITY,
  applyDirectionalDamping,
  getSwipeAllowance,
} from './swipe'

/**
 * The pure decisions of SwipeActions: the defaults, the logical sides as physical offsets, what a
 * drag shows, where a release settles and the development warnings. Nothing here reads the DOM.
 */

export type SwipeActionsSide = 'start' | 'end'

/** The side whose Actions are uncovered, `null` for a closed row. */
export type SwipeActionsOpenSide = SwipeActionsSide | null

export const SWIPE_ACTIONS_SIDES = ['start', 'end'] as const

export const SWIPE_ACTIONS_DEFAULTS = {
  openSide: null as SwipeActionsOpenSide,
  disabled: false,
  fullSwipeThreshold: 0.6,
  side: 'end' as SwipeActionsSide,
  fullSwipe: false,
  closeOnClick: true,
}

export const SWIPE_ACTIONS_REASONS = [
  REASONS.swipe,
  REASONS.triggerPress,
  REASONS.itemPress,
  REASONS.escapeKey,
  REASONS.outsidePress,
  REASONS.focusIn,
  REASONS.focusOut,
  REASONS.imperativeAction,
] as const

export type SwipeActionsOpenSideChangeReason = (typeof SWIPE_ACTIONS_REASONS)[number]
export type SwipeActionsOpenSideChangeEventDetails =
  ChangeEventDetails<SwipeActionsOpenSideChangeReason>

/** The signed physical px the Content is moved by. */
export const SWIPE_ACTIONS_OFFSET = '--swipe-actions-offset'
/** The width of the shown side, in px. */
export const SWIPE_ACTIONS_SIZE = '--swipe-actions-size'
/** The offset over that width: 1 at rest while open, above 1 past it. */
export const SWIPE_ACTIONS_PROGRESS = '--swipe-actions-progress'

/** The px at the edges of the screen where a touch is left to the browser's back gesture. */
export const SWIPE_ACTIONS_EDGE_MARGIN = 15

/** The least px past the side's width that arm a full swipe, so opening a wide side does not. */
export const SWIPE_ACTIONS_FULL_SWIPE_MARGIN = 30

export interface SwipeActionsRootState {
  /** The open side, `null` while closed. */
  openSide: SwipeActionsOpenSide
  /** Whether a swipe moves the Content. */
  swiping: boolean
  /** The side whose full swipe action runs on release. */
  fullSwipeSide: SwipeActionsOpenSide
  /** Whether the component ignores user interaction. */
  disabled: boolean
}

export type SwipeActionsContentState = SwipeActionsRootState

export interface SwipeActionsActionsState {
  side: SwipeActionsSide
  /** Whether this side is open. */
  open: boolean
  /** Whether this side's full swipe action runs on release. */
  fullSwipe: boolean
}

export interface SwipeActionsActionState {
  disabled: boolean
  /** Whether the action runs when the swipe is released now. */
  fullSwipe: boolean
}

export interface SwipeActionsTriggerState {
  side: SwipeActionsSide
  /** Whether its side is open. */
  open: boolean
  disabled: boolean
}

/** The physical direction the Content moves in to show `side`: `1` to the right, `-1` to the left. */
export const getSwipeActionsSign = (side: SwipeActionsSide, rtl: boolean) =>
  (side === 'start') === rtl ? -1 : 1

export interface SwipeActionsMetrics {
  /** The widths of the sides' Actions in px, `0` for a side without any. */
  sizes: Readonly<Record<SwipeActionsSide, number>>
  /** The Root's width in px. */
  width: number
  /** Whether a side has an enabled full swipe action. */
  fullSwipe: Readonly<Record<SwipeActionsSide, boolean>>
  /** The fraction of the Root's width that arms a full swipe. */
  fullSwipeThreshold: number
  rtl: boolean
}

export interface SwipeActionsPosition {
  /** The signed physical px of the Content. */
  offset: number
  /** The side that shows, `null` at the closed position. */
  side: SwipeActionsOpenSide
  /** The width of that side. */
  size: number
  progress: number
}

const CLOSED: SwipeActionsPosition = { offset: 0, side: null, size: 0, progress: 0 }

/** Where the Content rests with `openSide` open. */
export function getSwipeActionsRest(
  openSide: SwipeActionsOpenSide,
  { sizes, rtl }: Pick<SwipeActionsMetrics, 'sizes' | 'rtl'>,
): SwipeActionsPosition {
  if (openSide === null || !(sizes[openSide] > 0)) return CLOSED
  const size = sizes[openSide]
  return { offset: getSwipeActionsSign(openSide, rtl) * size, side: openSide, size, progress: 1 }
}

export interface SwipeActionsDragInput extends SwipeActionsMetrics {
  /** The side that was open when the drag began. */
  openSide: SwipeActionsOpenSide
  /** The physical px the pointer moved since then. */
  delta: number
}

export interface SwipeActionsDrag extends SwipeActionsPosition {
  /** The px the pointer pulled the Content from the closed position, before any resistance. */
  distance: number
  /** The side whose full swipe action runs if the drag is released here. */
  fullSwipeSide: SwipeActionsOpenSide
}

const NOWHERE = /* @__PURE__ */ getSwipeAllowance([])
const resist = (px: number) => applyDirectionalDamping(px, 0, NOWHERE).x

/**
 * What a drag shows. The Content follows the pointer up to the width of the side, and with a full
 * swipe action up to the Root's; past that, toward a side without Actions, and past the closed
 * position of a row that was open, it resists.
 */
export function getSwipeActionsDrag(input: SwipeActionsDragInput): SwipeActionsDrag {
  const { openSide, delta, sizes, width, rtl } = input
  const from = getSwipeActionsRest(openSide, input).offset
  const pulled = from + delta
  if (pulled === 0) return { ...CLOSED, distance: 0, fullSwipeSide: null }
  const sign = Math.sign(pulled)
  const side = getSwipeActionsSign('start', rtl) === sign ? 'start' : 'end'
  const distance = Math.abs(pulled)
  const size = from !== 0 && side !== openSide ? 0 : sizes[side]
  if (!(size > 0)) {
    return { offset: resist(pulled), side, size: 0, progress: 0, distance, fullSwipeSide: null }
  }
  const follows = input.fullSwipe[side] && width > size
  const end = follows ? width : size
  const shown = Math.min(distance, end) + (follows ? 0 : resist(Math.max(0, distance - end)))
  const armedAt = Math.min(
    width,
    Math.max(input.fullSwipeThreshold * width, size + SWIPE_ACTIONS_FULL_SWIPE_MARGIN),
  )
  return {
    offset: sign * shown,
    side,
    size,
    progress: shown / size,
    distance,
    fullSwipeSide: follows && distance >= armedAt ? side : null,
  }
}

export interface SwipeActionsRelease {
  /** The side that is open afterwards. */
  openSide: SwipeActionsOpenSide
  /** The side whose full swipe action runs; `openSide` is then unchanged. */
  fullSwipeSide: SwipeActionsOpenSide
}

/**
 * Where a drag settles when it is released at `velocity` (physical px/ms). A flick opens or closes by
 * its direction; without one the side opens past half of its width. A flick never runs a full
 * swipe action, and one back toward the closed position keeps an armed one from running.
 */
export function getSwipeActionsRelease(
  input: SwipeActionsDragInput & { velocity: number },
): SwipeActionsRelease {
  const { side, size, distance, fullSwipeSide } = getSwipeActionsDrag(input)
  if (side === null || !(size > 0)) return { openSide: null, fullSwipeSide: null }
  const opening = input.velocity * getSwipeActionsSign(side, input.rtl)
  const flicked =
    Math.abs(opening) >= SWIPE_FLICK_VELOCITY && Math.abs(input.delta) >= SWIPE_FLICK_DISTANCE
  if (fullSwipeSide && !(flicked && opening < 0)) {
    return { openSide: input.openSide, fullSwipeSide }
  }
  const opens = flicked ? opening > 0 : distance > size / 2
  return { openSide: opens ? side : null, fullSwipeSide: null }
}

/** Whether a touch at `x` starts where the browser's back gesture does. */
export const isSwipeActionsEdgeTouch = (x: number, viewportWidth: number) =>
  x < SWIPE_ACTIONS_EDGE_MARGIN || x > viewportWidth - SWIPE_ACTIONS_EDGE_MARGIN

export const SWIPE_ACTIONS_NAME_WARNING =
  'SwipeActions: an Action has no accessible name, so screen readers announce a button without ' +
  'saying what it does. Render its text, or pass `aria-label` to an icon-only Action.'

export const SWIPE_ACTIONS_FULL_SWIPE_WARNING =
  'SwipeActions: more than one Action of a side has `fullSwipe`, and a full swipe runs only the ' +
  'first. Set `fullSwipe` on one Action per side.'

export interface SwipeActionsFacts {
  /** Whether each bound Action has a name. */
  named: readonly boolean[]
  /** The number of Actions with `fullSwipe` per side. */
  fullSwipes: Readonly<Record<SwipeActionsSide, number>>
}

/** The warnings for the Actions of a row. */
export function getSwipeActionsWarnings(facts: SwipeActionsFacts): string[] {
  const warnings: string[] = []
  if (facts.named.includes(false)) warnings.push(SWIPE_ACTIONS_NAME_WARNING)
  if (SWIPE_ACTIONS_SIDES.some((side) => facts.fullSwipes[side] > 1)) {
    warnings.push(SWIPE_ACTIONS_FULL_SWIPE_WARNING)
  }
  return warnings
}
