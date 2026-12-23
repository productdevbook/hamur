/**
 * The maths of an image fitted inside a box and zoomed about a point, shared by ImageCropper,
 * Lightbox and ZoomableView: the fitted size (`contain`), the pan clamp, the pan after a zoom about
 * a point, the zoom's limits and what the keys do. A zoom of 1 is the fitted size; the pan is the
 * offset of the image's centre from where it is at zoom 1.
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

/** What a box shows of an element it clips, at zoom 1 and pan 0. */
export interface PanZoomFrame {
  /** The clipping box's size. */
  viewport: PanZoomSize
  /** The size of what is drawn: an image without the empty bands of its element. */
  content: PanZoomSize
  /** The drawn content's centre, from the clipping box's top left corner. */
  center: PanZoomPoint
}

export type PanZoomDirection = 'up' | 'down' | 'left' | 'right'

export const PAN_ZOOM_DIRECTIONS = ['up', 'down', 'left', 'right'] as const

function getAxisRange(viewport: number, content: number, center: number, zoom: number) {
  if (zoom <= 1) {
    return [0, 0]
  }
  const half = (content * zoom) / 2
  const start = half - center
  const end = viewport - half - center
  if (half * 2 > viewport) {
    return [end, start]
  }
  const rest = Math.min(Math.max(0, start), end)
  return [rest, rest]
}

/**
 * How far a zoomed content pans: no empty space beside it on an axis it is larger on than the box,
 * and inside the box without panning on the other.
 */
export function getFramePanRange(frame: PanZoomFrame, zoom: number) {
  const { viewport, content, center } = frame
  const [minX, maxX] = getAxisRange(viewport.width, content.width, center.x, zoom)
  const [minY, maxY] = getAxisRange(viewport.height, content.height, center.y, zoom)
  return { minX, maxX, minY, maxY }
}

export function clampFramePan(pan: PanZoomPoint, frame: PanZoomFrame, zoom: number): PanZoomPoint {
  const { minX, maxX, minY, maxY } = getFramePanRange(frame, zoom)
  return {
    x: Math.min(maxX, Math.max(minX, pan.x)),
    y: Math.min(maxY, Math.max(minY, pan.y)),
  }
}

export interface ZoomFrameOptions {
  frame: PanZoomFrame
  pan: PanZoomPoint
  zoom: number
  nextZoom: number
  /** The point of the clipping box that stays over the same point of the content. */
  point: PanZoomPoint
  /** Where that point is after the change (a pinch's moving midpoint); `point` when omitted. */
  target?: PanZoomPoint | undefined
}

/** The pan after a zoom about a point of the clipping box, clamped. */
export function getZoomedFramePan(options: ZoomFrameOptions): PanZoomPoint {
  const { frame, pan, zoom, nextZoom, point } = options
  const target = options.target ?? point
  const ratio = nextZoom / zoom
  const { x, y } = frame.center
  return clampFramePan(
    {
      x: target.x - x - (point.x - x - pan.x) * ratio,
      y: target.y - y - (point.y - y - pan.y) * ratio,
    },
    frame,
    nextZoom,
  )
}

/** The part of a px an edge may be off by: a fractional layout does not leave a last step. */
const EDGE_TOLERANCE = 0.5

/** The directions the view can still move in, in the order of `PAN_ZOOM_DIRECTIONS`. */
export function getFramePanDirections(
  pan: PanZoomPoint,
  frame: PanZoomFrame,
  zoom: number,
): PanZoomDirection[] {
  const { minX, maxX, minY, maxY } = getFramePanRange(frame, zoom)
  const open = {
    up: maxY - pan.y,
    down: pan.y - minY,
    left: maxX - pan.x,
    right: pan.x - minX,
  }
  return PAN_ZOOM_DIRECTIONS.filter((direction) => open[direction] > EDGE_TOLERANCE)
}

/** The zoom inside its limits; a `maxZoom` below `minZoom` is `minZoom`. */
export function clampPanZoom(zoom: number, minZoom: number, maxZoom: number) {
  const min = Math.max(Number.MIN_VALUE, Number.isFinite(minZoom) ? minZoom : 1)
  const max = Math.max(min, Number.isFinite(maxZoom) ? maxZoom : min)
  if (!Number.isFinite(zoom)) {
    return min
  }
  return Math.min(max, Math.max(min, zoom))
}

/** The zoom a double tap or double click goes to: the image's own pixels when larger, at least 2. */
export function getPanZoomDoubleTapZoom(
  naturalWidth: number,
  fittedWidth: number,
  maxZoom: number,
) {
  const own = fittedWidth > 0 && naturalWidth > 0 ? naturalWidth / fittedWidth : 0
  return Math.min(maxZoom, Math.max(2, own))
}

export interface PanZoomWheelInput {
  deltaY: number
  /** `WheelEvent.deltaMode`: px, lines or pages. */
  deltaMode: number
}

/** A line's height in px, for a wheel that reports lines. */
const WHEEL_LINE = 16

/** A wheel's distance in px. */
export function getPanZoomWheelDistance(delta: number, deltaMode: number, page: number) {
  if (deltaMode === 1) {
    return delta * WHEEL_LINE
  }
  return deltaMode === 2 ? delta * page : delta
}

/** The zoom after a wheel event: a notch of 100px multiplies it by `1 + zoomStep`. */
export function getPanZoomWheelZoom(
  zoom: number,
  wheel: PanZoomWheelInput,
  zoomStep: number,
  page: number,
) {
  return (
    zoom * (1 + zoomStep) ** (-getPanZoomWheelDistance(wheel.deltaY, wheel.deltaMode, page) / 100)
  )
}

/**
 * The `sizes` of an image: its fitted width times the zoom, in px, never below the largest written
 * for it, so a larger candidate loads on zoom and none is dropped. Without the image's width and
 * height, its own `sizes` (or none).
 */
export function getPanZoomSizes(
  item: { width?: number | undefined; height?: number | undefined; sizes?: string | undefined },
  viewport: PanZoomSize,
  zoom: number,
  largest = 0,
) {
  const { width, height } = item
  if (!(width! > 0) || !(height! > 0) || !(viewport.width > 0) || !(viewport.height > 0)) {
    return { width: largest, sizes: largest > 0 ? `${largest}px` : item.sizes }
  }
  const fitted = Math.min(viewport.width, (viewport.height * width!) / height!)
  const next = Math.max(largest, Math.ceil(fitted * Math.max(1, zoom)))
  return { width: next, sizes: `${next}px` }
}

export type PanZoomKeyAction =
  | { type: 'pan'; x: number; y: number }
  | { type: 'pan-edge'; edge: 'left' | 'right' }
  | { type: 'zoom'; to: 'in' | 'out' | 'fit' }

export interface PanZoomKeyInput {
  key: string
  altKey?: boolean | undefined
  ctrlKey?: boolean | undefined
  metaKey?: boolean | undefined
  zoomed: boolean
}

/** A pan step by a key, as a fraction of the clipping box. */
export const PAN_ZOOM_KEY_STEP = 0.1

/**
 * What a key does to a zoomable content, `null` for a key it leaves alone: `+ =` zoom in, `- _`
 * zoom out and `0` fits; zoomed, the arrows pan and Home and End pan to an edge. A modifier other
 * than Shift leaves the key to the browser.
 */
export function getPanZoomKeyAction(input: PanZoomKeyInput): PanZoomKeyAction | null {
  if (input.altKey || input.ctrlKey || input.metaKey) {
    return null
  }
  switch (input.key) {
    case '+':
    case '=':
      return { type: 'zoom', to: 'in' }
    case '-':
    case '_':
      return { type: 'zoom', to: 'out' }
    case '0':
      return { type: 'zoom', to: 'fit' }
    default:
      break
  }
  if (!input.zoomed) {
    return null
  }
  switch (input.key) {
    case 'ArrowLeft':
      return { type: 'pan', x: PAN_ZOOM_KEY_STEP, y: 0 }
    case 'ArrowRight':
      return { type: 'pan', x: -PAN_ZOOM_KEY_STEP, y: 0 }
    case 'ArrowUp':
      return { type: 'pan', x: 0, y: PAN_ZOOM_KEY_STEP }
    case 'ArrowDown':
      return { type: 'pan', x: 0, y: -PAN_ZOOM_KEY_STEP }
    case 'Home':
      return { type: 'pan-edge', edge: 'left' }
    case 'End':
      return { type: 'pan-edge', edge: 'right' }
    default:
      return null
  }
}
