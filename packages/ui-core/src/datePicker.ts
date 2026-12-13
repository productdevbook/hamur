import {
  compareDates,
  formatFullDate,
  formatMonthName,
  formatYear,
  formatYearName,
  getYearOf,
  isValidDate,
  parseYear,
} from './date'
import type { DateRange, DateString, MonthRange, MonthString, YearRange, YearString } from './date'
import {
  getCalendarYearPage,
  isCalendarUnitValue,
  readCalendarUnitValue,
  toCalendarUnit,
} from './calendar'
import type { CalendarUnit, CalendarView } from './calendar'
import type { FieldParts, TimeString } from './dateField'
import type { TimeRange } from './timePicker'

/**
 * The pure decisions of DatePicker and DateRangePicker: the texts they add, what a calendar pick
 * or a preset does, how a range is built from its two inputs, and which month the calendar shows
 * while the field is being typed. The picker composes Field, DateField, Calendar and Popover; the
 * rules that belong to the composition are here and are the same in every adapter.
 *
 * Like the Calendar engine, nothing here reads the clock: `today` is always an input.
 */

/** Which picker: one date, or a range. */
export type DatePickerKind = 'single' | 'range'

/** The texts the picker adds to the field's and the calendar's (`labels` merges all three). */
export interface DatePickerLabels {
  /** The `aria-label` of the trigger. */
  trigger: string
  /** The trigger's label while a date is chosen. `{date}` is the date in full. */
  triggerWithValue: string
  /** The trigger's label of a range picker. */
  rangeTrigger: string
  /** The trigger's label of a range picker with a range. `{start}` and `{end}` are the dates. */
  rangeTriggerWithValue: string
  /** The `aria-label` of the popup (the dialog). */
  popup: string
  /** The `aria-label` of the popup of a range picker. */
  rangePopup: string
  /** The `aria-label` of the Close button. */
  close: string
  /** The name of the start input of a range picker. */
  startInput: string
  /** The name of the end input of a range picker. */
  endInput: string
  /** The message of the end input when its date is before the start. */
  endBeforeStart: string
}

export const DEFAULT_DATE_PICKER_LABELS: DatePickerLabels = {
  trigger: 'Choose date',
  triggerWithValue: 'Change date, {date}',
  rangeTrigger: 'Choose dates',
  rangeTriggerWithValue: 'Change dates, {start} to {end}',
  popup: 'Choose date',
  rangePopup: 'Choose dates',
  close: 'Close',
  startInput: 'Start date',
  endInput: 'End date',
  endBeforeStart: 'End date is before start date',
}

export const DEFAULT_MONTH_PICKER_LABELS: DatePickerLabels = {
  trigger: 'Choose month',
  triggerWithValue: 'Change month, {month}',
  rangeTrigger: 'Choose months',
  rangeTriggerWithValue: 'Change months, {start} to {end}',
  popup: 'Choose month',
  rangePopup: 'Choose months',
  close: 'Close',
  startInput: 'Start month',
  endInput: 'End month',
  endBeforeStart: 'End month is before start month',
}

export const DEFAULT_YEAR_PICKER_LABELS: DatePickerLabels = {
  trigger: 'Choose year',
  triggerWithValue: 'Change year, {year}',
  rangeTrigger: 'Choose years',
  rangeTriggerWithValue: 'Change years, {start} to {end}',
  popup: 'Choose year',
  rangePopup: 'Choose years',
  close: 'Close',
  startInput: 'Start year',
  endInput: 'End year',
  endBeforeStart: 'End year is before start year',
}

const DEFAULT_LABELS_BY_UNIT: Record<CalendarUnit, DatePickerLabels> = {
  day: DEFAULT_DATE_PICKER_LABELS,
  month: DEFAULT_MONTH_PICKER_LABELS,
  year: DEFAULT_YEAR_PICKER_LABELS,
}

/** The labels with the application's overrides applied, over the unit's defaults. */
export function getDatePickerLabels(
  labels: Partial<DatePickerLabels> | undefined,
  unit: CalendarUnit = 'day',
): DatePickerLabels {
  return { ...DEFAULT_LABELS_BY_UNIT[unit], ...pickDefined(labels) }
}

function pickDefined<T extends object>(value: T | undefined): Partial<T> {
  const result: Partial<T> = {}
  if (value) {
    for (const key of Object.keys(value) as (keyof T)[]) {
      if (value[key] !== undefined) {
        result[key] = value[key]
      }
    }
  }
  return result
}

function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match)
}

/** A value of the unit in words: the full date, "November 2026" or "2026". */
export function formatDatePickerValue(locale: string, value: string, unit: CalendarUnit = 'day') {
  return unit === 'day'
    ? formatFullDate(locale, value as DateString)
    : unit === 'month'
      ? formatMonthName(locale, value as MonthString)
      : formatYearName(locale, value as YearString)
}

/**
 * The accessible name of the trigger: "Choose date", or "Change date, Saturday, November 7, 2026"
 * once a date is chosen. The same label for an invalid field (the error is on the group). The
 * template is filled with `date`, `month` and `year` all set to the formatted value.
 */
export function getDatePickerTriggerLabel(
  kind: DatePickerKind,
  labels: DatePickerLabels,
  locale: string,
  value: DatePickerValue | undefined,
  unit: CalendarUnit = 'day',
): string {
  if (kind === 'range') {
    const range = value as DatePickerRange | null | undefined
    return range && isCalendarUnitValue(unit, range.start) && isCalendarUnitValue(unit, range.end)
      ? fill(labels.rangeTriggerWithValue, {
          start: formatDatePickerValue(locale, range.start, unit),
          end: formatDatePickerValue(locale, range.end, unit),
        })
      : labels.rangeTrigger
  }
  if (typeof value === 'string' && isCalendarUnitValue(unit, value)) {
    const text = formatDatePickerValue(locale, value, unit)
    return fill(labels.triggerWithValue, { date: text, month: text, year: text })
  }
  return labels.trigger
}

/** The accessible name of the popup, unless the application names it. */
export function getDatePickerPopupLabel(kind: DatePickerKind, labels: DatePickerLabels) {
  return kind === 'range' ? labels.rangePopup : labels.popup
}

// ---------------------------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------------------------

/** A range of any unit: dates, months or years. */
export type DatePickerRange = DateRange | MonthRange | YearRange

export type DatePickerValue = DateString | MonthString | YearString | DatePickerRange | null

/**
 * A value from outside in the unit's exact form: a range with both ends, the value itself, or
 * `null`. `valid` is `false` when a value was given but is not one (a full date for a month, `'26'`
 * for a year, a range with a bad end), which is read as `null` with a development warning. A
 * runtime number for a year is read as that year, still with the warning.
 */
export function readDatePickerValue(
  kind: DatePickerKind,
  unit: CalendarUnit,
  value: unknown,
): { value: DatePickerValue; valid: boolean } {
  if (value == null) {
    return { value: null, valid: true }
  }
  if (kind === 'range') {
    const range = value as { start?: unknown; end?: unknown }
    const start = readCalendarUnitValue(unit, range.start)
    const end = readCalendarUnitValue(unit, range.end)
    const exact = isCalendarUnitValue(unit, range.start) && isCalendarUnitValue(unit, range.end)
    return start && end
      ? { value: orderDateRange(start, end, unit), valid: exact }
      : { value: null, valid: false }
  }
  const read = readCalendarUnitValue(unit, value)
  return { value: read as DatePickerValue, valid: isCalendarUnitValue(unit, value) }
}

export function isDatePickerValueEqual(
  kind: DatePickerKind,
  a: DatePickerValue | undefined,
  b: DatePickerValue | undefined,
) {
  if (a == null || b == null) {
    return a == null && b == null
  }
  if (kind === 'single') {
    return a === b
  }
  const x = a as DatePickerRange
  const y = b as DatePickerRange
  return x.start === y.start && x.end === y.end
}

/** Whether the value counts as filled (for the Field's `filled`). */
export function isDatePickerFilled(kind: DatePickerKind, value: DatePickerValue | undefined) {
  if (value == null) {
    return false
  }
  return kind === 'single'
    ? (value as unknown) !== ''
    : !!(value as DatePickerRange).start && !!(value as DatePickerRange).end
}

/** What the form submits: `YYYY-MM-DD`, or `start/end` for the Field's own value of a range. */
export function getDatePickerFieldValue(kind: DatePickerKind, value: DatePickerValue | undefined) {
  if (value == null) {
    return ''
  }
  return kind === 'single'
    ? String(value)
    : `${(value as DatePickerRange).start}/${(value as DatePickerRange).end}`
}

/** The names of the hidden inputs of a range picker: `name-start` and `name-end`. */
export function getDateRangePickerInputNames(name: string | undefined) {
  return name
    ? { start: `${name}-start`, end: `${name}-end` }
    : { start: undefined, end: undefined }
}

// ---------------------------------------------------------------------------------------------
// Calendar pick
// ---------------------------------------------------------------------------------------------

export interface DatePickerPick {
  /** The value after the pick. */
  value: DatePickerValue
  /** Whether it differs from the current value (`onValueChange` is called only then). */
  changed: boolean
  /** Whether the popup closes (a pick that completes the value, with `closeOnSelect`). */
  close: boolean
}

/**
 * What a calendar commit does. A single calendar reports `null` when the selected day is pressed
 * again; a picker keeps the date instead (the user chose it) and closes. A range calendar commits
 * only on its second press, so a pick always completes the range and closes with it; the first
 * press, which only sets the anchor, never reaches here.
 */
export function resolveDatePickerPick(
  kind: DatePickerKind,
  current: DatePickerValue | undefined,
  picked: DatePickerValue,
  closeOnSelect: boolean,
): DatePickerPick {
  const next = picked == null && kind === 'single' && current != null ? current : picked
  return {
    value: next,
    changed: !isDatePickerValueEqual(kind, current ?? null, next),
    close: closeOnSelect && next != null,
  }
}

// ---------------------------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------------------------

/** A preset's value: a value of the unit, a range, or a function of today in the unit. */
export type DatePickerPresetValue<Value extends DatePickerValue = DatePickerValue> =
  | Value
  | ((today: any) => Value)

/** A value of any unit: a date, a month or a year. */
export type DatePickerUnitValue = DateString | MonthString | YearString

/**
 * The `value` of the Preset part, in the unit of its picker: a date or a date range for DatePicker
 * and DateRangePicker, a month or a month range for MonthPicker and MonthRangePicker, a year or a
 * year range for YearPicker and YearRangePicker, a time or a time range for TimePicker and
 * TimeRangePicker; or a function of today in that unit, such as
 * `(today: MonthString): MonthRange => …`.
 */
export type DatePickerUnitPreset =
  | DatePickerUnitValue
  | DatePickerRange
  | TimeString
  | TimeRange
  | {
      preset(today: DatePickerUnitValue): DatePickerUnitValue | DatePickerRange
    }['preset']

/**
 * The value of a preset. A function needs `today`, which it receives in the picker's unit (a
 * month picker's preset gets `'2026-11'`); without it (the clock is not known yet) the preset
 * resolves to `null` and the Preset part is disabled.
 */
export function resolveDatePickerPreset(
  preset: DatePickerPresetValue,
  today: string | null | undefined,
  unit: CalendarUnit = 'day',
): DatePickerValue {
  if (typeof preset === 'function') {
    const truncated = unit === 'day' ? today : toCalendarUnit(unit, today)
    return truncated ? preset(truncated) : null
  }
  return preset
}

/** A range with its ends ordered; `null` when an end is not a value of the unit. */
export function orderDateRange(start: string, end: string): DateRange | null
export function orderDateRange(
  start: string,
  end: string,
  unit: CalendarUnit,
): DatePickerRange | null
export function orderDateRange(
  start: string,
  end: string,
  unit: CalendarUnit = 'day',
): DatePickerRange | null {
  const valid = unit === 'day' ? isValidDate : (value: string) => isCalendarUnitValue(unit, value)
  if (!valid(start) || !valid(end)) {
    return null
  }
  return (
    compareDates(start, end) <= 0 ? { start, end } : { start: end, end: start }
  ) as DatePickerRange
}

// ---------------------------------------------------------------------------------------------
// Range inputs
// ---------------------------------------------------------------------------------------------

/** What the two inputs of a range picker hold: a complete value each, or `null`. */
export interface DateRangeInputs {
  start: string | null
  end: string | null
}

export const EMPTY_DATE_RANGE_INPUTS: DateRangeInputs = { start: null, end: null }

export function getDateRangeInputs(value: DatePickerRange | null | undefined): DateRangeInputs {
  return value ? { start: value.start, end: value.end } : EMPTY_DATE_RANGE_INPUTS
}

export interface DateRangeResolution {
  /** The range the inputs make, `null` while one is missing or the pair is not ordered. */
  value: DatePickerRange | null
  /** `'end-before-start'` when both dates exist and the end is earlier. */
  error: 'end-before-start' | null
}

/**
 * The value of a range picker from its two inputs. A range exists only when both are complete and
 * ordered. An end typed before the start is not swapped: the pair is an error (the end input is
 * invalid), because direction is unambiguous when typing (the calendar, where it is not, orders
 * the two presses).
 */
export function resolveDateRangeInputs(inputs: DateRangeInputs): DateRangeResolution {
  const { start, end } = inputs
  if (!start || !end) {
    return { value: null, error: null }
  }
  if (compareDates(end, start) < 0) {
    return { value: null, error: 'end-before-start' }
  }
  return { value: { start, end } as DatePickerRange, error: null }
}

// ---------------------------------------------------------------------------------------------
// Month follow
// ---------------------------------------------------------------------------------------------

/**
 * The month the calendar shows while the field is typed: the value's month once the date is
 * complete, else the month the year and month segments name (a partial field), else `null` (the
 * calendar keeps its month). A year of fewer than four digits is not a year yet.
 */
export function getDatePickerFollowMonth(
  value: string | null | undefined,
  parts: Pick<FieldParts, 'year' | 'month'> | null | undefined,
): MonthString | null {
  if (value && isValidDate(value.slice(0, 10))) {
    return value.slice(0, 7) as MonthString
  }
  if (parts && parts.year != null && parts.month != null && parts.year >= 1000) {
    const month = String(parts.month).padStart(2, '0')
    if (parts.month >= 1 && parts.month <= 12) {
      return `${String(parts.year).padStart(4, '0')}-${month}` as MonthString
    }
  }
  return null
}

/**
 * The month the calendar shows when the popup opens: the value's (the start of a range), else
 * today's, else `null` (the calendar resolves it itself once `today` is known).
 */
export function getDatePickerOpenMonth(
  value: DatePickerValue | undefined,
  today: DateString | null | undefined,
): MonthString | null {
  const date = value == null ? null : typeof value === 'string' ? value : value.start
  if (date && isValidDate(date)) {
    return date.slice(0, 7) as MonthString
  }
  return today ? (today.slice(0, 7) as MonthString) : null
}

/** The first value of a picker value: the date, month or year, or a range's start. */
function firstOf(value: DatePickerValue | undefined): string | null {
  return value == null ? null : typeof value === 'string' ? value : value.start
}

/** The bounds and page size a year page is computed with. */
export interface DatePickerYearPageOptions {
  min?: string | null | undefined
  max?: string | null | undefined
  yearsPerPage?: number | undefined
}

function yearPageOf(year: YearString, options: DatePickerYearPageOptions) {
  return getCalendarYearPage(
    year,
    options.yearsPerPage && options.yearsPerPage > 0 ? options.yearsPerPage : 12,
    toCalendarUnit('year', options.min),
    toCalendarUnit('year', options.max, 'end'),
  )
}

/**
 * The first year a month or year picker's calendar shows when the popup opens: for months the
 * year of the value (a range's start), else today's; for years the page that holds it (row 65 of
 * the record). `null` before today is known and with no value.
 */
export function getDatePickerOpenYear(
  unit: 'month' | 'year',
  value: DatePickerValue | undefined,
  today: string | null | undefined,
  options: DatePickerYearPageOptions = {},
): YearString | null {
  const first = firstOf(value)
  const year =
    (first && isCalendarUnitValue(unit, first) ? getYearOf(first) : null) ??
    (today ? getYearOf(today) : null)
  if (!year) {
    return null
  }
  return unit === 'month' ? year : yearPageOf(year, options)
}

/**
 * The first year a month or year picker shows while the field is typed: the year of the value
 * once complete, else the year segment once it has four digits; a year picker moves only to a
 * page that holds it. `null` keeps what is shown.
 */
export function getDatePickerFollowYear(
  unit: 'month' | 'year',
  value: string | null | undefined,
  parts: Pick<FieldParts, 'year'> | null | undefined,
  shown: YearString | null | undefined,
  options: DatePickerYearPageOptions = {},
): YearString | null {
  const year =
    (value && isCalendarUnitValue(unit, value) ? getYearOf(value) : null) ??
    (parts && parts.year != null && parts.year >= 1000 ? formatYear(parts.year) : null)
  if (!year) {
    return null
  }
  if (unit === 'month') {
    return year === shown ? null : year
  }
  const first = shown ? parseYear(shown) : null
  const size = options.yearsPerPage && options.yearsPerPage > 0 ? options.yearsPerPage : 12
  const target = parseYear(year)!
  if (first != null && target >= first && target < first + size) {
    return null
  }
  return yearPageOf(year, options)
}

/**
 * The view a picker returns to after its popup has closed: `defaultView` when the view differs
 * from it, `null` when nothing changes (and nothing is reported).
 */
export function getDatePickerViewReset(
  view: CalendarView | null | undefined,
  defaultView: CalendarView,
  unit: CalendarUnit = 'day',
): CalendarView | null {
  if (unit === 'year') {
    return null
  }
  return view != null && view !== defaultView ? defaultView : null
}

/**
 * A `value` or `defaultValue` prop in the picker's form: a month or year picker reads it in its
 * unit (`valid` is `false` when it was not exactly one, see `readDatePickerValue`); a date picker
 * and a missing value pass through.
 */
export function resolveDatePickerValueProp(
  kind: DatePickerKind,
  unit: CalendarUnit,
  value: unknown,
): { value: DatePickerValue | undefined; valid: boolean } {
  if (unit === 'day' || value === undefined) {
    return { value: value as DatePickerValue | undefined, valid: true }
  }
  return readDatePickerValue(kind, unit, value)
}

/** The page a picker's calendar shows: a date picker's first month, a month or year picker's year. */
export interface DatePickerPage {
  visibleMonth: MonthString | null
  visibleYear: YearString | null
}

/** What a picker's page is resolved from. */
export interface DatePickerPageOptions extends DatePickerYearPageOptions {
  unit: CalendarUnit
  /** The page shown now. */
  visibleMonth?: MonthString | null | undefined
  visibleYear?: YearString | null | undefined
}

function pageChange(
  options: DatePickerPageOptions,
  month: MonthString | null,
  year: YearString | null,
): Partial<DatePickerPage> | null {
  if (options.unit === 'day') {
    return month && month !== options.visibleMonth ? { visibleMonth: month } : null
  }
  return year && year !== options.visibleYear ? { visibleYear: year } : null
}

/**
 * The page a picker starts on: a date picker's open month, a month or year picker's
 * `defaultVisibleYear` (as a year), else its open year.
 */
export function getDatePickerInitialPage(
  options: DatePickerYearPageOptions & {
    unit: CalendarUnit
    value: DatePickerValue | undefined
    today: string | null | undefined
    defaultVisibleYear?: string | null | undefined
  },
): DatePickerPage {
  const { unit, value, today } = options
  if (unit === 'day') {
    return {
      visibleMonth: getDatePickerOpenMonth(value, today as DateString | null | undefined),
      visibleYear: null,
    }
  }
  const given = options.defaultVisibleYear
    ? (toCalendarUnit('year', options.defaultVisibleYear) as YearString | null)
    : null
  return {
    visibleMonth: null,
    visibleYear: given ?? getDatePickerOpenYear(unit, value, today, options),
  }
}

/**
 * The page change when the popup opens: the value's page, else today's. `null` when it is shown
 * already; otherwise the one key to set (reason `'none'`).
 */
export function getDatePickerOpenPage(
  options: DatePickerPageOptions & {
    value: DatePickerValue | undefined
    today: string | null | undefined
  },
): Partial<DatePickerPage> | null {
  const { unit, value, today } = options
  return unit === 'day'
    ? pageChange(options, getDatePickerOpenMonth(value, today as DateString | null), null)
    : pageChange(options, null, getDatePickerOpenYear(unit, value, today, options))
}

/**
 * The page change while the picker's value or field changes: `from` is `'value'` (a committed
 * value), `'parts'` (the segments typed so far) or `'input'` (a range input that does not commit
 * yet, which a date picker does not follow). `null` keeps what is shown.
 */
export function getDatePickerFollowPage(
  options: DatePickerPageOptions & {
    from: 'value' | 'parts' | 'input'
    value?: DatePickerValue | string | undefined
    parts?: Pick<FieldParts, 'year' | 'month'> | null | undefined
  },
): Partial<DatePickerPage> | null {
  const { unit, from } = options
  const value = from === 'parts' ? null : firstOf(options.value as DatePickerValue | undefined)
  const parts = from === 'parts' ? options.parts : null
  if (unit === 'day') {
    if (from === 'input') {
      return null
    }
    const month =
      from === 'value'
        ? value
          ? (value.slice(0, 7) as MonthString)
          : null
        : getDatePickerFollowMonth(null, parts)
    return pageChange(options, month, null)
  }
  return pageChange(
    options,
    null,
    getDatePickerFollowYear(unit, value, parts, options.visibleYear, options),
  )
}

/** Today as a date for the picker's field placeholder: a month's first day for a month `today`. */
export function getDatePickerFieldToday(
  unit: CalendarUnit,
  today: string | null | undefined,
): DateString | undefined {
  if (unit === 'day') {
    return (today ?? undefined) as DateString | undefined
  }
  return (toCalendarUnit('day', today) as DateString | null) ?? undefined
}

/** What the picker hands its popup calendar. */
export interface DatePickerCalendarSource<VisibleMonthHandler, VisibleYearHandler, ViewHandler> {
  unit: CalendarUnit
  isDateUnavailable: unknown
  isDateDisabled: unknown
  firstDayOfWeek: unknown
  visibleMonth: unknown
  setVisibleMonth: VisibleMonthHandler
  visibleMonths: unknown
  fixedWeeks: unknown
  visibleYear: unknown
  setVisibleYear: VisibleYearHandler
  visibleYears: unknown
  view: unknown
  setView: ViewHandler
  views: unknown
  columns: unknown
  yearsPerPage: unknown
}

/**
 * The props the popup calendar takes from the picker, by unit: a date picker's day props, a month
 * or year picker's year page and its unit's predicates (`isMonthUnavailable`, `isYearDisabled`,
 * ...), the views for every unit but year. The value, bounds, locale and `pageBehavior` are passed
 * by every unit and are not included.
 */
export function getDatePickerCalendarProps<M, Y, V>(
  source: DatePickerCalendarSource<M, Y, V>,
): Record<string, unknown> {
  const { unit } = source
  const views =
    unit === 'year'
      ? { yearsPerPage: source.yearsPerPage, columns: source.columns }
      : {
          view: source.view,
          onViewChange: source.setView,
          views: source.views,
          columns: source.columns,
          yearsPerPage: source.yearsPerPage,
        }
  if (unit === 'day') {
    return {
      isDateUnavailable: source.isDateUnavailable,
      isDateDisabled: source.isDateDisabled,
      firstDayOfWeek: source.firstDayOfWeek,
      visibleMonth: source.visibleMonth,
      onVisibleMonthChange: source.setVisibleMonth,
      visibleMonths: source.visibleMonths,
      fixedWeeks: source.fixedWeeks,
      ...views,
    }
  }
  const predicates =
    unit === 'month'
      ? { isMonthUnavailable: source.isDateUnavailable, isMonthDisabled: source.isDateDisabled }
      : { isYearUnavailable: source.isDateUnavailable, isYearDisabled: source.isDateDisabled }
  return {
    visibleYear: source.visibleYear,
    onVisibleYearChange: source.setVisibleYear,
    visibleYears: source.visibleYears,
    ...predicates,
    ...views,
  }
}

// ---------------------------------------------------------------------------------------------
// Focus
// ---------------------------------------------------------------------------------------------

/** The day the popup focuses when it opens: the calendar's tab stop (selected, today, first). */
export const DATE_PICKER_INITIAL_FOCUS_SELECTOR = '[role="gridcell"][tabindex="0"]'

/** Where focus goes when the popup closes. */
export type DatePickerFinalFocus = 'trigger' | 'segment'

/**
 * Where focus returns: the segment the popup was opened from (Alt+Down on a segment, the APG
 * combobox rule), else the trigger (the APG dialog rule).
 */
export function getDatePickerFinalFocus(
  openedFrom: 'trigger' | 'segment' | 'other',
): DatePickerFinalFocus {
  return openedFrom === 'segment' ? 'segment' : 'trigger'
}

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

/** Whether a key on a segment opens the popup (Alt+Down, the combobox key). */
export function isDatePickerOpenKey(event: {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
}) {
  return (
    event.key === 'ArrowDown' && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
  )
}

/** The state of the control, popup and trigger parts. */
export function getDatePickerPartState<FieldState extends object>(
  fieldState: FieldState,
  options: { open: boolean; focused?: boolean | undefined },
) {
  return { ...fieldState, open: options.open, focused: options.focused ?? false }
}

// ---------------------------------------------------------------------------------------------
// Range inputs: the flow from two inputs to one value
// ---------------------------------------------------------------------------------------------

export interface DateRangeInputChange {
  /** The inputs after the change. */
  inputs: DateRangeInputs
  /** The error of the pair, if any. */
  error: 'end-before-start' | null
  /**
   * The value to report: set only when the committed value changes (a complete, ordered pair, or
   * `null` when a committed range loses an end or stops being ordered). `onValueChange` is never
   * called with a partial value.
   */
  commit: { value: DatePickerRange | null } | null
}

/**
 * Applies a new date (or `null`) of one input. `current` is the committed value. The pair becomes
 * a value only when both inputs are complete and ordered; a committed range whose pair no longer
 * holds is replaced by `null`, so the value never disagrees with the fields.
 */
export function applyDateRangeInput(
  inputs: DateRangeInputs,
  which: 'start' | 'end',
  date: string | null,
  current: DatePickerRange | null | undefined,
): DateRangeInputChange {
  const next: DateRangeInputs = { ...inputs, [which]: date }
  const { value, error } = resolveDateRangeInputs(next)
  const committed = current ?? null
  const changed = !isDatePickerValueEqual('range', committed, value)
  return { inputs: next, error, commit: changed ? { value } : null }
}

/**
 * The inputs after the committed value changed from outside (a controlled `value`, a calendar
 * pick, a preset, the form's reset). A value equal to the one the inputs already resolve to keeps
 * them (a half-typed pair is not lost when the value stays `null`).
 */
export function syncDateRangeInputs(
  inputs: DateRangeInputs,
  value: DatePickerRange | null | undefined,
): DateRangeInputs {
  const resolved = resolveDateRangeInputs(inputs).value
  if (isDatePickerValueEqual('range', resolved, value ?? null)) {
    return inputs
  }
  return getDateRangeInputs(value)
}
