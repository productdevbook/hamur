import {
  compareDates,
  formatMonth,
  formatYear,
  getDaysInMonth,
  getYearOf,
  isValidMonth,
  isValidYear,
  parseDate,
  parseMonth,
  parseYear,
} from './date'
import type { DateString } from './date'
import { durationToMilliseconds } from './duration'
import { fieldValidityMapping } from './field'
import type { Props } from './props'

/**
 * The segment engine of DateField, TimeField, DateTimeField and their siblings. Values are strings (`'2026-11-07'`,
 * `'14:30'`, `'2026-11-07T14:30'`); the field edits `FieldParts`, one number per segment, and a
 * value exists only when every segment the field has is filled and the date is real.
 *
 * Nothing here reads the clock or the DOM: the starting point of an empty segment is a parameter.
 */

export type DateFieldKind = 'date' | 'time' | 'datetime' | 'month' | 'year' | 'duration'

export type DateFieldAutoComplete = 'off' | 'bday' | 'cc-exp'

export function fieldKindHasTime(kind: DateFieldKind) {
  return kind === 'time' || kind === 'datetime'
}

export function isFieldUnitKind(kind: DateFieldKind): kind is 'month' | 'year' {
  return kind === 'month' || kind === 'year'
}

/** `'14:30'`, `'14:30:15'` or `'14:30:15.250'`. */
export type TimeString = `${number}:${number}` | `${number}:${number}:${number}`

/** `'2026-11-07T14:30'`, with seconds and milliseconds as in `TimeString`. */
export type DateTimeString = `${number}-${number}-${number}T${number}:${number}${string}`

export type TimeGranularity = 'hour' | 'minute' | 'second' | 'millisecond'

export type FieldSegmentType =
  | 'year'
  | 'month'
  | 'day'
  | 'hour'
  | 'minute'
  | 'second'
  | 'millisecond'
  | 'dayPeriod'
  | 'literal'

export type FieldEditableType = Exclude<FieldSegmentType, 'literal'>

/**
 * What the user has typed, one number per segment, `null` for an empty one. `hour` is the number
 * the segment shows (1 to 12 in a 12-hour cycle, 0 to 23 in a 24-hour one); `dayPeriod` is 0 for
 * AM and 1 for PM.
 */
export interface FieldParts {
  year: number | null
  month: number | null
  day: number | null
  hour: number | null
  minute: number | null
  second: number | null
  millisecond: number | null
  dayPeriod: number | null
}

/** Why a field reports a change. */
export type FieldChangeReason = 'type' | 'step' | 'paste' | 'clear' | 'blur'

/** The Field's validity attributes on the root. */
export const dateFieldStateAttributes = fieldValidityMapping

export const FIELD_TYPES: readonly FieldEditableType[] = [
  'year',
  'month',
  'day',
  'hour',
  'minute',
  'second',
  'millisecond',
  'dayPeriod',
]

export function emptyFieldParts(): FieldParts {
  return {
    year: null,
    month: null,
    day: null,
    hour: null,
    minute: null,
    second: null,
    millisecond: null,
    dayPeriod: null,
  }
}

/** The English texts the field adds. `{type}` is not used: each segment has its own name. */
export interface DateFieldLabels {
  year: string
  month: string
  day: string
  hour: string
  minute: string
  second: string
  millisecond: string
  dayPeriod: string
  /** The `aria-valuetext` of a segment without a value. */
  empty: string
  /** The `aria-label` of the Clear button. */
  clear: string
  /** The message of the hidden input while some segments are empty (native validation). */
  incomplete: string
  /** The message of the hidden input when the value is outside `min` and `max`. */
  outOfRange: string
  /** The AM and PM strings, when the locale's are not wanted. */
  am: string
  pm: string
}

export const DEFAULT_FIELD_LABELS: DateFieldLabels = {
  year: 'year',
  month: 'month',
  day: 'day',
  hour: 'hour',
  minute: 'minute',
  second: 'second',
  millisecond: 'millisecond',
  dayPeriod: 'AM/PM',
  empty: 'Empty',
  clear: 'Clear',
  incomplete: 'Please fill in every part of the value.',
  outOfRange: 'The value is outside the allowed range.',
  am: '',
  pm: '',
}

// ---------------------------------------------------------------------------------------------
// Value strings
// ---------------------------------------------------------------------------------------------

export interface TimeParts {
  hour: number
  minute: number
  second: number
  millisecond: number
}

const TIME_PATTERN = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/

/** Parses `HH:MM`, `HH:MM:SS` and `HH:MM:SS.m` to `.mmm`. `null` for anything else. */
export function parseTime(value: unknown): TimeParts | null {
  if (typeof value !== 'string') {
    return null
  }
  const match = TIME_PATTERN.exec(value)
  if (!match) {
    return null
  }
  const hour = Number(match[1])
  const minute = Number(match[2])
  const second = match[3] === undefined ? 0 : Number(match[3])
  const millisecond = match[4] === undefined ? 0 : Number(match[4].padEnd(3, '0'))
  if (hour > 23 || minute > 59 || second > 59) {
    return null
  }
  return { hour, minute, second, millisecond }
}

const pad = (value: number, length: number) => String(value).padStart(length, '0')

/** The canonical string of a time at a granularity: `HH:00`, `HH:MM`, `HH:MM:SS` or `HH:MM:SS.mmm`. */
export function formatTime(time: TimeParts, granularity: TimeGranularity = 'minute'): TimeString {
  const base = `${pad(time.hour, 2)}:${pad(granularity === 'hour' ? 0 : time.minute, 2)}`
  if (granularity === 'second') {
    return `${base}:${pad(time.second, 2)}` as TimeString
  }
  if (granularity === 'millisecond') {
    return `${base}:${pad(time.second, 2)}.${pad(time.millisecond, 3)}` as TimeString
  }
  return base as TimeString
}

export function isValidTime(value: unknown): value is TimeString {
  return parseTime(value) !== null
}

/** The time of day in milliseconds. Two time strings are equal when this is. */
export function timeToMilliseconds(time: TimeParts) {
  return ((time.hour * 60 + time.minute) * 60 + time.second) * 1000 + time.millisecond
}

/** Compares two time strings by their parsed value (`'14:30'` equals `'14:30:00.000'`). */
export function compareTimes(a: string, b: string) {
  const first = parseTime(a)
  const second = parseTime(b)
  if (!first || !second) {
    return 0
  }
  return Math.sign(timeToMilliseconds(first) - timeToMilliseconds(second))
}

export interface DateTimeParts extends TimeParts {
  year: number
  month: number
  day: number
}

/** Parses `YYYY-MM-DDTHH:MM[:SS[.mmm]]`; HTML's space instead of `T` is accepted. */
export function parseDateTime(value: unknown): DateTimeParts | null {
  if (typeof value !== 'string') {
    return null
  }
  const split = value.search(/[T ]/)
  if (split < 0) {
    return null
  }
  const date = parseDate(value.slice(0, split))
  const time = parseTime(value.slice(split + 1))
  return date && time ? { ...date, ...time } : null
}

export function isValidDateTime(value: unknown): value is DateTimeString {
  return parseDateTime(value) !== null
}

export function formatDateTimeParts(
  parts: DateTimeParts,
  granularity: TimeGranularity = 'minute',
): DateTimeString {
  return `${pad(parts.year, 4)}-${pad(parts.month, 2)}-${pad(parts.day, 2)}T${formatTime(parts, granularity)}` as DateTimeString
}

// ---------------------------------------------------------------------------------------------
// Configuration: segment order, literals, cycle and granularity from the locale
// ---------------------------------------------------------------------------------------------

export interface FieldConfigInput {
  kind: Exclude<DateFieldKind, 'duration'>
  locale?: string | undefined
  hourCycle?: 12 | 24 | undefined
  granularity?: TimeGranularity | undefined
  /** Days for a date, seconds for a time. */
  step?: number | undefined
  forceLeadingZeros?: boolean | undefined
}

export interface FieldLayoutItem {
  type: FieldSegmentType
  /** The literal's text. */
  text: string
}

export interface FieldConfig {
  kind: DateFieldKind
  locale: string
  hourCycle: 12 | 24
  /** `'day'` for a date, `'month'` or `'year'` for those kinds; otherwise the finest time segment shown. */
  granularity: 'day' | 'month' | 'year' | TimeGranularity
  /**
   * The native `step`: days for a date, seconds for a time or a duration; `null` when it is the
   * default, or when no segment of a duration can move by it.
   */
  step: number | null
  /** The size of one arrow key press in each segment. */
  increments: Record<FieldEditableType, number>
  /** Every segment and literal in visual order. */
  layout: FieldLayoutItem[]
  /** The editable segments in visual order. */
  types: FieldEditableType[]
  /** Whether a segment is shown with a leading zero. */
  pad: Record<FieldEditableType, number>
  /** The AM and PM strings. */
  periods: [string, string]
  /** What a kind that is not a point in time does its own way (`resolveDurationFieldConfig`). */
  rules?: FieldRules | undefined
}

/**
 * The parts of the engine a quantity replaces: its value string, its limits and its words. An empty
 * segment of it counts as 0 once another one is filled.
 */
export interface FieldRules {
  /** The segment that stops at its ends instead of wrapping. */
  stops: FieldEditableType
  /** The number that tells when `stops` is full while typing. A larger one is kept, not restarted. */
  typingMax: number
  /** The parts of a value string, finer numbers than the segments show included. */
  partsFromValue(value: unknown): FieldParts | null
  valueFromParts(parts: FieldParts): string | null
  getBounds(type: FieldEditableType): { min: number; max: number }
  /** The layout with the literals of the current numbers; the items never change place. */
  getLayout(parts: FieldParts): FieldLayoutItem[]
  parsePasted(text: string): FieldParts | null
  /** The text of a whole value, for the group's name. */
  formatValue(value: string): string
  /** The `aria-valuetext` of a filled segment. */
  formatSegment(type: FieldEditableType, value: number): string
}

const formatterCache = new Map<string, Intl.DateTimeFormat>()

function getDateTimeFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
    } catch {
      formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options })
    }
    formatterCache.set(key, formatter)
  }
  return formatter
}

/** The cycle the locale uses when `hourCycle` is not given. */
export function getLocaleHourCycle(locale: string): 12 | 24 {
  const cycle = getDateTimeFormatter(locale, { hour: 'numeric' }).resolvedOptions().hourCycle
  return cycle === 'h11' || cycle === 'h12' ? 12 : 24
}

const SAMPLE = Date.UTC(2026, 0, 5, 5, 6, 7, 250)

/** The granularity a `step` (seconds) needs when none is given. */
export function granularityFromStep(step: number | undefined): TimeGranularity {
  if (step === undefined || !(step > 0)) {
    return 'minute'
  }
  if (!Number.isInteger(step)) {
    return 'millisecond'
  }
  return step % 60 === 0 ? (step % 3600 === 0 && step >= 3600 ? 'hour' : 'minute') : 'second'
}

/** Whether a time field with this granularity shows seconds (or finer). */
export function granularityShows(
  granularity: TimeGranularity,
  type: 'minute' | 'second' | 'millisecond',
) {
  const rank = { hour: 0, minute: 1, second: 2, millisecond: 3 }
  return rank[granularity] >= rank[type]
}

export function resolveFieldConfig(input: FieldConfigInput): FieldConfig {
  const locale = input.locale ?? 'en-US'
  const { kind } = input
  const hasTime = fieldKindHasTime(kind)
  const hourCycle = input.hourCycle ?? getLocaleHourCycle(locale)
  const timeGranularity: TimeGranularity = hasTime
    ? (input.granularity ?? granularityFromStep(input.step))
    : 'minute'
  const options: Intl.DateTimeFormatOptions = { calendar: 'gregory' }
  if (kind === 'month') {
    Object.assign(options, { year: 'numeric', month: '2-digit' })
  } else if (kind === 'year') {
    options.year = 'numeric'
  } else if (kind !== 'time') {
    Object.assign(options, { year: 'numeric', month: '2-digit', day: '2-digit' })
  }
  if (hasTime) {
    Object.assign(options, {
      hour: '2-digit',
      hourCycle: hourCycle === 12 ? 'h12' : 'h23',
    })
    if (timeGranularity !== 'hour') {
      options.minute = '2-digit'
    }
    if (timeGranularity === 'second' || timeGranularity === 'millisecond') {
      options.second = '2-digit'
    }
    if (timeGranularity === 'millisecond') {
      options.fractionalSecondDigits = 3
    }
  }
  const formatter = getDateTimeFormatter(locale, options)
  const layout: FieldLayoutItem[] = []
  for (const part of formatter.formatToParts(SAMPLE)) {
    let type: FieldSegmentType | null = null
    if (part.type === 'literal') {
      type = 'literal'
    } else if (part.type === 'fractionalSecond') {
      type = 'millisecond'
    } else if ((FIELD_TYPES as readonly string[]).includes(part.type)) {
      type = part.type as FieldEditableType
    }
    if (type === null) {
      continue
    }
    const last = layout[layout.length - 1]
    if (type === 'literal' && last?.type === 'literal') {
      last.text += part.value
    } else {
      layout.push({ type, text: type === 'literal' ? part.value : '' })
    }
  }
  if (hasTime && hourCycle === 12 && !layout.some((item) => item.type === 'dayPeriod')) {
    layout.push({ type: 'literal', text: ' ' }, { type: 'dayPeriod', text: '' })
  }
  const types = layout
    .filter((item) => item.type !== 'literal')
    .map((item) => item.type) as FieldEditableType[]

  // Leading zeros: what the locale's own numeric patterns do, unless forced.
  const numeric = getDateTimeFormatter(locale, {
    calendar: 'gregory',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    hourCycle: hourCycle === 12 ? 'h12' : 'h23',
  }).formatToParts(SAMPLE)
  const padded = (type: string) =>
    (numeric.find((part) => part.type === type)?.value.length ?? 1) >= 2 ? 2 : 1
  const force = input.forceLeadingZeros
  const pads: Record<FieldEditableType, number> = {
    year: 4,
    month: force === undefined ? padded('month') : force ? 2 : 1,
    day: force === undefined ? padded('day') : force ? 2 : 1,
    hour: force === undefined ? padded('hour') : force ? 2 : 1,
    minute: 2,
    second: 2,
    millisecond: 3,
    dayPeriod: 0,
  }

  const periodFormatter = getDateTimeFormatter(locale, {
    hour: 'numeric',
    hourCycle: 'h12',
    calendar: 'gregory',
  })
  const period = (hour: number) =>
    periodFormatter
      .formatToParts(Date.UTC(2026, 0, 5, hour))
      .find((part) => part.type === 'dayPeriod')?.value ?? (hour < 12 ? 'AM' : 'PM')

  // The native step and what an arrow key moves by.
  const increments: Record<FieldEditableType, number> = {
    year: 1,
    month: 1,
    day: 1,
    hour: 1,
    minute: 1,
    second: 1,
    millisecond: 1,
    dayPeriod: 1,
  }
  let step: number | null = null
  if (input.step !== undefined && input.step > 0) {
    step = input.step
    if (hasTime) {
      if (step >= 3600 && step % 3600 === 0 && step < 86400) {
        increments.hour = step / 3600
      } else if (step >= 60 && step % 60 === 0 && step < 3600) {
        increments.minute = step / 60
      } else if (step < 60 && Number.isInteger(step)) {
        increments.second = step
      } else if (step < 1) {
        increments.millisecond = Math.round(step * 1000)
      }
    }
  } else if (hasTime && timeGranularity !== 'minute') {
    step = timeGranularity === 'hour' ? 3600 : timeGranularity === 'second' ? 1 : 0.001
  }
  if (step === 60 && hasTime) {
    step = null
  }
  if (!hasTime && step === 1) {
    step = null
  }

  return {
    kind,
    locale,
    hourCycle,
    granularity: hasTime ? timeGranularity : kind === 'month' || kind === 'year' ? kind : 'day',
    step,
    increments,
    layout,
    types,
    pad: pads,
    periods: [period(1), period(13)],
  }
}

// ---------------------------------------------------------------------------------------------
// Digits and names
// ---------------------------------------------------------------------------------------------

/** Any script's decimal digits and the full-width forms to ASCII. */
export function toAsciiDigits(text: string) {
  return text.normalize('NFKC').replace(/\p{Nd}/gu, (char) => {
    const code = char.codePointAt(0)!
    let start = code
    while (/^\p{Nd}$/u.test(String.fromCodePoint(start - 1))) {
      start -= 1
    }
    return String((code - start) % 10)
  })
}

const numberFormatterCache = new Map<string, Intl.NumberFormat>()

/** `5` as `05` in the locale's digits (`٠٥` for `ar-EG`). */
export function formatFieldNumber(locale: string, value: number, length: number) {
  const key = `${locale}|${length}`
  let formatter = numberFormatterCache.get(key)
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat(locale, {
        useGrouping: false,
        minimumIntegerDigits: length,
      })
    } catch {
      formatter = new Intl.NumberFormat('en-US', {
        useGrouping: false,
        minimumIntegerDigits: length,
      })
    }
    numberFormatterCache.set(key, formatter)
  }
  return formatter.format(value)
}

const monthNameCache = new Map<string, string[]>()

/** The 12 month names of a locale in lower case. */
export function getMonthNames(locale: string): string[] {
  let names = monthNameCache.get(locale)
  if (!names) {
    const formatter = getDateTimeFormatter(locale, { month: 'long', calendar: 'gregory' })
    names = Array.from({ length: 12 }, (_, index) =>
      formatter.format(Date.UTC(2026, index, 15)).toLocaleLowerCase(locale),
    )
    monthNameCache.set(locale, names)
  }
  return names
}

const shortMonthNameCache = new Map<string, string[]>()

function getShortMonthNames(locale: string): string[] {
  let names = shortMonthNameCache.get(locale)
  if (!names) {
    const formatter = getDateTimeFormatter(locale, { month: 'short', calendar: 'gregory' })
    names = Array.from({ length: 12 }, (_, index) =>
      formatter
        .format(Date.UTC(2026, index, 15))
        .toLocaleLowerCase(locale)
        .replace(/[.\s]/g, ''),
    )
    shortMonthNameCache.set(locale, names)
  }
  return names
}

function getMonthLongName(locale: string, month: number) {
  return getDateTimeFormatter(locale, { month: 'long', calendar: 'gregory' }).format(
    Date.UTC(2026, month - 1, 15),
  )
}

/** Localized names of the segments: `labels`, else `Intl.DisplayNames` (not for English), else English. */
export function getSegmentLabel(
  locale: string,
  type: FieldEditableType,
  labels: Partial<DateFieldLabels> | undefined,
): string {
  const given = labels?.[type]
  if (given) {
    return given
  }
  if (!/^en(-|$)/i.test(locale) && type !== 'millisecond') {
    try {
      const name = new Intl.DisplayNames(locale, { type: 'dateTimeField' }).of(type)
      if (name) {
        return name
      }
    } catch {
      // Unsupported: the English text below.
    }
  }
  return DEFAULT_FIELD_LABELS[type]
}

// ---------------------------------------------------------------------------------------------
// Parts and values
// ---------------------------------------------------------------------------------------------

function toDisplayHour(config: FieldConfig, hour24: number) {
  return config.hourCycle === 12 ? hour24 % 12 || 12 : hour24
}

/** The parts of a value string, `null` when it is not a valid value of the field's kind. */
export function partsFromValue(config: FieldConfig, value: unknown): FieldParts | null {
  if (config.rules) {
    return config.rules.partsFromValue(value)
  }
  const parts = emptyFieldParts()
  if (config.kind === 'month') {
    const month = isValidMonth(value) ? parseMonth(value) : null
    if (!month || month.year > 9999) {
      return null
    }
    parts.year = month.year
    parts.month = month.month
    return parts
  }
  if (config.kind === 'year') {
    const year = isValidYear(value) ? parseYear(value) : null
    if (year === null || year > 9999) {
      return null
    }
    parts.year = year
    return parts
  }
  const time =
    config.kind === 'date' ? null : config.kind === 'time' ? parseTime(value) : parseDateTime(value)
  if (config.kind !== 'time') {
    const date =
      config.kind === 'date'
        ? parseDate(value)
        : typeof value === 'string'
          ? parseDate(value.slice(0, 10))
          : null
    if (!date || (config.kind === 'datetime' && !time) || date.year > 9999) {
      return null
    }
    parts.year = date.year
    parts.month = date.month
    parts.day = date.day
  }
  if (config.kind !== 'date') {
    if (!time) {
      return null
    }
    parts.hour = toDisplayHour(config, time.hour)
    parts.minute = time.minute
    parts.second = time.second
    parts.millisecond = time.millisecond
    if (config.hourCycle === 12) {
      parts.dayPeriod = time.hour >= 12 ? 1 : 0
    }
  }
  return parts
}

/** Every segment the field shows is filled, or one of a quantity's. */
export function isFieldComplete(config: FieldConfig, parts: FieldParts) {
  if (config.rules) {
    return isFieldStarted(config, parts)
  }
  return config.types.every((type) => parts[type] !== null)
}

/** Some segment is filled. */
export function isFieldStarted(config: FieldConfig, parts: FieldParts) {
  return config.types.some((type) => parts[type] !== null)
}

/** Leaving a quantity: its empty segments become the 0 they count as, once one is filled. */
export function fillFieldParts(config: FieldConfig, parts: FieldParts): FieldParts {
  if (!config.rules || !isFieldStarted(config, parts)) {
    return parts
  }
  const next = { ...parts }
  for (const type of config.types) {
    next[type] ??= 0
  }
  return next
}

/** An edit of a quantity drops the numbers finer than its segments, which a value can bring. */
export function dropHiddenParts(config: FieldConfig, parts: FieldParts): FieldParts {
  if (!config.rules) {
    return parts
  }
  const next = emptyFieldParts()
  for (const type of config.types) {
    next[type] = parts[type]
  }
  return next
}

function getHour24(config: FieldConfig, parts: FieldParts) {
  if (config.hourCycle === 12) {
    return ((parts.hour ?? 0) % 12) + (parts.dayPeriod ?? 0) * 12
  }
  return parts.hour ?? 0
}

/**
 * The canonical value string of complete parts, `null` when a segment is empty or the date is not
 * real. Only the segments the granularity shows count: finer ones are 0.
 */
export function valueFromParts(config: FieldConfig, parts: FieldParts): string | null {
  if (config.rules) {
    return config.rules.valueFromParts(parts)
  }
  if (!isFieldComplete(config, parts)) {
    return null
  }
  if (isFieldUnitKind(config.kind)) {
    const year = parts.year as number
    if (year < 1 || year > 9999) {
      return null
    }
    return config.kind === 'year' ? formatYear(year) : formatMonth({ year, month: parts.month! })
  }
  const granularity = toTimeGranularity(config)
  const time: TimeParts = {
    hour: config.kind === 'date' ? 0 : getHour24(config, parts),
    minute: granularityShows(granularity, 'minute') ? (parts.minute ?? 0) : 0,
    second: granularityShows(granularity, 'second') ? (parts.second ?? 0) : 0,
    millisecond: granularityShows(granularity, 'millisecond') ? (parts.millisecond ?? 0) : 0,
  }
  if (config.kind === 'time') {
    return formatTime(time, granularity)
  }
  const { year, month, day } = parts as { year: number; month: number; day: number }
  if (year < 1 || year > 9999 || !parseDate(`${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`)) {
    return null
  }
  const date = `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`
  return config.kind === 'date' ? date : `${date}T${formatTime(time, granularity)}`
}

/** A value in any accepted form as the field's canonical string; `null` when it is not valid. */
export function normalizeFieldValue(config: FieldConfig, value: unknown): string | null {
  if (config.kind === 'year' && typeof value === 'number' && Number.isInteger(value)) {
    return normalizeFieldValue(config, formatYear(value))
  }
  const parts = partsFromValue(config, value)
  if (!parts) {
    return null
  }
  if (config.rules || isFieldUnitKind(config.kind)) {
    return valueFromParts(config, parts)
  }
  const granularity = toTimeGranularity(config)
  const time =
    config.kind === 'date'
      ? null
      : {
          hour: getHour24(config, parts),
          minute: parts.minute ?? 0,
          second: parts.second ?? 0,
          millisecond: parts.millisecond ?? 0,
        }
  const date = `${pad(parts.year ?? 0, 4)}-${pad(parts.month ?? 0, 2)}-${pad(parts.day ?? 0, 2)}`
  if (config.kind === 'date') {
    return date
  }
  return config.kind === 'time'
    ? formatTime(time!, granularity)
    : `${date}T${formatTime(time!, granularity)}`
}

export function normalizeFieldBound(
  config: FieldConfig,
  text: unknown,
  edge: 'min' | 'max',
): string | null {
  if (!isFieldUnitKind(config.kind)) {
    return normalizeFieldValue(config, text)
  }
  return normalizeUnitBound(config.kind, text, edge)
}

function normalizeUnitBound(kind: 'month' | 'year', text: unknown, edge: 'min' | 'max') {
  if (typeof text !== 'string') {
    return null
  }
  if (kind === 'year') {
    const year = isValidYear(text) || parseDate(text) || isValidMonth(text) ? getYearOf(text) : null
    return year !== null && Number(year) <= 9999 ? year : null
  }
  if (isValidYear(text)) {
    const year = parseYear(text)!
    return year <= 9999 ? formatMonth({ year, month: edge === 'min' ? 1 : 12 }) : null
  }
  const month = parseDate(text) || isValidMonth(text) ? parseMonth(text) : null
  return month && month.year <= 9999 ? formatMonth(month) : null
}

function toTimeGranularity(config: FieldConfig): TimeGranularity {
  return config.granularity === 'day' ||
    config.granularity === 'month' ||
    config.granularity === 'year'
    ? 'minute'
    : config.granularity
}

/** Compares two valid values of a kind by their parsed value; negative when `a` is earlier. */
export function compareFieldValues(kind: DateFieldKind, a: string, b: string) {
  if (kind === 'date' || isFieldUnitKind(kind)) {
    return compareDates(a, b)
  }
  if (kind === 'time') {
    return compareTimes(a, b)
  }
  if (kind === 'duration') {
    return Math.sign((durationToMilliseconds(a) ?? 0) - (durationToMilliseconds(b) ?? 0))
  }
  const first = parseDateTime(a)
  const second = parseDateTime(b)
  if (!first || !second) {
    return 0
  }
  const dates = compareDates(a.slice(0, 10), b.slice(0, 10))
  return dates !== 0 ? dates : Math.sign(timeToMilliseconds(first) - timeToMilliseconds(second))
}

/** A time `min` after `max` is a range that wraps across midnight. */
export function isWrappingRange(
  kind: DateFieldKind,
  min: string | undefined,
  max: string | undefined,
) {
  return (
    kind === 'time' &&
    !!min &&
    !!max &&
    isValidTime(min) &&
    isValidTime(max) &&
    compareTimes(min, max) > 0
  )
}

/** `'under'` or `'over'` when `value` is outside `min` and `max`, else `null`. A wrapping time range has one gap. */
export function getRangeError(
  kind: DateFieldKind,
  value: string | null,
  min: string | undefined,
  max: string | undefined,
): 'under' | 'over' | null {
  if (!value) {
    return null
  }
  if (isFieldUnitKind(kind)) {
    const low = min ? normalizeUnitBound(kind, min, 'min') : null
    const high = max ? normalizeUnitBound(kind, max, 'max') : null
    if (low && compareDates(value, low) < 0) {
      return 'under'
    }
    if (high && compareDates(value, high) > 0) {
      return 'over'
    }
    return null
  }
  const valid = (text: string | undefined) =>
    !!text &&
    (kind === 'date'
      ? parseDate(text)
      : kind === 'time'
        ? parseTime(text)
        : kind === 'duration'
          ? durationToMilliseconds(text) !== null
          : parseDateTime(text))
  const hasMin = valid(min)
  const hasMax = valid(max)
  if (hasMin && hasMax && isWrappingRange(kind, min, max)) {
    return compareFieldValues(kind, value, min!) < 0 && compareFieldValues(kind, value, max!) > 0
      ? 'under'
      : null
  }
  if (hasMin && compareFieldValues(kind, value, min!) < 0) {
    return 'under'
  }
  if (hasMax && compareFieldValues(kind, value, max!) > 0) {
    return 'over'
  }
  return null
}

// ---------------------------------------------------------------------------------------------
// Segments
// ---------------------------------------------------------------------------------------------

/** The smallest and largest number a segment accepts given the other segments. */
export function getSegmentBounds(config: FieldConfig, type: FieldEditableType, parts: FieldParts) {
  if (config.rules) {
    return config.rules.getBounds(type)
  }
  switch (type) {
    case 'year':
      return { min: 1, max: 9999 }
    case 'month':
      return { min: 1, max: 12 }
    case 'day':
      return {
        min: 1,
        max:
          parts.month === null
            ? 31
            : getDaysInMonth(parts.year === null ? 2000 : parts.year, parts.month),
      }
    case 'hour':
      return config.hourCycle === 12 ? { min: 1, max: 12 } : { min: 0, max: 23 }
    case 'minute':
    case 'second':
      return { min: 0, max: 59 }
    case 'millisecond':
      return { min: 0, max: 999 }
    default:
      return { min: 0, max: 1 }
  }
}

/** The text of a segment, in the locale's digits. A segment being typed shows what was typed. */
export function getSegmentText(
  config: FieldConfig,
  parts: FieldParts,
  type: FieldEditableType,
  buffer = '',
): string {
  const value = parts[type]
  if (type === 'dayPeriod') {
    return value === null ? '' : config.periods[value === 1 ? 1 : 0]
  }
  if (value === null) {
    return /^\d+$/.test(buffer)
      ? formatFieldNumber(config.locale, Number(buffer), buffer.length)
      : ''
  }
  const length = buffer && type === 'year' ? buffer.length : config.pad[type]
  return formatFieldNumber(config.locale, value, length)
}

/** The hint of an empty segment (`mm`, `dd`, `yyyy`; dashes outside English). */
export function getSegmentPlaceholder(config: FieldConfig, type: FieldEditableType): string {
  const english = /^en(-|$)/i.test(config.locale)
  if (type === 'dayPeriod') {
    return english ? '--' : '––'
  }
  const length = type === 'year' ? 4 : type === 'millisecond' ? 3 : 2
  if (!english) {
    return '–'.repeat(length)
  }
  switch (type) {
    case 'year':
      return 'yyyy'
    case 'month':
      return 'mm'
    case 'day':
      return 'dd'
    case 'hour':
      return 'hh'
    case 'minute':
      return 'mm'
    case 'second':
      return 'ss'
    default:
      return 'mmm'
  }
}

export interface FieldSegment {
  /** The position among all segments, literals included. */
  index: number
  type: FieldSegmentType
  /** What the segment shows: the digits, the AM/PM text, or the literal. Empty while the segment is. */
  text: string
  /** The hint shown while the segment is empty. Empty for a literal. */
  placeholder: string
  /** The number, `null` when empty or for a literal. */
  value: number | null
  min: number
  max: number
  editable: boolean
}

/** Every segment and literal in visual order for the parts. */
export function getFieldSegments(
  config: FieldConfig,
  parts: FieldParts,
  typing: { type: FieldEditableType | null; buffer: string } = { type: null, buffer: '' },
): FieldSegment[] {
  const layout = config.rules ? config.rules.getLayout(parts) : config.layout
  return layout.map((item, index) => {
    if (item.type === 'literal') {
      return {
        index,
        type: 'literal',
        text: item.text,
        placeholder: '',
        value: null,
        min: 0,
        max: 0,
        editable: false,
      }
    }
    const type = item.type as FieldEditableType
    const bounds = getSegmentBounds(config, type, parts)
    return {
      index,
      type,
      text: getSegmentText(config, parts, type, typing.type === type ? typing.buffer : ''),
      placeholder: getSegmentPlaceholder(config, type),
      value: parts[type],
      min: bounds.min,
      max: bounds.max,
      editable: true,
    }
  })
}

// ---------------------------------------------------------------------------------------------
// Editing
// ---------------------------------------------------------------------------------------------

/** What an edit of one segment did. */
export interface FieldEdit {
  parts: FieldParts
  /** The digits (or letters) typed into the segment so far and not yet complete; `''` when done. */
  buffer: string
  /** Typing finished this segment: focus may move on. */
  advance: boolean
}

/** Keeps the day inside the month: what a finished month or year (or a blur) does to it. */
export function clampFieldDay(config: FieldConfig, parts: FieldParts): FieldParts {
  if (config.rules || parts.day === null) {
    return parts
  }
  const { max } = getSegmentBounds(config, 'day', parts)
  return parts.day > max ? { ...parts, day: max } : parts
}

/** Sets one segment and keeps the day inside the month. */
function setPart(
  config: FieldConfig,
  parts: FieldParts,
  type: FieldEditableType,
  value: number | null,
  clamp = true,
): FieldParts {
  const next = { ...parts, [type]: value }
  return clamp && (type === 'month' || type === 'year') ? clampFieldDay(config, next) : next
}

/** A character that moves on from a filled segment: a separator or a space. */
export function isFieldSeparator(char: string) {
  return /^[\s\p{P}\p{S}]$/u.test(char)
}

/**
 * One typed character in a segment. Digits fill numeric segments (a digit that cannot extend the
 * number restarts it); letters pick a month by its name or a day period; a separator or a space
 * finishes a filled segment. `buffer` is what `FieldEdit.buffer` returned last time.
 */
export function typeCharacter(
  config: FieldConfig,
  parts: FieldParts,
  type: FieldEditableType,
  buffer: string,
  character: string,
): FieldEdit {
  const char = toAsciiDigits(character)
  if (/^[0-9]$/.test(char) && type !== 'dayPeriod') {
    const previous = /^\d*$/.test(buffer) ? buffer : ''
    const bounds = getSegmentBounds(config, type, parts)
    const stops = config.rules?.stops === type
    const max = stops ? config.rules!.typingMax : bounds.max
    const length = String(max).length
    let next = previous + char
    let number = Number(next)
    if (next.length > length || (number > max && !stops)) {
      next = char
      number = Number(char)
    }
    const advance = next.length >= length || number * 10 > max
    const complete = type !== 'year' || next.length >= 4
    if (number < bounds.min) {
      return { parts: setPart(config, parts, type, null), buffer: next, advance: false }
    }
    return {
      parts: setPart(config, parts, type, number, complete),
      buffer: advance ? '' : next,
      advance,
    }
  }
  if (/^\p{L}$/u.test(char)) {
    const letter = char.toLocaleLowerCase(config.locale)
    const previous = /^\D*$/.test(buffer) ? buffer : ''
    if (type === 'month') {
      const names = getMonthNames(config.locale)
      for (const letters of [previous + letter, letter]) {
        const matches = names.flatMap((name, index) =>
          name.startsWith(letters) ? [index + 1] : [],
        )
        if (matches.length > 0) {
          return {
            parts: setPart(config, parts, 'month', matches[0]),
            buffer: matches.length === 1 ? '' : letters,
            advance: matches.length === 1,
          }
        }
      }
    }
    if (type === 'dayPeriod') {
      const candidates = [previous + letter, letter]
      for (const letters of candidates) {
        const index = config.periods.findIndex((period) =>
          period.toLocaleLowerCase(config.locale).replace(/[.\s]/g, '').startsWith(letters),
        )
        if (index >= 0) {
          return { parts: setPart(config, parts, 'dayPeriod', index), buffer: '', advance: true }
        }
      }
      if (letter === 'a' || letter === 'p') {
        return {
          parts: setPart(config, parts, 'dayPeriod', letter === 'a' ? 0 : 1),
          buffer: '',
          advance: true,
        }
      }
    }
    return { parts, buffer, advance: false }
  }
  return { parts, buffer: '', advance: parts[type] !== null && isFieldSeparator(char) }
}

/** The number a key press adds in each segment (Page Up and Page Down). */
export const PAGE_AMOUNT: Record<FieldEditableType, number> = {
  year: 10,
  month: 3,
  day: 7,
  hour: 6,
  minute: 15,
  second: 15,
  millisecond: 100,
  dayPeriod: 1,
}

/**
 * Moves a segment by `amount`, wrapping inside its range without carrying into the next one; the
 * top segment of a quantity stops at its ends. An empty segment takes its value from `placeholder`
 * first.
 */
export function stepSegment(
  config: FieldConfig,
  parts: FieldParts,
  type: FieldEditableType,
  amount: number,
  placeholder: FieldParts,
): FieldParts {
  const { min, max } = getSegmentBounds(config, type, parts)
  const current = parts[type]
  if (current === null) {
    const start = placeholder[type] ?? min
    return setPart(config, parts, type, Math.min(Math.max(start, min), max))
  }
  if (config.rules?.stops === type) {
    const end = amount > 0 ? Math.max(current, max) : min
    const stopped = amount > 0 ? Math.min(current + amount, end) : Math.max(current + amount, end)
    return stopped === current ? parts : setPart(config, parts, type, stopped)
  }
  const length = max - min + 1
  const next = ((((current - min + amount) % length) + length) % length) + min
  return setPart(config, parts, type, next)
}

/** The segment at its smallest (Home) or largest (End) number. */
export function setSegmentToBound(
  config: FieldConfig,
  parts: FieldParts,
  type: FieldEditableType,
  bound: 'min' | 'max',
): FieldParts {
  return setPart(config, parts, type, getSegmentBounds(config, type, parts)[bound])
}

export function clearSegment(parts: FieldParts, type: FieldEditableType): FieldParts {
  return { ...parts, [type]: null }
}

/** Backspace: drops the last digit of the segment; a letter segment is cleared. */
export function backspaceSegment(
  config: FieldConfig,
  parts: FieldParts,
  type: FieldEditableType,
): FieldEdit {
  const value = parts[type]
  if (value === null || type === 'dayPeriod') {
    return { parts: clearSegment(parts, type), buffer: '', advance: false }
  }
  const digits = String(value).slice(0, -1)
  if (digits === '') {
    return { parts: clearSegment(parts, type), buffer: '', advance: false }
  }
  return {
    parts: setPart(config, parts, type, Number(digits), false),
    buffer: digits,
    advance: false,
  }
}

/** Whether a segment is empty (Backspace then moves to the previous segment). */
export function isSegmentEmpty(parts: FieldParts, type: FieldEditableType) {
  return parts[type] === null
}

/**
 * The parts for pasted text, `null` when it does not fit the field. Accepts the ISO form of the
 * kind (`2026-11-07`, `14:30`, `2026-11-07T14:30`, HTML's space for `T`) and the displayed form
 * (`11/07/2026`, `07.11.2026`, `2:30 PM`): numbers are mapped to the segments in visual order.
 */
export function parsePastedValue(config: FieldConfig, text: string): FieldParts | null {
  const trimmed = toAsciiDigits(text).trim()
  if (config.rules) {
    return config.rules.parsePasted(trimmed)
  }
  if (isFieldUnitKind(config.kind)) {
    return parsePastedUnit(config, trimmed)
  }
  const iso = partsFromValue(config, trimmed)
  if (iso) {
    return iso
  }
  const numericTypes = config.types.filter((type) => type !== 'dayPeriod')
  const numbers = trimmed.match(/\d+/g)
  if (!numbers || numbers.length !== numericTypes.length) {
    return null
  }
  let parts = emptyFieldParts()
  for (const [index, type] of numericTypes.entries()) {
    const value = Number(numbers[index])
    const { min, max } = getSegmentBounds(config, type, parts)
    if (value < min || (type !== 'day' && value > max) || (type === 'day' && value > 31)) {
      return null
    }
    parts = { ...parts, [type]: value }
  }
  if (config.types.includes('dayPeriod')) {
    const letters = trimmed.replace(/[\d\s.,:/-]/g, '').toLocaleLowerCase(config.locale)
    const index = config.periods.findIndex((period) =>
      period.toLocaleLowerCase(config.locale).replace(/[.\s]/g, '').startsWith(letters),
    )
    const fallback = letters.startsWith('a') ? 0 : letters.startsWith('p') ? 1 : -1
    const resolved = letters ? (index >= 0 ? index : fallback) : -1
    if (resolved < 0) {
      return null
    }
    parts = { ...parts, dayPeriod: resolved }
  }
  if (
    config.kind !== 'time' &&
    !valueFromParts(config, {
      ...parts,
      hour: parts.hour ?? 0,
      dayPeriod: parts.dayPeriod ?? 0,
    } as FieldParts)
  ) {
    return null
  }
  return parts
}

function parsePastedUnit(config: FieldConfig, trimmed: string): FieldParts | null {
  const parts = emptyFieldParts()
  const fill = (year: number, month: number | null) => {
    if (year < 1 || year > 9999) {
      return null
    }
    parts.year = year
    if (config.kind === 'month') {
      if (month === null || month < 1 || month > 12) {
        return null
      }
      parts.month = month
    }
    return parts
  }
  if (config.kind === 'year') {
    return /^\d{4,}$/.test(trimmed) ? fill(Number(trimmed), null) : null
  }
  const iso = parseDate(trimmed) || isValidMonth(trimmed) ? parseMonth(trimmed) : null
  if (iso) {
    return fill(iso.year, iso.month)
  }
  const numbers = trimmed.match(/\d+/g) ?? []
  const words = (trimmed.match(/\p{L}+/gu) ?? []).map((word) =>
    word.toLocaleLowerCase(config.locale),
  )
  if (words.length === 0) {
    if (numbers.length !== 2) {
      return null
    }
    const yearIndex = config.types.indexOf('year')
    const year = numbers[yearIndex]
    const month = numbers[1 - yearIndex]
    return year.length >= 4 ? fill(Number(year), Number(month)) : null
  }
  if (numbers.length !== 1 || numbers[0].length < 4) {
    return null
  }
  const long = getMonthNames(config.locale)
  const short = getShortMonthNames(config.locale)
  const months = words.flatMap((word) => {
    const index = long.indexOf(word) >= 0 ? long.indexOf(word) : short.indexOf(word)
    return index >= 0 ? [index + 1] : []
  })
  return months.length === 1 && words.length === 1 ? fill(Number(numbers[0]), months[0]) : null
}

// ---------------------------------------------------------------------------------------------
// Placeholder, text for screen readers, ARIA
// ---------------------------------------------------------------------------------------------

/** The parts an empty segment takes on its first Up or Down: the parts of `value` (`today` for a date). */
export function getPlaceholderParts(
  config: FieldConfig,
  value: string | undefined,
  today: DateString | undefined,
): FieldParts {
  const given = value ? partsFromValue(config, value) : null
  if (given) {
    return given
  }
  const parts = emptyFieldParts()
  const date = today ? parseDate(today) : null
  if (date && config.kind !== 'time') {
    parts.year = date.year
    parts.month = date.month
    parts.day = date.day
  }
  if (fieldKindHasTime(config.kind)) {
    parts.hour = config.hourCycle === 12 ? 12 : 0
    parts.minute = 0
    parts.second = 0
    parts.millisecond = 0
    parts.dayPeriod = 0
  }
  return parts
}

/** The full localized text of a value, for the group's name: `Saturday, November 7, 2026 at 2:30 PM`. */
export function formatFieldValueText(config: FieldConfig, value: string | null): string {
  if (!value) {
    return ''
  }
  if (config.rules) {
    return config.rules.formatValue(value)
  }
  const parts = partsFromValue(config, value)
  if (!parts) {
    return ''
  }
  const date = new Date(0)
  date.setUTCFullYear(parts.year ?? 1970, (parts.month ?? 1) - 1, parts.day ?? 1)
  if (isFieldUnitKind(config.kind)) {
    return getDateTimeFormatter(
      config.locale,
      config.kind === 'month'
        ? { calendar: 'gregory', year: 'numeric', month: 'long' }
        : { calendar: 'gregory', year: 'numeric' },
    ).format(date)
  }
  const hour24 = config.kind === 'date' ? 0 : getHour24(config, parts)
  date.setUTCHours(hour24, parts.minute ?? 0, parts.second ?? 0, parts.millisecond ?? 0)
  const options: Intl.DateTimeFormatOptions = { calendar: 'gregory' }
  if (config.kind !== 'time') {
    Object.assign(options, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  }
  if (config.kind !== 'date') {
    Object.assign(options, {
      hour: 'numeric',
      minute: config.granularity === 'hour' ? undefined : '2-digit',
      second:
        config.granularity === 'second' || config.granularity === 'millisecond'
          ? '2-digit'
          : undefined,
      hourCycle: config.hourCycle === 12 ? 'h12' : 'h23',
    })
  }
  return getDateTimeFormatter(config.locale, options).format(date)
}

/** The text a screen reader gets for a segment, when its number alone is not enough. */
export function getSegmentValueText(
  config: FieldConfig,
  parts: FieldParts,
  type: FieldEditableType,
  labels: Partial<DateFieldLabels> | undefined,
): string | undefined {
  const value = parts[type]
  if (value === null) {
    return labels?.empty ?? DEFAULT_FIELD_LABELS.empty
  }
  if (config.rules) {
    return config.rules.formatSegment(type, value)
  }
  if (type === 'month') {
    return getMonthLongName(config.locale, value)
  }
  if (type === 'dayPeriod') {
    return config.periods[value === 1 ? 1 : 0]
  }
  if (type === 'hour' && config.hourCycle === 12 && parts.dayPeriod !== null) {
    return `${formatFieldNumber(config.locale, value, 1)} ${config.periods[parts.dayPeriod === 1 ? 1 : 0]}`
  }
  return undefined
}

export type DateFieldSegmentRole = 'spinbutton' | 'textbox'

export interface FieldSegmentAriaOptions {
  config: FieldConfig
  parts: FieldParts
  segment: FieldSegment
  role: DateFieldSegmentRole
  labels: Partial<DateFieldLabels> | undefined
  id: string | undefined
  /** The ids that name the field: the Field label, or the root's `aria-labelledby`. */
  labelledBy: string | undefined
  describedBy: string | undefined
  errorMessage: string | undefined
  invalid: boolean
  required: boolean
  readOnly: boolean
  disabled: boolean
  isFirst: boolean
  isLast: boolean
  autoComplete: DateFieldAutoComplete | undefined
}

const AUTOCOMPLETE_TOKENS: Record<
  Exclude<DateFieldAutoComplete, 'off'>,
  Partial<Record<FieldEditableType, string>>
> = {
  bday: { year: 'bday-year', month: 'bday-month', day: 'bday-day' },
  'cc-exp': { year: 'cc-exp-year', month: 'cc-exp-month' },
}

export function getFieldSegmentAutoComplete(
  kind: DateFieldKind,
  type: FieldEditableType,
  autoComplete: DateFieldAutoComplete | undefined,
): string {
  if (
    !autoComplete ||
    !Object.hasOwn(AUTOCOMPLETE_TOKENS, autoComplete) ||
    (autoComplete === 'cc-exp' && !isFieldUnitKind(kind))
  ) {
    return 'off'
  }
  return AUTOCOMPLETE_TOKENS[autoComplete as Exclude<DateFieldAutoComplete, 'off'>][type] ?? 'off'
}

/** The attributes of an editable segment: a real `input` with the spinbutton role. */
export function getFieldSegmentAriaProps(options: FieldSegmentAriaOptions): Props {
  const { config, parts, segment, role, labels } = options
  const type = segment.type as FieldEditableType
  const spin = role === 'spinbutton'
  const filled = segment.value !== null
  return {
    id: options.id,
    type: 'text',
    role,
    inputMode: type === 'dayPeriod' ? 'text' : 'numeric',
    autoComplete: getFieldSegmentAutoComplete(config.kind, type, options.autoComplete),
    autoCapitalize: 'off',
    autoCorrect: 'off',
    spellCheck: false,
    enterKeyHint: options.isLast ? 'done' : 'next',
    size: Math.max(segment.placeholder.length, segment.text.length, 1),
    placeholder: segment.placeholder,
    'aria-label': getSegmentLabel(config.locale, type, labels),
    'aria-labelledby':
      options.id && options.labelledBy ? `${options.id} ${options.labelledBy}` : undefined,
    'aria-valuemin': spin ? segment.min : undefined,
    'aria-valuemax': spin ? segment.max : undefined,
    'aria-valuenow': spin && filled ? segment.value : undefined,
    'aria-valuetext': spin ? getSegmentValueText(config, parts, type, labels) : undefined,
    'aria-invalid': options.invalid || undefined,
    'aria-errormessage': options.invalid ? options.errorMessage : undefined,
    'aria-describedby': options.describedBy,
    'aria-required': options.required || undefined,
    'aria-readonly': options.readOnly || undefined,
    disabled: options.disabled || undefined,
    readOnly: options.readOnly || undefined,
    // The attribute is set to the text; the controller keeps it in step with the parts.
    value: segment.text,
  }
}

/** The ARIA attributes of the root group: named by the label (or `aria-label`) plus the value text. */
export function getFieldGroupAriaProps(options: {
  id: string | undefined
  labelledBy: string | undefined
  ariaLabel: string | undefined
  valueTextId: string | undefined
  disabled: boolean
}): Props {
  const names: string[] = []
  if (options.labelledBy) {
    names.push(options.labelledBy)
  } else if (options.ariaLabel && options.id) {
    names.push(options.id)
  }
  if (names.length > 0 && options.valueTextId) {
    names.push(options.valueTextId)
  }
  return {
    id: options.id,
    role: 'group',
    'aria-labelledby': names.length > 0 ? names.join(' ') : undefined,
    'aria-disabled': options.disabled || undefined,
  }
}

/** The native input type of a kind. */
export function getFieldInputType(kind: DateFieldKind): FieldHiddenInput['type'] {
  switch (kind) {
    case 'date':
      return 'date'
    case 'time':
      return 'time'
    case 'month':
      return 'month'
    case 'year':
      return 'number'
    case 'duration':
      return 'text'
    default:
      return 'datetime-local'
  }
}

export interface FieldHiddenInput {
  type: 'date' | 'time' | 'datetime-local' | 'month' | 'number' | 'text'
  value: string
  min: string | undefined
  max: string | undefined
  step: number | undefined
  /**
   * The custom validity message: incomplete, or outside a range the native type cannot check (a
   * wrapping one, a duration's). `''` when valid.
   */
  message: string
}

/** The hidden native input that carries the value and the native constraints. */
export function getFieldHiddenInput(options: {
  config: FieldConfig
  value: string | null
  started: boolean
  min: string | undefined
  max: string | undefined
  labels: Partial<DateFieldLabels> | undefined
}): FieldHiddenInput {
  const { config, value, labels } = options
  const normalize = (text: string | undefined, edge: 'min' | 'max') =>
    text ? (normalizeFieldBound(config, text, edge) ?? undefined) : undefined
  const min = normalize(options.min, 'min')
  const max = normalize(options.max, 'max')
  const native = (text: string | undefined) =>
    config.kind === 'year' && text ? String(Number(text)) : text
  const custom = !!config.rules || isWrappingRange(config.kind, min, max)
  let message = ''
  if (options.started && value === null) {
    message = labels?.incomplete ?? DEFAULT_FIELD_LABELS.incomplete
  } else if (custom && getRangeError(config.kind, value, min, max)) {
    message = labels?.outOfRange ?? DEFAULT_FIELD_LABELS.outOfRange
  }
  return {
    type: getFieldInputType(config.kind),
    value: value ?? '',
    min: custom ? undefined : native(min),
    max: custom ? undefined : native(max),
    step: config.rules ? undefined : config.kind === 'year' ? 1 : (config.step ?? undefined),
    message,
  }
}

/** The state of the root. */
export function getDateFieldState<FieldState extends { disabled: boolean }>(
  fieldState: FieldState,
  options: {
    disabled: boolean | undefined
    readOnly: boolean | undefined
    required: boolean | undefined
    empty: boolean
    filled: boolean
    incomplete: boolean
    focused: boolean
  },
) {
  return {
    ...fieldState,
    disabled: options.disabled ?? false,
    readOnly: options.readOnly ?? false,
    required: options.required ?? false,
    empty: options.empty,
    filled: options.filled,
    incomplete: options.incomplete,
    focused: options.focused,
  }
}
