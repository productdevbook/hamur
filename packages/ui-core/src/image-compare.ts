import { clampValue, formatNumber } from './range'
import { getSliderKeyDownValue, getSliderValueAtPointer, roundValueToStep } from './slider'

/**
 * The pure decisions of ImageCompare (`docs/design/log/image-compare-research.md`, section 6): one
 * value, the share in percent of the Before layer that shows from the start edge (inline-start
 * when horizontal, the top when vertical), the clip of both layers from one custom property, the
 * keys, the value under a pointer and the value text. Nothing here reads the DOM.
 */

export type ImageCompareOrientation = 'horizontal' | 'vertical'

export const IMAGE_COMPARE_POSITION = '--image-compare-position'

const POSITION = `var(${IMAGE_COMPARE_POSITION})`
const REST = `calc(100% - ${POSITION})`

const PERCENT: Intl.NumberFormatOptions = { style: 'unit', unit: 'percent' }

/** Any number clamped to `0..100` and rounded to `step`; a non-finite number is `50`. */
export function getImageCompareValue(value: number | undefined, step: number) {
  if (value == null || !Number.isFinite(value)) {
    return 50
  }
  return clampValue(roundValueToStep(clampValue(value, 0, 100), step, 0), 0, 100)
}

export interface ImageCompareLayout {
  orientation: ImageCompareOrientation
  rtl: boolean
}

/**
 * The `clip-path` of each layer: Before shows from the start edge up to the position, After from
 * the position to the end edge. Both read the Root's custom property, so a value change writes
 * one property.
 */
export function getImageCompareClipPaths(layout: ImageCompareLayout) {
  if (layout.orientation === 'vertical') {
    return { before: `inset(0 0 ${REST} 0)`, after: `inset(${POSITION} 0 0 0)` }
  }
  return layout.rtl
    ? { before: `inset(0 0 0 ${REST})`, after: `inset(0 ${POSITION} 0 0)` }
    : { before: `inset(0 ${REST} 0 0)`, after: `inset(0 0 0 ${POSITION})` }
}

/** The Root: a grid the layers share one cell of, the position, and the axis the page may pan. */
export function getImageCompareRootStyle(
  value: number,
  orientation: ImageCompareOrientation,
  dragging: boolean,
): Record<string, string | undefined> {
  return {
    position: 'relative',
    display: 'grid',
    touchAction: orientation === 'vertical' ? 'pan-x pinch-zoom' : 'pan-y pinch-zoom',
    userSelect: dragging ? 'none' : undefined,
    WebkitUserSelect: dragging ? 'none' : undefined,
    [IMAGE_COMPARE_POSITION]: `${value}%`,
  }
}

/** A layer: the shared grid cell and its clip. */
export function getImageCompareLayerStyle(
  layer: 'before' | 'after',
  layout: ImageCompareLayout,
): Record<string, string> {
  return { gridArea: '1 / 1', clipPath: getImageCompareClipPaths(layout)[layer] }
}

// The shortest serializations, which CSSOM writes back: `-50%`, not `-50% 0`; `inset-inline`.
const along = (layout: ImageCompareLayout): Record<string, string> =>
  layout.orientation === 'vertical'
    ? { top: POSITION, translate: '0 -50%' }
    : { insetInlineStart: POSITION, translate: layout.rtl ? '50%' : '-50%' }

/** The Divider: at the position along the axis, across the whole cross axis. */
export function getImageCompareDividerStyle(layout: ImageCompareLayout): Record<string, string> {
  const cross: Record<string, string> =
    layout.orientation === 'vertical' ? { insetInline: '0' } : { top: '0', bottom: '0' }
  return { position: 'absolute', ...cross, ...along(layout) }
}

/** The Handle: at the position along the axis, centred on the cross axis. */
export function getImageCompareHandleStyle(layout: ImageCompareLayout): Record<string, string> {
  if (layout.orientation === 'vertical') {
    return { position: 'absolute', top: POSITION, left: '50%', translate: '-50% -50%' }
  }
  return {
    position: 'absolute',
    insetInlineStart: POSITION,
    top: '50%',
    translate: layout.rtl ? '50% -50%' : '-50% -50%',
  }
}

const VERTICAL_KEYS: Record<string, string> = {
  ArrowUp: 'ArrowDown',
  ArrowDown: 'ArrowUp',
  PageUp: 'PageDown',
  PageDown: 'PageUp',
}

export interface ImageCompareKeyDownOptions extends ImageCompareLayout {
  key: string
  shiftKey: boolean
  value: number
  step: number
  largeStep: number
}

/**
 * The value after a key on the input, or `null` for a key it does not handle. Horizontal, the
 * keys are the Slider's, Left and Right mirrored in RTL. Vertical, the value grows downward, so
 * Up and Down (and Page Up and Page Down) are swapped: the divider follows the arrow.
 */
export function getImageCompareKeyDownValue(options: ImageCompareKeyDownOptions): number | null {
  const vertical = options.orientation === 'vertical'
  return getSliderKeyDownValue({
    key: (vertical && VERTICAL_KEYS[options.key]) || options.key,
    shiftKey: options.shiftKey,
    rtl: !vertical && options.rtl,
    thumbValue: options.value,
    index: 0,
    values: [options.value],
    min: 0,
    max: 100,
    step: options.step,
    largeStep: options.largeStep,
    minStepsBetweenValues: 0,
  })
}

export interface ImageComparePointerOptions extends ImageCompareLayout {
  /** The Root's bounding rect. */
  rect: { width: number; height: number; top: number; bottom: number; left: number; right: number }
  finger: { x: number; y: number }
  /** The px distance along the axis between a press on the Handle and the Handle's centre. */
  offset: number
  step: number
}

/** The value under a pointer: the share of the Root from its start edge, rounded to `step`. */
export function getImageCompareValueAtPointer(options: ImageComparePointerOptions) {
  if (options.orientation === 'vertical') {
    const distance = options.finger.y - options.offset - options.rect.top
    return getImageCompareValue((distance / options.rect.height) * 100, options.step)
  }
  return getSliderValueAtPointer(
    {
      vertical: false,
      rtl: options.rtl,
      rect: options.rect,
      controlOffset: { start: 0, end: 0 },
      insetThumbOffset: 0,
      thumbCenterOffset: options.offset,
      finger: options.finger,
    },
    0,
    100,
    options.step,
  )
}

/** The visible form of the value, "50%", which `getAriaValueText` receives. */
export function formatImageCompareValue(value: number, locale: Intl.LocalesArgument | undefined) {
  return formatNumber(value, locale, PERCENT)
}

/** The default value text, with the unit spelled: "50 percent". */
export function getImageCompareValueText(value: number, locale: Intl.LocalesArgument | undefined) {
  return formatNumber(value, locale, { ...PERCENT, unitDisplay: 'long' })
}

export interface ImageCompareAriaValueTextOptions {
  value: number
  locale: Intl.LocalesArgument | undefined
  ariaValueText?: string | undefined
  getAriaValueText?: ((formattedValue: string, value: number) => string) | null | undefined
}

/** The input's `aria-valuetext`: `getAriaValueText`, then `aria-valuetext`, then the default. */
export function getImageCompareAriaValueText(options: ImageCompareAriaValueTextOptions) {
  const { value, locale, ariaValueText, getAriaValueText } = options
  if (typeof getAriaValueText === 'function') {
    return getAriaValueText(formatImageCompareValue(value, locale), value)
  }
  return ariaValueText ?? getImageCompareValueText(value, locale)
}

export const IMAGE_COMPARE_LABEL_WARNING =
  'ImageCompare: the slider has no accessible name, so screen readers announce a value without ' +
  'saying what it compares. Pass `aria-label` or `aria-labelledby` to <ImageCompare.Handle>, ' +
  'for example the id of a <figcaption>.'
