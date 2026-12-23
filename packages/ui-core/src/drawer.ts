import { SWIPE_AXIS_LOCK_BIAS, SWIPE_AXIS_LOCK_SLOP, getDisplacement } from './swipe'
import type { SwipeDirection } from './swipe'

// The drawer's snap points and swipe release: how a snap point resolves to a height, which ones
// survive, which one a release settles on (or whether it closes), and how long the exit takes.
// Measurements are passed in; nothing here reads the DOM.

export type DrawerSnapPoint = number | string

export type DrawerSwipeDirection = 'up' | 'down' | 'left' | 'right'

export interface ResolvedDrawerSnapPoint {
  value: DrawerSnapPoint
  height: number
  offset: number
}

export const DRAWER_MIN_SWIPE_THRESHOLD = 10
export const DRAWER_FAST_SWIPE_VELOCITY = 0.5
export const DRAWER_SNAP_VELOCITY_THRESHOLD = 0.5
export const DRAWER_SNAP_VELOCITY_MULTIPLIER = 300
export const DRAWER_MAX_SNAP_VELOCITY = 4
export const DRAWER_MIN_SWIPE_RELEASE_VELOCITY = 0.2
export const DRAWER_MAX_SWIPE_RELEASE_VELOCITY = 4
export const DRAWER_MIN_SWIPE_RELEASE_DURATION_MS = 80
export const DRAWER_MAX_SWIPE_RELEASE_DURATION_MS = 360
export const DRAWER_MIN_SWIPE_RELEASE_SCALAR = 0.1
export const DRAWER_MAX_SWIPE_RELEASE_SCALAR = 1
export const DRAWER_AXIS_LOCK_SLOP = SWIPE_AXIS_LOCK_SLOP
export const DRAWER_AXIS_LOCK_BIAS = SWIPE_AXIS_LOCK_BIAS

export const OPPOSITE_SWIPE_DIRECTION: Record<DrawerSwipeDirection, DrawerSwipeDirection> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

/** The CSS `touch-action` that lets the swipe area's cross axis scroll natively. */
export function getSwipeAreaTouchAction(direction: DrawerSwipeDirection) {
  return direction === 'left' || direction === 'right' ? 'pan-y' : 'pan-x'
}

/** The directions a viewport swipes in: with snap points, a vertical drawer can also drag back. */
export function getDrawerSwipeDirections(
  swipeDirection: DrawerSwipeDirection,
  hasSnapPoints: boolean,
): SwipeDirection[] {
  if (hasSnapPoints && (swipeDirection === 'down' || swipeDirection === 'up')) {
    return swipeDirection === 'down' ? ['down', 'up'] : ['up', 'down']
  }

  return [swipeDirection]
}

/**
 * Resolves the vertical swipe movement for a snap point, applying square-root damping once the drag
 * overshoots the fully-open edge (`nextOffset < 0`) so the popup resists travelling past it.
 */
export function getSnapPointSwipeMovement(baseOffset: number, movementValue: number): number {
  const nextOffset = baseOffset + movementValue
  if (nextOffset >= 0) {
    return movementValue
  }

  return -Math.sqrt(-nextOffset) - baseOffset
}

/**
 * Resolves a snap point to a height in pixels, or `null` when it is invalid: fractions of the
 * viewport (up to 1), pixels (above 1, or `px`) and `rem`.
 */
export function resolveSnapPointValue(
  snapPoint: DrawerSnapPoint,
  viewportHeight: number,
  rootFontSize: number,
) {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) {
    return null
  }

  if (typeof snapPoint === 'number') {
    if (!Number.isFinite(snapPoint)) {
      return null
    }

    if (snapPoint <= 1) {
      return clamp(snapPoint, 0, 1) * viewportHeight
    }

    return snapPoint
  }

  const trimmed = snapPoint.trim()

  if (trimmed.endsWith('px')) {
    const value = Number.parseFloat(trimmed)
    return Number.isFinite(value) ? value : null
  }

  if (trimmed.endsWith('rem')) {
    const value = Number.parseFloat(trimmed)
    return Number.isFinite(value) ? value * rootFontSize : null
  }

  return null
}

/**
 * Returns the index of the value closest to `target`, or `-1` if `values` is empty.
 */
export function closestSnapPointIndex(values: number[], target: number): number {
  let closestIndex = -1
  let closestDistance = Infinity

  for (let index = 0; index < values.length; index += 1) {
    const distance = Math.abs(values[index] - target)
    if (distance < closestDistance) {
      closestDistance = distance
      closestIndex = index
    }
  }

  return closestIndex
}

/**
 * Resolves the snap points against the measurements: each gets a height clamped to the popup and
 * viewport and the offset that shows it; points within a pixel of a later one are dropped.
 */
export function resolveSnapPoints(
  snapPoints: readonly DrawerSnapPoint[] | undefined,
  viewportHeight: number,
  popupHeight: number,
  rootFontSize: number,
): ResolvedDrawerSnapPoint[] {
  if (!snapPoints || snapPoints.length === 0 || viewportHeight <= 0 || popupHeight <= 0) {
    return []
  }

  const maxHeight = Math.min(popupHeight, viewportHeight)

  const resolved = snapPoints
    .map((value): ResolvedDrawerSnapPoint | null => {
      const resolvedHeight = resolveSnapPointValue(value, viewportHeight, rootFontSize)
      if (resolvedHeight === null) {
        return null
      }

      const clampedHeight = clamp(resolvedHeight, 0, maxHeight)
      return {
        value,
        height: clampedHeight,
        offset: Math.max(0, popupHeight - clampedHeight),
      }
    })
    .filter((point): point is ResolvedDrawerSnapPoint => Boolean(point))

  if (resolved.length <= 1) {
    return resolved
  }

  const deduped: ResolvedDrawerSnapPoint[] = []
  const seenHeights: number[] = []

  for (let index = resolved.length - 1; index >= 0; index -= 1) {
    const point = resolved[index]
    const isDuplicate = seenHeights.some((height) => Math.abs(height - point.height) <= 1)
    if (isDuplicate) {
      continue
    }

    seenHeights.push(point.height)
    deduped.push(point)
  }

  deduped.reverse()
  return deduped
}

/** The resolved snap point the active one stands for, or the closest one when it was dropped. */
export function resolveActiveSnapPoint(
  activeSnapPoint: DrawerSnapPoint | null,
  resolvedSnapPoints: readonly ResolvedDrawerSnapPoint[],
  viewportHeight: number,
  popupHeight: number,
  rootFontSize: number,
): ResolvedDrawerSnapPoint | undefined {
  if (activeSnapPoint === null) {
    return undefined
  }

  const exactMatch = resolvedSnapPoints.find((point) => Object.is(point.value, activeSnapPoint))
  if (exactMatch) {
    return exactMatch
  }

  const maxHeight = Math.min(popupHeight, viewportHeight)
  const resolvedHeight = resolveSnapPointValue(activeSnapPoint, viewportHeight, rootFontSize)
  if (resolvedHeight === null) {
    return undefined
  }

  const clampedHeight = clamp(resolvedHeight, 0, maxHeight)
  return resolvedSnapPoints[
    closestSnapPointIndex(
      resolvedSnapPoints.map((point) => point.height),
      clampedHeight,
    )
  ]
}

/**
 * The active snap point the root exposes: a controlled value as is, otherwise the default when the
 * current one is not among the snap points.
 */
export function resolveRootActiveSnapPoint(options: {
  activeSnapPoint: DrawerSnapPoint | null
  isControlled: boolean
  snapPoints: readonly DrawerSnapPoint[] | undefined
  defaultSnapPoint: DrawerSnapPoint | null
}) {
  const { activeSnapPoint, isControlled, snapPoints, defaultSnapPoint } = options
  if (isControlled) {
    return activeSnapPoint
  }

  if (!snapPoints || snapPoints.length === 0) {
    return activeSnapPoint
  }

  if (
    activeSnapPoint === null ||
    !snapPoints.some((snapPoint) => Object.is(snapPoint, activeSnapPoint))
  ) {
    return defaultSnapPoint
  }

  return activeSnapPoint
}

/**
 * The offsets between the first two snap points (smallest offset first), which is the distance the
 * backdrop progress runs over. `null` without at least two resolved points on a vertical drawer.
 */
export function getSnapPointRange(
  snapPoints: readonly DrawerSnapPoint[] | undefined,
  resolvedSnapPoints: readonly ResolvedDrawerSnapPoint[],
  swipeDirection: DrawerSwipeDirection,
) {
  if (
    !snapPoints ||
    snapPoints.length < 2 ||
    resolvedSnapPoints.length < 2 ||
    (swipeDirection !== 'down' && swipeDirection !== 'up')
  ) {
    return null
  }

  const offsets = resolvedSnapPoints.map((point) => point.offset).sort((a, b) => a - b)

  const minOffset = offsets[0]
  const nextOffset = offsets[1]
  const range = nextOffset - minOffset

  return { minOffset, range }
}

/** The progress (0 to 1) of an offset across the snap point range; 0 for an empty range. */
export function getSnapPointProgress(
  offset: number,
  range: { minOffset: number; range: number },
): number {
  if (!(range.range > 0)) {
    return 0
  }

  return clamp((offset - range.minOffset) / range.range, 0, 1)
}

/**
 * How strongly the exit animation of a released swipe should be sped up (0.1 to 1), from the
 * remaining distance and the release velocity. `null` when there is nothing to speed up.
 */
export function getSwipeReleaseScalar(options: {
  size: number
  direction: SwipeDirection
  snapPointBaseOffset: number
  deltaX: number
  deltaY: number
  velocityX: number
  velocityY: number
  releaseVelocityX: number
  releaseVelocityY: number
}): number | null {
  const { size, direction, snapPointBaseOffset, deltaX, deltaY } = options
  if (size <= 0) {
    return null
  }

  const translationAlongDirection = snapPointBaseOffset + getDisplacement(direction, deltaX, deltaY)
  const remainingDistance = Math.max(0, size - translationAlongDirection)
  if (remainingDistance <= 0) {
    return null
  }

  const releaseVelocity = getDisplacement(
    direction,
    options.releaseVelocityX,
    options.releaseVelocityY,
  )
  const directionalVelocity =
    Math.abs(releaseVelocity) > 0
      ? releaseVelocity
      : getDisplacement(direction, options.velocityX, options.velocityY)
  if (directionalVelocity <= DRAWER_MIN_SWIPE_RELEASE_VELOCITY) {
    return null
  }

  const clampedVelocity = clamp(
    directionalVelocity,
    DRAWER_MIN_SWIPE_RELEASE_VELOCITY,
    DRAWER_MAX_SWIPE_RELEASE_VELOCITY,
  )
  // The guards above keep the remaining distance and divisor positive, so the duration stays within
  // [MIN, MAX] and the resulting scalar within (0, 1].
  const durationMs = clamp(
    remainingDistance / clampedVelocity,
    DRAWER_MIN_SWIPE_RELEASE_DURATION_MS,
    DRAWER_MAX_SWIPE_RELEASE_DURATION_MS,
  )
  const normalizedDuration =
    (durationMs - DRAWER_MIN_SWIPE_RELEASE_DURATION_MS) /
    (DRAWER_MAX_SWIPE_RELEASE_DURATION_MS - DRAWER_MIN_SWIPE_RELEASE_DURATION_MS)
  return (
    DRAWER_MIN_SWIPE_RELEASE_SCALAR +
    normalizedDuration * (DRAWER_MAX_SWIPE_RELEASE_SCALAR - DRAWER_MIN_SWIPE_RELEASE_SCALAR)
  )
}

/** The distance past which a release dismisses: half the popup, at least 10px. */
export function getBaseSwipeThreshold(size: number): number {
  return Math.max(size * 0.5, DRAWER_MIN_SWIPE_THRESHOLD)
}

/** The size of the popup along the swipe direction. */
export function getBaseSwipeSize(
  size: { width: number; height: number },
  direction: SwipeDirection,
): number {
  return direction === 'left' || direction === 'right' ? size.width : size.height
}

export type DrawerReleaseDecision = 'cancel' | 'close' | 'stay'

/**
 * A release without snap points: nothing moved toward the dismiss direction cancels; a fast flick or
 * a drag past the threshold closes.
 */
export function getDrawerReleaseDecision(options: {
  direction: SwipeDirection
  deltaX: number
  deltaY: number
  velocityX: number
  velocityY: number
  popupSize: number
}): DrawerReleaseDecision {
  const { direction, deltaX, deltaY, velocityX, velocityY, popupSize } = options
  const directionalDelta = getDisplacement(direction, deltaX, deltaY)
  if (directionalDelta <= 0) {
    return 'cancel'
  }

  if (getDisplacement(direction, velocityX, velocityY) >= DRAWER_FAST_SWIPE_VELOCITY) {
    return 'close'
  }

  return directionalDelta > getBaseSwipeThreshold(popupSize) ? 'close' : 'stay'
}

export type DrawerSnapReleaseDecision =
  | { type: 'close'; fallback: ResolvedDrawerSnapPoint }
  | { type: 'settle'; snapPoint: ResolvedDrawerSnapPoint }

/**
 * A release with snap points on a vertical drawer: the snap point it settles on, or a close when a
 * fast drag toward dismissal or a drag nearer to the closed edge ends it. The drag offset and the
 * release velocity are along the dismiss direction (`down` for a drawer that dismisses downward).
 */
export function getDrawerSnapReleaseDecision(options: {
  swipeDirection: 'down' | 'up'
  deltaY: number
  velocityY: number
  releaseVelocityY: number
  activeSnapPointOffset: number | null
  popupHeight: number
  resolvedSnapPoints: readonly ResolvedDrawerSnapPoint[]
  snapToSequentialPoints: boolean
}): DrawerSnapReleaseDecision {
  const {
    swipeDirection,
    activeSnapPointOffset,
    popupHeight,
    resolvedSnapPoints,
    snapToSequentialPoints,
  } = options

  const dragDelta = swipeDirection === 'down' ? options.deltaY : -options.deltaY
  const dragDirection = Math.sign(dragDelta)
  const releaseDirectionalVelocity =
    swipeDirection === 'down' ? options.releaseVelocityY : -options.releaseVelocityY
  const fallbackDirectionalVelocity =
    swipeDirection === 'down' ? options.velocityY : -options.velocityY
  let resolvedDirectionalVelocity = releaseDirectionalVelocity
  if (dragDirection !== 0 && Math.abs(dragDelta) >= DRAWER_MIN_SWIPE_THRESHOLD) {
    const velocityDirection = Math.sign(resolvedDirectionalVelocity)
    if (velocityDirection !== 0 && velocityDirection !== dragDirection) {
      // Ignore touch reversals that would otherwise flip the snap decision.
      resolvedDirectionalVelocity = fallbackDirectionalVelocity
    }
  }

  const currentOffset = activeSnapPointOffset ?? 0
  const dragTargetOffset = clamp(currentOffset + dragDelta, 0, popupHeight)
  const velocityOffset =
    Math.abs(resolvedDirectionalVelocity) >= DRAWER_SNAP_VELOCITY_THRESHOLD
      ? clamp(resolvedDirectionalVelocity, -DRAWER_MAX_SNAP_VELOCITY, DRAWER_MAX_SNAP_VELOCITY) *
        DRAWER_SNAP_VELOCITY_MULTIPLIER
      : 0
  const targetOffset = snapToSequentialPoints
    ? dragTargetOffset
    : clamp(dragTargetOffset + velocityOffset, 0, popupHeight)

  if (snapToSequentialPoints) {
    const orderedSnapPoints = [...resolvedSnapPoints].sort(
      (first, second) => first.offset - second.offset,
    )
    const orderedOffsets = orderedSnapPoints.map((point) => point.offset)
    const currentIndex = closestSnapPointIndex(orderedOffsets, currentOffset)
    let targetSnapPoint = orderedSnapPoints[closestSnapPointIndex(orderedOffsets, targetOffset)]

    const velocityDirection = Math.sign(resolvedDirectionalVelocity)
    const shouldAdvance =
      dragDirection !== 0 &&
      velocityDirection !== 0 &&
      velocityDirection === dragDirection &&
      Math.abs(resolvedDirectionalVelocity) >= DRAWER_SNAP_VELOCITY_THRESHOLD
    let effectiveTargetOffset = targetOffset

    if (shouldAdvance) {
      const adjacentIndex = clamp(currentIndex + dragDirection, 0, orderedSnapPoints.length - 1)
      if (adjacentIndex !== currentIndex) {
        const adjacentPoint = orderedSnapPoints[adjacentIndex]
        const shouldForceAdjacent =
          dragDirection > 0
            ? targetOffset < adjacentPoint.offset
            : targetOffset > adjacentPoint.offset
        if (shouldForceAdjacent) {
          targetSnapPoint = adjacentPoint
          effectiveTargetOffset = adjacentPoint.offset
        }
      } else if (dragDirection > 0) {
        return { type: 'close', fallback: targetSnapPoint }
      }
    }

    const closeDistance = Math.abs(effectiveTargetOffset - popupHeight)
    const snapDistance = Math.abs(effectiveTargetOffset - targetSnapPoint.offset)
    if (closeDistance < snapDistance) {
      return { type: 'close', fallback: targetSnapPoint }
    }

    return { type: 'settle', snapPoint: targetSnapPoint }
  }

  const closestSnapPoint =
    resolvedSnapPoints[
      closestSnapPointIndex(
        resolvedSnapPoints.map((point) => point.offset),
        targetOffset,
      )
    ]

  if (resolvedDirectionalVelocity >= DRAWER_FAST_SWIPE_VELOCITY && dragDelta > 0) {
    return { type: 'close', fallback: closestSnapPoint }
  }

  const closeDistance = Math.abs(targetOffset - popupHeight)
  if (closeDistance < Math.abs(targetOffset - closestSnapPoint.offset)) {
    return { type: 'close', fallback: closestSnapPoint }
  }

  return { type: 'settle', snapPoint: closestSnapPoint }
}
