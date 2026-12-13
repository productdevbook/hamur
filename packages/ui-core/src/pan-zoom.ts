/**
 * The maths of an image fitted inside a box and zoomed about a point, shared by ImageCropper and
 * Lightbox: the fitted size (`contain`), the pan clamp and the pan after a zoom about a point. A
 * zoom of 1 is the fitted size; the pan is the offset of the image's centre from the box's.
 */

export interface PanZoomPoint {
  x: number
  y: number
}

export interface PanZoomSize {
  width: number
  height: number
}

/** The box the image is fitted in: its size and its offset (a padding) in the coordinates used. */
export interface PanZoomBox {
  width: number
  height: number
  left: number
  top: number
}

/** The box's px per image px at zoom 1: the image fitted inside the box; 0 without a size. */
export function getFittedScale(box: PanZoomSize, size: PanZoomSize) {
  if (!(size.width > 0) || !(size.height > 0)) {
    return 0
  }
  return Math.min(box.width / size.width, box.height / size.height)
}

/** The fitted image's box, centred in `box`, at zoom 1. */
export function getFittedBox(box: PanZoomBox, size: PanZoomSize) {
  const scale = getFittedScale(box, size)
  const width = size.width * scale
  const height = size.height * scale
  return {
    x: box.left + (box.width - width) / 2,
    y: box.top + (box.height - height) / 2,
    width,
    height,
    scale,
  }
}

function clampAxis(pan: number, boxSize: number, fitted: number, zoom: number, cover: boolean) {
  if (zoom <= 1) {
    return 0
  }
  const extent = fitted * zoom
  if (cover) {
    const half = Math.max(0, (extent - boxSize) / 2)
    return Math.min(half, Math.max(-half, pan))
  }
  const required = Math.min(extent, fitted)
  const centred = (boxSize - extent) / 2
  const low = required - extent - centred
  const high = boxSize - required - centred
  return Math.min(Math.max(pan, Math.min(low, high)), Math.max(low, high))
}

/**
 * The pan kept so a zoomed image never shows more empty box on an axis than at zoom 1; centred at
 * zoom 1 and below. With `cover`, a zoomed image fills the box on an axis it is larger on and is
 * centred on the other.
 */
export function clampPan(
  pan: PanZoomPoint,
  box: PanZoomSize,
  size: PanZoomSize,
  zoom: number,
  cover = false,
): PanZoomPoint {
  const scale = getFittedScale(box, size)
  return {
    x: clampAxis(pan.x, box.width, size.width * scale, zoom, cover),
    y: clampAxis(pan.y, box.height, size.height * scale, zoom, cover),
  }
}

export interface ZoomAboutOptions {
  box: PanZoomBox
  size: PanZoomSize
  /** Where the image's origin (its top left corner) is now, in the box's coordinates. */
  origin: PanZoomPoint
  /** The box's px per image px now. */
  scale: number
  nextZoom: number
  /** The point that stays over the same image point. */
  point: PanZoomPoint
  /** Where that point is after the change (a pinch's moving midpoint); `point` when omitted. */
  target?: PanZoomPoint | undefined
  /** `clampPan`'s `cover`. */
  cover?: boolean | undefined
}

/** The pan after a zoom about a point, clamped. */
export function getZoomedPan(options: ZoomAboutOptions): PanZoomPoint {
  const { box, size, origin, scale, nextZoom, point } = options
  const target = options.target ?? point
  const imagePoint =
    scale > 0
      ? { x: (point.x - origin.x) / scale, y: (point.y - origin.y) / scale }
      : { x: 0, y: 0 }
  const nextScale = getFittedScale(box, size) * nextZoom
  const centred = {
    x: box.left + (box.width - size.width * nextScale) / 2,
    y: box.top + (box.height - size.height * nextScale) / 2,
  }
  return clampPan(
    {
      x: target.x - imagePoint.x * nextScale - centred.x,
      y: target.y - imagePoint.y * nextScale - centred.y,
    },
    box,
    size,
    nextZoom,
    options.cover,
  )
}
