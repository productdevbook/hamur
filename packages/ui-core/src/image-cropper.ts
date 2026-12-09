import type { ImageLoadingStatus } from './avatar'
import { visuallyHiddenInput } from './checked-control'
import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { formatPaginationLabel } from './pagination'
import type { Props, StateAttributesMapping } from './props'
import { formatNumber } from './range'

/**
 * The pure decisions of Image Cropper, a component upstream does not have
 * (`docs/design/log/image-cropper.md`): the transform chain (orient, flip, rotate, crop) and the
 * source map every consumer shares, the fit and the view, the constraint solver, the initial crop,
 * the rounding, the keys, the texts and the props of each part. The listeners, the measuring, the
 * gestures, the timers and the draw are dom's `ImageCropperController` and `cropImage`.
 */

export interface ImageCropperCrop {
  x: number
  y: number
  width: number
  height: number
}

export interface ImageCropperSize {
  width: number
  height: number
}

export interface ImageCropperPoint {
  x: number
  y: number
}

export type ImageCropperFlip = 'none' | 'horizontal' | 'vertical' | 'both'
export type ImageCropperShape = 'rectangle' | 'circle'
export type ImageCropperAspectRatio =
  | number
  | { min?: number | undefined; max?: number | undefined }
export type ImageCropperWheelZoom = 'ctrl' | 'always' | 'never'

export interface ImageCropperTransform {
  /** Degrees, clockwise, any value. */
  rotation: number
  flip: ImageCropperFlip
}

export type ImageCropperHandlePosition =
  | 'top'
  | 'right'
  | 'bottom'
  | 'left'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'

export type ImageCropperEdgePosition = 'top' | 'right' | 'bottom' | 'left'

export const IMAGE_CROPPER_HANDLE_POSITIONS: readonly ImageCropperHandlePosition[] = [
  'top',
  'right',
  'bottom',
  'left',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
]

export function isImageCropperEdge(
  position: ImageCropperHandlePosition,
): position is ImageCropperEdgePosition {
  return !position.includes('-')
}

// ---------------------------------------------------------------------------------------------
// Reasons and details
// ---------------------------------------------------------------------------------------------

export type ImageCropperChangeReason =
  | typeof REASONS.none
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.trackPress
  | typeof REASONS.wheel
  | typeof REASONS.pinch
  | typeof REASONS.escapeKey
  | typeof REASONS.initial
  | typeof REASONS.imageChange
  | typeof REASONS.transformChange
  | typeof REASONS.containerResize
  | typeof REASONS.imperativeAction
  | typeof REASONS.formReset

export interface ImageCropperDetails {
  /** The crop before rounding. */
  crop: ImageCropperCrop
  /** The crop in percent (0 to 100) of the transformed image. */
  percent: ImageCropperCrop
  /** The oriented natural size of the source. */
  imageSize: ImageCropperSize
  /** The size of the transformed image, the space of the value. */
  outputSize: ImageCropperSize
  zoom: number
  /** Normalised to (-180, 180]. */
  rotation: number
  flip: ImageCropperFlip
  /** Whether the component changed what the application asked for. */
  corrected: boolean
}

export type ImageCropperChangeEventDetails = ChangeEventDetails<ImageCropperChangeReason> &
  ImageCropperDetails

export function createImageCropperChangeDetails(
  reason: ImageCropperChangeReason,
  details: ImageCropperDetails,
  event?: Event | undefined,
  trigger?: Element | undefined,
): ImageCropperChangeEventDetails {
  return createChangeEventDetails(reason, event, trigger, details) as ImageCropperChangeEventDetails
}

// ---------------------------------------------------------------------------------------------
// The transform chain
// ---------------------------------------------------------------------------------------------

/** The rotation in (-180, 180]. */
export function normalizeImageCropperRotation(rotation: number) {
  if (!Number.isFinite(rotation)) {
    return 0
  }
  let result = rotation % 360
  if (result > 180) {
    result -= 360
  } else if (result <= -180) {
    result += 360
  }
  return result === 0 ? 0 : result
}

/** Cosine and sine of the rotation, exact at the right angles. */
export function getImageCropperRotationTrig(rotation: number) {
  const turn = (((rotation % 360) + 360) % 360) as number
  if (turn === 0) {
    return { cos: 1, sin: 0 }
  }
  if (turn === 90) {
    return { cos: 0, sin: 1 }
  }
  if (turn === 180) {
    return { cos: -1, sin: 0 }
  }
  if (turn === 270) {
    return { cos: 0, sin: -1 }
  }
  const radians = (turn * Math.PI) / 180
  return { cos: Math.cos(radians), sin: Math.sin(radians) }
}

export function getImageCropperFlipScale(flip: ImageCropperFlip) {
  return {
    x: flip === 'horizontal' || flip === 'both' ? -1 : 1,
    y: flip === 'vertical' || flip === 'both' ? -1 : 1,
  }
}

function getFlip(horizontal: boolean, vertical: boolean): ImageCropperFlip {
  if (horizontal && vertical) {
    return 'both'
  }
  if (horizontal) {
    return 'horizontal'
  }
  return vertical ? 'vertical' : 'none'
}

/**
 * The transform that flips the image along the screen's axis: under the fixed order (flip, then
 * rotate) a flip after a rotation is the toggled flip with the rotation negated.
 */
export function getImageCropperScreenFlip(
  transform: ImageCropperTransform,
  axis: 'horizontal' | 'vertical',
): ImageCropperTransform {
  const scale = getImageCropperFlipScale(transform.flip)
  const horizontal = axis === 'horizontal' ? scale.x === 1 : scale.x === -1
  const vertical = axis === 'vertical' ? scale.y === 1 : scale.y === -1
  return {
    rotation: normalizeImageCropperRotation(-transform.rotation),
    flip: getFlip(horizontal, vertical),
  }
}

/** The axis-aligned bounding box of the flipped, rotated image. */
export function getImageCropperOutputSize(
  imageSize: ImageCropperSize,
  rotation: number,
): ImageCropperSize {
  const { cos, sin } = getImageCropperRotationTrig(rotation)
  const c = Math.abs(cos)
  const s = Math.abs(sin)
  return {
    width: imageSize.width * c + imageSize.height * s,
    height: imageSize.width * s + imageSize.height * c,
  }
}

/** `[a, b, c, d, e, f]` as canvas and CSS write it: `x' = a x + c y + e`, `y' = b x + d y + f`. */
export type ImageCropperMatrix = [number, number, number, number, number, number]

function getLinear(transform: ImageCropperTransform) {
  const { cos, sin } = getImageCropperRotationTrig(transform.rotation)
  const scale = getImageCropperFlipScale(transform.flip)
  return { a: cos * scale.x, b: sin * scale.x, c: -sin * scale.y, d: cos * scale.y }
}

/** The matrix from the oriented source's pixels to the transformed image's pixels. */
export function getImageCropperMatrix(
  imageSize: ImageCropperSize,
  transform: ImageCropperTransform,
): ImageCropperMatrix {
  const { a, b, c, d } = getLinear(transform)
  const output = getImageCropperOutputSize(imageSize, transform.rotation)
  const cx = imageSize.width / 2
  const cy = imageSize.height / 2
  return [a, b, c, d, output.width / 2 - (a * cx + c * cy), output.height / 2 - (b * cx + d * cy)]
}

function apply(matrix: ImageCropperMatrix, point: ImageCropperPoint): ImageCropperPoint {
  const [a, b, c, d, e, f] = matrix
  return { x: a * point.x + c * point.y + e, y: b * point.x + d * point.y + f }
}

function applyInverse(matrix: ImageCropperMatrix, point: ImageCropperPoint): ImageCropperPoint {
  // The linear part is a rotation times a flip: its inverse is its transpose.
  const [a, b, c, d, e, f] = matrix
  const x = point.x - e
  const y = point.y - f
  return { x: a * x + b * y, y: c * x + d * y }
}

export interface ImageCropperSourceMap {
  /** From the source's pixels to the transformed image's pixels. */
  matrix: ImageCropperMatrix
  outputSize: ImageCropperSize
  /** The part of the source the crop covers (its bounding box, inside the source). */
  source: ImageCropperCrop
  crop: ImageCropperCrop
}

/**
 * The one mapping between a value and the source: orient (the size given is already oriented),
 * flip, rotate clockwise about the centre, crop. The value, the draw and the preview all use it.
 */
export function getImageCropperSourceMap(
  imageSize: ImageCropperSize,
  transform: ImageCropperTransform,
  crop: ImageCropperCrop,
): ImageCropperSourceMap {
  const matrix = getImageCropperMatrix(imageSize, transform)
  const corners = [
    { x: crop.x, y: crop.y },
    { x: crop.x + crop.width, y: crop.y },
    { x: crop.x, y: crop.y + crop.height },
    { x: crop.x + crop.width, y: crop.y + crop.height },
  ].map((point) => applyInverse(matrix, point))
  const left = Math.max(0, Math.min(...corners.map((p) => p.x)))
  const top = Math.max(0, Math.min(...corners.map((p) => p.y)))
  const right = Math.min(imageSize.width, Math.max(...corners.map((p) => p.x)))
  const bottom = Math.min(imageSize.height, Math.max(...corners.map((p) => p.y)))
  return {
    matrix,
    outputSize: getImageCropperOutputSize(imageSize, transform.rotation),
    source: {
      x: left,
      y: top,
      width: Math.max(0, right - left),
      height: Math.max(0, bottom - top),
    },
    crop,
  }
}

/**
 * The crop re-expressed across a change of the transform: its centre follows the image point
 * under it, its size is kept. The caller clamps it.
 */
export function transformImageCropperCrop(
  crop: ImageCropperCrop,
  imageSize: ImageCropperSize,
  from: ImageCropperTransform,
  to: ImageCropperTransform,
): ImageCropperCrop {
  const source = applyInverse(getImageCropperMatrix(imageSize, from), {
    x: crop.x + crop.width / 2,
    y: crop.y + crop.height / 2,
  })
  const centre = apply(getImageCropperMatrix(imageSize, to), source)
  return {
    x: centre.x - crop.width / 2,
    y: centre.y - crop.height / 2,
    width: crop.width,
    height: crop.height,
  }
}

// ---------------------------------------------------------------------------------------------
// Constraints and the solver
// ---------------------------------------------------------------------------------------------

/** The screen floor of decision 32: no crop smaller than a 24 CSS px target. */
export const IMAGE_CROPPER_MIN_TARGET_SIZE = 24

export interface ImageCropperBounds {
  /** `corners`: the four corners stay inside; `centre`: only the centre. */
  points: 'corners' | 'centre'
  /** Two orthonormal axes. */
  axes: [ImageCropperPoint, ImageCropperPoint]
  /** The range of the constrained points along each axis. */
  ranges: [[number, number], [number, number]]
}

export interface ImageCropperRatio {
  lock: number | undefined
  min: number
  max: number
}

export interface ImageCropperConstraints {
  outputSize: ImageCropperSize
  minWidth: number
  minHeight: number
  maxWidth: number
  maxHeight: number
  ratio: ImageCropperRatio
  bounds: ImageCropperBounds
}

export interface ImageCropperConstraintsOptions {
  imageSize: ImageCropperSize
  rotation: number
  aspectRatio?: ImageCropperAspectRatio | undefined
  shape?: ImageCropperShape | undefined
  minWidth?: number | undefined
  minHeight?: number | undefined
  maxWidth?: number | undefined
  maxHeight?: number | undefined
  restrictToImage?: boolean | undefined
  /** CSS px per image px; given, the screen floor applies. */
  scale?: number | undefined
}

function positive(value: number | undefined) {
  return value !== undefined && Number.isFinite(value) && value > 0 ? value : undefined
}

export function getImageCropperRatio(
  aspectRatio: ImageCropperAspectRatio | undefined,
  shape: ImageCropperShape | undefined,
): ImageCropperRatio {
  if (shape === 'circle') {
    return { lock: 1, min: 0, max: Infinity }
  }
  if (typeof aspectRatio === 'number') {
    const lock = positive(aspectRatio)
    return { lock, min: 0, max: Infinity }
  }
  const min = positive(aspectRatio?.min) ?? 0
  const max = positive(aspectRatio?.max) ?? Infinity
  return { lock: undefined, min, max: Math.max(min, max) }
}

export function getImageCropperBounds(
  imageSize: ImageCropperSize,
  rotation: number,
  restrictToImage: boolean,
): ImageCropperBounds {
  const output = getImageCropperOutputSize(imageSize, rotation)
  if (!restrictToImage) {
    return {
      points: 'centre',
      axes: [
        { x: 1, y: 0 },
        { x: 0, y: 1 },
      ],
      ranges: [
        [0, output.width],
        [0, output.height],
      ],
    }
  }
  const { cos, sin } = getImageCropperRotationTrig(rotation)
  const u = { x: cos, y: sin }
  const v = { x: -sin, y: cos }
  const cu = (output.width / 2) * u.x + (output.height / 2) * u.y
  const cv = (output.width / 2) * v.x + (output.height / 2) * v.y
  return {
    points: 'corners',
    axes: [u, v],
    ranges: [
      [cu - imageSize.width / 2, cu + imageSize.width / 2],
      [cv - imageSize.height / 2, cv + imageSize.height / 2],
    ],
  }
}

function span(range: [number, number]) {
  return range[1] - range[0]
}

/** The factor that makes a size fit inside the bounds wherever it sits (1 when it fits). */
function getFitFactor(width: number, height: number, bounds: ImageCropperBounds) {
  if (bounds.points === 'centre') {
    return 1
  }
  let factor = 1
  bounds.axes.forEach((axis, index) => {
    const extent = width * Math.abs(axis.x) + height * Math.abs(axis.y)
    if (extent > 0) {
      factor = Math.min(factor, span(bounds.ranges[index]) / extent)
    }
  })
  return factor
}

export function getImageCropperConstraints(
  options: ImageCropperConstraintsOptions,
): ImageCropperConstraints {
  const outputSize = getImageCropperOutputSize(options.imageSize, options.rotation)
  const bounds = getImageCropperBounds(
    options.imageSize,
    options.rotation,
    options.restrictToImage ?? true,
  )
  const appMinWidth = Math.max(0, options.minWidth ?? 1)
  const appMinHeight = Math.max(0, options.minHeight ?? 1)
  const maxWidth = Math.max(appMinWidth, options.maxWidth ?? Infinity)
  const maxHeight = Math.max(appMinHeight, options.maxHeight ?? Infinity)
  const floor =
    options.scale !== undefined && options.scale > 0
      ? IMAGE_CROPPER_MIN_TARGET_SIZE / options.scale
      : 0
  let minWidth = Math.min(Math.max(appMinWidth, floor), maxWidth)
  let minHeight = Math.min(Math.max(appMinHeight, floor), maxHeight)
  const factor = getFitFactor(minWidth, minHeight, bounds)
  minWidth *= factor
  minHeight *= factor
  return {
    outputSize,
    minWidth,
    minHeight,
    maxWidth,
    maxHeight,
    ratio: getImageCropperRatio(options.aspectRatio, options.shape),
    bounds,
  }
}

interface HalfPlane {
  a: number
  b: number
  c: number
  min?: boolean
}

interface SizePoint {
  w: number
  h: number
}

const EPSILON = 1e-7

function satisfies(point: SizePoint, planes: HalfPlane[]) {
  return planes.every(
    (plane) => plane.a * point.w + plane.b * point.h <= plane.c + EPSILON * (1 + Math.abs(plane.c)),
  )
}

/** The nearest point of the convex polygon the half-planes bound, or `null` when it is empty. */
function projectOnPolygon(point: SizePoint, planes: HalfPlane[]): SizePoint | null {
  if (satisfies(point, planes)) {
    return point
  }
  let best: SizePoint | null = null
  let bestDistance = Infinity
  const consider = (candidate: SizePoint) => {
    if (!Number.isFinite(candidate.w) || !Number.isFinite(candidate.h)) {
      return
    }
    if (!satisfies(candidate, planes)) {
      return
    }
    const distance = (candidate.w - point.w) ** 2 + (candidate.h - point.h) ** 2
    if (distance < bestDistance) {
      bestDistance = distance
      best = candidate
    }
  }
  planes.forEach((plane) => {
    const norm = plane.a * plane.a + plane.b * plane.b
    if (norm === 0) {
      return
    }
    const t = (plane.a * point.w + plane.b * point.h - plane.c) / norm
    consider({ w: point.w - t * plane.a, h: point.h - t * plane.b })
  })
  for (let i = 0; i < planes.length; i += 1) {
    for (let j = i + 1; j < planes.length; j += 1) {
      const p = planes[i]
      const q = planes[j]
      const det = p.a * q.b - q.a * p.b
      if (Math.abs(det) < 1e-12) {
        continue
      }
      consider({ w: (p.c * q.b - q.c * p.b) / det, h: (p.a * q.c - q.a * p.c) / det })
    }
  }
  return best
}

/** The range of `t` for which `origin + t * direction` lies in every half-plane. */
function rangeOnPath(
  origin: SizePoint,
  direction: SizePoint,
  planes: HalfPlane[],
): [number, number] | null {
  let low = -Infinity
  let high = Infinity
  for (const plane of planes) {
    const k = plane.a * direction.w + plane.b * direction.h
    const rest = plane.c - (plane.a * origin.w + plane.b * origin.h)
    if (Math.abs(k) < 1e-12) {
      if (rest < -EPSILON * (1 + Math.abs(plane.c))) {
        return null
      }
      continue
    }
    if (k > 0) {
      high = Math.min(high, rest / k)
    } else {
      low = Math.max(low, rest / k)
    }
  }
  return low <= high + EPSILON ? [low, Math.max(low, high)] : null
}

function getSizePlanes(constraints: ImageCropperConstraints): HalfPlane[] {
  const { minWidth, minHeight, maxWidth, maxHeight, ratio } = constraints
  const planes: HalfPlane[] = [
    { a: -1, b: 0, c: 0 },
    { a: 0, b: -1, c: 0 },
    { a: -1, b: 0, c: -minWidth, min: true },
    { a: 0, b: -1, c: -minHeight, min: true },
  ]
  if (Number.isFinite(maxWidth)) {
    planes.push({ a: 1, b: 0, c: maxWidth })
  }
  if (Number.isFinite(maxHeight)) {
    planes.push({ a: 0, b: 1, c: maxHeight })
  }
  if (ratio.lock === undefined) {
    if (Number.isFinite(ratio.max)) {
      planes.push({ a: 1, b: -ratio.max, c: 0 })
    }
    if (ratio.min > 0) {
      planes.push({ a: -1, b: ratio.min, c: 0 })
    }
  }
  return planes
}

function getFitPlanes(bounds: ImageCropperBounds): HalfPlane[] {
  if (bounds.points === 'centre') {
    return []
  }
  return bounds.axes.map((axis, index) => ({
    a: Math.abs(axis.x),
    b: Math.abs(axis.y),
    c: span(bounds.ranges[index]),
  }))
}

interface Placement {
  /** `x = ax + bx * width`. */
  ax: number
  bx: number
  ay: number
  by: number
}

function getPositionPlanes(bounds: ImageCropperBounds, placement: Placement): HalfPlane[] {
  const planes: HalfPlane[] = []
  const offsets: [number, number][] =
    bounds.points === 'centre'
      ? [[0.5, 0.5]]
      : [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]
  bounds.axes.forEach((axis, index) => {
    const [low, high] = bounds.ranges[index]
    const base = placement.ax * axis.x + placement.ay * axis.y
    offsets.forEach(([i, j]) => {
      const kw = (placement.bx + i) * axis.x
      const kh = (placement.by + j) * axis.y
      planes.push({ a: kw, b: kh, c: high - base })
      planes.push({ a: -kw, b: -kh, c: base - low })
    })
  })
  return planes
}

function withoutMinimums(planes: HalfPlane[]) {
  return planes.filter((plane) => !plane.min)
}

/** The position of a crop of the given size moved to the nearest place inside the bounds. */
function clampPosition(crop: ImageCropperCrop, bounds: ImageCropperBounds): ImageCropperCrop {
  const { width, height } = crop
  const coordinates = bounds.axes.map((axis, index) => {
    const offsets =
      bounds.points === 'centre'
        ? [(width * axis.x + height * axis.y) / 2]
        : [0, width * axis.x, height * axis.y, width * axis.x + height * axis.y]
    const [low, high] = bounds.ranges[index]
    const lower = low - Math.min(...offsets)
    const upper = high - Math.max(...offsets)
    const current = crop.x * axis.x + crop.y * axis.y
    if (lower > upper) {
      return (lower + upper) / 2
    }
    return Math.min(upper, Math.max(lower, current))
  })
  const [u, v] = bounds.axes
  return {
    x: coordinates[0] * u.x + coordinates[1] * v.x,
    y: coordinates[0] * u.y + coordinates[1] * v.y,
    width,
    height,
  }
}

/**
 * The crop inside every constraint: the ratio (keeping the width), the min and max sizes, the
 * size that fits the bounds, then the position nearest to its centre.
 */
export function clampImageCropperCrop(
  crop: ImageCropperCrop,
  constraints: ImageCropperConstraints,
): ImageCropperCrop {
  const planes = [...getSizePlanes(constraints), ...getFitPlanes(constraints.bounds)]
  const { lock } = constraints.ratio
  const solve = (set: HalfPlane[]): SizePoint | null => {
    if (lock !== undefined) {
      const range = rangeOnPath({ w: 0, h: 0 }, { w: 1, h: 1 / lock }, set)
      if (!range) {
        return null
      }
      const w = Math.min(range[1], Math.max(range[0], Math.max(crop.width, 0)))
      return { w, h: w / lock }
    }
    return projectOnPolygon({ w: crop.width, h: crop.height }, set)
  }
  const size = solve(planes) ??
    solve(withoutMinimums(planes)) ?? {
      w: crop.width,
      h: crop.height,
    }
  const cx = crop.x + crop.width / 2
  const cy = crop.y + crop.height / 2
  return clampPosition(
    { x: cx - size.w / 2, y: cy - size.h / 2, width: size.w, height: size.h },
    constraints.bounds,
  )
}

/** The crop moved by `dx`, `dy`, sliding along a bound it meets. */
export function moveImageCropperCrop(
  crop: ImageCropperCrop,
  dx: number,
  dy: number,
  constraints: ImageCropperConstraints,
): ImageCropperCrop {
  return clampPosition(
    { x: crop.x + dx, y: crop.y + dy, width: crop.width, height: crop.height },
    constraints.bounds,
  )
}

/** The crop whose centre is at `point`, clamped. */
export function placeImageCropperCrop(
  crop: ImageCropperCrop,
  point: ImageCropperPoint,
  constraints: ImageCropperConstraints,
): ImageCropperCrop {
  return clampPosition(
    {
      x: point.x - crop.width / 2,
      y: point.y - crop.height / 2,
      width: crop.width,
      height: crop.height,
    },
    constraints.bounds,
  )
}

function side(position: ImageCropperHandlePosition, start: string, end: string) {
  if (position.includes(start)) {
    return -1
  }
  return position.includes(end) ? 1 : 0
}

export interface ImageCropperResizeOptions {
  /** A ratio to keep in place of the constraints' (Shift on a free crop). */
  ratio?: number | undefined
}

/**
 * The crop resized from a Handle moved by `dx`, `dy` (image px) from where `crop` is: the opposite
 * edge or corner is the anchor; an edge with a locked ratio changes the other side about the
 * centre line; the ratio, min and max and the bounds are solved together, sliding along a bound.
 */
export function resizeImageCropperCrop(
  crop: ImageCropperCrop,
  handle: ImageCropperHandlePosition,
  dx: number,
  dy: number,
  constraints: ImageCropperConstraints,
  options: ImageCropperResizeOptions = {},
): ImageCropperCrop {
  const lock = positive(options.ratio) ?? constraints.ratio.lock
  const hs = side(handle, 'left', 'right')
  const vs = side(handle, 'top', 'bottom')
  const placement: Placement = { ax: crop.x, bx: 0, ay: crop.y, by: 0 }
  if (hs === -1) {
    placement.ax = crop.x + crop.width
    placement.bx = -1
  } else if (hs === 0 && lock !== undefined) {
    placement.ax = crop.x + crop.width / 2
    placement.bx = -0.5
  }
  if (vs === -1) {
    placement.ay = crop.y + crop.height
    placement.by = -1
  } else if (vs === 0 && lock !== undefined) {
    placement.ay = crop.y + crop.height / 2
    placement.by = -0.5
  }
  const sizePlanes = getSizePlanes(
    lock === undefined ? constraints : { ...constraints, ratio: { lock, min: 0, max: Infinity } },
  )
  const planes = [...sizePlanes, ...getPositionPlanes(constraints.bounds, placement)]
  const desiredWidth = crop.width + hs * dx
  const desiredHeight = crop.height + vs * dy

  const solve = (set: HalfPlane[]): SizePoint | null => {
    let origin: SizePoint
    let direction: SizePoint
    let t: number
    if (hs !== 0 && vs !== 0) {
      if (lock === undefined) {
        return projectOnPolygon({ w: desiredWidth, h: desiredHeight }, set)
      }
      origin = { w: 0, h: 0 }
      direction = { w: 1, h: 1 / lock }
      t =
        (desiredWidth * direction.w + desiredHeight * direction.h) /
        (direction.w * direction.w + direction.h * direction.h)
    } else if (hs !== 0) {
      origin = lock === undefined ? { w: 0, h: crop.height } : { w: 0, h: 0 }
      direction = lock === undefined ? { w: 1, h: 0 } : { w: 1, h: 1 / lock }
      t = desiredWidth
    } else {
      origin = lock === undefined ? { w: crop.width, h: 0 } : { w: 0, h: 0 }
      direction = lock === undefined ? { w: 0, h: 1 } : { w: lock, h: 1 }
      t = desiredHeight
    }
    const range = rangeOnPath(origin, direction, set)
    if (!range) {
      return null
    }
    const clamped = Math.min(range[1], Math.max(range[0], t))
    return { w: origin.w + clamped * direction.w, h: origin.h + clamped * direction.h }
  }

  const size = solve(planes) ?? solve(withoutMinimums(planes))
  if (!size) {
    return crop
  }
  return {
    x: placement.ax + placement.bx * size.w,
    y: placement.ay + placement.by * size.h,
    width: size.w,
    height: size.h,
  }
}

/** The largest axis-aligned rectangle centred inside a `width` by `height` image rotated. */
function getLargestInscribed(width: number, height: number, cos: number, sin: number) {
  const c = Math.abs(cos)
  const s = Math.abs(sin)
  if (s < 1e-12 || c < 1e-12) {
    return s < 1e-12 ? { width, height } : { width: height, height: width }
  }
  const widthIsLonger = width >= height
  const long = widthIsLonger ? width : height
  const short = widthIsLonger ? height : width
  if (short <= 2 * s * c * long || Math.abs(s - c) < 1e-10) {
    const half = 0.5 * short
    return widthIsLonger
      ? { width: half / s, height: half / c }
      : { width: half / c, height: half / s }
  }
  const cos2 = c * c - s * s
  return { width: (width * c - height * s) / cos2, height: (height * c - width * s) / cos2 }
}

export interface ImageCropperInitialCropOptions {
  imageSize: ImageCropperSize
  rotation: number
  constraints: ImageCropperConstraints
  initialCoverage?: number | undefined
}

/**
 * The automatic crop: the largest rectangle of the ratio inside the transformed image, scaled by
 * `initialCoverage` on each side, centred, clamped.
 */
export function getImageCropperInitialCrop(
  options: ImageCropperInitialCropOptions,
): ImageCropperCrop {
  const { imageSize, rotation, constraints } = options
  const coverageOption = options.initialCoverage ?? 0.8
  const coverage = Number.isFinite(coverageOption) ? Math.min(1, Math.max(0, coverageOption)) : 0.8
  const { cos, sin } = getImageCropperRotationTrig(rotation)
  const c = Math.abs(cos)
  const s = Math.abs(sin)
  const { lock, min, max } = constraints.ratio
  let size: ImageCropperSize
  if (lock !== undefined) {
    const width = Math.min(imageSize.width / (c + s / lock), imageSize.height / (s + c / lock))
    size = { width, height: width / lock }
  } else {
    size = getLargestInscribed(imageSize.width, imageSize.height, cos, sin)
    if (size.width > size.height * max) {
      size = { width: size.height * max, height: size.height }
    } else if (size.width < size.height * min) {
      size = { width: size.width, height: size.width / min }
    }
  }
  const width = size.width * coverage
  const height = size.height * coverage
  const { outputSize } = constraints
  return clampImageCropperCrop(
    {
      x: (outputSize.width - width) / 2,
      y: (outputSize.height - height) / 2,
      width,
      height,
    },
    constraints,
  )
}

function roundHalfUp(value: number) {
  return Math.floor(value + 0.5)
}

/**
 * The value: the four edges rounded half up, then kept inside the transformed image and the max
 * size; the width and height are differences of rounded edges.
 */
export function roundImageCropperCrop(
  crop: ImageCropperCrop,
  outputSize: ImageCropperSize,
  constraints?: Pick<ImageCropperConstraints, 'maxWidth' | 'maxHeight'> | undefined,
): ImageCropperCrop {
  const outputWidth = roundHalfUp(outputSize.width)
  const outputHeight = roundHalfUp(outputSize.height)
  const axis = (start: number, length: number, limit: number, max: number) => {
    let low = roundHalfUp(start)
    let high = roundHalfUp(start + length)
    if (high - low > max) {
      high = low + Math.floor(max)
    }
    if (high - low < 1) {
      high = low + 1
    }
    if (low >= 0 && high <= limit) {
      return [low, high - low]
    }
    const size = Math.min(high - low, Math.max(1, limit))
    low = Math.min(Math.max(low, 0), Math.max(0, limit - size))
    return [low, size]
  }
  const [x, width] = axis(crop.x, crop.width, outputWidth, constraints?.maxWidth ?? Infinity)
  const [y, height] = axis(crop.y, crop.height, outputHeight, constraints?.maxHeight ?? Infinity)
  return { x, y, width, height }
}

export function isSameImageCropperCrop(
  a: ImageCropperCrop | null | undefined,
  b: ImageCropperCrop | null | undefined,
) {
  if (a == null || b == null) {
    return a == b
  }
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}

export function getImageCropperPercent(
  crop: ImageCropperCrop,
  outputSize: ImageCropperSize,
): ImageCropperCrop {
  const width = outputSize.width || 1
  const height = outputSize.height || 1
  return {
    x: (crop.x / width) * 100,
    y: (crop.y / height) * 100,
    width: (crop.width / width) * 100,
    height: (crop.height / height) * 100,
  }
}

/** The effective steps of decision 16: never less than one CSS px (ten for the large step). */
export function getImageCropperStep(step: number, largeStep: number, scale: number) {
  if (!(scale > 0)) {
    return { step, largeStep }
  }
  return {
    step: Math.max(step, Math.ceil(1 / scale)),
    largeStep: Math.max(largeStep, Math.ceil(10 / scale)),
  }
}

// ---------------------------------------------------------------------------------------------
// The view
// ---------------------------------------------------------------------------------------------

/** The Viewport's content box: its size and its offset (the padding) in the padding box. */
export interface ImageCropperViewportBox {
  width: number
  height: number
  left: number
  top: number
}

export interface ImageCropperZoomRangeOptions {
  fixedArea: boolean
  minZoom: number
  maxZoom: number
  /** The Area's size in image px at zoom 1 (`fixedArea`). */
  fixedSize: ImageCropperSize | null
  constraints: ImageCropperConstraints | null
  /** The application's min sizes, without the screen floor. */
  minWidth: number
  minHeight: number
}

/**
 * The zoom range: the props' in free mode; in `fixedArea` raised so the crop fits the image and
 * the max sizes, and lowered so it keeps the min sizes. A min above its max wins.
 */
export function getImageCropperZoomRange(options: ImageCropperZoomRangeOptions) {
  const minZoom = Math.max(Number.MIN_VALUE, options.minZoom)
  const maxZoom = Math.max(minZoom, options.maxZoom)
  const { fixedSize, constraints } = options
  if (!options.fixedArea || !fixedSize || !constraints) {
    return { min: minZoom, max: maxZoom }
  }
  let low = minZoom
  const { bounds } = constraints
  if (bounds.points === 'corners') {
    bounds.axes.forEach((axis, index) => {
      const extent = fixedSize.width * Math.abs(axis.x) + fixedSize.height * Math.abs(axis.y)
      low = Math.max(low, extent / span(bounds.ranges[index]))
    })
  }
  if (Number.isFinite(constraints.maxWidth)) {
    low = Math.max(low, fixedSize.width / constraints.maxWidth)
  }
  if (Number.isFinite(constraints.maxHeight)) {
    low = Math.max(low, fixedSize.height / constraints.maxHeight)
  }
  let high = maxZoom
  if (options.minWidth > 0) {
    high = Math.min(high, fixedSize.width / options.minWidth)
  }
  if (options.minHeight > 0) {
    high = Math.min(high, fixedSize.height / options.minHeight)
  }
  return { min: low, max: Math.max(low, high) }
}

export function clampImageCropperZoom(zoom: number, range: { min: number; max: number }) {
  if (!Number.isFinite(zoom)) {
    return range.min
  }
  return Math.min(range.max, Math.max(range.min, zoom))
}

export interface ImageCropperView {
  /** CSS px per image px at zoom 1. */
  fit: number
  /** CSS px per image px. */
  scale: number
  /** Where the transformed image's origin is, in Viewport px. */
  origin: ImageCropperPoint
  /** The free-mode pan, clamped. */
  pan: ImageCropperPoint
  /** The transformed image's box in Viewport px. */
  image: ImageCropperCrop
  /** The crop's box in Viewport px. */
  area: ImageCropperCrop | null
}

export interface ImageCropperViewOptions {
  viewport: ImageCropperViewportBox
  outputSize: ImageCropperSize
  zoom: number
  pan: ImageCropperPoint
  fixedArea: boolean
  crop: ImageCropperCrop | null
  fixedSize: ImageCropperSize | null
}

function getFit(viewport: ImageCropperViewportBox, outputSize: ImageCropperSize) {
  if (!(outputSize.width > 0) || !(outputSize.height > 0)) {
    return 0
  }
  return Math.min(viewport.width / outputSize.width, viewport.height / outputSize.height)
}

function clampPanAxis(pan: number, viewportSize: number, fitted: number, zoom: number) {
  if (zoom <= 1) {
    return 0
  }
  const extent = fitted * zoom
  const required = Math.min(extent, fitted)
  const centred = (viewportSize - extent) / 2
  const low = required - extent - centred
  const high = viewportSize - required - centred
  return Math.min(Math.max(pan, Math.min(low, high)), Math.max(low, high))
}

/**
 * The free-mode pan kept so a zoomed image never shows more empty Viewport on an axis than at
 * zoom 1; centred at zoom 1 and below.
 */
export function clampImageCropperPan(
  pan: ImageCropperPoint,
  viewport: ImageCropperViewportBox,
  outputSize: ImageCropperSize,
  zoom: number,
): ImageCropperPoint {
  const fit = getFit(viewport, outputSize)
  return {
    x: clampPanAxis(pan.x, viewport.width, outputSize.width * fit, zoom),
    y: clampPanAxis(pan.y, viewport.height, outputSize.height * fit, zoom),
  }
}

export function getImageCropperView(options: ImageCropperViewOptions): ImageCropperView {
  const { viewport, outputSize, zoom, crop, fixedSize } = options
  const fit = getFit(viewport, outputSize)
  if (options.fixedArea && crop && fixedSize && crop.width > 0) {
    const areaWidth = fixedSize.width * fit
    const areaHeight = fixedSize.height * fit
    const area = {
      x: viewport.left + (viewport.width - areaWidth) / 2,
      y: viewport.top + (viewport.height - areaHeight) / 2,
      width: areaWidth,
      height: areaHeight,
    }
    const scale = areaWidth / crop.width
    const origin = { x: area.x - crop.x * scale, y: area.y - crop.y * scale }
    return {
      fit,
      scale,
      origin,
      pan: { x: 0, y: 0 },
      image: {
        x: origin.x,
        y: origin.y,
        width: outputSize.width * scale,
        height: outputSize.height * scale,
      },
      area,
    }
  }
  const scale = fit * zoom
  const pan = clampImageCropperPan(options.pan, viewport, outputSize, zoom)
  const origin = {
    x: viewport.left + (viewport.width - outputSize.width * scale) / 2 + pan.x,
    y: viewport.top + (viewport.height - outputSize.height * scale) / 2 + pan.y,
  }
  return {
    fit,
    scale,
    origin,
    pan,
    image: {
      x: origin.x,
      y: origin.y,
      width: outputSize.width * scale,
      height: outputSize.height * scale,
    },
    area: crop
      ? {
          x: origin.x + crop.x * scale,
          y: origin.y + crop.y * scale,
          width: crop.width * scale,
          height: crop.height * scale,
        }
      : null,
  }
}

/** The point of the transformed image under a Viewport point. */
export function getImageCropperImagePoint(view: ImageCropperView, point: ImageCropperPoint) {
  if (!(view.scale > 0)) {
    return { x: 0, y: 0 }
  }
  return { x: (point.x - view.origin.x) / view.scale, y: (point.y - view.origin.y) / view.scale }
}

export interface ImageCropperZoomAboutOptions {
  view: ImageCropperView
  viewport: ImageCropperViewportBox
  outputSize: ImageCropperSize
  /** The zoom the view was computed at. */
  zoom: number
  nextZoom: number
  /** The Viewport point that stays over the same image point. */
  point: ImageCropperPoint
  /** Where that point is after the change (a pinch's moving midpoint); `point` when omitted. */
  target?: ImageCropperPoint | undefined
}

/** The free-mode pan after a zoom about a point, clamped. */
export function getImageCropperZoomedPan(options: ImageCropperZoomAboutOptions): ImageCropperPoint {
  const { view, viewport, outputSize, nextZoom, point } = options
  const target = options.target ?? point
  const imagePoint = getImageCropperImagePoint(view, point)
  const scale = view.fit * nextZoom
  const centred = {
    x: viewport.left + (viewport.width - outputSize.width * scale) / 2,
    y: viewport.top + (viewport.height - outputSize.height * scale) / 2,
  }
  return clampImageCropperPan(
    {
      x: target.x - imagePoint.x * scale - centred.x,
      y: target.y - imagePoint.y * scale - centred.y,
    },
    viewport,
    outputSize,
    nextZoom,
  )
}

/**
 * The `fixedArea` crop after a zoom about a point: its size is the Area's at zoom 1 divided by
 * the zoom, and the image point under `point` stays under `target`; clamped.
 */
export function getImageCropperZoomedCrop(
  options: ImageCropperZoomAboutOptions & {
    fixedSize: ImageCropperSize
    constraints: ImageCropperConstraints
  },
): ImageCropperCrop | null {
  const { view, nextZoom, point, fixedSize, constraints } = options
  const target = options.target ?? point
  if (!view.area || !(nextZoom > 0)) {
    return null
  }
  const imagePoint = getImageCropperImagePoint(view, point)
  const scale = view.fit * nextZoom
  const origin = { x: target.x - imagePoint.x * scale, y: target.y - imagePoint.y * scale }
  return clampPosition(
    {
      x: (view.area.x - origin.x) / scale,
      y: (view.area.y - origin.y) / scale,
      width: fixedSize.width / nextZoom,
      height: fixedSize.height / nextZoom,
    },
    constraints.bounds,
  )
}

/** The `fixedArea` crop for a zoom, about the crop's centre. */
export function getImageCropperFixedCrop(
  crop: ImageCropperCrop,
  zoom: number,
  fixedSize: ImageCropperSize,
  constraints: ImageCropperConstraints,
): ImageCropperCrop {
  const width = fixedSize.width / zoom
  const height = fixedSize.height / zoom
  return clampPosition(
    {
      x: crop.x + crop.width / 2 - width / 2,
      y: crop.y + crop.height / 2 - height / 2,
      width,
      height,
    },
    constraints.bounds,
  )
}

export interface ImageCropperImageStyleOptions {
  imageSize: ImageCropperSize
  transform: ImageCropperTransform
  view: ImageCropperView
}

/** The Image's box at zoom 1 and the CSS matrix that places, zooms, rotates and flips it. */
export function getImageCropperImageTransform(options: ImageCropperImageStyleOptions) {
  const { imageSize, transform, view } = options
  const matrix = getImageCropperMatrix(imageSize, transform)
  const fit = view.fit
  const zoom = fit > 0 ? view.scale / fit : 1
  const [a, b, c, d, e, f] = matrix
  const values = [
    a * zoom,
    b * zoom,
    c * zoom,
    d * zoom,
    view.origin.x + view.scale * e,
    view.origin.y + view.scale * f,
  ]
  return {
    width: imageSize.width * fit,
    height: imageSize.height * fit,
    transform: `matrix(${values.map(roundStyle).join(', ')})`,
  }
}

function roundStyle(value: number) {
  const rounded = Math.round(value * 10000) / 10000
  return rounded === 0 ? 0 : rounded
}

/**
 * The style that shows the crop inside a `previewSize` box from the same image source: the
 * image's `width` and `height` and the `transform` that places, rotates and flips it.
 */
export function getImageCropperPreviewStyle(
  details: Pick<ImageCropperDetails, 'crop' | 'imageSize' | 'rotation' | 'flip'>,
  previewSize: ImageCropperSize,
) {
  const { crop, imageSize } = details
  const scale = crop.width > 0 ? previewSize.width / crop.width : 0
  const matrix = getImageCropperMatrix(imageSize, {
    rotation: details.rotation,
    flip: details.flip,
  })
  const [a, b, c, d, e, f] = matrix
  const values = [a, b, c, d, (e - crop.x) * scale, (f - crop.y) * scale]
  return {
    width: imageSize.width * scale,
    height: imageSize.height * scale,
    transform: `matrix(${values.map(roundStyle).join(', ')})`,
    transformOrigin: '0 0',
  }
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface ImageCropperLabels {
  /** The Root's name without a Field label. */
  root: string
  /** The Area's name without a Field label. */
  area: string
  areaRoleDescription: string
  areaInstructions: string
  areaInstructionsFixed: string
  /** `{width}`, `{height}`, `{x}`, `{y}`. */
  areaValueText: string
  /** `{zoom}` percent. */
  areaZoomText: string
  /** `{rotation}` degrees. */
  areaRotationText: string
  flipHorizontal: string
  flipVertical: string
  flipBoth: string
  flipNone: string
  separator: string
  /** `{zoom}` percent. */
  statusZoom: string
  /** `{rotation}` degrees. */
  statusRotation: string
  imageLoading: string
  imageError: string
}

export const DEFAULT_IMAGE_CROPPER_LABELS: ImageCropperLabels = {
  root: 'Image cropper',
  area: 'Crop area',
  areaRoleDescription: 'crop area',
  areaInstructions: 'Arrow keys move the crop. Alt and arrow keys resize it. Plus and minus zoom.',
  areaInstructionsFixed: 'Arrow keys move the crop. Plus and minus zoom.',
  areaValueText: '{width} by {height} pixels, {x} pixels from the left, {y} from the top',
  areaZoomText: 'zoom {zoom} percent',
  areaRotationText: 'rotated {rotation} degrees',
  flipHorizontal: 'flipped horizontally',
  flipVertical: 'flipped vertically',
  flipBoth: 'flipped horizontally and vertically',
  flipNone: 'not flipped',
  separator: ', ',
  statusZoom: 'Zoom {zoom} percent',
  statusRotation: 'Rotated {rotation} degrees',
  imageLoading: 'Loading image',
  imageError: 'The image could not be loaded',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getImageCropperLabels(
  labels: Partial<ImageCropperLabels> | undefined,
): ImageCropperLabels {
  const result = { ...DEFAULT_IMAGE_CROPPER_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof ImageCropperLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Replaces each `{name}` of the template; an unknown name stays as written. */
export function formatImageCropperLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatPaginationLabel(template, values)
}

export function getImageCropperFlipLabel(flip: ImageCropperFlip, labels: ImageCropperLabels) {
  switch (flip) {
    case 'horizontal':
      return labels.flipHorizontal
    case 'vertical':
      return labels.flipVertical
    case 'both':
      return labels.flipBoth
    default:
      return labels.flipNone
  }
}

function formatZoom(zoom: number, locale: Intl.LocalesArgument) {
  return formatNumber(Math.round(zoom * 100), locale)
}

function formatRotation(rotation: number, locale: Intl.LocalesArgument) {
  return formatNumber(normalizeImageCropperRotation(rotation), locale, {
    maximumFractionDigits: 1,
  })
}

export interface ImageCropperTextOptions {
  value: ImageCropperCrop
  zoom: number
  rotation: number
  flip: ImageCropperFlip
  labels: ImageCropperLabels
  locale?: Intl.LocalesArgument | undefined
}

/** The Area's `aria-valuetext`: the rectangle, then the zoom, rotation and flip when not default. */
export function getImageCropperValueText(options: ImageCropperTextOptions) {
  const { value, zoom, rotation, flip, labels, locale } = options
  const parts = [
    formatImageCropperLabel(labels.areaValueText, {
      width: formatNumber(value.width, locale),
      height: formatNumber(value.height, locale),
      x: formatNumber(value.x, locale),
      y: formatNumber(value.y, locale),
    }),
  ]
  if (Math.abs(zoom - 1) > 1e-9) {
    parts.push(formatImageCropperLabel(labels.areaZoomText, { zoom: formatZoom(zoom, locale) }))
  }
  if (normalizeImageCropperRotation(rotation) !== 0) {
    parts.push(
      formatImageCropperLabel(labels.areaRotationText, {
        rotation: formatRotation(rotation, locale),
      }),
    )
  }
  if (flip !== 'none') {
    parts.push(getImageCropperFlipLabel(flip, labels))
  }
  return parts.join(labels.separator)
}

export type ImageCropperStatusCause = 'zoom' | 'rotation' | 'flip' | 'value'

/** The Status message of decision 48 for the last cause of a change. */
export function getImageCropperStatusMessage(
  cause: ImageCropperStatusCause,
  options: Omit<ImageCropperTextOptions, 'value'> & { value: ImageCropperCrop | null },
) {
  const { labels, locale } = options
  switch (cause) {
    case 'zoom':
      return formatImageCropperLabel(labels.statusZoom, { zoom: formatZoom(options.zoom, locale) })
    case 'rotation':
      return formatImageCropperLabel(labels.statusRotation, {
        rotation: formatRotation(options.rotation, locale),
      })
    case 'flip':
      return getImageCropperFlipLabel(options.flip, labels)
    default:
      return options.value ? getImageCropperValueText({ ...options, value: options.value }) : ''
  }
}

/** The reasons whose changes the focused Area or Handle already speaks (decision 48). */
export function isImageCropperStatusReason(reason: string) {
  return (
    reason !== REASONS.keyboard &&
    reason !== REASONS.drag &&
    reason !== REASONS.trackPress &&
    reason !== REASONS.pinch
  )
}

export const IMAGE_CROPPER_CIRCLE_RATIO_WARNING =
  'ImageCropper: `shape="circle"` is given with an `aspectRatio` other than 1, so the ratio is ' +
  'ignored and the crop stays square. Remove `aspectRatio`, or use `shape="rectangle"`.'

export const IMAGE_CROPPER_MIN_ABOVE_MAX_WARNING =
  'ImageCropper: a minimum is above its maximum (`minWidth` and `maxWidth`, `minHeight` and ' +
  '`maxHeight`, or `aspectRatio.min` and `aspectRatio.max`), so the minimum wins and the maximum ' +
  'is ignored. Give a minimum at or below its maximum.'

export const IMAGE_CROPPER_MISSING_ALT_WARNING =
  'ImageCropper: `ImageCropper.Image` has no `alt`, so a screen reader cannot say what the image ' +
  'shows (WCAG 1.1.1). Pass `alt` with a short description, or `alt=""` when the text around it ' +
  'already says it.'

export function getImageCropperDuplicateHandleWarning(position: ImageCropperHandlePosition) {
  return (
    `ImageCropper: more than one \`ImageCropper.Handle\` has \`position="${position}"\`, so ` +
    'they overlap and a screen reader finds the same edge twice. Render each position once.'
  )
}

function isAbove(min: number | undefined, max: number | undefined) {
  return min !== undefined && max !== undefined && min > max
}

/** The development warnings of the Root's props, as texts. */
export function getImageCropperPropWarnings(options: {
  shape?: ImageCropperShape | undefined
  aspectRatio?: ImageCropperAspectRatio | undefined
  minWidth?: number | undefined
  minHeight?: number | undefined
  maxWidth?: number | undefined
  maxHeight?: number | undefined
}): string[] {
  const warnings: string[] = []
  const { aspectRatio } = options
  if (
    options.shape === 'circle' &&
    aspectRatio !== undefined &&
    !(typeof aspectRatio === 'number' && aspectRatio === 1)
  ) {
    warnings.push(IMAGE_CROPPER_CIRCLE_RATIO_WARNING)
  }
  if (
    isAbove(options.minWidth, options.maxWidth) ||
    isAbove(options.minHeight, options.maxHeight) ||
    (typeof aspectRatio === 'object' && isAbove(aspectRatio.min, aspectRatio.max))
  ) {
    warnings.push(IMAGE_CROPPER_MIN_ABOVE_MAX_WARNING)
  }
  return warnings
}

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

/** A distance no image reaches: a key to an edge moves by it and the solver stops at the bound. */
const FAR = 1e9

export type ImageCropperKeyAction =
  | { type: 'move'; dx: number; dy: number }
  | { type: 'resize'; handle: ImageCropperHandlePosition; dx: number; dy: number }
  | { type: 'zoom'; direction: 1 | -1 }
  | { type: 'none' }

export interface ImageCropperKeyActionOptions {
  key: string
  shiftKey: boolean
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  /** The focused part: the Area or an edge Handle. */
  part: 'area' | ImageCropperEdgePosition
  fixedArea: boolean
  readOnly: boolean
  disabled: boolean
  /** The effective steps (`getImageCropperStep`). */
  step: number
  largeStep: number
  /** The locked ratio, when there is one. */
  ratio: number | undefined
}

const NONE: ImageCropperKeyAction = { type: 'none' }

/**
 * What a `keydown` does. `none` is not handled and not prevented; every other action is
 * prevented, whether or not it changes anything.
 */
export function getImageCropperKeyAction(
  options: ImageCropperKeyActionOptions,
): ImageCropperKeyAction {
  const { key, shiftKey, altKey, part, fixedArea, readOnly, ratio } = options
  if (options.disabled || options.ctrlKey || options.metaKey) {
    return NONE
  }
  const distance = shiftKey ? options.largeStep : options.step
  if (part === 'area') {
    if (key === '+' || key === '=' || key === '-' || key === '_') {
      if (altKey || (readOnly && fixedArea)) {
        return NONE
      }
      return { type: 'zoom', direction: key === '+' || key === '=' ? 1 : -1 }
    }
    if (readOnly) {
      return NONE
    }
    if (altKey) {
      if (fixedArea) {
        return NONE
      }
      const sign = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1
      if (key === 'ArrowRight' || key === 'ArrowLeft') {
        return ratio === undefined
          ? { type: 'resize', handle: 'right', dx: sign * distance, dy: 0 }
          : {
              type: 'resize',
              handle: 'bottom-right',
              dx: sign * distance,
              dy: (sign * distance) / ratio,
            }
      }
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        return ratio === undefined
          ? { type: 'resize', handle: 'bottom', dx: 0, dy: sign * distance }
          : {
              type: 'resize',
              handle: 'bottom-right',
              dx: sign * distance * ratio,
              dy: sign * distance,
            }
      }
      return NONE
    }
    switch (key) {
      case 'ArrowLeft':
        return { type: 'move', dx: -distance, dy: 0 }
      case 'ArrowRight':
        return { type: 'move', dx: distance, dy: 0 }
      case 'ArrowUp':
        return { type: 'move', dx: 0, dy: -distance }
      case 'ArrowDown':
        return { type: 'move', dx: 0, dy: distance }
      case 'Home':
        return { type: 'move', dx: -FAR, dy: 0 }
      case 'End':
        return { type: 'move', dx: FAR, dy: 0 }
      case 'PageUp':
        return { type: 'move', dx: 0, dy: -options.largeStep }
      case 'PageDown':
        return { type: 'move', dx: 0, dy: options.largeStep }
      default:
        return NONE
    }
  }
  if (readOnly || altKey) {
    return NONE
  }
  const vertical = part === 'top' || part === 'bottom'
  const along = (delta: number): ImageCropperKeyAction =>
    vertical
      ? { type: 'resize', handle: part, dx: 0, dy: delta }
      : { type: 'resize', handle: part, dx: delta, dy: 0 }
  switch (key) {
    case 'ArrowUp':
      return vertical ? along(-distance) : NONE
    case 'ArrowDown':
      return vertical ? along(distance) : NONE
    case 'ArrowLeft':
      return vertical ? NONE : along(-distance)
    case 'ArrowRight':
      return vertical ? NONE : along(distance)
    case 'PageUp':
      return vertical ? along(-options.largeStep) : NONE
    case 'PageDown':
      return vertical ? along(options.largeStep) : NONE
    case 'Home':
      return along(-FAR)
    case 'End':
      return along(FAR)
    default:
      return NONE
  }
}

export const IMAGE_CROPPER_KEY_SHORTCUTS =
  'Plus = - _ Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown'
export const IMAGE_CROPPER_KEY_SHORTCUTS_FIXED = 'Plus = - _'

// ---------------------------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------------------------

export type ImageCropperGesture = 'move' | 'resize' | 'pan' | 'pinch'

/** What the controller holds; everything else is derived from it by `getImageCropperModel`. */
export interface ImageCropperState {
  /** The oriented natural size, once loaded. */
  imageSize: ImageCropperSize | null
  /** The Viewport's content box, once measured. */
  viewport: ImageCropperViewportBox | null
  /** The crop, float, in the transformed image's pixels. */
  crop: ImageCropperCrop | null
  zoom: number
  rotation: number
  flip: ImageCropperFlip
  /** The free-mode pan, Viewport px from the centred position. */
  pan: ImageCropperPoint
  loadingStatus: ImageLoadingStatus
  gesture: ImageCropperGesture | null
  /** The Handle of a resize gesture. */
  gestureHandle: ImageCropperHandlePosition | null
}

export interface ImageCropperModelOptions {
  fixedArea: boolean
  aspectRatio: ImageCropperAspectRatio | undefined
  shape: ImageCropperShape
  minWidth: number
  minHeight: number
  maxWidth: number
  maxHeight: number
  restrictToImage: boolean
  initialCoverage: number
  minZoom: number
  maxZoom: number
  step: number
  largeStep: number
  pinchZoom: boolean
  disabled: boolean
  readOnly: boolean
}

export interface ImageCropperEdgeRange {
  now: number
  min: number
  max: number
  size: number
}

export interface ImageCropperModel {
  state: ImageCropperState
  options: ImageCropperModelOptions
  /** The image and the Viewport are both measured. */
  ready: boolean
  /** The value (integers), or `null`. */
  value: ImageCropperCrop | null
  outputSize: ImageCropperSize | null
  /** The Area's size in image px at zoom 1 (`fixedArea`). */
  fixedSize: ImageCropperSize | null
  /** The constraints with the screen floor (a resize). */
  constraints: ImageCropperConstraints | null
  /** The constraints without the screen floor (a clamp, a move). */
  baseConstraints: ImageCropperConstraints | null
  zoomRange: { min: number; max: number }
  view: ImageCropperView | null
  /** The Area's travel on x. */
  xRange: { min: number; max: number } | null
  edges: Record<ImageCropperEdgePosition, ImageCropperEdgeRange> | null
}

function getEdgeValue(crop: ImageCropperCrop, edge: ImageCropperEdgePosition) {
  switch (edge) {
    case 'top':
      return crop.y
    case 'bottom':
      return crop.y + crop.height
    case 'left':
      return crop.x
    default:
      return crop.x + crop.width
  }
}

function getEdgeRange(
  crop: ImageCropperCrop,
  value: ImageCropperCrop,
  edge: ImageCropperEdgePosition,
  constraints: ImageCropperConstraints,
): ImageCropperEdgeRange {
  const vertical = edge === 'top' || edge === 'bottom'
  const low = resizeImageCropperCrop(
    crop,
    edge,
    vertical ? 0 : -FAR,
    vertical ? -FAR : 0,
    constraints,
  )
  const high = resizeImageCropperCrop(
    crop,
    edge,
    vertical ? 0 : FAR,
    vertical ? FAR : 0,
    constraints,
  )
  const a = Math.round(getEdgeValue(low, edge))
  const b = Math.round(getEdgeValue(high, edge))
  return {
    now: getEdgeValue(value, edge),
    min: Math.min(a, b),
    max: Math.max(a, b),
    size: vertical ? value.height : value.width,
  }
}

/** The constraints for a state: the screen floor applies in free mode once there is a view. */
export function getImageCropperStateConstraints(
  state: Pick<ImageCropperState, 'imageSize' | 'rotation'>,
  options: ImageCropperModelOptions,
  scale?: number | undefined,
) {
  if (!state.imageSize) {
    return null
  }
  return getImageCropperConstraints({
    imageSize: state.imageSize,
    rotation: state.rotation,
    aspectRatio: options.aspectRatio,
    shape: options.shape,
    minWidth: options.minWidth,
    minHeight: options.minHeight,
    maxWidth: options.maxWidth,
    maxHeight: options.maxHeight,
    restrictToImage: options.restrictToImage,
    scale: options.fixedArea ? undefined : scale,
  })
}

/** The Area's size at zoom 1 in `fixedArea`: the automatic initial crop's. */
export function getImageCropperFixedSize(
  state: Pick<ImageCropperState, 'imageSize' | 'rotation'>,
  options: ImageCropperModelOptions,
): ImageCropperSize | null {
  const constraints = getImageCropperStateConstraints(state, options)
  if (!options.fixedArea || !state.imageSize || !constraints) {
    return null
  }
  const crop = getImageCropperInitialCrop({
    imageSize: state.imageSize,
    rotation: state.rotation,
    constraints: { ...constraints, minWidth: 0, minHeight: 0 },
    initialCoverage: options.initialCoverage,
  })
  return { width: crop.width, height: crop.height }
}

export function getImageCropperModel(
  state: ImageCropperState,
  options: ImageCropperModelOptions,
): ImageCropperModel {
  const { imageSize, viewport, crop } = state
  const outputSize = imageSize ? getImageCropperOutputSize(imageSize, state.rotation) : null
  const fixedSize = getImageCropperFixedSize(state, options)
  const baseConstraints = getImageCropperStateConstraints(state, options)
  const zoomRange = getImageCropperZoomRange({
    fixedArea: options.fixedArea,
    minZoom: options.minZoom,
    maxZoom: options.maxZoom,
    fixedSize,
    constraints: baseConstraints,
    minWidth: options.minWidth,
    minHeight: options.minHeight,
  })
  const ready =
    state.loadingStatus === 'loaded' &&
    imageSize != null &&
    imageSize.width > 0 &&
    imageSize.height > 0 &&
    viewport != null &&
    viewport.width > 0 &&
    viewport.height > 0
  const view =
    ready && outputSize && viewport
      ? getImageCropperView({
          viewport,
          outputSize,
          zoom: state.zoom,
          pan: state.pan,
          fixedArea: options.fixedArea,
          crop,
          fixedSize,
        })
      : null
  const constraints = view
    ? getImageCropperStateConstraints(state, options, view.scale)
    : baseConstraints
  let value: ImageCropperCrop | null = null
  if (crop) {
    value = roundImageCropperCrop(
      crop,
      outputSize ?? { width: Infinity, height: Infinity },
      baseConstraints ?? undefined,
    )
  }
  let xRange: ImageCropperModel['xRange'] = null
  let edges: ImageCropperModel['edges'] = null
  if (crop && value && constraints) {
    const left = moveImageCropperCrop(crop, -FAR, 0, constraints)
    const right = moveImageCropperCrop(crop, FAR, 0, constraints)
    xRange = { min: Math.max(0, Math.round(left.x)), max: Math.max(0, Math.round(right.x)) }
    edges = {
      top: getEdgeRange(crop, value, 'top', constraints),
      right: getEdgeRange(crop, value, 'right', constraints),
      bottom: getEdgeRange(crop, value, 'bottom', constraints),
      left: getEdgeRange(crop, value, 'left', constraints),
    }
  }
  return {
    state,
    options,
    ready,
    value,
    outputSize,
    fixedSize,
    constraints,
    baseConstraints,
    zoomRange,
    view,
    xRange,
    edges,
  }
}

/** The details of a change for the model's current state. */
export function getImageCropperDetails(
  model: ImageCropperModel,
  corrected = false,
): ImageCropperDetails | null {
  const { state, outputSize } = model
  if (!state.crop || !state.imageSize || !outputSize) {
    return null
  }
  return {
    crop: { ...state.crop },
    percent: getImageCropperPercent(state.crop, outputSize),
    imageSize: { ...state.imageSize },
    outputSize: { width: Math.round(outputSize.width), height: Math.round(outputSize.height) },
    zoom: state.zoom,
    rotation: normalizeImageCropperRotation(state.rotation),
    flip: state.flip,
    corrected,
  }
}

/**
 * The hidden input's value: the JSON of `{ x, y, width, height, rotation, flip, zoom }` in that
 * order, `''` while the value is `null`.
 */
export function getImageCropperFormValue(
  value: ImageCropperCrop | null,
  transform: ImageCropperTransform & { zoom: number },
) {
  if (!value) {
    return ''
  }
  return JSON.stringify({
    x: value.x,
    y: value.y,
    width: value.width,
    height: value.height,
    rotation: normalizeImageCropperRotation(transform.rotation),
    flip: transform.flip,
    zoom: transform.zoom,
  })
}

// ---------------------------------------------------------------------------------------------
// Props and state
// ---------------------------------------------------------------------------------------------

export interface ImageCropperRootState {
  disabled: boolean
  readOnly: boolean
  ready: boolean
  dragging: boolean
  panning: boolean
  fixed: boolean
  shape: ImageCropperShape
  loading: boolean
  error: boolean
}

function isDragging(state: ImageCropperState) {
  return state.gesture === 'move' || state.gesture === 'resize'
}

function isPanning(state: ImageCropperState) {
  return state.gesture === 'pan' || state.gesture === 'pinch'
}

export function getImageCropperRootState(model: ImageCropperModel): ImageCropperRootState {
  const { state, options } = model
  return {
    disabled: options.disabled,
    readOnly: options.readOnly,
    ready: model.ready,
    dragging: isDragging(state),
    panning: isPanning(state),
    fixed: options.fixedArea,
    shape: options.shape,
    loading: state.loadingStatus === 'loading',
    error: state.loadingStatus === 'error',
  }
}

export interface ImageCropperViewportState {
  ready: boolean
  dragging: boolean
  panning: boolean
  zoomed: boolean
}

export function getImageCropperViewportState(model: ImageCropperModel): ImageCropperViewportState {
  return {
    ready: model.ready,
    dragging: isDragging(model.state),
    panning: isPanning(model.state),
    zoomed: model.state.zoom > 1,
  }
}

export interface ImageCropperImageState {
  loading: boolean
  error: boolean
  flipHorizontal: boolean
  flipVertical: boolean
}

export function getImageCropperImageState(model: ImageCropperModel): ImageCropperImageState {
  const scale = getImageCropperFlipScale(model.state.flip)
  return {
    loading: model.state.loadingStatus === 'loading',
    error: model.state.loadingStatus === 'error',
    flipHorizontal: scale.x === -1,
    flipVertical: scale.y === -1,
  }
}

export const imageCropperImageStateAttributes: StateAttributesMapping<ImageCropperImageState> = {
  flipHorizontal: (value) => (value ? { 'data-flip-horizontal': '' } : null),
  flipVertical: (value) => (value ? { 'data-flip-vertical': '' } : null),
}

export interface ImageCropperAreaState {
  dragging: boolean
  resizing: boolean
  disabled: boolean
  readOnly: boolean
  shape: ImageCropperShape
  fixed: boolean
  focusVisible: boolean
}

export function getImageCropperAreaState(
  model: ImageCropperModel,
  focusVisible: boolean,
): ImageCropperAreaState {
  return {
    dragging: isDragging(model.state),
    resizing: model.state.gesture === 'resize',
    disabled: model.options.disabled,
    readOnly: model.options.readOnly,
    shape: model.options.shape,
    fixed: model.options.fixedArea,
    focusVisible,
  }
}

export const imageCropperAreaStateAttributes: StateAttributesMapping<ImageCropperAreaState> = {
  focusVisible: (value) => (value ? { 'data-focus-visible': '' } : null),
}

export interface ImageCropperHandleState {
  position: ImageCropperHandlePosition
  dragging: boolean
  disabled: boolean
  edge: boolean
  corner: boolean
}

export function getImageCropperHandleState(
  model: ImageCropperModel,
  position: ImageCropperHandlePosition,
): ImageCropperHandleState {
  const edge = isImageCropperEdge(position)
  return {
    position,
    dragging: model.state.gesture === 'resize' && model.state.gestureHandle === position,
    disabled: model.options.disabled,
    edge,
    corner: !edge,
  }
}

export interface ImageCropperGridState {
  rows: number
  columns: number
  dragging: boolean
  resizing: boolean
}

export function getImageCropperGridState(
  model: ImageCropperModel,
  rows: number,
  columns: number,
): ImageCropperGridState {
  return {
    rows,
    columns,
    dragging: isDragging(model.state),
    resizing: model.state.gesture === 'resize',
  }
}

export interface ImageCropperRootPropsOptions {
  labels: ImageCropperLabels
  /** The Field label's id. */
  labelledBy: string | undefined
}

export function getImageCropperRootProps(options: ImageCropperRootPropsOptions): Props {
  return {
    role: 'group',
    'aria-labelledby': options.labelledBy,
    'aria-label': options.labelledBy ? undefined : options.labels.root,
  }
}

/** Whether a drag on the Viewport outside the Area pans the image. */
export function isImageCropperPannable(model: ImageCropperModel) {
  return model.options.fixedArea || model.state.zoom > 1
}

function px(value: number) {
  return `${roundStyle(value)}px`
}

export function getImageCropperViewportProps(model: ImageCropperModel): Props {
  const touchAction =
    model.options.pinchZoom || isImageCropperPannable(model) ? 'none' : 'pan-y pinch-zoom'
  const style: Record<string, string | number> = {
    position: 'relative',
    overflow: 'hidden',
    touchAction,
  }
  const { view } = model
  if (view) {
    if (view.area) {
      style['--crop-x'] = px(view.area.x)
      style['--crop-y'] = px(view.area.y)
      style['--crop-width'] = px(view.area.width)
      style['--crop-height'] = px(view.area.height)
    }
    style['--image-x'] = px(view.image.x)
    style['--image-y'] = px(view.image.y)
    style['--image-width'] = px(view.image.width)
    style['--image-height'] = px(view.image.height)
    style['--image-zoom'] = String(roundStyle(model.state.zoom))
    style['--image-rotation'] =
      `${roundStyle(normalizeImageCropperRotation(model.state.rotation))}deg`
  }
  return { style }
}

export function getImageCropperImageProps(model: ImageCropperModel): Props {
  const style: Record<string, string | number> = {
    position: 'absolute',
    left: 0,
    top: 0,
    maxWidth: 'none',
    transformOrigin: '0 0',
    imageOrientation: 'from-image',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  }
  const { view, state } = model
  if (view && state.imageSize) {
    const placed = getImageCropperImageTransform({
      imageSize: state.imageSize,
      transform: { rotation: state.rotation, flip: state.flip },
      view,
    })
    style.width = px(placed.width)
    style.height = px(placed.height)
    style.transform = placed.transform
  }
  return { draggable: false, style }
}

export interface ImageCropperAreaPropsOptions {
  labels: ImageCropperLabels
  locale?: Intl.LocalesArgument | undefined
  /** The Field label's id. */
  labelledBy: string | undefined
  /** The instructions element's id and the Field's description and error ids. */
  describedBy: string | undefined
}

export function getImageCropperAreaProps(
  model: ImageCropperModel,
  options: ImageCropperAreaPropsOptions,
): Props {
  const { state, options: params, value, view } = model
  const { labels, locale, labelledBy } = options
  const area = view?.area
  return {
    role: 'slider',
    tabIndex: params.disabled ? undefined : 0,
    'aria-roledescription': labels.areaRoleDescription,
    'aria-labelledby': labelledBy,
    'aria-label': labelledBy ? undefined : labels.area,
    'aria-valuemin': model.xRange?.min ?? 0,
    'aria-valuemax': model.xRange?.max ?? 0,
    'aria-valuenow': value?.x ?? 0,
    'aria-valuetext': value
      ? getImageCropperValueText({
          value,
          zoom: state.zoom,
          rotation: state.rotation,
          flip: state.flip,
          labels,
          locale,
        })
      : undefined,
    'aria-describedby': options.describedBy,
    'aria-keyshortcuts': params.fixedArea
      ? IMAGE_CROPPER_KEY_SHORTCUTS_FIXED
      : IMAGE_CROPPER_KEY_SHORTCUTS,
    'aria-disabled': params.disabled || undefined,
    'aria-readonly': params.readOnly || undefined,
    style: {
      position: 'absolute',
      left: 0,
      top: 0,
      width: area ? px(area.width) : undefined,
      height: area ? px(area.height) : undefined,
      transform: area ? `translate(${px(area.x)}, ${px(area.y)})` : undefined,
      touchAction: 'none',
    },
  }
}

/** The visually hidden instructions element, the Area's last child. */
export function getImageCropperInstructionsProps(
  model: ImageCropperModel,
  labels: ImageCropperLabels,
  id: string | undefined,
): Props {
  return {
    id,
    style: visuallyHiddenInput,
    children: model.options.fixedArea ? labels.areaInstructionsFixed : labels.areaInstructions,
  }
}

const HANDLE_ANCHORS: Record<ImageCropperHandlePosition, [string, string]> = {
  top: ['50%', '0%'],
  right: ['100%', '50%'],
  bottom: ['50%', '100%'],
  left: ['0%', '50%'],
  'top-left': ['0%', '0%'],
  'top-right': ['100%', '0%'],
  'bottom-left': ['0%', '100%'],
  'bottom-right': ['100%', '100%'],
}

/** Every Handle is pointer-only: the Area is a slider, whose children are presentational. */
export function getImageCropperHandleProps(position: ImageCropperHandlePosition): Props {
  const [left, top] = HANDLE_ANCHORS[position]
  return {
    'aria-hidden': true,
    style: {
      position: 'absolute',
      left,
      top,
      transform: 'translate(-50%, -50%)',
      touchAction: 'none',
    },
  }
}

export function getImageCropperGridProps(rows: number, columns: number): Props {
  return {
    'aria-hidden': true,
    style: {
      position: 'absolute',
      inset: 0,
      pointerEvents: 'none',
      '--grid-rows': String(rows),
      '--grid-columns': String(columns),
    },
  }
}

/** The Status's role and live-region attributes; dom's `LiveStatus` adds the hidden style. */
export function getImageCropperStatusProps(): Props {
  return { role: 'status', 'aria-live': 'polite', 'aria-atomic': true }
}
