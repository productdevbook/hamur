import { SCROLL_EDGE_TOLERANCE_PX, getMaxScrollOffset, normalizeScrollOffset } from './scroll-edges'

/**
 * Which section of a scroll container the reader is in: the example algorithm for one axis of
 * CSS Overflow 5 §3.1.8, "Calculating the Active Scroll Marker", and the pin that holds the target of
 * a jump until the next scroll, the "current scroll target" of CSS Overflow 5 §2.1. Nothing here
 * reads the DOM.
 */

export interface ActiveSectionPositionInput {
  /** The px from the top of the scrollport to the top of the target. */
  top: number
  scrollTop: number
  scrollPadding: number
  scrollMargin: number
}

/** The scroll position a jump to the target asks for; it can be out of the scroll range. */
export function getActiveSectionPosition(input: ActiveSectionPositionInput) {
  return input.top + input.scrollTop - input.scrollPadding - input.scrollMargin
}

export interface ActiveSectionScroll {
  scrollTop: number
  /** The height of the scrollport. */
  clientHeight: number
  scrollHeight: number
}

/** Moves the targets the scroll cannot reach into the first and the last stretch of its range. */
function redistribute(positions: readonly number[], clientHeight: number, range: number) {
  if (range <= 0) return positions
  const stretch = Math.min(clientHeight / 8, range / 2)
  const end = range - stretch
  const min = Math.min(...positions)
  const max = Math.max(...positions)
  return positions.map((position) => {
    if (position < stretch) return ((position - min) / (stretch - min)) * stretch
    if (position > end) return ((position - end) / (max - end)) * stretch + end
    return position
  })
}

/**
 * The index of the target the reader is at: the last one at or before the scroll position, or the
 * next one while the one before it is over half a scrollport behind and it is within half a
 * scrollport ahead; the first before any. `-1` without targets. Of targets at one position, the
 * first in the array.
 */
export function getActiveSection(positions: readonly number[], scroll: ActiveSectionScroll) {
  if (positions.length === 0) return -1
  const { clientHeight, scrollHeight } = scroll
  const range = getMaxScrollOffset(scrollHeight, clientHeight)
  const scrollTop = normalizeScrollOffset(scroll.scrollTop, range)
  const placed = redistribute(positions, clientHeight, range)
  const order = Array.from(new Set(placed)).sort((a, b) => a - b)
  let selected = order[0]
  order.forEach((position, index) => {
    const isReached = position <= scrollTop + SCROLL_EDGE_TOLERANCE_PX
    const isNext =
      index > 0 &&
      order[index - 1] < scrollTop - clientHeight / 2 &&
      position < scrollTop + clientHeight / 2
    if (isReached || isNext) selected = position
  })
  return placed.indexOf(selected)
}

/**
 * Whether the target at `index` stays current although another one is reached: only its own mark
 * moved it, by `shift` px with a list that grew by `growth`. Without this a list in the flow of the
 * sections and the current one undo each other forever.
 */
export function isActiveSectionPushed(
  positions: readonly number[],
  index: number,
  shift: number,
  growth: number,
  scroll: ActiveSectionScroll,
) {
  if (shift === 0 || Math.abs(shift) > Math.abs(growth) + SCROLL_EDGE_TOLERANCE_PX) return false
  const before = positions.map((position) => position - shift)
  const scrollHeight = scroll.scrollHeight - shift
  return getActiveSection(before, { ...scroll, scrollHeight }) === index
}

/** Whether the scroll is where a jump to `position` ends. */
export function isActiveSectionReached(position: number, scroll: ActiveSectionScroll) {
  const range = getMaxScrollOffset(scroll.scrollHeight, scroll.clientHeight)
  const end = Math.max(0, Math.min(range, position))
  return Math.abs(end - scroll.scrollTop) <= 2 * SCROLL_EDGE_TOLERANCE_PX
}

/** The target of a jump, held as the current section. */
export interface ActiveSectionPin {
  readonly id: string
  /** Whether it stands wherever the scroll ends, and not only where a jump to it does. */
  readonly held: boolean
  /** Whether the scroll of the jump has ended: the next scroll releases it. */
  readonly settled: boolean
  /** Whether the scroll was quiet short of the target once already. */
  readonly checked: boolean
  /** The scroll when it was last looked at. */
  readonly scrollTop: number
  readonly scrollHeight: number
}

export function createActiveSectionPin(
  id: string,
  held: boolean,
  { scrollTop, scrollHeight }: ActiveSectionScroll,
): ActiveSectionPin {
  return { id, held, settled: false, checked: false, scrollTop, scrollHeight }
}

/**
 * The pin once the scroll is quiet, `position` being its target's now. Short of the target it
 * settles only when the scroll is quiet twice at one place: a jump can start late, or pause. One
 * that is not `held` is released there instead: the back button and a reload restore the scroll
 * position, which is not where a jump to the target ends.
 */
export function settleActiveSectionPin(
  pin: ActiveSectionPin,
  position: number,
  scroll: ActiveSectionScroll,
): ActiveSectionPin | null {
  const { scrollTop, scrollHeight } = scroll
  if (isActiveSectionReached(position, scroll)) {
    return { ...pin, settled: true, scrollTop, scrollHeight }
  }
  if (!pin.checked || scrollTop !== pin.scrollTop) {
    return { ...pin, checked: true, scrollTop, scrollHeight }
  }
  return pin.held ? { ...pin, settled: true, scrollHeight } : null
}

/**
 * The pin after a `scroll` event: released by the first move once it is settled. A move together
 * with a new `scrollHeight` is scroll anchoring, not the reader.
 */
export function scrollActiveSectionPin(
  pin: ActiveSectionPin,
  { scrollTop, scrollHeight }: ActiveSectionScroll,
): ActiveSectionPin | null {
  if (!pin.settled) return pin
  if (scrollHeight !== pin.scrollHeight) return { ...pin, scrollTop, scrollHeight }
  return Math.abs(scrollTop - pin.scrollTop) < 1 ? pin : null
}

/**
 * A computed `scroll-padding` or `scroll-margin` in px. A percentage is of `size`; of a `max()`,
 * which Sticky writes, the largest term counts, and of a `calc()` the sum.
 */
export function resolveScrollInset(value: string, size: number) {
  const terms = Array.from(value.matchAll(/(-\s*)?([\d.]+)(px|%)/g), ([, minus, number, unit]) => {
    const px = unit === '%' ? (Number(number) * size) / 100 : Number(number)
    return minus ? -px : px
  })
  if (terms.length === 0) return 0
  return value.includes('max(') ? Math.max(...terms) : terms.reduce((sum, each) => sum + each, 0)
}
