import { getColorWheelThumbPosition, getColorWheelValueAtPointer } from './colorPicker'
import { fieldValidityMapping } from './field'
import type { StateAttributesMapping } from './props'
import { formatNumber } from './range'
import { getDecimalPrecision, roundValueToStep } from './slider'

/**
 * The pure decisions of AngleSlider (decision 56, `docs/design/log/angle-slider.md`): one value in
 * degrees in one turn, `[0, 360)`, 0 at the top and clockwise; the positions `step` apart with the
 * wrap at 0, the keys, the angle under a pointer, the text and the placement on the circle.
 * Nothing here reads the DOM.
 */

const TURN = 360

const DEGREE_FORMAT: Intl.NumberFormatOptions = {
  style: 'unit',
  unit: 'degree',
  unitDisplay: 'narrow',
}

/** Any number as degrees in `[0, 360)`; a non-finite number is `0`. */
export function normalizeAngle(value: number) {
  if (!Number.isFinite(value)) {
    return 0
  }
  const angle = ((value % TURN) + TURN) % TURN
  return angle === 0 ? 0 : angle
}

export interface AnglePositions {
  /** How many positions one turn holds: `0, step, 2·step, …` below 360. */
  count: number
  /** The last position, the input's `max`. */
  last: number
}

/** The positions of a turn for `step`. */
export function getAnglePositions(step: number): AnglePositions {
  const count = Math.max(1, Math.ceil(Number((TURN / step).toFixed(9))))
  return { count, last: Number(((count - 1) * step).toFixed(getDecimalPrecision(step))) }
}

/**
 * The nearest position to `angle` along the circle: the gap from the last position to 360 counts
 * as a gap to 0, and a tie goes clockwise.
 */
export function snapAngle(angle: number, step: number) {
  const normalized = normalizeAngle(angle)
  const { count } = getAnglePositions(step)
  const lowIndex = Math.min(Math.floor(normalized / step), count - 1)
  const low = lowIndex * step
  const high = lowIndex + 1 < count ? (lowIndex + 1) * step : TURN
  const nearest = normalized - low < high - normalized ? low : high
  return nearest >= TURN ? 0 : Number(nearest.toFixed(getDecimalPrecision(step)))
}

export interface AngleSliderKeyDownOptions {
  key: string
  shiftKey: boolean
  /** The current value, a position. */
  value: number
  step: number
  largeStep: number
}

/**
 * The value after a key on the input, or `null` for a key the slider does not handle. Right and
 * Up go clockwise, Left and Down back, in both directions; Shift and the Page keys move
 * `round(largeStep / step)` positions (at least one); everything wraps.
 */
export function getAngleSliderKeyDownValue(options: AngleSliderKeyDownOptions): number | null {
  const { key, shiftKey, value, step, largeStep } = options
  const { count } = getAnglePositions(step)
  const index = Math.round(value / step)
  const large = Math.max(1, Math.round(largeStep / step))
  let next: number
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      next = index + (shiftKey ? large : 1)
      break
    case 'ArrowLeft':
    case 'ArrowDown':
      next = index - (shiftKey ? large : 1)
      break
    case 'PageUp':
      next = index + large
      break
    case 'PageDown':
      next = index - large
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = count - 1
      break
    default:
      return null
  }
  next = ((next % count) + count) % count
  return Number((next * step).toFixed(getDecimalPrecision(step)))
}

export interface AngleSliderPointerOptions {
  center: { x: number; y: number }
  finger: { x: number; y: number }
  /** The angle between a press on the thumb and the value, subtracted from each later angle. */
  angleOffset?: number | undefined
  step: number
  largeStep: number
  /** Snaps to the nearest multiple of `largeStep` first (Shift held). */
  snapToLargeStep?: boolean | undefined
}

/** The position under a pointer, or `null` exactly at the centre, which has no angle. */
export function getAngleSliderValueAtPointer(options: AngleSliderPointerOptions): number | null {
  const { center, finger, angleOffset, step, largeStep, snapToLargeStep } = options
  if (finger.x === center.x && finger.y === center.y) {
    return null
  }
  let angle = getColorWheelValueAtPointer({ center, finger, angleOffset })
  if (snapToLargeStep) {
    angle = roundValueToStep(angle, largeStep, 0)
  }
  return snapAngle(angle, step)
}

/** `format` merged over the narrow degree unit: "90°" by default. */
export function getAngleSliderFormat(
  format: Intl.NumberFormatOptions | undefined,
): Intl.NumberFormatOptions {
  return { ...DEGREE_FORMAT, ...format }
}

/** The visible text of the value. */
export function formatAngleSliderValue(
  value: number,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
) {
  return formatNumber(value, locale, getAngleSliderFormat(format))
}

/** The default value text: the long unit ("90 degrees") while the merged style is `unit`. */
export function getAngleSliderValueText(
  value: number,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
) {
  const merged = getAngleSliderFormat(format)
  return formatNumber(
    value,
    locale,
    merged.style === 'unit' ? { ...merged, unitDisplay: 'long' } : merged,
  )
}

export interface AngleSliderAriaValueTextOptions {
  value: number
  locale: Intl.LocalesArgument | undefined
  format: Intl.NumberFormatOptions | undefined
  ariaValueText?: string | undefined
  getAriaValueText?: ((formattedValue: string, value: number) => string) | null | undefined
}

/** The input's `aria-valuetext`: `getAriaValueText`, then `aria-valuetext`, then the default. */
export function getAngleSliderAriaValueText(options: AngleSliderAriaValueTextOptions) {
  const { value, locale, format, ariaValueText, getAriaValueText } = options
  if (typeof getAriaValueText === 'function') {
    return getAriaValueText(formatAngleSliderValue(value, locale, format), value)
  }
  return ariaValueText ?? getAngleSliderValueText(value, locale, format)
}

export interface AngleSliderMarkerState {
  /** The marker is at the value. */
  active: boolean
  /** The marker lies on the arc from 0 to the value. */
  filled: boolean
}

export function getAngleSliderMarkerState(
  markerValue: number,
  value: number,
): AngleSliderMarkerState {
  return { active: markerValue === value, filled: markerValue <= value }
}

/** The Root's `--angle-slider-angle`, inherited by every part. */
export function getAngleSliderRootStyle(value: number): Record<string, string> {
  return { '--angle-slider-angle': `${value}deg` }
}

/** A layer the size of its box turned to the value, so a needle drawn at its top points at it. */
export function getAngleSliderIndicatorStyle(value: number): Record<string, string> {
  return { position: 'absolute', inset: '0px', rotate: `${value}deg`, pointerEvents: 'none' }
}

/** The place on the circle of the containing block at radius 50%, not mirrored in RTL. */
export function getAngleSliderThumbStyle(value: number): Record<string, string> {
  return { position: 'absolute', ...getColorWheelThumbPosition(value), translate: '-50% -50%' }
}

/** The Thumb's placement for the marker's own value and `--angle-slider-marker-angle`. */
export function getAngleSliderMarkerStyle(markerValue: number): Record<string, string> {
  return {
    ...getAngleSliderThumbStyle(markerValue),
    '--angle-slider-marker-angle': `${markerValue}deg`,
  }
}

export interface AngleSliderState {
  value: number
  dragging: boolean
  disabled: boolean
}

const nullMapping = () => null

/**
 * Every part's attributes: `data-dragging`, `data-disabled` and Field's validity; `value` maps to
 * none. The Marker's `active` and `filled` take the default `data-active` and `data-filled`.
 */
export const angleSliderStateAttributesMapping: StateAttributesMapping<
  AngleSliderState & { valid: boolean | null }
> = {
  value: nullMapping,
  ...fieldValidityMapping,
}

export const ANGLE_SLIDER_LABEL_WARNING =
  'AngleSlider: the slider has no accessible name, so screen readers announce a value without ' +
  'saying what it sets. Render an <AngleSlider.Label>, wrap it in a Field with a Field.Label, ' +
  'or pass `aria-label` or `aria-labelledby` to <AngleSlider.Thumb>.'
