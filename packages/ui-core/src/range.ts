import { styleToString } from './props'
import type { Props } from './props'

/** Shared by the range-like display parts (Progress, Meter). */

export function clampValue(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max))
}

export function valueToPercent(value: number, min: number, max: number) {
  return ((value - min) * 100) / (max - min)
}

/**
 * The value as a `0`-`100` percentage of the range. `clamp` handles infinity, but NaN (for
 * example `min === max`) needs an explicit fallback.
 */
export function getRangePercentage(value: number, min: number, max: number) {
  const raw = valueToPercent(value, min, max)
  return clampValue(Number.isNaN(raw) ? 0 : raw, 0, 100)
}

const formatters = new Map<string, Intl.NumberFormat>()

export function getFormatter(
  locale: Intl.LocalesArgument | undefined,
  options?: Intl.NumberFormatOptions,
) {
  const localeKey = Array.isArray(locale)
    ? locale.map(String)
    : locale == null
      ? null
      : String(locale)
  const key = JSON.stringify({ locale: localeKey, options })
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale as Intl.LocalesArgument, options)
    formatters.set(key, formatter)
  }
  return formatter
}

/** Formats a number with `Intl.NumberFormat`; an unknown value is the empty string. */
export function formatNumber(
  value: number | null,
  locale?: Intl.LocalesArgument,
  options?: Intl.NumberFormatOptions,
) {
  if (value == null) {
    return ''
  }
  return getFormatter(locale, options).format(value)
}

/**
 * Formats the value with `format` when provided, otherwise as a percentage of the range.
 * Returns an empty string while the value is unknown.
 */
export function formatRangeValue(
  value: number | null,
  percentageValue: number | null,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
) {
  if (value == null || percentageValue == null) {
    return ''
  }
  return format
    ? getFormatter(locale, format).format(value)
    : getFormatter(locale, { style: 'percent' }).format(percentageValue / 100)
}

export interface RangeAriaOptions {
  role: 'meter' | 'progressbar'
  min: number
  max: number
  /** The clamped value; omitted while it is unknown. */
  now: number | undefined
  valueText: string
  labelId: string | undefined
}

/** The ARIA attributes of a range root. */
export function getRangeRootProps(options: RangeAriaOptions): Props {
  return {
    'aria-labelledby': options.labelId,
    'aria-valuemax': options.max,
    'aria-valuemin': options.min,
    'aria-valuenow': options.now,
    'aria-valuetext': options.valueText,
    role: options.role,
  }
}

/** The props of a range label. */
export function getRangeLabelProps(id: string | undefined): Props {
  return { id, role: 'presentation' }
}

/** The inline style of a range indicator; empty while the percentage is unknown. */
export function getRangeIndicatorStyle(percentageValue: number | null | undefined) {
  return percentageValue == null
    ? {}
    : { insetInlineStart: 0, height: 'inherit', width: `${percentageValue}%` }
}

/** The indicator style as a slot's `style` attribute; absent while the percentage is unknown. */
export function getRangeIndicatorStyleText(percentageValue: number | null | undefined) {
  return percentageValue == null
    ? undefined
    : styleToString(getRangeIndicatorStyle(percentageValue))
}

/**
 * The locale a range part formats with: the given one, else `en-US` until the renderer reports
 * hydration (the server cannot know the visitor's, so the server markup and the hydrating render
 * agree), then the runtime's.
 */
export function getRangeLocale(locale: Intl.LocalesArgument | undefined, hydrated: boolean) {
  return locale ?? (hydrated ? undefined : 'en-US')
}

/** The props of a range value text: hidden from assistive technology, the root announces it. */
export function getRangeValueProps(children: unknown): Props {
  return { 'aria-hidden': true, children }
}

/** Forces NVDA to read the label: https://github.com/mui/base-ui/issues/4184 */
export const RANGE_PRESENTATION_TEXT = 'x'
