import {
  compareTimes,
  formatFieldNumber,
  formatFieldValueText,
  formatTime,
  getRangeError,
  isWrappingRange,
  parseTime,
  timeToMilliseconds,
} from './dateField'
import type { FieldConfig, FieldParts, TimeGranularity, TimeString } from './dateField'
import type { DatePickerKind, DatePickerLabels } from './datePicker'

/**
 * The pure decisions of TimePicker and TimeRangePicker: the texts they add, the slots of the List,
 * the options of each Column and which of them can be chosen, what a column pick does to the
 * field's parts, where focus starts, and how a range of times is built. The picker composes
 * TimeField, Popover and listboxes; the rules that belong to the composition are here.
 *
 * Nothing here reads the clock: `now` is always an input.
 */

/** A segment a Column lists. */
export type TimePickerColumnType = 'hour' | 'minute' | 'second' | 'dayPeriod'

/** Which listbox an option belongs to: the List, or a Column. */
export type TimePickerListboxType = 'list' | TimePickerColumnType

/** A range of times. With `overnight`, an end at or before the start is on the next day. */
export interface TimeRange {
  start: TimeString
  end: TimeString
}

export type TimePickerValue = TimeString | TimeRange | null

/** The texts the picker adds to the field's (`labels` merges both). */
export interface TimePickerLabels extends DatePickerLabels {
  /** The `aria-label` of the List. */
  list: string
  /** The field's message when the typed time is unavailable. */
  unavailable: string
  /** The `aria-label` of the hour Column. */
  hourColumn: string
  /** The `aria-label` of the minute Column. */
  minuteColumn: string
  /** The `aria-label` of the second Column. */
  secondColumn: string
  /** The `aria-label` of the AM/PM Column. */
  dayPeriodColumn: string
}

export const DEFAULT_TIME_PICKER_LABELS: TimePickerLabels = {
  trigger: 'Choose time',
  triggerWithValue: 'Change time, {time}',
  rangeTrigger: 'Choose times',
  rangeTriggerWithValue: 'Change times, {start} to {end}',
  popup: 'Choose time',
  rangePopup: 'Choose times',
  close: 'Close',
  startInput: 'Start time',
  endInput: 'End time',
  endBeforeStart: 'End time is before start time',
  list: 'Times',
  unavailable: 'This time is not available',
  hourColumn: 'Hours',
  minuteColumn: 'Minutes',
  secondColumn: 'Seconds',
  dayPeriodColumn: 'AM/PM',
}

/** The labels with the application's overrides applied. */
export function getTimePickerLabels(
  labels: Partial<TimePickerLabels> | undefined,
): TimePickerLabels {
  const result = { ...DEFAULT_TIME_PICKER_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof TimePickerLabels)[]) {
      if (labels[key] !== undefined && key in result) {
        result[key] = labels[key]!
      }
    }
  }
  return result
}

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match)

/** A time in the field's locale and cycle: "9:30 AM", "21:30". */
export function formatTimePickerValue(config: FieldConfig, time: string) {
  return formatFieldValueText(config, time)
}

/** The accessible name of the trigger: "Choose time", or "Change time, 9:30 AM". */
export function getTimePickerTriggerLabel(
  kind: DatePickerKind,
  labels: TimePickerLabels,
  config: FieldConfig,
  value: TimePickerValue | undefined,
): string {
  if (kind === 'range') {
    const range = value as TimeRange | null | undefined
    return range && parseTime(range.start) && parseTime(range.end)
      ? fill(labels.rangeTriggerWithValue, {
          start: formatTimePickerValue(config, range.start),
          end: formatTimePickerValue(config, range.end),
        })
      : labels.rangeTrigger
  }
  return typeof value === 'string' && parseTime(value)
    ? fill(labels.triggerWithValue, { time: formatTimePickerValue(config, value) })
    : labels.trigger
}

// ---------------------------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------------------------

/**
 * A `value` from outside: a time, a range with two times (kept as given, never reordered: an
 * overnight range ends before it starts), or `null`. `valid` is `false` for anything else, which
 * reads as `null`.
 */
export function readTimePickerValue(
  kind: DatePickerKind,
  value: unknown,
): { value: TimePickerValue; valid: boolean } {
  if (value == null) {
    return { value: null, valid: true }
  }
  if (kind === 'range') {
    const range = value as { start?: unknown; end?: unknown }
    return parseTime(range.start) && parseTime(range.end)
      ? { value: { start: range.start, end: range.end } as TimeRange, valid: true }
      : { value: null, valid: false }
  }
  return parseTime(value)
    ? { value: value as TimeString, valid: true }
    : { value: null, valid: false }
}

export function isTimePickerValueEqual(
  kind: DatePickerKind,
  a: TimePickerValue | undefined,
  b: TimePickerValue | undefined,
) {
  if (a == null || b == null) {
    return a == null && b == null
  }
  const same = (x: string, y: string) => x === y || (compareTimes(x, y) === 0 && !!parseTime(x))
  if (kind === 'single') {
    return same(a as string, b as string)
  }
  const x = a as TimeRange
  const y = b as TimeRange
  return same(x.start, y.start) && same(x.end, y.end)
}

/**
 * The value of a Preset: a time, a range, or a function of now. A function needs `now`; without it
 * (the clock is not read yet) the preset resolves to `null` and the Preset part is disabled.
 */
export function resolveTimePickerPreset(
  preset: TimePickerValue | ((now: TimeString) => TimePickerValue),
  now: string | null | undefined,
): TimePickerValue {
  if (typeof preset === 'function') {
    return now ? preset(now as TimeString) : null
  }
  return preset
}

// ---------------------------------------------------------------------------------------------
// Allowed times
// ---------------------------------------------------------------------------------------------

/** What decides whether a time can be chosen. */
export interface TimePickerBounds {
  min?: string | undefined
  max?: string | undefined
  isTimeUnavailable?: ((time: TimeString) => boolean) | undefined
}

/** Whether `time` is inside `min` and `max` (a wrapping range has one gap) and not unavailable. */
export function isTimeAllowed(time: string, bounds: TimePickerBounds) {
  return (
    getRangeError('time', time, bounds.min, bounds.max) === null &&
    !bounds.isTimeUnavailable?.(time as TimeString)
  )
}

const DAY = 86_400_000

const toTime = (milliseconds: number, granularity: TimeGranularity) => {
  const value = ((milliseconds % DAY) + DAY) % DAY
  return formatTime(
    {
      hour: Math.floor(value / 3_600_000),
      minute: Math.floor(value / 60_000) % 60,
      second: Math.floor(value / 1000) % 60,
      millisecond: value % 1000,
    },
    granularity,
  )
}

const msOf = (time: string) => timeToMilliseconds(parseTime(time)!)

/** The granularity a time string carries at least, by the field's and the step's. */
function slotGranularity(granularity: TimeGranularity, step: number): TimeGranularity {
  if (granularity === 'millisecond' || !Number.isInteger(step)) return 'millisecond'
  if (granularity === 'second' || step % 60 !== 0) return 'second'
  return 'minute'
}

/** The List's default step, in seconds: 30 minutes. */
export const DEFAULT_TIME_LIST_STEP = 1800

/** The number of List options above which a development warning suggests Columns. */
export const TIME_LIST_WARN_SIZE = 288

/**
 * The times of the List: from `min` (else 00:00, the HTML step base) every `step` seconds, through
 * midnight when `min` is after `max` (a wrapping range), ending at `max` (else before 24:00).
 */
export function getTimeSlots(options: {
  min?: string | undefined
  max?: string | undefined
  step?: number | undefined
  granularity?: TimeGranularity | undefined
}): TimeString[] {
  const requested = options.step ?? DEFAULT_TIME_LIST_STEP
  const step =
    Number.isFinite(requested) && Math.round(requested * 1000) > 0
      ? requested
      : DEFAULT_TIME_LIST_STEP
  const granularity = slotGranularity(options.granularity ?? 'minute', step)
  const min = options.min && parseTime(options.min) ? msOf(options.min) : 0
  const max = options.max && parseTime(options.max) ? msOf(options.max) : null
  const wraps = isWrappingRange('time', options.min, options.max)
  const end = max === null ? DAY - 1 : wraps ? max + DAY : max
  const slots: TimeString[] = []
  const stepMs = Math.round(step * 1000)
  for (let at = min; at <= end && at < min + DAY; at += stepMs) {
    slots.push(toTime(at, granularity))
  }
  return slots
}

/**
 * The end times of a range after `start` was chosen: the slots after it up to the end of the
 * allowed range; with `overnight`, on through midnight up to the start again.
 */
export function getTimeRangeEndSlots(
  slots: readonly TimeString[],
  start: string,
  overnight: boolean,
): TimeString[] {
  const from = msOf(start)
  const after = (time: string) => (msOf(time) - from + DAY) % DAY
  const later = slots.filter((time) => after(time) > 0)
  if (overnight) {
    return [...later].sort((a, b) => after(a) - after(b))
  }
  return later.filter((time) => msOf(time) > from)
}

// ---------------------------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------------------------

/** One option of the List or of a Column. */
export interface TimePickerOption {
  /** The listbox it belongs to. */
  listbox: TimePickerListboxType
  /** A time for the List, the segment's number for a Column. */
  value: TimeString | number
  /** The option's id in its listbox: the time, or the number as text. */
  key: string
  /** The visible text: "9:30 AM", "09", "PM". */
  label: string
  /** A 12-hour Column hour's name with its period ("9 AM"); every other option is named by its label. */
  name: string | undefined
  /** Whether it cannot be chosen (outside `min` and `max`, or unavailable). */
  unavailable: boolean
  /** Whether it is the value (the List) or the field's part (a Column). */
  selected: boolean
}

/** The List's options. */
export function getTimeListOptions(
  config: FieldConfig,
  slots: readonly TimeString[],
  options: TimePickerBounds & {
    value: string | null | undefined
    hideUnavailable?: boolean | undefined
  },
): TimePickerOption[] {
  const result: TimePickerOption[] = []
  for (const time of slots) {
    const unavailable = !isTimeAllowed(time, options)
    if (unavailable && options.hideUnavailable) continue
    result.push({
      listbox: 'list',
      value: time,
      key: time,
      label: formatTimePickerValue(config, time),
      name: undefined,
      unavailable,
      selected: options.value != null && compareTimes(options.value, time) === 0,
    })
  }
  return result
}

const COLUMN_BOUNDS: Record<Exclude<TimePickerColumnType, 'hour'>, number> = {
  minute: 60,
  second: 60,
  dayPeriod: 2,
}

/** The numbers a Column lists, in order: 12, 1 … 11 in a 12-hour cycle. */
export function getTimeColumnValues(config: FieldConfig, type: TimePickerColumnType, step = 1) {
  const every = Math.max(1, Math.floor(step))
  if (type === 'hour') {
    const hours: number[] = []
    if (config.hourCycle === 12) {
      for (let index = 0; index < 12; index += every) hours.push(index === 0 ? 12 : index)
    } else {
      for (let hour = 0; hour < 24; hour += every) hours.push(hour)
    }
    return hours
  }
  if (type === 'dayPeriod') return [0, 1]
  const values: number[] = []
  for (let value = 0; value < COLUMN_BOUNDS[type]; value += every) values.push(value)
  return values
}

/** The step of a Column when it has none: the segment's arrow increment, else 1. */
export function getTimeColumnDefaultStep(config: FieldConfig, type: TimePickerColumnType) {
  return type === 'dayPeriod' ? 1 : (config.increments[type] ?? 1)
}

/** The hours of the day (0 to 23) a column hour with a period means: both periods when none. */
function hours24(config: FieldConfig, hour: number, period: number | null) {
  if (config.hourCycle !== 12) return [hour]
  const base = hour % 12
  return period === null ? [base, base + 12] : [base + period * 12]
}

/** Whether some allowed time lies in `[from, from + span)` milliseconds of the day. */
function hasAllowedIn(
  from: number,
  span: number,
  granularity: TimeGranularity,
  bounds: TimePickerBounds,
) {
  const unit = granularity === 'minute' ? 60_000 : granularity === 'second' ? 1000 : 1
  // An hour or a half day is sampled by the minute: the app's callback runs for every option.
  const sample = Math.max(unit, span > 60_000 ? 60_000 : span > 1000 ? 1000 : 1)
  const min = bounds.min && parseTime(bounds.min) ? msOf(bounds.min) : 0
  const max = bounds.max && parseTime(bounds.max) ? msOf(bounds.max) : DAY - 1
  const within = (lower: number, upper: number) => {
    const start = Math.ceil(Math.max(from, lower) / unit) * unit
    const end = Math.floor(Math.min(from + span - 1, upper) / unit) * unit
    if (start > end || !bounds.isTimeUnavailable) return start <= end
    for (let at = start; at < end; at += sample - (at % sample)) {
      if (!bounds.isTimeUnavailable(toTime(at, granularity))) return true
    }
    return !bounds.isTimeUnavailable(toTime(end, granularity))
  }
  return min <= max ? within(min, max) : within(min, DAY - 1) || within(0, max)
}

/** Whether a Column option can be chosen, given the parts already chosen (6.1 of the design). */
function isColumnOptionAllowed(
  config: FieldConfig,
  parts: FieldParts,
  type: TimePickerColumnType,
  value: number,
  bounds: TimePickerBounds,
) {
  if (!bounds.min && !bounds.max && !bounds.isTimeUnavailable) return true
  const minute = 60_000
  const precision =
    config.granularity === 'second' || config.granularity === 'millisecond'
      ? config.granularity
      : 'minute'
  if (type === 'dayPeriod') {
    return hasAllowedIn(value * 12 * 3_600_000, 12 * 3_600_000, precision, bounds)
  }
  if (type === 'hour') {
    return hours24(config, value, parts.dayPeriod).some((hour) =>
      hasAllowedIn(hour * 3_600_000, 3_600_000, precision, bounds),
    )
  }
  if (parts.hour === null) return true
  return hours24(config, parts.hour, parts.dayPeriod).some((hour) => {
    if (type === 'minute') {
      return hasAllowedIn(hour * 3_600_000 + value * minute, minute, precision, bounds)
    }
    if (parts.minute === null) return true
    if (precision === 'millisecond') {
      const start = hour * 3_600_000 + parts.minute * minute + value * 1000
      return hasAllowedIn(start, 1000, precision, bounds)
    }
    return isTimeAllowed(
      formatTime({ hour, minute: parts.minute, second: value, millisecond: 0 }, 'second'),
      bounds,
    )
  })
}

/**
 * The options of a Column: its numbers at `step`, an hour named with its period, unavailable when
 * no allowed time has it given the parts already chosen (an hour with the current period, a minute
 * with the current hour); with the hour still empty, minutes and seconds are never unavailable.
 */
export function getTimeColumnOptions(
  config: FieldConfig,
  parts: FieldParts,
  type: TimePickerColumnType,
  options: TimePickerBounds & {
    step?: number | undefined
    hideUnavailable?: boolean | undefined
  },
): TimePickerOption[] {
  const step = options.step ?? getTimeColumnDefaultStep(config, type)
  const result: TimePickerOption[] = []
  for (const value of getTimeColumnValues(config, type, step)) {
    const unavailable = !isColumnOptionAllowed(config, parts, type, value, options)
    if (unavailable && options.hideUnavailable) continue
    const label =
      type === 'dayPeriod'
        ? config.periods[value]!
        : formatFieldNumber(config.locale, value, type === 'hour' ? config.pad.hour : 2)
    const name =
      type === 'hour' && config.hourCycle === 12 && parts.dayPeriod !== null
        ? `${label} ${config.periods[parts.dayPeriod === 1 ? 1 : 0]}`
        : undefined
    result.push({
      listbox: type,
      value,
      key: String(value),
      label,
      name,
      unavailable,
      selected: parts[type] === value,
    })
  }
  return result
}

/** The parts after a Column pick: the column's segment set, the others kept. */
export function applyTimeColumnPick(
  parts: FieldParts,
  type: TimePickerColumnType,
  value: number,
): FieldParts {
  return { ...parts, [type]: value }
}

/** The Columns a field shows, in its layout order: hour, minute, second and AM/PM as it has them. */
export function getTimePickerColumnTypes(config: FieldConfig): TimePickerColumnType[] {
  return config.types.filter(
    (type): type is TimePickerColumnType =>
      type === 'hour' || type === 'minute' || type === 'second' || type === 'dayPeriod',
  )
}

/** Where an option falls in the day, and where a reference time does, for that listbox. */
function placeOf(config: FieldConfig, option: TimePickerOption, period: number | null) {
  if (option.listbox === 'list') return msOf(option.value as string)
  const value = option.value as number
  switch (option.listbox) {
    case 'hour':
      return hours24(config, value, period)[0]! * 3_600_000
    case 'minute':
      return value * 60_000
    case 'second':
      return value * 1000
    default:
      return value * 12 * 3_600_000
  }
}

function referencePlace(type: TimePickerListboxType, time: string) {
  const ms = msOf(time)
  switch (type) {
    case 'list':
      return ms
    case 'hour':
      return Math.floor(ms / 3_600_000) * 3_600_000
    case 'minute':
      return (Math.floor(ms / 60_000) % 60) * 60_000
    case 'second':
      return (Math.floor(ms / 1000) % 60) * 1000
    default:
      return ms >= 12 * 3_600_000 ? 12 * 3_600_000 : 0
  }
}

/**
 * The key of the option a listbox focuses when the popup opens: the selected one, else the first
 * allowed one at or after the field's time, else at or after `now`, else the first allowed one.
 */
export function getTimePickerInitialKey(
  config: FieldConfig,
  options: readonly TimePickerOption[],
  reference: { time?: string | null | undefined; now?: string | null | undefined },
): string | null {
  const selected = options.find((option) => option.selected)
  if (selected) return selected.key
  const allowed = options.filter((option) => !option.unavailable)
  if (!allowed.length) return options[0]?.key ?? null
  for (const time of [reference.time, reference.now]) {
    if (!time || !parseTime(time)) continue
    const at = referencePlace(allowed[0]!.listbox, time)
    const period = msOf(time) >= 12 * 3_600_000 ? 1 : 0
    const found = allowed.find((option) => placeOf(config, option, period) >= at)
    if (found) return found.key
  }
  return allowed[0]!.key
}

/**
 * Whether a pick in a Column closes the popup: `closeOnSelect`, the pick was in the last Column,
 * and the parts make a whole time.
 */
export function shouldTimeColumnPickClose(options: {
  closeOnSelect: boolean
  last: boolean
  complete: boolean
}) {
  return options.closeOnSelect && options.last && options.complete
}

// ---------------------------------------------------------------------------------------------
// Range inputs
// ---------------------------------------------------------------------------------------------

/** What the two inputs of a range hold: a complete time each, or `null`. */
export interface TimeRangeInputs {
  start: string | null
  end: string | null
}

/**
 * The value of a range from its two inputs. Without `overnight`, an end before the start is an
 * error (the end input is invalid, never swapped); with it, the end is on the next day.
 */
export function resolveTimeRangeInputs(
  inputs: TimeRangeInputs,
  overnight: boolean,
): { value: TimeRange | null; error: 'end-before-start' | null } {
  const { start, end } = inputs
  if (!start || !end) {
    return { value: null, error: null }
  }
  if (!overnight && compareTimes(end, start) < 0) {
    return { value: null, error: 'end-before-start' }
  }
  return { value: { start, end } as TimeRange, error: null }
}

/** Applies a new time (or `null`) of one input; `commit` is set only when the value changes. */
export function applyTimeRangeInput(
  inputs: TimeRangeInputs,
  which: 'start' | 'end',
  time: string | null,
  current: TimeRange | null | undefined,
  overnight: boolean,
) {
  const next: TimeRangeInputs = { ...inputs, [which]: time }
  const { value, error } = resolveTimeRangeInputs(next, overnight)
  const changed = !isTimePickerValueEqual('range', current ?? null, value)
  return { inputs: next, error, commit: changed ? { value } : null }
}

/** The inputs after the value changed from outside; a value they already resolve to keeps them. */
export function syncTimeRangeInputs(
  inputs: TimeRangeInputs,
  value: TimeRange | null | undefined,
  overnight: boolean,
): TimeRangeInputs {
  const resolved = resolveTimeRangeInputs(inputs, overnight).value
  if (isTimePickerValueEqual('range', resolved, value ?? null)) {
    return inputs
  }
  return value ? { start: value.start, end: value.end } : { start: null, end: null }
}
