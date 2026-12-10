export const SCROLL_EDGE_TOLERANCE_PX = 1

export function getMaxScrollOffset(scrollSize: number, clientSize: number) {
  return Math.max(0, scrollSize - clientSize)
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

/**
 * The distance scrolled from the start edge, clamped to `0..max`, snapped to an edge when it is
 * within `SCROLL_EDGE_TOLERANCE_PX` of it (sub-pixel scroll positions).
 */
export function normalizeScrollOffset(value: number, max: number) {
  if (max <= 0) {
    return 0
  }

  const clamped = clamp(value, 0, max)
  const startDistance = clamped
  const endDistance = max - clamped
  const withinStartTolerance = startDistance <= SCROLL_EDGE_TOLERANCE_PX
  const withinEndTolerance = endDistance <= SCROLL_EDGE_TOLERANCE_PX

  if (withinStartTolerance && withinEndTolerance) {
    return startDistance <= endDistance ? 0 : max
  }

  if (withinStartTolerance) {
    return 0
  }

  if (withinEndTolerance) {
    return max
  }

  return clamped
}
