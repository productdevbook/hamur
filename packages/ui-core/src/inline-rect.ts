// The pure geometry behind Preview Card's inline anchoring: floating UI ships an `inline()`
// middleware; this mirrors its line-rect selection while adding delayed-open hit-line reuse and
// improved left/right edge grouping for the card's reusable trigger model.

/** The position, in viewport coordinates, where a trigger was hovered. */
export interface InlineRectPoint {
  /** The x position in viewport coordinates. */
  x: number
  /** The y position in viewport coordinates. */
  y: number
  /** The line index under the pointer when coordinates were captured. */
  lineIndex?: number | undefined
}

export interface RectLike {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

export interface ClientRectLike extends RectLike {
  x: number
  y: number
}

export interface ClientRectsReference {
  getClientRects(): ArrayLike<RectLike>
}

export function createRect(
  left: number,
  top: number,
  right: number,
  bottom: number,
): ClientRectLike {
  return {
    left,
    top,
    right,
    bottom,
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  }
}

function copyRect(rect: RectLike): RectLike {
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
  }
}

export function getLineRects(rects: ArrayLike<RectLike>) {
  const lines: RectLike[] = []
  let previousRect: RectLike | undefined
  let left = Number.POSITIVE_INFINITY
  let top = Number.POSITIVE_INFINITY
  let right = Number.NEGATIVE_INFINITY
  let bottom = Number.NEGATIVE_INFINITY

  for (const rect of Array.from(rects).sort((a, b) => a.top - b.top)) {
    left = Math.min(left, rect.left)
    top = Math.min(top, rect.top)
    right = Math.max(right, rect.right)
    bottom = Math.max(bottom, rect.bottom)

    if (!previousRect || rect.top - previousRect.top > previousRect.height / 2) {
      lines.push(copyRect(rect))
    } else {
      const line = lines[lines.length - 1]
      line.left = Math.min(line.left, rect.left)
      line.right = Math.max(line.right, rect.right)
      line.bottom = Math.max(line.bottom, rect.bottom)
      line.width = line.right - line.left
      line.height = line.bottom - line.top
    }

    previousRect = rect
  }

  return {
    lines,
    fallback: createRect(left, top, right, bottom),
  }
}

export function findLineIndex(lines: RectLike[], x: number, y: number) {
  return lines.findIndex(
    (lineRect) =>
      x > lineRect.left - 2 &&
      x < lineRect.right + 2 &&
      y > lineRect.top - 2 &&
      y < lineRect.bottom + 2,
  )
}

export function createClientRect(rect: RectLike) {
  return createRect(rect.left, rect.top, rect.right, rect.bottom)
}

export function getInlineReferenceRect(
  reference: ClientRectsReference,
  placement: string,
  coords: InlineRectPoint | undefined,
): ClientRectLike | null {
  const { lines, fallback } = getLineRects(reference.getClientRects())

  if (lines.length < 2) {
    return null
  }

  const x = coords?.x
  const y = coords?.y
  const side = placement[0]

  if (coords?.lineIndex != null && lines[coords.lineIndex]) {
    return createClientRect(lines[coords.lineIndex])
  }

  if (x != null && y != null) {
    const lineIndex = findLineIndex(lines, x, y)

    if (lineIndex !== -1) {
      return createClientRect(lines[lineIndex])
    }
  }

  if (lines.length === 2 && lines[0].left > lines[1].right && x != null && y != null) {
    return fallback
  }

  if (side === 't' || side === 'b') {
    const firstRect = lines[0]
    const lastRect = lines[lines.length - 1]
    const targetRect = side === 't' ? firstRect : lastRect

    return createRect(targetRect.left, firstRect.top, targetRect.right, lastRect.bottom)
  }

  const isLeft = side === 'l'
  let left = lines[0].left
  let right = lines[0].right
  let edge = isLeft ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY
  let targetFirstRect = lines[0]
  let targetLastRect = lines[0]

  for (const rect of lines) {
    left = Math.min(left, rect.left)
    right = Math.max(right, rect.right)

    const nextEdge = isLeft ? rect.left : rect.right

    if ((isLeft && nextEdge < edge) || (!isLeft && nextEdge > edge)) {
      edge = nextEdge
      targetFirstRect = rect
      targetLastRect = rect
    } else if (nextEdge === edge) {
      targetLastRect = rect
    }
  }

  return createRect(left, targetFirstRect.top, right, targetLastRect.bottom)
}
