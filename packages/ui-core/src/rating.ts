import { REASONS } from './events'
import { formatPaginationLabel } from './pagination'
import { formatNumber } from './range'

/**
 * The pure decisions of Rating and RatingDisplay: the grid of values (`step` is `1 / n`, n from 1
 * to 10, from `min` to `max`), rounding and clamping, the checked star, the fill of each star, the
 * value under a pointer, the keys, and the names. Values are counted internally in units of
 * `step` so that 0.1 steps add up exactly. Nothing here reads the DOM.
 */

/** The largest `n` of a `1 / n` step. */
export const RATING_MAX_DIVISIONS = 10

const EPSILON = 1e-9

export interface RatingScale {
  /** The number of stars. */
  max: number
  /** The smallest change, `1 / divisions`. */
  step: number
  /** The values per star. */
  divisions: number
  /** The smallest value that can be set. */
  min: number
}

export type RatingOrientation = 'horizontal' | 'vertical'

export type RatingFill = 'full' | 'partial' | 'empty'

export type RatingChangeReason =
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.clearPress
  | typeof REASONS.none

export type RatingPreviewChangeReason = typeof REASONS.pointer | typeof REASONS.none

/**
 * The allowed step nearest to `step` (1, 0.5, 1/3, 0.25, ... 0.1) and whether `step` was one
 * already. A step that is not a positive number is 1.
 */
export function getRatingStep(step: number): { step: number; divisions: number; valid: boolean } {
  if (!Number.isFinite(step) || step <= 0) {
    return { step: 1, divisions: 1, valid: false }
  }
  let divisions = 1
  for (let n = 2; n <= RATING_MAX_DIVISIONS; n += 1) {
    if (Math.abs(1 / n - step) < Math.abs(1 / divisions - step)) {
      divisions = n
    }
  }
  return {
    step: 1 / divisions,
    divisions,
    valid: Math.abs(1 / divisions - step) < EPSILON,
  }
}

/** The number of stars: an integer of at least 1. */
export function getRatingMax(max: number) {
  return Number.isFinite(max) && max >= 1 ? Math.floor(max) : 1
}

/** The value in units of the step, rounded to the nearest unit, ties up. */
function toUnits(value: number, divisions: number) {
  return Math.floor(value * divisions + 0.5 + EPSILON)
}

function clamp(value: number, low: number, high: number) {
  return Math.min(Math.max(value, low), high)
}

/** The scale of a Rating: its stars, its step and its smallest value (`step` by default). */
export function getRatingScale(options: {
  max: number
  step: number
  min?: number | null | undefined
}): RatingScale & { stepValid: boolean } {
  const { step, divisions, valid } = getRatingStep(options.step)
  const max = getRatingMax(options.max)
  const maxUnits = max * divisions
  const minUnits =
    options.min == null || !Number.isFinite(options.min)
      ? 1
      : clamp(toUnits(options.min, divisions), 1, maxUnits)
  return { max, step, divisions, min: minUnits / divisions, stepValid: valid }
}

function minUnitsOf(scale: RatingScale) {
  return Math.round(scale.min * scale.divisions)
}

/**
 * The value shown for `value`: rounded to the nearest value of the grid (ties up) and clamped to
 * `min`..`max`. `null`, `undefined` and a value that is not a number are no rating (`null`).
 */
export function normalizeRatingValue(
  value: number | null | undefined,
  scale: RatingScale,
): number | null {
  if (value == null || !Number.isFinite(value)) {
    return null
  }
  const units = clamp(
    toUnits(value, scale.divisions),
    minUnitsOf(scale),
    scale.max * scale.divisions,
  )
  return units / scale.divisions
}

/** Every value of the grid, from `min` to `max`. */
export function getRatingValues(scale: RatingScale) {
  const values: number[] = []
  for (let units = minUnitsOf(scale); units <= scale.max * scale.divisions; units += 1) {
    values.push(units / scale.divisions)
  }
  return values
}

/** The star that holds `value`: `ceil(value)`, so 2.5 is in star 3; `null` for no rating. */
export function getRatingCheckedItem(value: number | null) {
  return value == null || value <= 0 ? null : Math.ceil(value - EPSILON)
}

/**
 * How much of star `index` (1-based) `value` fills: `full` when `value >= index`, `partial` with
 * the fraction of the star between, `empty` otherwise. Serves RatingDisplay for any value too.
 */
export function getRatingItemFill(
  value: number | null,
  index: number,
): { fill: RatingFill; fraction: number } {
  const raw = value == null || !Number.isFinite(value) ? 0 : value - (index - 1)
  const fraction = clamp(Math.round(raw / EPSILON) * EPSILON, 0, 1)
  return { fill: fraction >= 1 ? 'full' : fraction <= 0 ? 'empty' : 'partial', fraction }
}

/** The fill fraction as the value of `--rating-item-fill`. */
export function formatRatingItemFill(fraction: number) {
  return `${Math.round(fraction * 10000) / 100}%`
}

/**
 * The value of a press or a hover at `fraction` (0 at the star's inline-start edge, 1 at its end)
 * of star `index`: `index - 1 + ceil(fraction / step) * step`, at least one step into the star
 * and at least `min`. A fraction that is not a number (a zero-size star) gives the whole star.
 */
export function getRatingValueAtFraction(options: {
  index: number
  fraction: number
  scale: RatingScale
}) {
  const { index, scale } = options
  const { divisions } = scale
  const fraction = Number.isFinite(options.fraction) ? clamp(options.fraction, 0, 1) : 1
  const steps = clamp(Math.ceil(fraction * divisions - EPSILON), 1, divisions)
  const units = clamp(
    (index - 1) * divisions + steps,
    minUnitsOf(scale),
    scale.max * scale.divisions,
  )
  return units / divisions
}

/**
 * Whether star `index` cannot be pressed or reached with the keys: the whole Rating is disabled,
 * the star is, it is past `max`, or every value in it is below `min`.
 */
export function isRatingItemDisabled(
  index: number,
  options: { scale: RatingScale; disabled: boolean; disabledItems: readonly number[] },
) {
  const { scale } = options
  return (
    options.disabled ||
    index < 1 ||
    index > scale.max ||
    index * scale.divisions < minUnitsOf(scale) ||
    options.disabledItems.includes(index)
  )
}

/** The values the keys can reach: the grid without the values of disabled stars. */
function getEnabledUnits(scale: RatingScale, disabledItems: readonly number[]) {
  const units: number[] = []
  const { divisions } = scale
  for (let unit = minUnitsOf(scale); unit <= scale.max * divisions; unit += 1) {
    if (!disabledItems.includes(Math.ceil(unit / divisions))) {
      units.push(unit)
    }
  }
  return units
}

export interface RatingKeyDownOptions {
  key: string
  /** The current value, normalized. */
  value: number | null
  scale: RatingScale
  orientation: RatingOrientation
  direction: 'ltr' | 'rtl'
  loopFocus: boolean
  allowClear: boolean
  disabledItems?: readonly number[] | undefined
}

/**
 * The value a key gives, or `undefined` when the key is not one of Rating's. Down and Right
 * (Left in RTL) raise the value by `step`, Up and Left lower it, the APG radio order; a vertical
 * Rating leaves Left and Right alone. They stop at `min` and `max` unless `loopFocus`, and skip the values of disabled stars. From no
 * rating, either arrow gives `min` (lowering wraps to `max` with `loopFocus`). Home gives `min`,
 * End `max`; a digit from 1 to `max` gives that whole value, and 0 clears with `allowClear`.
 */
export function getRatingKeyDownValue(options: RatingKeyDownOptions): number | null | undefined {
  const { key, value, scale, loopFocus } = options
  const { divisions } = scale
  const horizontal = options.orientation === 'horizontal'
  const rtl = options.direction === 'rtl'

  let action: 'next' | 'previous' | 'first' | 'last' | number
  if (horizontal && key === 'ArrowRight') {
    action = rtl ? 'previous' : 'next'
  } else if (horizontal && key === 'ArrowLeft') {
    action = rtl ? 'next' : 'previous'
  } else if (key === 'ArrowDown') {
    action = 'next'
  } else if (key === 'ArrowUp') {
    action = 'previous'
  } else if (key === 'Home') {
    action = 'first'
  } else if (key === 'End') {
    action = 'last'
  } else if (/^[0-9]$/.test(key)) {
    action = Number(key)
  } else {
    return undefined
  }

  const enabled = getEnabledUnits(scale, options.disabledItems ?? [])
  if (typeof action === 'number') {
    if (action === 0) {
      return options.allowClear ? null : undefined
    }
    return enabled.includes(action * divisions) ? action : undefined
  }
  if (enabled.length === 0) {
    return value
  }

  const first = enabled[0] / divisions
  const last = enabled[enabled.length - 1] / divisions
  if (action === 'first') {
    return first
  }
  if (action === 'last') {
    return last
  }
  if (value == null) {
    return action === 'previous' && loopFocus ? last : first
  }

  const current = toUnits(value, divisions)
  if (action === 'next') {
    const next = enabled.find((unit) => unit > current)
    return next != null ? next / divisions : loopFocus ? first : value
  }
  let previous: number | undefined
  for (const unit of enabled) {
    if (unit < current) {
      previous = unit
    }
  }
  return previous != null ? previous / divisions : loopFocus ? last : value
}

/**
 * The value of Space on star `index`: its whole value, or the current value when it is already in
 * that star; with `allowClear`, Space on the checked star clears.
 */
export function getRatingSelectValue(options: {
  index: number
  value: number | null
  allowClear: boolean
}) {
  if (getRatingCheckedItem(options.value) === options.index) {
    return options.allowClear ? null : options.value
  }
  return options.index
}

/**
 * The value of a press at `fraction` of star `index`; with `allowClear`, a press that gives the
 * current value clears.
 */
export function getRatingPressValue(options: {
  index: number
  fraction: number
  value: number | null
  scale: RatingScale
  allowClear: boolean
}) {
  const next = getRatingValueAtFraction(options)
  return options.allowClear && next === options.value ? null : next
}

/** The string the hidden input submits: the value, `''` for no rating. */
export function getRatingFormValue(value: number | null) {
  return value == null ? '' : String(value)
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/** The texts of Rating. `{value}` and `{max}` are replaced, formatted with `locale`. */
export interface RatingLabels {
  /** The `aria-label` of an Item. */
  item: string
  /** The `aria-label` of an Item whose value is exactly 1. */
  itemOne: string
  /** The `aria-label` of Clear. */
  clear: string
  /** The text of Value. */
  value: string
}

export const DEFAULT_RATING_LABELS: RatingLabels = {
  item: '{value} stars',
  itemOne: '{value} star',
  clear: 'Clear rating',
  value: '{value} out of {max}',
}

/** The texts of RatingDisplay. `{value}` and `{max}` are replaced, formatted with `locale`. */
export interface RatingDisplayLabels {
  /** The `aria-label` of the Root. */
  root: string
}

export const DEFAULT_RATING_DISPLAY_LABELS: RatingDisplayLabels = {
  root: 'Rated {value} out of {max}',
}

function mergeLabels<Labels extends object>(defaults: Labels, labels: Partial<Labels> | undefined) {
  const result = { ...defaults }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof Labels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value as Labels[keyof Labels]
      }
    }
  }
  return result
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getRatingLabels(labels: Partial<RatingLabels> | undefined): RatingLabels {
  return mergeLabels(DEFAULT_RATING_LABELS, labels)
}

export function getRatingDisplayLabels(
  labels: Partial<RatingDisplayLabels> | undefined,
): RatingDisplayLabels {
  return mergeLabels(DEFAULT_RATING_DISPLAY_LABELS, labels)
}

/** A number of a name, with up to two fraction digits: "2.5", "2,5" in German. */
export function formatRatingNumber(value: number, locale?: Intl.LocalesArgument) {
  return formatNumber(value, locale, { maximumFractionDigits: 2 })
}

/** Replaces `{value}` and `{max}` of the template with the numbers formatted with `locale`. */
export function formatRatingLabel(
  template: string,
  values: { value: number; max: number },
  locale?: Intl.LocalesArgument,
) {
  return formatPaginationLabel(template, {
    value: formatRatingNumber(values.value, locale),
    max: formatRatingNumber(values.max, locale),
  })
}

// ---------------------------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------------------------

export interface RatingInput {
  /** The value the application or the state holds, before rounding. */
  value: number | null | undefined
  /** The hover preview, before rounding; `null` while there is none. */
  previewValue?: number | null | undefined
  max: number
  step: number
  /** The smallest value; `step` when not given. */
  min?: number | null | undefined
  disabled: boolean
  readOnly: boolean
  required: boolean
  allowClear: boolean
  /** The stars that are disabled on their own. */
  disabledItems?: readonly number[] | undefined
  labels?: Partial<RatingLabels> | undefined
  locale?: Intl.LocalesArgument | undefined
}

export interface RatingModel {
  /** The value shown, on the grid; `null` for no rating. */
  value: number | null
  /** Whether the given value was off the grid or out of range and is shown rounded. */
  adjusted: boolean
  /** Whether `step` was an allowed one (`1 / n`, n from 1 to 10). */
  stepValid: boolean
  /** The hover preview, on the grid; `null` while there is none. */
  previewValue: number | null
  /** The preview, else the value: what the fill and Value show. */
  shownValue: number | null
  scale: RatingScale
  disabled: boolean
  readOnly: boolean
  required: boolean
  allowClear: boolean
  disabledItems: readonly number[]
  /** The star of the value. */
  checkedItem: number | null
  /** The star that holds the tab stop: the checked one, else the first enabled one. */
  tabStop: number | null
  labels: RatingLabels
  locale: Intl.LocalesArgument | undefined
}

const NO_ITEMS: readonly number[] = []

export function getRatingModel(input: RatingInput): RatingModel {
  const { stepValid, ...scale } = getRatingScale(input)
  const value = normalizeRatingValue(input.value, scale)
  const previewValue = normalizeRatingValue(input.previewValue, scale)
  const disabledItems = input.disabledItems ?? NO_ITEMS
  const checkedItem = getRatingCheckedItem(value)
  const itemOptions = { scale, disabled: input.disabled, disabledItems }

  let tabStop: number | null = null
  if (checkedItem != null && !isRatingItemDisabled(checkedItem, itemOptions)) {
    tabStop = checkedItem
  } else {
    for (let index = 1; index <= scale.max; index += 1) {
      if (!isRatingItemDisabled(index, itemOptions)) {
        tabStop = index
        break
      }
    }
  }

  return {
    value,
    adjusted: (input.value ?? null) !== value,
    stepValid,
    previewValue,
    shownValue: previewValue ?? value,
    scale,
    disabled: input.disabled,
    readOnly: input.readOnly,
    required: input.required,
    allowClear: input.allowClear,
    disabledItems,
    checkedItem,
    tabStop,
    labels: getRatingLabels(input.labels),
    locale: input.locale,
  }
}

/** The state `valueChangeAction` adds (decision 210). */
export interface RatingActionState {
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface RatingItemState {
  /** The star, 1-based. */
  index: number
  /** Whether the value is in this star. */
  checked: boolean
  disabled: boolean
  /** Whether this star holds the group's tab stop. */
  tabStop: boolean
  fill: RatingFill
  /** How much of the star the shown value fills, from 0 to 1. */
  fraction: number
  /** The star's name: the exact value on the checked star ("2.5 stars"), else its own. */
  label: string
}

export function getRatingItemState(model: RatingModel, index: number): RatingItemState {
  const checked = model.checkedItem === index
  const { fill, fraction } = getRatingItemFill(model.shownValue, index)
  const named = checked && model.value != null ? model.value : index
  return {
    index,
    checked,
    disabled: isRatingItemDisabled(index, model),
    tabStop: model.tabStop === index,
    fill,
    fraction,
    label: formatRatingLabel(
      named === 1 ? model.labels.itemOne : model.labels.item,
      { value: named, max: model.scale.max },
      model.locale,
    ),
  }
}

/** The text of Value for the shown value; empty for no rating. */
export function getRatingValueText(model: RatingModel) {
  if (model.shownValue == null) {
    return ''
  }
  return formatRatingLabel(
    model.labels.value,
    { value: model.shownValue, max: model.scale.max },
    model.locale,
  )
}

// ---------------------------------------------------------------------------------------------
// RatingDisplay
// ---------------------------------------------------------------------------------------------

export interface RatingDisplayInput {
  /** Any number, such as an average; clamped to 0..max. */
  value: number
  max: number
  labels?: Partial<RatingDisplayLabels> | undefined
  locale?: Intl.LocalesArgument | undefined
}

export interface RatingDisplayModel {
  value: number
  max: number
  labels: RatingDisplayLabels
  /** The image's name, "Rated 4.3 out of 5". */
  label: string
}

export function getRatingDisplayModel(input: RatingDisplayInput): RatingDisplayModel {
  const max = getRatingMax(input.max)
  const value = Number.isFinite(input.value) ? clamp(input.value, 0, max) : 0
  const labels = getRatingDisplayLabels(input.labels)
  return {
    value,
    max,
    labels,
    label: formatRatingLabel(labels.root, { value, max }, input.locale),
  }
}
