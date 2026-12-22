/**
 * The follow state machine: whether a scroller stays at its target (its end, or an element) as its
 * content changes, decided from scroll positions alone. The reader's scroll away releases it, a size
 * change never does, and coming back to the target attaches it again where that is asked for.
 * Nothing here reads the DOM.
 */

/** How close to the target counts as at it, in px: under one line, above zoom rounding. */
export const FOLLOW_THRESHOLD = 16

/** How long a press inside the content pauses the following, in milliseconds. */
export const FOLLOW_PRESS_PAUSE = 500

/** `'end'`: only a scroll back leaves the target. `'element'`: a scroll either way does. */
export type FollowTargetKind = 'end' | 'element'

export interface FollowReading {
  /** The scroll position, within `0` and `max`. */
  readonly position: number
  /** The scroll position that shows the target. */
  readonly target: number
  /** The largest scroll position. */
  readonly max: number
}

export interface FollowState extends FollowReading {
  /**
   * How far the reader has scrolled off the target since they were last at it, in px, signed. The
   * component's own writes do not reset it, so slow scrolling leaves a target that keeps moving.
   */
  readonly away: number
}

export interface FollowRules {
  following: boolean
  kind: FollowTargetKind
  threshold: number
  /** Whether returning to the target follows it again. */
  reattach: boolean
}

export interface FollowStep {
  state: FollowState
  /** What the following becomes, `null` when it stays. */
  change: boolean | null
}

/** The px between a reading and its target; past the end is at the end. */
export function getFollowDistance(reading: FollowReading, kind: FollowTargetKind = 'end') {
  const distance = reading.target - reading.position
  return kind === 'end' ? Math.max(0, distance) : Math.abs(distance)
}

/** The state right after the component wrote the position, or before any reading. */
export function settleFollow(reading: FollowReading, away = 0): FollowState {
  return { position: reading.position, target: reading.target, max: reading.max, away }
}

/**
 * How far the reader moved the position between two readings, in px, signed. A range that shrank
 * moved it too: the browser clamps it to the new end, and what it moved further is the reader's.
 * At an element, where browsers may also anchor the position, such a drop is not the reader's.
 */
export function getFollowReaderMove(
  last: FollowReading,
  next: FollowReading,
  kind: FollowTargetKind,
) {
  if (kind === 'end') return next.position - Math.min(last.position, next.max)
  const delta = next.position - last.position
  return delta < 0 && next.max < last.max ? 0 : delta
}

/** Whether the reader moved the position between two readings. */
export function isFollowReaderMove(
  last: FollowReading,
  next: FollowReading,
  kind: FollowTargetKind,
) {
  return Math.abs(getFollowReaderMove(last, next, kind)) >= 0.5
}

/** The step from the last state to a new reading, after a scroll or a size change. */
export function reduceFollow(
  last: FollowState,
  next: FollowReading,
  rules: FollowRules,
): FollowStep {
  const { kind, threshold } = rules
  const delta = getFollowReaderMove(last, next, kind)
  const byReader = isFollowReaderMove(last, next, kind)
  const distance = getFollowDistance(next, kind)
  if (rules.following) {
    let { away } = last
    if (byReader) {
      away += delta
      if (kind === 'end') away = distance < 1 ? 0 : Math.min(0, away)
    }
    const released = byReader && Math.abs(away) > threshold && (kind !== 'end' || distance > 0)
    return { state: settleFollow(next, released ? 0 : away), change: released ? false : null }
  }
  const before = getFollowDistance(last, kind)
  const arrived = byReader
    ? (before > threshold && distance <= threshold) || (distance <= 1 && distance < before)
    : before > threshold && distance <= 1
  return { state: settleFollow(next), change: rules.reattach && arrived ? true : null }
}

export interface FollowElementInput {
  /** The scroll position and its largest value. */
  position: number
  max: number
  /** The scroller's height less its scroll padding. */
  viewport: number
  /** The element's edges, from the start of that area as it is scrolled now. */
  start: number
  end: number
  /** Where the element's start goes, as a part of the viewport: `0` the start, `0.5` the middle. */
  align: number
}

/** The position that shows an element: the current one while it is fully in view. */
export function getFollowElementTarget(input: FollowElementInput) {
  if (input.start >= -0.5 && input.end <= input.viewport + 0.5) return input.position
  const target = input.position + input.start - input.viewport * input.align
  return Math.min(Math.max(0, input.max), Math.max(0, target))
}
