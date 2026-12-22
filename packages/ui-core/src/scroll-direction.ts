/** The px a scroll back toward the start travels before the bar shows again. */
export const SCROLL_DIRECTION_SHOW_THRESHOLD = 10

export interface ScrollDirectionState {
  readonly hidden: boolean
  /** The distance from the start where the scroll last changed direction. */
  readonly anchor: number
  /** The distance from the start at the last reading. */
  readonly last: number
  /** `1` away from the start, `-1` toward it, `0` before any move. */
  readonly direction: 1 | -1 | 0
  /** The scroll range at the last reading. */
  readonly max: number
}

export interface ScrollDirectionInput {
  /** The px the content is scrolled from the start; past either end it reads as that end. */
  distance: number
  /** `scrollHeight - clientHeight` of the scroll container. */
  max: number
  /** The px to travel, and to be from the start, before the bar hides: its height. */
  size: number
  /** The px to travel back before it shows. */
  showThreshold?: number | undefined
  /** Whether it shows at the end of the scroll range. `true` by default. */
  showAtEnd?: boolean | undefined
}

const rangeOf = (input: ScrollDirectionInput) => Math.max(0, input.max)
const distanceOf = (input: ScrollDirectionInput) =>
  Math.min(rangeOf(input), Math.max(0, input.distance))

export function createScrollDirectionState(input: ScrollDirectionInput): ScrollDirectionState {
  const at = distanceOf(input)
  return { hidden: false, anchor: at, last: at, direction: 0, max: rangeOf(input) }
}

/** The state after something other than the scroll showed the bar (focus, a press, a route). */
export function showScrollDirection(state: ScrollDirectionState): ScrollDirectionState {
  return { ...state, hidden: false, anchor: state.last, direction: 0 }
}

export function reduceScrollDirection(
  state: ScrollDirectionState,
  input: ScrollDirectionInput,
): ScrollDirectionState {
  const at = distanceOf(input)
  const max = rangeOf(input)
  const atEdge = at <= 0 || (input.showAtEnd !== false && at >= max)
  const grown = max - state.max
  // Scroll anchoring moves the position by what was added or removed before the reader.
  if (grown !== 0 && Math.abs(at - state.last - grown) <= 1) {
    const anchor = state.anchor + at - state.last
    return { ...state, hidden: state.hidden && !atEdge, anchor, last: at, max }
  }
  // A range that shrank under the reader moved them to its end: that is not a scroll back.
  const last = Math.min(state.last, max)
  if (at === last) {
    const hidden = state.hidden && !atEdge
    if (max === state.max && hidden === state.hidden) return state
    return { ...state, hidden, anchor: Math.min(state.anchor, max), last, max }
  }
  const direction = at > last ? 1 : -1
  const anchor = direction === state.direction ? Math.min(state.anchor, max) : last
  const threshold = input.showThreshold ?? SCROLL_DIRECTION_SHOW_THRESHOLD
  let hidden = state.hidden
  if (atEdge) hidden = false
  else if (direction > 0 && at - anchor > input.size && at > input.size) hidden = true
  else if (direction < 0 && anchor - at > threshold) hidden = false
  return { hidden, anchor, last: at, direction, max }
}
