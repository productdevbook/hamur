// The math behind swipe-to-dismiss: displacement along a direction, damping outside the allowed
// directions, the velocity at release, the progress, and the scroll-edge rule. No DOM, no time.

export type SwipeDirection = 'up' | 'down' | 'left' | 'right'

export interface SwipePoint {
  x: number
  y: number
}

export interface SwipeProgressDetails {
  deltaX: number
  deltaY: number
  direction: SwipeDirection | undefined
}

export interface SwipeDragSample {
  x: number
  y: number
  time: number
}

export const DEFAULT_SWIPE_THRESHOLD = 40
export const REVERSE_CANCEL_THRESHOLD = 10
export const MIN_VELOCITY_DURATION_MS = 50
// Under one frame at 240 Hz, so it only damps near-simultaneous samples.
export const MIN_RELEASE_VELOCITY_DURATION_MS = 4
export const MAX_RELEASE_VELOCITY_AGE_MS = 80
export const MIN_VELOCITY_SAMPLE_DISTANCE = 1
/** The px a drag travels before it belongs to an axis. */
export const SWIPE_AXIS_LOCK_SLOP = 6
/** The px it must lead the other axis by. */
export const SWIPE_AXIS_LOCK_BIAS = 2
/** The release velocity of a flick, in px/ms. */
export const SWIPE_FLICK_VELOCITY = 0.5
/** The least px of travel a flick needs. */
export const SWIPE_FLICK_DISTANCE = 10
export const DEFAULT_SWIPE_IGNORE_SELECTOR = 'button,a,input,select,textarea,label,[role="button"]'

/** Which of the four directions a swipe may go in. */
export interface SwipeAllowance {
  left: boolean
  right: boolean
  up: boolean
  down: boolean
}

export function getSwipeAllowance(directions: readonly SwipeDirection[]): SwipeAllowance {
  return {
    left: directions.includes('left'),
    right: directions.includes('right'),
    up: directions.includes('up'),
    down: directions.includes('down'),
  }
}

/** How far a drag moved along `direction`; negative when it moved the other way. */
export function getDisplacement(direction: SwipeDirection, deltaX: number, deltaY: number) {
  switch (direction) {
    case 'up':
      return -deltaY
    case 'down':
      return deltaY
    case 'left':
      return -deltaX
    case 'right':
      return deltaX
    default:
      return 0
  }
}

/** A timestamp is usable when it is a positive finite number; synthetic events report 0. */
export function getValidTimeStamp(timeStamp: number): number | null {
  return Number.isFinite(timeStamp) && timeStamp > 0 ? timeStamp : null
}

export function getDragTransform(dragOffset: SwipePoint, scale: number): string {
  return `translate3d(${dragOffset.x}px,${dragOffset.y}px,0) scale(${scale})`
}

/** Whether a `buttons` bitmask has the primary button down. */
export function hasPrimaryMouseButton(buttons: number): boolean {
  return buttons % 2 === 1
}

/**
 * Applies square-root damping to the deltas of axes (or half-axes) the swipe may not go in, so the
 * element resists moving there.
 */
export function applyDirectionalDamping(
  deltaX: number,
  deltaY: number,
  allowance: SwipeAllowance,
): SwipePoint {
  const hasHorizontal = allowance.left || allowance.right
  const hasVertical = allowance.up || allowance.down
  const exponent = (value: number) => Math.sign(value) * Math.abs(value) ** 0.5
  const dampAxis = (delta: number, allowNegative: boolean, allowPositive: boolean) => {
    if ((!allowNegative && delta < 0) || (!allowPositive && delta > 0)) {
      return exponent(delta)
    }
    return delta
  }

  return {
    x: hasHorizontal ? dampAxis(deltaX, allowance.left, allowance.right) : exponent(deltaX),
    y: hasVertical ? dampAxis(deltaY, allowance.up, allowance.down) : exponent(deltaY),
  }
}

/**
 * Whether a swipe may start from inside a scroller on a move: swiping toward the axis start edge
 * (down/right) is allowed when scrolled to the start; toward the end edge (up/left) when scrolled
 * to the end. Returns `null` when there is no movement on an axis the swipe uses.
 */
export function canSwipeFromScrollEdge(
  scroll: {
    scrollTop: number
    scrollLeft: number
    scrollHeight: number
    clientHeight: number
    scrollWidth: number
    clientWidth: number
  },
  deltaX: number,
  deltaY: number,
  allowance: SwipeAllowance,
): boolean | null {
  const hasHorizontal = allowance.left || allowance.right
  const hasVertical = allowance.up || allowance.down
  const canSwipeOnAxis = (
    delta: number,
    scrollOffset: number,
    maxScrollOffset: number,
    allowTowardStart: boolean,
    allowTowardEnd: boolean,
  ) =>
    (delta > 0 && scrollOffset <= 0 && allowTowardStart) ||
    (delta < 0 && scrollOffset >= Math.max(0, maxScrollOffset) && allowTowardEnd)

  if (hasVertical && deltaY !== 0) {
    return canSwipeOnAxis(
      deltaY,
      scroll.scrollTop,
      scroll.scrollHeight - scroll.clientHeight,
      allowance.down,
      allowance.up,
    )
  }

  if (hasHorizontal && deltaX !== 0) {
    return canSwipeOnAxis(
      deltaX,
      scroll.scrollLeft,
      scroll.scrollWidth - scroll.clientWidth,
      allowance.right,
      allowance.left,
    )
  }

  return null
}

/**
 * Records a drag sample and the velocity it implies. Some Android devices emit one effectively
 * stationary move immediately before release: the last moving sample and its timestamp are kept.
 * Repeated stationary moves still clear the velocity, and a release after a hold still expires the
 * last moving sample.
 */
export function recordDragSample(
  state: {
    lastSample: SwipeDragSample | null
    hasStationarySample: boolean
    velocity: SwipePoint
  },
  offset: SwipePoint,
  timeStamp: number | null,
) {
  if (timeStamp === null) {
    return
  }

  const lastSample = state.lastSample
  if (lastSample && timeStamp > lastSample.time) {
    const stationary =
      Math.abs(offset.x - lastSample.x) < MIN_VELOCITY_SAMPLE_DISTANCE &&
      Math.abs(offset.y - lastSample.y) < MIN_VELOCITY_SAMPLE_DISTANCE
    const skipSample = stationary && !state.hasStationarySample
    state.hasStationarySample = stationary
    if (skipSample) {
      return
    }

    const durationMs = Math.max(timeStamp - lastSample.time, MIN_RELEASE_VELOCITY_DURATION_MS)
    state.velocity = {
      x: (offset.x - lastSample.x) / durationMs,
      y: (offset.y - lastSample.y) / durationMs,
    }
  }

  state.lastSample = { x: offset.x, y: offset.y, time: timeStamp }
}

export interface SwipeReleaseVelocity {
  /** Average velocity over the whole gesture, in px/ms. */
  velocityX: number
  velocityY: number
  /** Velocity of the last moving samples, in px/ms. */
  releaseVelocityX: number
  releaseVelocityY: number
}

/** The average and release velocities of a drag that ends at `endTime`. */
export function getSwipeReleaseVelocity(options: {
  startTime: number | null
  endTime: number | null
  deltaX: number
  deltaY: number
  dragOffset: SwipePoint
  lastSample: SwipeDragSample | null
  lastVelocity: SwipePoint
}): SwipeReleaseVelocity {
  const { startTime, endTime, deltaX, deltaY, dragOffset, lastSample, lastVelocity } = options
  const durationMs =
    startTime !== null && endTime !== null && endTime > startTime ? endTime - startTime : 0
  const velocityDurationMs = durationMs > 0 ? Math.max(durationMs, MIN_VELOCITY_DURATION_MS) : 0
  const velocityX = velocityDurationMs > 0 ? deltaX / velocityDurationMs : 0
  const velocityY = velocityDurationMs > 0 ? deltaY / velocityDurationMs : 0
  let releaseVelocityX = lastVelocity.x
  let releaseVelocityY = lastVelocity.y

  if (lastSample && endTime !== null && endTime >= lastSample.time) {
    const ageMs = endTime - lastSample.time
    if (ageMs <= MAX_RELEASE_VELOCITY_AGE_MS) {
      const sampleDurationMs = Math.max(ageMs, MIN_RELEASE_VELOCITY_DURATION_MS)
      const deltaFromLastSampleX = dragOffset.x - lastSample.x
      const deltaFromLastSampleY = dragOffset.y - lastSample.y
      if (Math.abs(deltaFromLastSampleX) >= MIN_VELOCITY_SAMPLE_DISTANCE) {
        releaseVelocityX = deltaFromLastSampleX / sampleDurationMs
      }
      if (Math.abs(deltaFromLastSampleY) >= MIN_VELOCITY_SAMPLE_DISTANCE) {
        releaseVelocityY = deltaFromLastSampleY / sampleDurationMs
      }
    } else {
      releaseVelocityX = 0
      releaseVelocityY = 0
    }
  }

  return { velocityX, velocityY, releaseVelocityX, releaseVelocityY }
}

/** The fraction of the element's size a drag covers along `direction`, guarding zero sizes. */
export function getSwipeProgress(
  direction: SwipeDirection | undefined,
  dragDeltaX: number,
  dragDeltaY: number,
  size: { width: number; height: number },
  scale: number,
): number {
  if (!direction) {
    return 0
  }

  const extent = direction === 'left' || direction === 'right' ? size.width : size.height
  const displacement = getDisplacement(direction, dragDeltaX, dragDeltaY)
  const resolvedScale = scale || 1
  if (extent > 0 && resolvedScale > 0 && displacement > 0) {
    return displacement / (extent * resolvedScale)
  }

  return 0
}

/** The first allowed direction the release displacement passed the threshold in. */
export function pickDismissDirection(
  directions: readonly SwipeDirection[],
  deltaX: number,
  deltaY: number,
  threshold: number,
): SwipeDirection | undefined {
  for (const direction of directions) {
    if (getDisplacement(direction, deltaX, deltaY) > threshold) {
      return direction
    }
  }
  return undefined
}

/** The direction a first move points to, along the dominant axis. */
export function getCandidateSwipeDirection(deltaX: number, deltaY: number): SwipeDirection {
  if (Math.abs(deltaX) >= Math.abs(deltaY)) {
    return deltaX > 0 ? 'right' : 'left'
  }
  return deltaY > 0 ? 'down' : 'up'
}

/**
 * The axis a drag belongs to, from its travel along the swipe's axis and across it: the first to
 * pass the slop and lead the other by the bias, `null` while neither does.
 */
export function getSwipeAxisLock(along: number, across: number): 'along' | 'across' | null {
  const leads = (own: number, other: number) =>
    Math.abs(own) >= SWIPE_AXIS_LOCK_SLOP && Math.abs(own) > Math.abs(other) + SWIPE_AXIS_LOCK_BIAS
  if (leads(along, across)) return 'along'
  return leads(across, along) ? 'across' : null
}

/**
 * Moves the cancel baseline along with a reversing pointer, so a change of mind is measured from
 * the point where the pointer turned around.
 */
export function updateSwipeCancelBaseline(
  baseline: SwipePoint,
  position: SwipePoint,
  movement: SwipePoint,
): SwipePoint {
  let next = baseline
  if ((movement.y < 0 && position.y > next.y) || (movement.y > 0 && position.y < next.y)) {
    next = { x: next.x, y: position.y }
  }

  if ((movement.x < 0 && position.x > next.x) || (movement.x > 0 && position.x < next.x)) {
    next = { x: position.x, y: next.y }
  }

  return next
}

/** The attribute that marks an element whose touch drags a swipe must leave alone. */
export const BASE_UI_SWIPE_IGNORE_ATTRIBUTE = 'data-base-ui-swipe-ignore'
export const LEGACY_SWIPE_IGNORE_ATTRIBUTE = 'data-swipe-ignore'

export const BASE_UI_SWIPE_IGNORE_SELECTOR = `[${BASE_UI_SWIPE_IGNORE_ATTRIBUTE}]`
export const LEGACY_SWIPE_IGNORE_SELECTOR = `[${LEGACY_SWIPE_IGNORE_ATTRIBUTE}]`
