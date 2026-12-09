import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import type { Props } from './props'

/**
 * The pure decisions of Signature Pad, a component upstream does not have
 * (`docs/design/log/signature-pad.md`, decision 53): the strokes and their builder (the distance
 * filter and the pressure simulated from speed), the outline geometry, the bounds, the SVG export
 * and the `svg` and `json` form values, the undo history, the keys, the texts, the ARIA and the
 * state. The pointer session, the raster exports and the form are dom's `SignaturePadController`.
 */

export interface SignaturePoint {
  /** CSS pixels from the Control's padding box, rounded to 0.01. */
  x: number
  y: number
  /** From 0 to 1: a pen's own, else simulated from speed. */
  pressure: number
}

export type SignaturePointerType = 'mouse' | 'pen' | 'touch'

export interface SignatureStroke {
  points: readonly SignaturePoint[]
  pointerType: SignaturePointerType
}

export type SignaturePadValue = readonly SignatureStroke[]

export interface SignatureStrokeWidths {
  /** The ink width in CSS pixels at pressure 0. */
  minStrokeWidth: number
  /** The ink width in CSS pixels at pressure 1. */
  maxStrokeWidth: number
}

export interface SignatureBounds {
  x: number
  y: number
  width: number
  height: number
}

export type SignaturePadFormat = 'png' | 'jpeg' | 'webp' | 'svg' | 'json'

export type SignatureExportType = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/svg+xml'

export interface SignatureExportOptions extends Partial<SignatureStrokeWidths> {
  /** @default 'image/png' */
  type?: SignatureExportType | undefined
  /** For JPEG and WebP. @default 0.92 */
  quality?: number | undefined
  /** Output pixels per CSS pixel. @default 2 */
  scale?: number | undefined
  /** The strokes' bounds (`true`) or the `width` by `height` box. @default true */
  trim?: boolean | undefined
  /** CSS pixels around the trimmed bounds. @default 0 */
  padding?: number | undefined
  /** The box, when `trim` is `false`. */
  width?: number | undefined
  height?: number | undefined
  /** @default '#000' */
  color?: string | undefined
  /** Transparent, or white for `image/jpeg`. */
  background?: string | undefined
}

export const DEFAULT_SIGNATURE_STROKE_WIDTHS: SignatureStrokeWidths = {
  minStrokeWidth: 1,
  maxStrokeWidth: 3,
}

const EMPTY_VALUE: SignaturePadValue = []

// ---------------------------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------------------------

/** Whether `value` is an array of strokes, each with an array of points. */
export function isSignaturePadValue(value: unknown): value is SignaturePadValue {
  return (
    Array.isArray(value) &&
    value.every(
      (stroke) => stroke != null && typeof stroke === 'object' && Array.isArray(stroke.points),
    )
  )
}

/** `value` when it is an array of strokes, else no strokes. */
export function toSignaturePadValue(value: unknown): SignaturePadValue {
  return isSignaturePadValue(value) ? value : EMPTY_VALUE
}

/** Whether no stroke has a point. */
export function isSignatureEmpty(value: SignaturePadValue) {
  return !value.some((stroke) => stroke.points.length > 0)
}

/** Whether the strokes differ from the initial ones, stroke by stroke, by identity. */
export function isSignaturePadDirty(value: SignaturePadValue, initialValue: unknown) {
  const initial = toSignaturePadValue(initialValue)
  return value.length !== initial.length || value.some((stroke, index) => stroke !== initial[index])
}

/** The widths with defaults for missing ones, the smaller as the minimum. */
export function getSignatureStrokeWidths(
  widths: Partial<SignatureStrokeWidths> | undefined,
): SignatureStrokeWidths {
  const min = finiteOr(widths?.minStrokeWidth, DEFAULT_SIGNATURE_STROKE_WIDTHS.minStrokeWidth)
  const max = finiteOr(widths?.maxStrokeWidth, DEFAULT_SIGNATURE_STROKE_WIDTHS.maxStrokeWidth)
  return { minStrokeWidth: Math.min(min, max), maxStrokeWidth: Math.max(min, max) }
}

function finiteOr(value: number | undefined, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function clamp01(value: number) {
  if (!Number.isFinite(value)) {
    return 0.5
  }
  return Math.min(1, Math.max(0, value))
}

function round(value: number, precision: number) {
  const rounded = Math.round(value * precision) / precision
  return rounded === 0 ? 0 : rounded
}

// ---------------------------------------------------------------------------------------------
// The stroke builder
// ---------------------------------------------------------------------------------------------

export interface SignatureSample {
  x: number
  y: number
  /** The event's pressure, kept for a pen only. */
  pressure: number
  /** Milliseconds, used for the simulated pressure only and never stored. */
  time: number
  pointerType: SignaturePointerType
}

const MIN_DISTANCE = 1
const STILL_PRESSURE = 0.5
// Pixels per millisecond at which the simulated pressure halves.
const PRESSURE_SPEED = 1.6
// The weight of the newest speed against the smoothed one.
const SPEED_WEIGHT = 0.7

/**
 * Builds one stroke from pointer samples: coordinates rounded to 0.01, a sample within 1 CSS pixel
 * of the last kept point dropped, a pen's pressure kept, and for a mouse or a touch a pressure
 * simulated from the smoothed speed (0.5 for a still pointer, lighter as it speeds up).
 */
export class SignatureStrokeBuilder {
  private points: SignaturePoint[] = []
  private pointerType: SignaturePointerType = 'mouse'
  private lastTime = 0
  private speed: number | null = null
  private cached: SignatureStroke | null = null

  start(sample: SignatureSample) {
    this.points = []
    this.pointerType = sample.pointerType
    this.speed = null
    this.lastTime = sample.time
    this.cached = null
    this.points.push({
      x: round(sample.x, 100),
      y: round(sample.y, 100),
      pressure:
        sample.pointerType === 'pen' ? round(clamp01(sample.pressure), 1000) : STILL_PRESSURE,
    })
  }

  /** Adds a sample; returns whether it was kept. */
  add(sample: SignatureSample): boolean {
    const last = this.points[this.points.length - 1]
    if (!last) {
      this.start(sample)
      return true
    }
    const x = round(sample.x, 100)
    const y = round(sample.y, 100)
    const distance = Math.hypot(x - last.x, y - last.y)
    if (distance <= MIN_DISTANCE) {
      return false
    }
    let pressure: number
    if (this.pointerType === 'pen') {
      pressure = clamp01(sample.pressure)
    } else {
      const elapsed = Math.max(1, sample.time - this.lastTime)
      const speed = distance / elapsed
      this.speed =
        this.speed == null ? speed : SPEED_WEIGHT * speed + (1 - SPEED_WEIGHT) * this.speed
      pressure = STILL_PRESSURE / (1 + this.speed / PRESSURE_SPEED)
    }
    this.lastTime = Math.max(this.lastTime, sample.time)
    this.points.push({ x, y, pressure: round(pressure, 1000) })
    this.cached = null
    return true
  }

  get stroke(): SignatureStroke {
    if (!this.cached) {
      this.cached = { points: this.points.slice(), pointerType: this.pointerType }
    }
    return this.cached
  }
}

// ---------------------------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------------------------

interface CentrePoint {
  x: number
  y: number
  r: number
}

function getRadius(pressure: number, widths: SignatureStrokeWidths) {
  const { minStrokeWidth, maxStrokeWidth } = widths
  return (minStrokeWidth + (maxStrokeWidth - minStrokeWidth) * clamp01(pressure)) / 2
}

function midpoint(a: CentrePoint, b: CentrePoint): CentrePoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: (a.r + b.r) / 2 }
}

/**
 * The smoothed centre line of a stroke with the radius at each point: quadratic curves through
 * the midpoints of the samples, each sample a control point, sampled about every 2 CSS pixels.
 */
function getCentreLine(stroke: SignatureStroke, widths: SignatureStrokeWidths): CentrePoint[] {
  const samples: CentrePoint[] = []
  for (const point of stroke.points) {
    const last = samples[samples.length - 1]
    if (!last || last.x !== point.x || last.y !== point.y) {
      samples.push({ x: point.x, y: point.y, r: getRadius(point.pressure, widths) })
    }
  }
  if (samples.length <= 2) {
    return samples
  }
  const line: CentrePoint[] = [samples[0]]
  let start = midpoint(samples[0], samples[1])
  line.push(start)
  for (let index = 1; index < samples.length - 1; index += 1) {
    const control = samples[index]
    const end = midpoint(control, samples[index + 1])
    const length =
      Math.hypot(control.x - start.x, control.y - start.y) +
      Math.hypot(end.x - control.x, end.y - control.y)
    const steps = Math.min(16, Math.max(1, Math.ceil(length / 2)))
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps
      const a = (1 - t) * (1 - t)
      const b = 2 * (1 - t) * t
      const c = t * t
      line.push({
        x: a * start.x + b * control.x + c * end.x,
        y: a * start.y + b * control.y + c * end.y,
        r: a * start.r + b * control.r + c * end.r,
      })
    }
    start = end
  }
  line.push(samples[samples.length - 1])
  return line
}

function formatNumber(value: number) {
  return String(round(value, 100))
}

function pair(x: number, y: number) {
  return `${formatNumber(x)} ${formatNumber(y)}`
}

/**
 * The path data of a stroke's ink: the filled outline of its smoothed centre line with round
 * ends, a point's width running from `minStrokeWidth` at pressure 0 to `maxStrokeWidth` at
 * pressure 1; a circle of its width for a stroke of one point. `''` for a stroke with no point.
 */
export function getSignatureStrokePath(
  stroke: SignatureStroke,
  widths?: Partial<SignatureStrokeWidths> | undefined,
): string {
  const line = getCentreLine(stroke, getSignatureStrokeWidths(widths))
  if (line.length === 0) {
    return ''
  }
  if (line.length === 1) {
    const { x, y, r } = line[0]
    const radius = formatNumber(r)
    return (
      `M${pair(x - r, y)}A${radius} ${radius} 0 1 0 ${pair(x + r, y)}` +
      `A${radius} ${radius} 0 1 0 ${pair(x - r, y)}Z`
    )
  }
  const left: string[] = []
  const right: string[] = []
  let normalX = 0
  let normalY = 1
  for (let index = 0; index < line.length; index += 1) {
    const previous = line[Math.max(0, index - 1)]
    const next = line[Math.min(line.length - 1, index + 1)]
    const dx = next.x - previous.x
    const dy = next.y - previous.y
    const length = Math.hypot(dx, dy)
    if (length > 0) {
      normalX = -dy / length
      normalY = dx / length
    }
    const { x, y, r } = line[index]
    left.push(pair(x + normalX * r, y + normalY * r))
    right.push(pair(x - normalX * r, y - normalY * r))
  }
  let back = ''
  for (let index = right.length - 2; index >= 0; index -= 1) {
    back += `L${right[index]}`
  }
  const endRadius = formatNumber(line[line.length - 1].r)
  const startRadius = formatNumber(line[0].r)
  return (
    `M${left[0]}L${left.slice(1).join('L')}` +
    `A${endRadius} ${endRadius} 0 0 0 ${right[right.length - 1]}${back}` +
    `A${startRadius} ${startRadius} 0 0 0 ${left[0]}Z`
  )
}

/** The box of the ink of every stroke, widths included; `null` without a point. */
export function getSignatureBounds(
  value: SignaturePadValue,
  widths?: Partial<SignatureStrokeWidths> | undefined,
): SignatureBounds | null {
  const normalized = getSignatureStrokeWidths(widths)
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const stroke of value) {
    for (const { x, y, r } of getCentreLine(stroke, normalized)) {
      minX = Math.min(minX, x - r)
      minY = Math.min(minY, y - r)
      maxX = Math.max(maxX, x + r)
      maxY = Math.max(maxY, y + r)
    }
  }
  if (minX === Infinity) {
    return null
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

// ---------------------------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------------------------

export interface SignatureExportLayout {
  /** The exported area in CSS pixels, the SVG's `viewBox`. */
  box: SignatureBounds
  /** The output size in pixels. */
  width: number
  height: number
  scale: number
  widths: SignatureStrokeWidths
  color: string
  background: string | undefined
  paths: string[]
}

/**
 * What an export draws, shared by the SVG and the raster exports: the box (the bounds plus
 * `padding`, or `0 0 width height` with `trim: false`), the output size at `scale`, the colours
 * and one path per stroke. `null` for an empty value.
 */
export function getSignatureExportLayout(
  value: SignaturePadValue,
  options: SignatureExportOptions = {},
): SignatureExportLayout | null {
  const widths = getSignatureStrokeWidths(options)
  const bounds = getSignatureBounds(value, widths)
  if (!bounds) {
    return null
  }
  const scale = options.scale != null && options.scale > 0 ? options.scale : 2
  let box: SignatureBounds
  if (options.trim === false && options.width != null && options.height != null) {
    box = { x: 0, y: 0, width: options.width, height: options.height }
  } else {
    const padding = options.padding ?? 0
    box = {
      x: bounds.x - padding,
      y: bounds.y - padding,
      width: bounds.width + padding * 2,
      height: bounds.height + padding * 2,
    }
  }
  box = {
    x: round(box.x, 100),
    y: round(box.y, 100),
    width: round(box.width, 100),
    height: round(box.height, 100),
  }
  return {
    box,
    width: box.width * scale,
    height: box.height * scale,
    scale,
    widths,
    color: options.color ?? '#000',
    background: options.background ?? (options.type === 'image/jpeg' ? '#fff' : undefined),
    paths: value
      .filter((stroke) => stroke.points.length > 0)
      .map((stroke) => getSignatureStrokePath(stroke, widths)),
  }
}

function escapeAttribute(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * An `svg` document of the strokes: a `viewBox` in CSS pixels, `width` and `height` at `scale`, one
 * `path` per stroke filled with `color`, and a `rect` of `background` when there is one. `''` for
 * an empty value.
 */
export function signatureToSVG(
  value: SignaturePadValue,
  options: SignatureExportOptions = {},
): string {
  const layout = getSignatureExportLayout(value, options)
  if (!layout) {
    return ''
  }
  const { box } = layout
  const x = formatNumber(box.x)
  const y = formatNumber(box.y)
  const width = formatNumber(box.width)
  const height = formatNumber(box.height)
  const fill = escapeAttribute(layout.color)
  const background = layout.background
    ? `<rect x="${x}" y="${y}" width="${width}" height="${height}" ` +
      `fill="${escapeAttribute(layout.background)}"/>`
    : ''
  const paths = layout.paths.map((d) => `<path fill="${fill}" d="${d}"/>`).join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}" ` +
    `width="${formatNumber(layout.width)}" height="${formatNumber(layout.height)}">` +
    `${background}${paths}</svg>`
  )
}

/** An SVG document as a percent-encoded `data:` URL; `''` for `''`. */
export function getSignatureSVGDataURL(svg: string) {
  return svg === '' ? '' : `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** The export type of a form `format`. */
export function getSignaturePadExportType(format: SignaturePadFormat): SignatureExportType {
  switch (format) {
    case 'jpeg':
      return 'image/jpeg'
    case 'webp':
      return 'image/webp'
    case 'svg':
      return 'image/svg+xml'
    default:
      return 'image/png'
  }
}

/** Whether the form value of `format` needs a canvas, so it is written after mount. */
export function isSignaturePadRasterFormat(format: SignaturePadFormat) {
  return format !== 'svg' && format !== 'json'
}

/**
 * The form value of the `svg` and `json` formats: the SVG as a data URL, or the strokes as JSON;
 * `''` while empty, and for a raster format (dom encodes those).
 */
export function getSignaturePadFormValue(
  value: SignaturePadValue,
  format: SignaturePadFormat,
  options: SignatureExportOptions = {},
): string {
  if (isSignatureEmpty(value)) {
    return ''
  }
  if (format === 'json') {
    return JSON.stringify(value)
  }
  if (format === 'svg') {
    return getSignatureSVGDataURL(signatureToSVG(value, { ...options, type: 'image/svg+xml' }))
  }
  return ''
}

// ---------------------------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------------------------

export interface SignatureHistorySnapshot {
  undo: readonly SignaturePadValue[]
  redo: readonly SignaturePadValue[]
}

/**
 * The undo and redo stacks: every change the pad makes pushes the previous value, a new step
 * empties the redo stack, and there is no size limit.
 */
export class SignatureHistory {
  private undoStack: SignaturePadValue[] = []
  private redoStack: SignaturePadValue[] = []

  get canUndo() {
    return this.undoStack.length > 0
  }

  get canRedo() {
    return this.redoStack.length > 0
  }

  /** Records a new step from `previous`; the redo stack is emptied. */
  push(previous: SignaturePadValue) {
    this.undoStack.push(previous)
    this.redoStack = []
  }

  /** The value before `current`, which goes on the redo stack; `undefined` when there is none. */
  undo(current: SignaturePadValue): SignaturePadValue | undefined {
    const previous = this.undoStack.pop()
    if (previous !== undefined) {
      this.redoStack.push(current)
    }
    return previous
  }

  /** The value undone last, `current` going back on the undo stack; `undefined` when none. */
  redo(current: SignaturePadValue): SignaturePadValue | undefined {
    const next = this.redoStack.pop()
    if (next !== undefined) {
      this.undoStack.push(current)
    }
    return next
  }

  clear() {
    this.undoStack = []
    this.redoStack = []
  }

  snapshot(): SignatureHistorySnapshot {
    return { undo: this.undoStack.slice(), redo: this.redoStack.slice() }
  }

  restore(snapshot: SignatureHistorySnapshot) {
    this.undoStack = snapshot.undo.slice()
    this.redoStack = snapshot.redo.slice()
  }
}

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

export type SignaturePadKeyAction = 'undo' | 'redo' | 'clear' | 'cancel-stroke' | 'none'

export interface SignaturePadKeyEvent {
  key: string
  ctrlKey?: boolean | undefined
  metaKey?: boolean | undefined
  shiftKey?: boolean | undefined
  altKey?: boolean | undefined
}

/**
 * What a key on the Control does: Ctrl+Z or Cmd+Z undoes; with Shift, or Ctrl+Y, redoes; Delete
 * or Backspace clears; Escape drops the stroke in progress, and is not handled otherwise.
 */
export function getSignaturePadKeyAction(
  event: SignaturePadKeyEvent,
  options: { drawing: boolean },
): SignaturePadKeyAction {
  if (event.key === 'Escape') {
    return options.drawing ? 'cancel-stroke' : 'none'
  }
  if (event.altKey) {
    return 'none'
  }
  const key = event.key.toLowerCase()
  const modifier = Boolean(event.ctrlKey || event.metaKey)
  if (modifier && key === 'z') {
    return event.shiftKey ? 'redo' : 'undo'
  }
  if (event.ctrlKey && !event.metaKey && !event.shiftKey && key === 'y') {
    return 'redo'
  }
  if (!modifier && (event.key === 'Delete' || event.key === 'Backspace')) {
    return 'clear'
  }
  return 'none'
}

// ---------------------------------------------------------------------------------------------
// Event details
// ---------------------------------------------------------------------------------------------

export type SignaturePadChangeReason =
  | typeof REASONS.draw
  | typeof REASONS.clearPress
  | typeof REASONS.undoPress
  | typeof REASONS.redoPress
  | typeof REASONS.keyboard
  | typeof REASONS.imperativeAction
  | typeof REASONS.formReset

export type SignaturePadChangeDetails = ChangeEventDetails<SignaturePadChangeReason>

export function createSignaturePadChangeDetails(
  reason: SignaturePadChangeReason,
  event?: Event | undefined,
  trigger?: Element | undefined,
): SignaturePadChangeDetails {
  return createChangeEventDetails(reason, event, trigger)
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface SignaturePadLabels {
  /** The Control's `aria-roledescription`. */
  roleDescription: string
  /** The state text while there are no strokes. */
  empty: string
  /** The state text while there are strokes. */
  signed: string
  /** Appended to the state text while `required`. */
  required: string
  /** Clear's `aria-label`. */
  clear: string
  /** Undo's `aria-label`. */
  undo: string
  /** Redo's `aria-label`. */
  redo: string
  /** Announced after a Clear. */
  cleared: string
  /** Announced after an Undo. */
  undone: string
  /** Announced after a Redo. */
  redone: string
}

export const DEFAULT_SIGNATURE_PAD_LABELS: SignaturePadLabels = {
  roleDescription: 'signature pad',
  empty: 'Empty',
  signed: 'Signed',
  required: 'Required',
  clear: 'Clear',
  undo: 'Undo',
  redo: 'Redo',
  cleared: 'Signature cleared',
  undone: 'Undone',
  redone: 'Redone',
}

/** `labels` over the defaults; an `undefined` entry is ignored. */
export function getSignaturePadLabels(
  labels: Partial<SignaturePadLabels> | undefined,
): SignaturePadLabels {
  const result = { ...DEFAULT_SIGNATURE_PAD_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof SignaturePadLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** The Control's state text: "Empty" or "Signed", then ", Required" while `required`. */
export function getSignaturePadStateText(options: {
  empty: boolean
  required: boolean
  labels: SignaturePadLabels
}) {
  const { labels } = options
  const text = options.empty ? labels.empty : labels.signed
  return options.required ? `${text}, ${labels.required}` : text
}

export type SignaturePadAction = 'clear' | 'undo' | 'redo'

/** The text announced after a Clear, an Undo or a Redo. */
export function getSignaturePadAnnouncement(
  action: SignaturePadAction,
  labels: SignaturePadLabels,
) {
  if (action === 'clear') {
    return labels.cleared
  }
  return action === 'undo' ? labels.undone : labels.redone
}

// ---------------------------------------------------------------------------------------------
// ARIA
// ---------------------------------------------------------------------------------------------

/**
 * The Control's ARIA: an `application` with the role description, named by the Field label and
 * described by the state text; a tab stop unless disabled; `aria-disabled` when disabled or
 * read-only. No `aria-required`, `aria-readonly` or `aria-keyshortcuts` (decision 49).
 */
export function getSignaturePadControlAriaProps(options: {
  labelId: string | undefined
  stateTextId: string | undefined
  disabled: boolean
  readOnly: boolean
  labels: SignaturePadLabels
}): Props {
  const props: Props = {
    role: 'application',
    tabIndex: options.disabled ? undefined : 0,
    'aria-roledescription': options.labels.roleDescription,
    'aria-labelledby': options.labelId,
    'aria-describedby': options.stateTextId,
  }
  if (options.disabled || options.readOnly) {
    props['aria-disabled'] = true
  }
  return props
}

/**
 * The name of Clear, Undo and Redo: `aria-label` from `labels` (or the app's) and, in a Field,
 * `aria-labelledby` its own id then the label's ("Clear Signature").
 */
export function getSignaturePadButtonAriaProps(options: {
  id: string | undefined
  labelId: string | undefined
  label: string
}): Props {
  const { id, labelId } = options
  return {
    id,
    'aria-label': options.label,
    'aria-labelledby': labelId && id ? `${id} ${labelId}` : undefined,
  }
}

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

/** The state of the Root, the Control, the Strokes and the Guide, without the Field's. */
export interface SignaturePadOwnState {
  empty: boolean
  drawing: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
}

export function getSignaturePadState(options: {
  value: SignaturePadValue
  drawing: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
}): SignaturePadOwnState {
  return {
    empty: isSignatureEmpty(options.value),
    drawing: options.drawing,
    disabled: options.disabled,
    readOnly: options.readOnly,
    required: options.required,
  }
}

/** The attributes of the Root, the Control, the Strokes and the Guide: the default mapping. */
export const signaturePadStateAttributes = {}

/** Whether Clear, Undo or Redo has nothing to do, or the pad takes no input. */
export function isSignaturePadActionUnavailable(options: {
  action: SignaturePadAction
  empty: boolean
  canUndo: boolean
  canRedo: boolean
  disabled: boolean
  readOnly: boolean
}) {
  if (options.disabled || options.readOnly) {
    return true
  }
  if (options.action === 'clear') {
    return options.empty
  }
  return options.action === 'undo' ? !options.canUndo : !options.canRedo
}
