import {
  addDays,
  addMonths,
  addMonthsToMonth,
  addYears,
  compareDates,
  differenceInDays,
  differenceInMonths,
  endOfMonth,
  endOfWeek,
  formatDayNumber,
  formatFullDate,
  formatMonth,
  formatMonthCell,
  formatMonthName,
  formatMonthRange,
  formatYear,
  formatYearName,
  formatYearRange,
  getDayOfWeek,
  getMonthOf,
  getWeekInfo,
  getWeekdayName,
  getYearOf,
  getYearPageStart,
  isLocaleRtl,
  isValidDate,
  isValidMonth,
  isValidYear,
  MAX_YEAR,
  parseDate,
  parseMonth,
  parseYear,
  startOfMonth,
  startOfWeek,
} from './date'
import type { DateRange, DateString, MonthString, Weekday, YearString } from './date'
import { fieldValidityMapping } from './field'
import type { Props } from './props'

export type CalendarMode = 'single' | 'multiple' | 'range'

/** The unit of a calendar's value: a date, a month or a year. */
export type CalendarUnit = 'day' | 'month' | 'year'

/** The unit of the grid a calendar shows, never finer than its value's unit. */
export type CalendarView = CalendarUnit

/** An entry of `getCalendarMonthOptions` and `getCalendarYearOptions`. */
export interface CalendarOption<Value extends string> {
  value: Value
  label: string
  disabled: boolean
}

/** The value of a calendar: a date, a list of dates (`multiple`) or a range, `null` when empty. */
export type CalendarValue = DateString | DateString[] | DateRange | null

export type CalendarPageBehavior = 'visible' | 'single'

/** Why a calendar reports a change. */
export type CalendarChangeReason = 'pointer' | 'keyboard'

/** The Field's validity attributes (`data-valid`, `data-invalid`, ...) on the root. */
export const calendarStateAttributes = fieldValidityMapping

/** The English texts the calendar adds to what the application renders. */
export interface CalendarLabels {
  /** The `aria-label` of the previous button. */
  previousMonth: string
  /** The `aria-label` of the next button. */
  nextMonth: string
  /** Added to the name of today's day. */
  today: string
  /** Added to the name of a selected day. */
  selected: string
  /** Added to the name of an unavailable day. */
  unavailable: string
  /** Range status text when the start is chosen. `{date}` is the start. */
  rangeStart: string
  /** Range status text when a range is committed. `{start}` and `{end}` are the dates. */
  rangeSelected: string
  /** Range status text when the pending range is canceled. */
  rangeCanceled: string
  /** The `aria-label` of the previous button in a month view. */
  previousYear: string
  /** The `aria-label` of the next button in a month view. */
  nextYear: string
  /** The `aria-label` of the previous button in a year view. */
  previousYears: string
  /** The `aria-label` of the next button in a year view. */
  nextYears: string
  /** Added to the view trigger's name when a press shows the days. */
  chooseDay: string
  /** Added to the view trigger's name when a press shows the months. */
  chooseMonth: string
  /** Added to the view trigger's name when a press shows the years. */
  chooseYear: string
  /** Added to the name of the current month. */
  currentMonth: string
  /** Added to the name of the current year. */
  currentYear: string
  /** Range status text when the start month is chosen. `{month}` is the month. */
  rangeStartMonth: string
  /** Range status text when the start year is chosen. `{year}` is the year. */
  rangeStartYear: string
  /** The validation message of a month outside `min` and `max` where the browser has no month input. */
  outOfRange: string
}

export const DEFAULT_CALENDAR_LABELS: CalendarLabels = {
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  today: 'today',
  selected: 'selected',
  unavailable: 'unavailable',
  rangeStart: 'From {date}, choose the end date',
  rangeSelected: '{start} to {end} selected',
  rangeCanceled: 'Range selection canceled',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  previousYears: 'Previous years',
  nextYears: 'Next years',
  chooseDay: 'choose day',
  chooseMonth: 'choose month',
  chooseYear: 'choose year',
  currentMonth: 'current month',
  currentYear: 'current year',
  rangeStartMonth: 'From {month}, choose the end month',
  rangeStartYear: 'From {year}, choose the end year',
  outOfRange: 'The value is outside the allowed range.',
}

/** What an adapter hands over about the calendar, before it is resolved into a model. */
export interface CalendarInput {
  mode: CalendarMode
  value: unknown
  min?: string | null | undefined
  max?: string | null | undefined
  /** Whether a day cannot be chosen but can hold focus. `anchor` is the pending start of a range. */
  isDateUnavailable?: ((date: DateString, anchor: DateString | null) => boolean) | undefined
  /** Whether a day is skipped by navigation and cannot be chosen. */
  isDateDisabled?: ((date: DateString) => boolean) | undefined
  locale: string
  /** 0 (Sunday) to 6. The locale's first day when missing. */
  firstDayOfWeek?: number | null | undefined
  /** The first visible month, resolved by the adapter (controlled or state). */
  visibleMonth?: string | null | undefined
  visibleMonths?: number | undefined
  pageBehavior?: CalendarPageBehavior | undefined
  fixedWeeks?: boolean | undefined
  /** The date of today; the calendar never reads the clock. `null` until known. */
  today?: string | null | undefined
  disabled?: boolean | undefined
  readOnly?: boolean | undefined
  /** `true` when a direction provider says right to left; the locale decides otherwise. */
  rtl?: boolean | undefined
  disallowEmptySelection?: boolean | undefined
  maxSelected?: number | undefined
  labels?: Partial<CalendarLabels> | undefined
  /** The unit of the value. */
  unit?: CalendarUnit | undefined
  /** The view shown, resolved by the adapter (controlled or state). The unit when missing. */
  view?: CalendarView | null | undefined
  /** The views the user can reach. Every view the root can show when missing. */
  views?: readonly CalendarView[] | undefined
  /** The cells per row of the month and year grids. */
  columns?: number | undefined
  /** The years of a year grid. */
  yearsPerPage?: number | undefined
  /** The first year shown: the month grids' (month unit) or the year grid's page (year unit). */
  visibleYear?: string | null | undefined
  /** The number of years a month calendar shows. */
  visibleYears?: number | undefined
  isMonthDisabled?: ((month: MonthString) => boolean) | undefined
  isMonthUnavailable?: ((month: MonthString, anchor: MonthString | null) => boolean) | undefined
  isYearDisabled?: ((year: YearString) => boolean) | undefined
  isYearUnavailable?: ((year: YearString, anchor: YearString | null) => boolean) | undefined
}

/**
 * The interaction state the controller keeps. `anchor`, `hovered`, `activeDate` and `focusedDate`
 * hold values of the calendar's unit; the `nav` fields hold the cells of a navigation view.
 */
export interface CalendarInteraction {
  /** The first press of a range that waits for its second. */
  anchor: string | null
  /** The day the pointer is over, for the range preview. */
  hovered: string | null
  /** The day that holds the tab stop: the last one that had focus. */
  activeDate: string | null
  /** The day that has focus right now. */
  focusedDate: string | null
  /** The text of the range status region (`role="status"`). */
  status: string
  /** The navigation cell that last had focus. */
  navActive?: string | null | undefined
  /** The navigation cell that has focus right now. */
  navFocused?: string | null | undefined
  /** The first year of a navigation year view, once it was paged. */
  yearPage?: string | null | undefined
}

export const EMPTY_CALENDAR_INTERACTION: CalendarInteraction = {
  anchor: null,
  hovered: null,
  activeDate: null,
  focusedDate: null,
  status: '',
  navActive: null,
  navFocused: null,
  yearPage: null,
}

export interface CalendarModel {
  mode: CalendarMode
  unit: CalendarUnit
  view: CalendarView
  views: CalendarView[]
  columns: number
  yearsPerPage: number
  locale: string
  firstDay: Weekday
  weekend: Weekday[]
  rtl: boolean
  /** The bounds in the unit's form (a coarser bound expanded, a finer one truncated). */
  min: string | null
  max: string | null
  /** Today in the unit's form. */
  today: string | null
  /** The first visible month, `null` until it is known (no value, no `today`). */
  visibleMonth: MonthString | null
  visibleMonths: number
  fixedWeeks: boolean
  pageBehavior: CalendarPageBehavior
  disabled: boolean
  readOnly: boolean
  disallowEmptySelection: boolean
  maxSelected: number | undefined
  labels: CalendarLabels
  /** The selected values (single and multiple), ascending. */
  dates: string[]
  /** The selected range (range mode). */
  range: { start: string; end: string } | null
  anchor: string | null
  /** The far end of the pending range while there is an anchor. */
  previewEnd: string | null
  activeDate: string | null
  focusedDate: string | null
  /** The value cell that holds the roving tab stop. */
  tabStop: string | null
  /** The first year of the month grids, `null` until known. */
  visibleYear: YearString | null
  visibleYears: number
  /** The first year of the year grid, `null` until known. */
  yearPage: YearString | null
  navActive: string | null
  navFocused: string | null
  /** The navigation cell that holds the roving tab stop. */
  navTabStop: string | null
  isDateUnavailable: CalendarInput['isDateUnavailable']
  isDateDisabled: CalendarInput['isDateDisabled']
  isMonthDisabled: CalendarInput['isMonthDisabled']
  isMonthUnavailable: CalendarInput['isMonthUnavailable']
  isYearDisabled: CalendarInput['isYearDisabled']
  isYearUnavailable: CalendarInput['isYearUnavailable']
}

// ---------------------------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------------------------

/** The value of an empty calendar of a mode. */
export function getCalendarDefaultValue(mode: CalendarMode, defaultValue: unknown): unknown {
  return defaultValue ?? (mode === 'multiple' ? [] : null)
}

const UNIT_ORDER: Record<CalendarUnit, number> = { day: 0, month: 1, year: 2 }

/** Whether `value` is exactly a value of the unit: `'2026-11-07'`, `'2026-11'` or `'2026'`. */
export function isCalendarUnitValue(unit: CalendarUnit, value: unknown): value is string {
  return unit === 'day'
    ? isValidDate(value)
    : unit === 'month'
      ? isValidMonth(value)
      : isValidYear(value)
}

/**
 * A value of the unit, or `null`. A whole number is read as a year (the types forbid it, but apps
 * porting from a number-valued year picker pass one).
 */
export function readCalendarUnitValue(unit: CalendarUnit, value: unknown): string | null {
  if (
    unit === 'year' &&
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_YEAR
  ) {
    return formatYear(value)
  }
  return isCalendarUnitValue(unit, value) ? value : null
}

/**
 * A date, month or year string in the unit's form: a finer one truncated, a coarser one expanded
 * to its first (`start`) or last (`end`) part. `null` for anything else.
 */
export function toCalendarUnit(
  unit: CalendarUnit,
  value: unknown,
  side: 'start' | 'end' = 'start',
): string | null {
  if (typeof value !== 'string') {
    return null
  }
  if (isValidYear(value)) {
    if (unit === 'year') {
      return value
    }
    const month = `${value}-${side === 'start' ? '01' : '12'}` as MonthString
    return unit === 'month' ? month : side === 'start' ? startOfMonth(month) : endOfMonth(month)
  }
  if (isValidMonth(value)) {
    return unit === 'day'
      ? side === 'start'
        ? startOfMonth(value)
        : endOfMonth(value)
      : unit === 'month'
        ? value
        : getYearOf(value)
  }
  if (isValidDate(value)) {
    return unit === 'day' ? value : unit === 'month' ? getMonthOf(value) : getYearOf(value)
  }
  return null
}

function normalizeRange(value: unknown, unit: CalendarUnit = 'day'): DateRange | null {
  if (!value || typeof value !== 'object') {
    return null
  }
  const start = readCalendarUnitValue(unit, (value as Partial<DateRange>).start)
  const end = readCalendarUnitValue(unit, (value as Partial<DateRange>).end)
  if (start == null || end == null) {
    return null
  }
  return (compareDates(start, end) <= 0 ? { start, end } : { start: end, end: start }) as DateRange
}

/** The selected values of a value, ascending and without duplicates; invalid ones are dropped. */
export function getCalendarSelectedDates(
  mode: CalendarMode,
  value: unknown,
  unit: CalendarUnit = 'day',
): DateString[] {
  if (mode === 'range') {
    const range = normalizeRange(value, unit)
    return range ? [range.start, range.end] : []
  }
  const list = Array.isArray(value) ? value : value == null ? [] : [value]
  const dates = list
    .map((entry) => readCalendarUnitValue(unit, entry))
    .filter((entry): entry is string => entry != null)
  return [...new Set(dates)].sort(compareDates) as DateString[]
}

/** Whether the Field counts the calendar as filled. */
export function isCalendarFilled(mode: CalendarMode, value: unknown, unit: CalendarUnit = 'day') {
  return mode === 'range'
    ? normalizeRange(value, unit) !== null
    : getCalendarSelectedDates(mode, value, unit).length > 0
}

/** Whether two values are the same selection. */
export function isCalendarValueEqual(
  mode: CalendarMode,
  a: unknown,
  b: unknown,
  unit: CalendarUnit = 'day',
) {
  return getCalendarFieldValue(mode, a, unit) === getCalendarFieldValue(mode, b, unit)
}

/**
 * What the Field reads as the value: the value, the values joined with commas, or an ISO 8601
 * interval (`2026-11-02/2026-11-06`, `2026-01/2026-03`, `2020/2026`).
 */
export function getCalendarFieldValue(
  mode: CalendarMode,
  value: unknown,
  unit: CalendarUnit = 'day',
): string {
  if (mode === 'range') {
    const range = normalizeRange(value, unit)
    return range ? `${range.start}/${range.end}` : ''
  }
  return getCalendarSelectedDates(mode, value, unit).join(',')
}

/**
 * The month a calendar starts on: `defaultVisibleMonth`, else the month of the selection.
 * `null` leaves it to "today".
 */
export function getCalendarInitialMonth(
  mode: CalendarMode,
  value: unknown,
  defaultVisibleMonth?: string | null,
): MonthString | null {
  return (
    (defaultVisibleMonth ? getMonthOf(defaultVisibleMonth) : null) ??
    getCalendarSelectedDates(mode, value)
      .map((date) => getMonthOf(date))
      .find((month) => month != null) ??
    null
  )
}

/**
 * The first year a month or year calendar starts on: `defaultVisibleYear`, else the year of the
 * selection (for years, its page by `getCalendarYearPage`). `null` leaves it to "today".
 */
export function getCalendarInitialYear(
  unit: CalendarUnit,
  mode: CalendarMode,
  value: unknown,
  defaultVisibleYear?: string | null,
  options: {
    min?: string | null | undefined
    max?: string | null | undefined
    yearsPerPage?: number | undefined
  } = {},
): YearString | null {
  const given = defaultVisibleYear ? toCalendarUnit('year', defaultVisibleYear) : null
  if (given) {
    return given as YearString
  }
  const first = getCalendarSelectedDates(mode, value, unit)[0]
  const year = first ? getYearOf(first) : null
  if (!year || unit !== 'year') {
    return year
  }
  return getCalendarYearPage(
    year,
    readPositiveInteger(options.yearsPerPage, 12),
    toCalendarUnit('year', options.min),
    toCalendarUnit('year', options.max, 'end'),
  )
}

/**
 * The page a calendar root starts on: a day calendar's first visible month, a month or year
 * calendar's first visible year; the other is `null`.
 */
export function getCalendarInitialPage(options: {
  unit: CalendarUnit
  mode: CalendarMode
  value: unknown
  defaultVisibleMonth?: string | null | undefined
  defaultVisibleYear?: string | null | undefined
  min?: string | null | undefined
  max?: string | null | undefined
  yearsPerPage?: number | undefined
}): { visibleMonth: MonthString | null; visibleYear: YearString | null } {
  const { unit, mode, value } = options
  return unit === 'day'
    ? {
        visibleMonth: getCalendarInitialMonth(mode, value, options.defaultVisibleMonth),
        visibleYear: null,
      }
    : {
        visibleMonth: null,
        visibleYear: getCalendarInitialYear(unit, mode, value, options.defaultVisibleYear, options),
      }
}

/** The view a root shows when uncontrolled and no `defaultView` is given: its unit's. */
export function getCalendarDefaultView(
  unit: CalendarUnit,
  defaultView: CalendarView | null | undefined,
): CalendarView {
  return defaultView ?? unit
}

/**
 * Whether a month or year root has a controlled `value` it cannot change: no `onValueChange` and
 * not read only (a development warning).
 */
export function isCalendarValueWithoutHandler(options: {
  unit: CalendarUnit
  controlled: boolean
  hasHandler: boolean
  readOnly: boolean | undefined
}) {
  return options.unit !== 'day' && options.controlled && !options.hasHandler && !options.readOnly
}

/** The value the controller highlights: `highlightedDate`, `highlightedMonth` or `highlightedYear`. */
export function getCalendarHighlightedValue(options: {
  highlightedDate?: string | null | undefined
  highlightedMonth?: string | null | undefined
  highlightedYear?: string | null | undefined
}): string | null | undefined {
  return options.highlightedDate ?? options.highlightedMonth ?? options.highlightedYear
}

/**
 * The value the Field validates: a month or year range validates its form value (`start/end`, or
 * `null` when empty), every other root its value.
 */
export function getCalendarValidationValue(
  mode: CalendarMode,
  unit: CalendarUnit,
  value: unknown,
  fieldValue: string,
): unknown {
  return unit !== 'day' && mode === 'range' ? fieldValue || null : value
}

/** The hidden inputs a form submits: one value, one per value, or `start` and `end` suffixes. */
export function getCalendarFormEntries(
  mode: CalendarMode,
  value: unknown,
  name: string | undefined,
  unit: CalendarUnit = 'day',
): Array<{ key: string; name: string; value: string }> {
  if (!name) {
    return []
  }
  if (mode === 'range') {
    const range = normalizeRange(value, unit)
    return range
      ? [
          { key: 'start', name: `${name}-start`, value: range.start },
          { key: 'end', name: `${name}-end`, value: range.end },
        ]
      : []
  }
  const dates = getCalendarSelectedDates(mode, value, unit)
  return mode === 'multiple'
    ? dates.map((date) => ({ key: date, name, value: date }))
    : dates.length
      ? [{ key: dates[0], name, value: dates[0] }]
      : []
}

function readPositiveInteger(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : fallback
}

/**
 * The first year of a page of years (row 65 of the record): the decade start when a page has 10
 * or more years, else a multiple of `yearsPerPage`; moved back so `max` is on the page, then
 * forward to `min`, then at least year 1.
 */
export function getCalendarYearPage(
  year: string,
  yearsPerPage: number,
  min?: string | null,
  max?: string | null,
): YearString {
  let start = parseYear(getYearPageStart(year as YearString, yearsPerPage)) ?? 1
  const maxYear = max ? parseYear(max) : null
  const minYear = min ? parseYear(min) : null
  if (maxYear != null && start + yearsPerPage - 1 > maxYear) {
    start = maxYear - yearsPerPage + 1
  }
  if (minYear != null && start < minYear) {
    start = minYear
  }
  return formatYear(Math.min(Math.max(start, 1), MAX_YEAR))
}

// ---------------------------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------------------------

/**
 * The first visible month: the given one, else the month of `today`, kept inside `min` and `max`
 * so that every visible month is allowed when the allowed range is long enough.
 */
export function resolveCalendarVisibleMonth(options: {
  visibleMonth?: string | null | undefined
  today?: string | null | undefined
  min?: string | null | undefined
  max?: string | null | undefined
  visibleMonths?: number | undefined
}): MonthString | null {
  const count = Math.max(1, options.visibleMonths ?? 1)
  let month =
    (options.visibleMonth ? getMonthOf(options.visibleMonth) : null) ??
    (options.today ? getMonthOf(options.today) : null)
  if (!month) {
    return null
  }
  const maxMonth = options.max ? getMonthOf(options.max) : null
  const minMonth = options.min ? getMonthOf(options.min) : null
  if (maxMonth && differenceInMonths(month, maxMonth) < count - 1) {
    month = addMonthsToMonth(maxMonth, -(count - 1))
  }
  if (minMonth && differenceInMonths(minMonth, month) < 0) {
    month = minMonth
  }
  return month
}

function isDateInRange(date: string, min: string | null, max: string | null) {
  return (
    (min == null || compareDates(date, min) >= 0) && (max == null || compareDates(date, max) <= 0)
  )
}

/** Whether `date` cannot be chosen or focused: outside `min`/`max`, `isDateDisabled`, or disabled. */
export function isCalendarDateDisabled(model: CalendarModel, date: DateString): boolean {
  if (model.unit != null && model.unit !== 'day') {
    return isCalendarPeriodDisabled(model, model.unit, date)
  }
  return (
    model.disabled ||
    !isDateInRange(date, model.min, model.max) ||
    model.isDateDisabled?.(date) === true
  )
}

/** Whether `date` can hold focus but not be chosen. */
export function isCalendarDateUnavailable(model: CalendarModel, date: DateString): boolean {
  if (model.unit != null && model.unit !== 'day') {
    return isCalendarPeriodUnavailable(model, model.unit, date)
  }
  return model.isDateUnavailable?.(date, model.anchor as DateString | null) === true
}

/** A bound of the model read in a unit as coarse as the model's or coarser. */
function getUnitBound(model: CalendarModel, unit: CalendarUnit, side: 'min' | 'max') {
  const bound = side === 'min' ? model.min : model.max
  if (!bound || unit === (model.unit ?? 'day')) {
    return bound
  }
  return unit === 'month' ? getMonthOf(bound) : getYearOf(bound)
}

/** Whether a month or year is inside `min` and `max` read in its unit (one of its days is). */
export function isCalendarPeriodInBounds(model: CalendarModel, unit: CalendarUnit, value: string) {
  return isDateInRange(value, getUnitBound(model, unit, 'min'), getUnitBound(model, unit, 'max'))
}

/**
 * Whether a cell of a unit cannot be chosen or focused. A value cell: the root's `disabled`, the
 * bounds and the unit's predicate. A navigation cell: the root's `disabled` and the bounds only.
 */
export function isCalendarPeriodDisabled(
  model: CalendarModel,
  unit: CalendarUnit,
  value: string,
): boolean {
  if (unit === 'day' && (model.unit ?? 'day') === 'day') {
    return isCalendarDateDisabled(model, value as DateString)
  }
  if (model.disabled || !isCalendarPeriodInBounds(model, unit, value)) {
    return true
  }
  if (unit !== model.unit) {
    return false
  }
  return unit === 'month'
    ? model.isMonthDisabled?.(value as MonthString) === true
    : model.isYearDisabled?.(value as YearString) === true
}

/** Whether a value cell can hold focus but not be chosen. Navigation cells never are. */
export function isCalendarPeriodUnavailable(
  model: CalendarModel,
  unit: CalendarUnit,
  value: string,
): boolean {
  if (unit !== model.unit) {
    return false
  }
  if (unit === 'day') {
    return isCalendarDateUnavailable(model, value as DateString)
  }
  return unit === 'month'
    ? model.isMonthUnavailable?.(value as MonthString, model.anchor as MonthString | null) === true
    : model.isYearUnavailable?.(value as YearString, model.anchor as YearString | null) === true
}

/** The first year of the month grids: the visible year, or the year of the visible month. */
function getMonthViewYear(model: CalendarModel): YearString | null {
  return model.unit === 'month'
    ? model.visibleYear
    : model.visibleMonth
      ? getYearOf(model.visibleMonth)
      : null
}

/** Whether a cell of a unit is on the shown page of its view. */
export function isCalendarPeriodVisible(model: CalendarModel, unit: CalendarUnit, value: string) {
  if (unit === 'day') {
    return isCalendarMonthVisible(model, value)
  }
  const year = parseYear(getYearOf(value))
  if (year == null) {
    return false
  }
  if (unit === 'month') {
    const first = parseYear(getMonthViewYear(model))
    const count = model.unit === 'month' ? model.visibleYears : 1
    return first != null && year >= first && year < first + count
  }
  const page = parseYear(model.yearPage)
  return page != null && year >= page && year < page + model.yearsPerPage
}

/** The values of a view's shown page, in order. */
function getShownPeriods(model: CalendarModel, unit: 'month' | 'year'): string[] {
  if (unit === 'month') {
    const first = parseYear(getMonthViewYear(model))
    if (first == null) {
      return []
    }
    const count = model.unit === 'month' ? model.visibleYears : 1
    const months: string[] = []
    for (let year = first; year < first + count && year <= MAX_YEAR; year += 1) {
      for (let month = 1; month <= 12; month += 1) {
        months.push(formatMonth({ year, month }))
      }
    }
    return months
  }
  const page = parseYear(model.yearPage)
  if (page == null) {
    return []
  }
  const years: string[] = []
  for (let year = page; year < page + model.yearsPerPage && year <= MAX_YEAR; year += 1) {
    years.push(formatYear(year))
  }
  return years
}

/** The period a navigation view marks selected: what the finer view shows. */
function getNavigationSelected(model: CalendarModel, view: CalendarView): string | null {
  if (view === 'month') {
    return model.visibleMonth ? getMonthOf(model.visibleMonth) : null
  }
  if (view === 'year') {
    return model.unit === 'month'
      ? model.visibleYear
      : model.visibleMonth
        ? getYearOf(model.visibleMonth)
        : null
  }
  return null
}

/** Whether a date's month is among the visible months. */
export function isCalendarMonthVisible(model: CalendarModel, date: string) {
  if (!model.visibleMonth) {
    return false
  }
  const offset = differenceInMonths(model.visibleMonth, date)
  return offset >= 0 && offset < model.visibleMonths
}

function isSelected(model: CalendarModel, date: DateString) {
  return model.mode === 'range'
    ? model.range != null &&
        compareDates(date, model.range.start) >= 0 &&
        compareDates(date, model.range.end) <= 0
    : model.dates.includes(date)
}

function findFirstEnabled(model: CalendarModel, unit: CalendarUnit = model.unit): string | null {
  if (unit !== 'day') {
    return (
      getShownPeriods(model, unit).find((value) => !isCalendarPeriodDisabled(model, unit, value)) ??
      null
    )
  }
  if (!model.visibleMonth) {
    return null
  }
  const first = startOfMonth(model.visibleMonth)
  const last = endOfMonth(addMonthsToMonth(model.visibleMonth, model.visibleMonths - 1))
  let date = first
  for (let guard = 0; compareDates(date, last) <= 0 && guard < 400; guard += 1) {
    if (!isCalendarDateDisabled(model, date)) {
      return date
    }
    date = addDays(date, 1)
  }
  return null
}

/**
 * The first year of a month calendar: the given one, else the year of `today`, kept inside `min`
 * and `max` so that every shown year has a month that can be chosen when the range is long enough.
 */
export function resolveCalendarVisibleYear(options: {
  visibleYear?: string | null | undefined
  today?: string | null | undefined
  min?: string | null | undefined
  max?: string | null | undefined
  visibleYears?: number | undefined
}): YearString | null {
  const count = Math.max(1, options.visibleYears ?? 1)
  let year =
    parseYear(options.visibleYear ? toCalendarUnit('year', options.visibleYear) : null) ??
    parseYear(options.today ? toCalendarUnit('year', options.today) : null)
  if (year == null) {
    return null
  }
  const maxYear = parseYear(options.max ? toCalendarUnit('year', options.max) : null)
  const minYear = parseYear(options.min ? toCalendarUnit('year', options.min) : null)
  if (maxYear != null && maxYear - year < count - 1) {
    year = maxYear - (count - 1)
  }
  if (minYear != null && year < minYear) {
    year = minYear
  }
  return formatYear(Math.min(Math.max(year, 1), MAX_YEAR))
}

/** The views a root of a unit can show, finest first. */
export function getCalendarAllowedViews(unit: CalendarUnit): CalendarView[] {
  return (['day', 'month', 'year'] as const).filter((view) => UNIT_ORDER[view] >= UNIT_ORDER[unit])
}

/** The views the user can reach: the valid ones of `views`, with the unit added when missing. */
export function resolveCalendarViews(
  unit: CalendarUnit,
  views: readonly unknown[] | null | undefined,
): CalendarView[] {
  const allowed = getCalendarAllowedViews(unit)
  if (!Array.isArray(views)) {
    return allowed
  }
  const result = [
    ...new Set(
      views.filter((view): view is CalendarView => allowed.includes(view as CalendarView)),
    ),
  ]
  return result.includes(unit) ? result : [...result, unit]
}

function resolveCalendarBound(unit: CalendarUnit, value: unknown, side: 'start' | 'end') {
  if (unit === 'day') {
    return typeof value === 'string' && value && isValidDate(value) ? value : null
  }
  return toCalendarUnit(unit, value, side)
}

/** Resolves what an adapter hands over, with the interaction state, into a model. */
export function resolveCalendarModel(
  input: CalendarInput,
  interaction: CalendarInteraction = EMPTY_CALENDAR_INTERACTION,
): CalendarModel {
  const unit = input.unit ?? 'day'
  const visibleMonths = Math.max(1, Math.floor(input.visibleMonths ?? 1))
  const min = resolveCalendarBound(unit, input.min, 'start')
  const max = resolveCalendarBound(unit, input.max, 'end')
  const today =
    unit === 'day'
      ? input.today && isValidDate(input.today)
        ? input.today
        : null
      : toCalendarUnit(unit, input.today)
  const weekInfo = getWeekInfo(input.locale)
  const firstDayInput = input.firstDayOfWeek
  const firstDay = (
    typeof firstDayInput === 'number' && firstDayInput >= 0 && firstDayInput <= 6
      ? Math.floor(firstDayInput)
      : weekInfo.firstDay
  ) as Weekday
  const range = input.mode === 'range' ? normalizeRange(input.value, unit) : null
  const dates =
    input.mode === 'range' ? [] : getCalendarSelectedDates(input.mode, input.value, unit)
  const anchor = input.mode === 'range' ? interaction.anchor : null
  const views = resolveCalendarViews(unit, input.views)
  const view = input.view && views.includes(input.view) ? input.view : unit
  const yearsPerPage = readPositiveInteger(input.yearsPerPage, 12)
  const visibleYears = unit === 'month' ? readPositiveInteger(input.visibleYears, 1) : 1
  const visibleMonth =
    unit === 'day'
      ? resolveCalendarVisibleMonth({
          visibleMonth: input.visibleMonth,
          today,
          min,
          max,
          visibleMonths,
        })
      : null
  const visibleYear =
    unit === 'day'
      ? visibleMonth
        ? getYearOf(visibleMonth)
        : null
      : unit === 'month'
        ? resolveCalendarVisibleYear({
            visibleYear: input.visibleYear,
            today,
            min,
            max,
            visibleYears,
          })
        : null
  const minYear = min ? getYearOf(min) : null
  const maxYear = max ? getYearOf(max) : null
  let yearPage: YearString | null
  if (unit === 'year') {
    const given = input.visibleYear
      ? (toCalendarUnit('year', input.visibleYear) as YearString)
      : null
    yearPage = given ?? (today ? getCalendarYearPage(today, yearsPerPage, minYear, maxYear) : null)
  } else {
    yearPage =
      view === 'year' && interaction.yearPage && isValidYear(interaction.yearPage)
        ? interaction.yearPage
        : visibleYear
          ? getCalendarYearPage(visibleYear, yearsPerPage, minYear, maxYear)
          : null
  }

  const model: CalendarModel = {
    mode: input.mode,
    unit,
    view,
    views,
    columns: readPositiveInteger(input.columns, 4),
    yearsPerPage,
    locale: input.locale,
    firstDay,
    weekend: weekInfo.weekend,
    rtl: input.rtl === true || isLocaleRtl(input.locale),
    min,
    max,
    today,
    visibleMonth,
    visibleMonths,
    fixedWeeks: input.fixedWeeks === true,
    pageBehavior: input.pageBehavior ?? 'visible',
    disabled: input.disabled === true,
    readOnly: input.readOnly === true,
    disallowEmptySelection: input.disallowEmptySelection === true,
    maxSelected: input.maxSelected,
    labels: { ...DEFAULT_CALENDAR_LABELS, ...input.labels },
    dates,
    range,
    anchor,
    previewEnd: anchor ? (interaction.hovered ?? interaction.focusedDate ?? anchor) : null,
    activeDate: interaction.activeDate,
    focusedDate: interaction.focusedDate,
    tabStop: null,
    visibleYear,
    visibleYears,
    yearPage,
    navActive: view === unit ? null : (interaction.navActive ?? null),
    navFocused: view === unit ? null : (interaction.navFocused ?? null),
    navTabStop: null,
    isDateUnavailable: input.isDateUnavailable,
    isDateDisabled: input.isDateDisabled,
    isMonthDisabled: input.isMonthDisabled,
    isMonthUnavailable: input.isMonthUnavailable,
    isYearDisabled: input.isYearDisabled,
    isYearUnavailable: input.isYearUnavailable,
  }

  // The roving tab stop: where focus was last, else the selected value, else today, else the
  // first one that can be chosen.
  const candidates = [
    model.activeDate,
    model.mode === 'range' ? (model.range?.start ?? null) : (model.dates[0] ?? null),
    ...model.dates,
    model.anchor,
    model.today,
  ]
  model.tabStop =
    candidates.find(
      (date): date is string =>
        date != null &&
        isCalendarPeriodVisible(model, unit, date) &&
        !isCalendarPeriodDisabled(model, unit, date),
    ) ?? findFirstEnabled(model)
  if (view !== unit) {
    const current = today ? toCalendarUnit(view, today) : null
    model.navTabStop =
      [model.navActive, getNavigationSelected(model, view), current].find(
        (value): value is string =>
          value != null &&
          isCalendarPeriodVisible(model, view, value) &&
          !isCalendarPeriodDisabled(model, view, value),
      ) ?? findFirstEnabled(model, view)
  }
  return model
}

// ---------------------------------------------------------------------------------------------
// The grid
// ---------------------------------------------------------------------------------------------

export interface CalendarGridDay {
  date: DateString
  /** The day number in the locale's digits. */
  day: string
  /** The day belongs to the previous or the next month. */
  outsideMonth: boolean
  /** The day is an outside day that another visible month shows; render it empty. */
  hidden: boolean
}

export interface CalendarWeekday {
  /** 0 is Sunday. */
  index: Weekday
  long: string
  short: string
  narrow: string
}

export interface CalendarGrid {
  /** The month of this grid. */
  month: MonthString
  /** `November 2026`. */
  label: string
  weeks: CalendarGridDay[][]
  weekdays: CalendarWeekday[]
}

/** The weekday header cells of a locale, starting with its first day of the week. */
export function getCalendarWeekdays(locale: string, firstDay: number): CalendarWeekday[] {
  return Array.from({ length: 7 }, (_, offset) => {
    const index = ((firstDay + offset) % 7) as Weekday
    return {
      index,
      long: getWeekdayName(locale, index, 'long'),
      short: getWeekdayName(locale, index, 'short'),
      narrow: getWeekdayName(locale, index, 'narrow'),
    }
  })
}

/** The weeks of a month. `offset` selects one of the visible months. */
export function getCalendarGrid(model: CalendarModel, offset = 0): CalendarGrid {
  const month = model.visibleMonth ? addMonthsToMonth(model.visibleMonth, offset) : null
  const weekdays = getCalendarWeekdays(model.locale, model.firstDay)
  if (!month) {
    return { month: '' as MonthString, label: '', weeks: [], weekdays }
  }
  const first = startOfWeek(startOfMonth(month), model.firstDay)
  const lastOfMonth = endOfWeek(endOfMonth(month), model.firstDay)
  const weekCount = model.fixedWeeks ? 6 : (differenceInDays(first, lastOfMonth) + 1) / 7
  const weeks: CalendarGridDay[][] = []
  let date = first
  for (let week = 0; week < weekCount; week += 1) {
    const days: CalendarGridDay[] = []
    for (let day = 0; day < 7; day += 1) {
      const outsideMonth = getMonthOf(date) !== month
      days.push({
        date,
        day: formatDayNumber(model.locale, parseDate(date)!.day),
        outsideMonth,
        hidden: outsideMonth && model.visibleMonths > 1 && isCalendarMonthVisible(model, date),
      })
      date = addDays(date, 1)
    }
    weeks.push(days)
  }
  return { month, label: formatMonthRange(model.locale, month, month), weeks, weekdays }
}

export interface CalendarMonthGridEntry {
  month: MonthString
  /** The full name: `November 2026`. */
  label: string
  /** The standalone month names. */
  long: string
  short: string
  narrow: string
}

export interface CalendarMonthGridData {
  year: YearString
  /** The year's name: `2026`. */
  label: string
  rows: CalendarMonthGridEntry[][]
}

export interface CalendarYearGridEntry {
  year: YearString
  /** The year's name: `2026`, `2026年`. */
  label: string
  /** The year in the locale's digits, without grouping. */
  text: string
}

export interface CalendarYearGridData {
  first: YearString
  last: YearString
  /** The page's name: `2020 – 2031`. */
  label: string
  rows: CalendarYearGridEntry[][]
}

function chunk<T>(entries: T[], size: number): T[][] {
  const rows: T[][] = []
  for (let index = 0; index < entries.length; index += size) {
    rows.push(entries.slice(index, index + size))
  }
  return rows
}

/** The months of one shown year, in rows of `columns`. `offset` counts years after the first. */
export function getCalendarMonthGrid(model: CalendarModel, offset = 0): CalendarMonthGridData {
  const first = parseYear(getMonthViewYear(model))
  const year = first == null ? null : first + offset
  if (year == null || year < 1 || year > MAX_YEAR) {
    return { year: '' as YearString, label: '', rows: [] }
  }
  const months = Array.from({ length: 12 }, (_, index) => {
    const month = formatMonth({ year, month: index + 1 })
    return {
      month,
      label: formatMonthName(model.locale, month),
      long: formatMonthCell(model.locale, month, 'long'),
      short: formatMonthCell(model.locale, month, 'short'),
      narrow: formatMonthCell(model.locale, month, 'narrow'),
    }
  })
  const yearString = formatYear(year)
  return {
    year: yearString,
    label: formatYearName(model.locale, yearString),
    rows: chunk(months, model.columns),
  }
}

/** The years of one page, in rows of `columns`. `offset` counts pages after the first. */
export function getCalendarYearGrid(model: CalendarModel, offset = 0): CalendarYearGridData {
  const page = parseYear(model.yearPage)
  const first = page == null ? null : page + offset * model.yearsPerPage
  if (first == null || first < 1 || first > MAX_YEAR) {
    return { first: '' as YearString, last: '' as YearString, label: '', rows: [] }
  }
  const last = Math.min(first + model.yearsPerPage - 1, MAX_YEAR)
  const years: CalendarYearGridEntry[] = []
  for (let year = first; year <= last; year += 1) {
    const value = formatYear(year)
    years.push({
      year: value,
      label: formatYearName(model.locale, value),
      text: formatDayNumber(model.locale, year),
    })
  }
  return {
    first: formatYear(first),
    last: formatYear(last),
    label: formatYearRange(model.locale, formatYear(first), formatYear(last)),
    rows: chunk(years, model.columns),
  }
}

/**
 * The heading text of the shown view (`offset` 0 is the first): the month (`November 2026`), the
 * year (`2026`) or the page of years (`2020 – 2031`).
 */
export function getCalendarHeading(model: CalendarModel, offset = 0): string {
  const view = model.view ?? 'day'
  if (view === 'month') {
    return getCalendarMonthGrid(model, offset).label
  }
  if (view === 'year') {
    return getCalendarYearGrid(model, offset).label
  }
  if (!model.visibleMonth) {
    return ''
  }
  const month = addMonthsToMonth(model.visibleMonth, offset)
  return formatMonthRange(model.locale, month, month)
}

/** The full name of a value of a unit: `Saturday, November 7, 2026`, `November 2026`, `2026`. */
export function formatCalendarPeriod(locale: string, unit: CalendarUnit, value: string) {
  return unit === 'day'
    ? formatFullDate(locale, value as DateString)
    : unit === 'month'
      ? formatMonthName(locale, value as MonthString)
      : formatYearName(locale, value as YearString)
}

/** The text of the range status region for an event of the pending range. */
export function getCalendarStatusMessage(
  model: CalendarModel,
  event:
    | { type: 'start'; date: string }
    | { type: 'commit'; value: { start: string; end: string } }
    | { type: 'cancel' },
): string {
  const unit = model.unit ?? 'day'
  const format = (value: string) => formatCalendarPeriod(model.locale, unit, value)
  if (event.type === 'start') {
    return unit === 'month'
      ? model.labels.rangeStartMonth.replace('{month}', format(event.date))
      : unit === 'year'
        ? model.labels.rangeStartYear.replace('{year}', format(event.date))
        : model.labels.rangeStart.replace('{date}', format(event.date))
  }
  if (event.type === 'commit') {
    return model.labels.rangeSelected
      .replace('{start}', format(event.value.start))
      .replace('{end}', format(event.value.end))
  }
  return model.labels.rangeCanceled
}

// ---------------------------------------------------------------------------------------------
// Days
// ---------------------------------------------------------------------------------------------

export interface CalendarDayState {
  date: DateString
  selected: boolean
  today: boolean
  disabled: boolean
  unavailable: boolean
  outsideMonth: boolean
  hidden: boolean
  weekend: boolean
  /** The day holds focus. */
  highlighted: boolean
  /** The day holds the roving tab stop. */
  tabStop: boolean
  /** Range: the first day of the selected range. */
  rangeStart: boolean
  /** Range: the last day of the selected range. */
  rangeEnd: boolean
  /** Range: a day strictly between the ends of the selected range. */
  inRange: boolean
  /** Range: a day of the pending range (from the anchor to the hovered or focused day). */
  preview: boolean
  previewStart: boolean
  previewEnd: boolean
  /** The accessible name: the full date, the weekday, and the state. */
  label: string
}

/** The state of one day. `gridMonth` is the month of the grid the day is rendered in. */
export function getCalendarDayState(
  model: CalendarModel,
  date: DateString,
  gridMonth?: string | null,
): CalendarDayState {
  const outsideMonth = gridMonth != null && gridMonth !== '' && getMonthOf(date) !== gridMonth
  const hidden = outsideMonth && model.visibleMonths > 1 && isCalendarMonthVisible(model, date)
  const selected = isSelected(model, date)
  const today = model.today === date
  const unavailable = isCalendarDateUnavailable(model, date)
  const disabled = isCalendarDateDisabled(model, date)

  const range = model.range
  const rangeStart = model.mode === 'range' && range != null && range.start === date
  const rangeEnd = model.mode === 'range' && range != null && range.end === date
  const inRange =
    model.mode === 'range' &&
    range != null &&
    compareDates(date, range.start) > 0 &&
    compareDates(date, range.end) < 0

  let preview = false
  let previewStart = false
  let previewEnd = false
  if (model.anchor && model.previewEnd) {
    const low = compareDates(model.anchor, model.previewEnd) <= 0 ? model.anchor : model.previewEnd
    const high = low === model.anchor ? model.previewEnd : model.anchor
    preview = compareDates(date, low) >= 0 && compareDates(date, high) <= 0
    previewStart = date === low
    previewEnd = date === high
  }

  const parts = [formatFullDate(model.locale, date)]
  if (today) {
    parts.push(model.labels.today)
  }
  if (selected) {
    parts.push(model.labels.selected)
  }
  if (unavailable) {
    parts.push(model.labels.unavailable)
  }

  return {
    date,
    selected,
    today,
    disabled,
    unavailable,
    outsideMonth,
    hidden,
    weekend: model.weekend.includes(getDayOfWeek(date)),
    highlighted: model.focusedDate === date,
    tabStop: model.tabStop === date && !hidden,
    rangeStart,
    rangeEnd,
    inRange,
    preview,
    previewStart,
    previewEnd,
    label: parts.join(', '),
  }
}

/** The state a Cell and a Day expose to `className`, `style` and `render`. */
export interface CalendarDayPartState {
  selected: boolean
  today: boolean
  disabled: boolean
  unavailable: boolean
  outsideMonth: boolean
  weekend: boolean
  highlighted: boolean
  rangeStart: boolean
  rangeEnd: boolean
  inRange: boolean
  preview: boolean
  previewStart: boolean
  previewEnd: boolean
}

export function getCalendarDayPartState(day: CalendarDayState): CalendarDayPartState {
  return {
    selected: day.selected,
    today: day.today,
    disabled: day.disabled,
    unavailable: day.unavailable,
    outsideMonth: day.outsideMonth,
    weekend: day.weekend,
    highlighted: day.highlighted,
    rangeStart: day.rangeStart,
    rangeEnd: day.rangeEnd,
    inRange: day.inRange,
    preview: day.preview,
    previewStart: day.previewStart,
    previewEnd: day.previewEnd,
  }
}

const flag = (name: string) => (value: boolean) => (value ? { [name]: '' } : null)

/** The `data-*` names of the camel case keys of a day's state (the others are their lower case). */
export const calendarDayStateAttributes = {
  outsideMonth: flag('data-outside-month'),
  rangeStart: flag('data-range-start'),
  rangeEnd: flag('data-range-end'),
  inRange: flag('data-in-range'),
  previewStart: flag('data-preview-start'),
  previewEnd: flag('data-preview-end'),
}

/** The state of a month or a year cell. */
export interface CalendarPeriodState {
  unit: CalendarUnit
  value: string
  /** The cell is a navigation cell: a press shows a finer view and changes no value. */
  navigation: boolean
  selected: boolean
  /** The current month or year. */
  current: boolean
  disabled: boolean
  unavailable: boolean
  highlighted: boolean
  tabStop: boolean
  rangeStart: boolean
  rangeEnd: boolean
  inRange: boolean
  preview: boolean
  previewStart: boolean
  previewEnd: boolean
  /** A navigation cell whose period holds a selected value or a day of a committed range. */
  hasSelection: boolean
  /** The accessible name: the full period and the state. */
  label: string
}

function periodHasSelection(model: CalendarModel, unit: CalendarUnit, value: string) {
  const own = (entry: string) => toCalendarUnit(unit, entry)
  if (model.mode === 'range') {
    if (!model.range) {
      return false
    }
    const start = own(model.range.start)
    const end = own(model.range.end)
    return (
      start != null &&
      end != null &&
      compareDates(value, start) >= 0 &&
      compareDates(value, end) <= 0
    )
  }
  return model.dates.some((entry) => own(entry) === value)
}

/** The state of a month or year cell, a value cell or a navigation cell. */
export function getCalendarPeriodState(
  model: CalendarModel,
  unit: CalendarUnit,
  value: string,
): CalendarPeriodState {
  const navigation = unit !== model.unit
  const disabled = isCalendarPeriodDisabled(model, unit, value)
  const unavailable = isCalendarPeriodUnavailable(model, unit, value)
  const current = model.today != null && toCalendarUnit(unit, model.today) === value
  let selected: boolean
  let rangeStart = false
  let rangeEnd = false
  let inRange = false
  let preview = false
  let previewStart = false
  let previewEnd = false
  if (navigation) {
    selected = getNavigationSelected(model, unit) === value
  } else {
    selected = isSelected(model, value as DateString)
    const range = model.range
    if (model.mode === 'range' && range) {
      rangeStart = range.start === value
      rangeEnd = range.end === value
      inRange = compareDates(value, range.start) > 0 && compareDates(value, range.end) < 0
    }
    if (model.anchor && model.previewEnd) {
      const low =
        compareDates(model.anchor, model.previewEnd) <= 0 ? model.anchor : model.previewEnd
      const high = low === model.anchor ? model.previewEnd : model.anchor
      preview = compareDates(value, low) >= 0 && compareDates(value, high) <= 0
      previewStart = value === low
      previewEnd = value === high
    }
  }
  const parts = [formatCalendarPeriod(model.locale, unit, value)]
  if (current) {
    parts.push(unit === 'year' ? model.labels.currentYear : model.labels.currentMonth)
  }
  if (selected) {
    parts.push(model.labels.selected)
  }
  if (unavailable) {
    parts.push(model.labels.unavailable)
  }
  return {
    unit,
    value,
    navigation,
    selected,
    current,
    disabled,
    unavailable,
    highlighted: (navigation ? model.navFocused : model.focusedDate) === value,
    tabStop: (navigation ? model.navTabStop : model.tabStop) === value,
    rangeStart,
    rangeEnd,
    inRange,
    preview,
    previewStart,
    previewEnd,
    hasSelection: navigation && periodHasSelection(model, unit, value),
    label: parts.join(', '),
  }
}

/** The state a month or year Cell, a `Month` and a `Year` expose to `className`, `style` and `render`. */
export interface CalendarPeriodPartState {
  selected: boolean
  current: boolean
  disabled: boolean
  unavailable: boolean
  highlighted: boolean
  rangeStart: boolean
  rangeEnd: boolean
  inRange: boolean
  preview: boolean
  previewStart: boolean
  previewEnd: boolean
  hasSelection: boolean
}

export function getCalendarPeriodPartState(state: CalendarPeriodState): CalendarPeriodPartState {
  return {
    selected: state.selected,
    current: state.current,
    disabled: state.disabled,
    unavailable: state.unavailable,
    highlighted: state.highlighted,
    rangeStart: state.rangeStart,
    rangeEnd: state.rangeEnd,
    inRange: state.inRange,
    preview: state.preview,
    previewStart: state.previewStart,
    previewEnd: state.previewEnd,
    hasSelection: state.hasSelection,
  }
}

/** The `data-*` names of the camel case keys of a month or year cell's state. */
export const calendarPeriodStateAttributes = {
  ...calendarDayStateAttributes,
  hasSelection: flag('data-has-selection'),
}

/** The state a Cell exposes: a day's, with `current` and `hasSelection` of a month or year. */
export interface CalendarCellPartState extends CalendarDayPartState {
  current: boolean
  hasSelection: boolean
}

/** The state of a `Month` or `Year` outside a Cell of its unit. */
export const INERT_CALENDAR_PERIOD_PART_STATE: CalendarPeriodPartState = {
  selected: false,
  current: false,
  disabled: false,
  unavailable: false,
  highlighted: false,
  rangeStart: false,
  rangeEnd: false,
  inRange: false,
  preview: false,
  previewStart: false,
  previewEnd: false,
  hasSelection: false,
}

/** The state of a Cell without exactly one valid `date`, `month` or `year`. */
export const INERT_CALENDAR_CELL_PART_STATE: CalendarCellPartState = {
  ...INERT_CALENDAR_PERIOD_PART_STATE,
  today: false,
  outsideMonth: false,
  weekend: false,
}

/** The `data-*` names of the camel case keys of a Cell's state, for every unit. */
export const calendarCellStateAttributes = {
  ...calendarDayStateAttributes,
  ...calendarPeriodStateAttributes,
}

/** A day's Cell state, with the month and year keys off. */
export function getCalendarDayCellPartState(day: CalendarDayState): CalendarCellPartState {
  return { ...getCalendarDayPartState(day), current: false, hasSelection: false }
}

/** A month or year Cell state, with the day keys off. */
export function getCalendarPeriodCellPartState(state: CalendarPeriodState): CalendarCellPartState {
  return { ...getCalendarPeriodPartState(state), today: false, outsideMonth: false, weekend: false }
}

/** The text a `Month` or `Year` shows when it has no children: the short month, or the year. */
export function getCalendarPeriodText(locale: string, unit: 'month' | 'year', value: string) {
  return unit === 'month'
    ? formatMonthCell(locale, value as MonthString, 'short')
    : formatDayNumber(locale, parseYear(value) ?? 0)
}

// ---------------------------------------------------------------------------------------------
// ARIA props
// ---------------------------------------------------------------------------------------------

/** The ARIA attributes of the root. */
export function getCalendarAriaProps(options: {
  id: string | undefined
  labelledBy: string | undefined
  disabled: boolean | undefined
}): Props {
  return {
    id: options.id,
    role: 'group',
    'aria-labelledby': options.labelledBy,
    'aria-disabled': options.disabled || undefined,
  }
}

/**
 * The ARIA attributes of a grid. `headingId` is the id of the heading of its month, `label` the
 * month's name: when no heading with that id is rendered, the label names the grid.
 */
export function getCalendarGridAriaProps(
  model: CalendarModel,
  headingId: string | undefined,
  label?: string,
  unit: CalendarUnit = model.unit ?? 'day',
): Props {
  return {
    role: 'grid',
    'aria-labelledby': headingId,
    'aria-label': label || undefined,
    'aria-multiselectable':
      (model.mode !== 'single' && unit === (model.unit ?? 'day')) || undefined,
    'aria-readonly': model.readOnly || undefined,
    'aria-disabled': model.disabled || undefined,
  }
}

/**
 * The attributes of a cell, which is the focus holder (APG): the roving tab stop, `aria-selected`
 * (explicit `true` or `false` on a cell that can be chosen, none on a disabled or unavailable
 * one), `aria-disabled`, `aria-current` on today's in-month cell, and the full date as the name.
 * Press and focus handlers are the controller's.
 */
export function getCalendarCellAriaProps(day: CalendarDayState): Props {
  const inert = day.disabled || day.unavailable || day.hidden
  return {
    role: 'gridcell',
    tabIndex: day.tabStop ? 0 : -1,
    'aria-selected': inert ? undefined : day.selected,
    'aria-disabled': day.disabled || day.unavailable || undefined,
    'aria-current': day.today && !day.outsideMonth ? 'date' : undefined,
    'aria-label': day.hidden ? undefined : day.label,
    'aria-hidden': day.hidden || undefined,
    'data-value': day.date,
  }
}

/** The attributes of a month or year cell, the focus holder of its period, as a day's. */
export function getCalendarPeriodCellAriaProps(state: CalendarPeriodState): Props {
  const inert = state.disabled || state.unavailable
  return {
    role: 'gridcell',
    tabIndex: state.tabStop ? 0 : -1,
    'aria-selected': inert ? undefined : state.selected,
    'aria-disabled': inert || undefined,
    'aria-current': state.current ? 'date' : undefined,
    'aria-label': state.label,
    'data-value': state.value,
  }
}

/** The ARIA attributes of a header cell: the short name shows, the long one names it. */
export function getCalendarHeaderCellAriaProps(locale: string, weekday: number): Props {
  const long = getWeekdayName(locale, weekday, 'long')
  return { scope: 'col', abbr: long, 'aria-label': long }
}

// ---------------------------------------------------------------------------------------------
// Keyboard and press
// ---------------------------------------------------------------------------------------------

const SEARCH_LIMIT = 750

/**
 * The day a key moves focus to, or `null` when focus stays: arrows move by a day or a week
 * (left and right swap in right to left), Home and End go to the edges of the week, Page Up and
 * Page Down move a month (Shift: a year) keeping the day number or the last day of a shorter
 * month. The target is kept inside `min` and `max`; disabled days are skipped.
 */
export function getCalendarFocusTarget(
  model: CalendarModel,
  from: DateString,
  key: string,
  shiftKey = false,
  ctrlKey = false,
): DateString | null {
  const view = model.view ?? 'day'
  if (view !== 'day') {
    return getPeriodFocusTarget(model, view, from, key, shiftKey, ctrlKey) as DateString | null
  }
  if (ctrlKey) {
    return key === 'Home' || key === 'End' ? getDayEdgeTarget(model, from, key) : null
  }
  const horizontal = model.rtl ? -1 : 1
  let raw: DateString
  switch (key) {
    case 'ArrowLeft':
      raw = addDays(from, -horizontal)
      break
    case 'ArrowRight':
      raw = addDays(from, horizontal)
      break
    case 'ArrowUp':
      raw = addDays(from, -7)
      break
    case 'ArrowDown':
      raw = addDays(from, 7)
      break
    case 'Home':
      raw = startOfWeek(from, model.firstDay)
      break
    case 'End':
      raw = endOfWeek(from, model.firstDay)
      break
    case 'PageUp':
      raw = shiftKey ? addYears(from, -1) : addMonths(from, -1)
      break
    case 'PageDown':
      raw = shiftKey ? addYears(from, 1) : addMonths(from, 1)
      break
    default:
      return null
  }

  const clamped = (
    model.min && compareDates(raw, model.min) < 0
      ? model.min
      : model.max && compareDates(raw, model.max) > 0
        ? model.max
        : raw
  ) as DateString
  const isPage = key === 'PageUp' || key === 'PageDown'
  const isEdge = key === 'Home' || key === 'End'
  // Home and End search toward the day that has focus, the others in the direction of the move.
  const direction = isEdge ? compareDates(from, clamped) || 0 : compareDates(raw, from) || 0

  const search = (step: number): DateString | null => {
    let date = clamped
    for (let guard = 0; guard < SEARCH_LIMIT; guard += 1) {
      if (!isDateInRange(date, model.min, model.max)) {
        return null
      }
      if (date === from) {
        return null
      }
      if (!isCalendarDateDisabled(model, date)) {
        return date
      }
      date = addDays(date, step)
    }
    return null
  }

  if (direction === 0) {
    return null
  }
  const found = search(direction)
  if (found || !isPage) {
    return found
  }
  // A page move that finds nothing ahead falls back toward the day it started from.
  return search(-direction)
}

/** Ctrl+Home and Ctrl+End: the first or last enabled day of the visible months. */
function getDayEdgeTarget(model: CalendarModel, from: DateString, key: string): DateString | null {
  if (!model.visibleMonth) {
    return null
  }
  const first = startOfMonth(model.visibleMonth)
  const last = endOfMonth(addMonthsToMonth(model.visibleMonth, model.visibleMonths - 1))
  const step = key === 'Home' ? 1 : -1
  let date = step > 0 ? first : last
  for (let guard = 0; guard < SEARCH_LIMIT && isDateInRange(date, first, last); guard += 1) {
    if (!isCalendarDateDisabled(model, date)) {
      return date === from ? null : date
    }
    date = addDays(date, step)
  }
  return null
}

function toPeriodIndex(unit: CalendarUnit, value: string) {
  if (unit === 'month') {
    const parsed = parseMonth(value)
    return parsed ? parsed.year * 12 + parsed.month - 1 : Number.NaN
  }
  return parseYear(value) ?? Number.NaN
}

function fromPeriodIndex(unit: CalendarUnit, index: number) {
  return unit === 'month'
    ? formatMonth({ year: Math.floor(index / 12), month: (index % 12) + 1 })
    : formatYear(index)
}

/**
 * The month or year a key moves focus to in a month or year grid, or `null` when focus stays
 * (rows 58 to 61 of the record): arrows by one or by `columns` (left and right swap in right to
 * left), Home and End to the row's edges, Ctrl+Home and Ctrl+End to the first and last enabled
 * cell of the shown page, Page Up and Page Down by a year of months or a page of years (Shift:
 * ten). Targets are clamped to the bounds and to years 1 to 275759; disabled cells are skipped in
 * the key's direction.
 */
function getPeriodFocusTarget(
  model: CalendarModel,
  unit: 'month' | 'year',
  from: string,
  key: string,
  shiftKey: boolean,
  ctrlKey: boolean,
): string | null {
  const fromIndex = toPeriodIndex(unit, from)
  if (Number.isNaN(fromIndex)) {
    return null
  }
  const minBound = getUnitBound(model, unit, 'min')
  const maxBound = getUnitBound(model, unit, 'max')
  const low = Math.max(
    unit === 'month' ? 12 : 1,
    minBound ? toPeriodIndex(unit, minBound) : -Infinity,
  )
  const high = Math.min(
    unit === 'month' ? MAX_YEAR * 12 + 11 : MAX_YEAR,
    maxBound ? toPeriodIndex(unit, maxBound) : Infinity,
  )
  const enabled = (index: number) =>
    index >= low &&
    index <= high &&
    !isCalendarPeriodDisabled(model, unit, fromPeriodIndex(unit, index))
  const walk = (start: number, end: number) => {
    const step = end >= start ? 1 : -1
    for (let index = start, guard = 0; guard < SEARCH_LIMIT; index += step, guard += 1) {
      if (index === fromIndex) {
        return null
      }
      if (enabled(index)) {
        return fromPeriodIndex(unit, index)
      }
      if (index === end) {
        return null
      }
    }
    return null
  }

  const columns = model.columns
  const pageSize = unit === 'month' ? 12 : model.yearsPerPage
  let gridStart: number
  if (unit === 'month') {
    gridStart = fromIndex - (fromIndex % 12)
  } else {
    const page = parseYear(model.yearPage) ?? fromIndex
    gridStart = fromIndex - ((((fromIndex - page) % pageSize) + pageSize) % pageSize)
  }

  if (key === 'Home' || key === 'End') {
    if (ctrlKey) {
      const shown = getShownPeriods(model, unit).map((value) => toPeriodIndex(unit, value))
      if (!shown.length) {
        return null
      }
      const [start, end] =
        key === 'Home' ? [shown[0], shown[shown.length - 1]] : [shown[shown.length - 1], shown[0]]
      const step = end >= start ? 1 : -1
      for (let index = start; step > 0 ? index <= end : index >= end; index += step) {
        if (enabled(index)) {
          return index === fromIndex ? null : fromPeriodIndex(unit, index)
        }
      }
      return null
    }
    const rowStart = fromIndex - ((fromIndex - gridStart) % columns)
    const rowEnd = Math.min(rowStart + columns - 1, gridStart + pageSize - 1)
    const edge = key === 'Home' ? rowStart : rowEnd
    return edge === fromIndex ? null : walk(edge, fromIndex)
  }
  if (ctrlKey) {
    return null
  }

  const horizontal = model.rtl ? -1 : 1
  const pageStep = unit === 'month' ? 12 : pageSize
  let raw: number
  switch (key) {
    case 'ArrowLeft':
      raw = fromIndex - horizontal
      break
    case 'ArrowRight':
      raw = fromIndex + horizontal
      break
    case 'ArrowUp':
      raw = fromIndex - columns
      break
    case 'ArrowDown':
      raw = fromIndex + columns
      break
    case 'PageUp':
      raw = fromIndex - pageStep * (shiftKey ? 10 : 1)
      break
    case 'PageDown':
      raw = fromIndex + pageStep * (shiftKey ? 10 : 1)
      break
    default:
      return null
  }
  const direction = Math.sign(raw - fromIndex)
  const clamped = Math.min(Math.max(raw, low), high)
  if (Math.sign(clamped - fromIndex) !== direction) {
    return null
  }
  const ahead = walk(clamped, direction > 0 ? high : low)
  if (ahead || (key !== 'PageUp' && key !== 'PageDown')) {
    return ahead
  }
  return walk(clamped, fromIndex)
}

/** What a calendar shows next: a first visible month, a first visible year or a navigation page. */
export type CalendarPageChange =
  | { kind: 'month'; value: MonthString }
  | { kind: 'year'; value: YearString }
  | { kind: 'page'; value: YearString }

function clampMonth(model: CalendarModel, month: MonthString): MonthString {
  const min = getUnitBound(model, 'month', 'min')
  const max = getUnitBound(model, 'month', 'max')
  if (min && compareDates(month, min) < 0) {
    return min as MonthString
  }
  if (max && compareDates(month, max) > 0) {
    return max as MonthString
  }
  return month
}

/**
 * The page a calendar needs to show a cell of its view, moving as little as possible: the first
 * visible month (days, and the month view of a day calendar, by whole years), the first visible
 * year of a month calendar, or the year page (by whole pages). `null` when it is shown already.
 */
export function getCalendarPageForValue(
  model: CalendarModel,
  value: string,
): CalendarPageChange | null {
  const view = model.view ?? 'day'
  if (isCalendarPeriodVisible(model, view, value)) {
    return null
  }
  if (view === 'day') {
    const month = getCalendarMonthForDate(model, value)
    return month ? { kind: 'month', value: month } : null
  }
  if (view === 'month') {
    const target = parseYear(getYearOf(value))
    const first = parseYear(getMonthViewYear(model))
    if (target == null) {
      return null
    }
    if (model.unit === 'day') {
      if (!model.visibleMonth || first == null) {
        return null
      }
      return {
        kind: 'month',
        value: clampMonth(model, addMonthsToMonth(model.visibleMonth, 12 * (target - first))),
      }
    }
    const year = first == null || target < first ? target : target - (model.visibleYears - 1)
    return { kind: 'year', value: formatYear(Math.max(year, 1)) }
  }
  const target = parseYear(value)
  const page = parseYear(model.yearPage)
  if (target == null) {
    return null
  }
  const size = model.yearsPerPage
  const start =
    page == null ? target : Math.max(page + Math.floor((target - page) / size) * size, 1)
  return { kind: model.unit === 'year' ? 'year' : 'page', value: formatYear(start) }
}

/**
 * The page after Previous (`-1`) or Next (`1`) in the shown view, or `null` when the page before
 * or after holds no period inside `min` and `max` (the button is `aria-disabled`).
 */
export function getCalendarPage(
  model: CalendarModel,
  direction: -1 | 1,
): CalendarPageChange | null {
  const view = model.view ?? 'day'
  if (view === 'day') {
    const month = getCalendarPageMonth(model, direction)
    return month ? { kind: 'month', value: month } : null
  }
  const minYear = parseYear(getUnitBound(model, 'year', 'min'))
  const maxYear = parseYear(getUnitBound(model, 'year', 'max'))
  if (view === 'month') {
    const first = parseYear(getMonthViewYear(model))
    if (first == null) {
      return null
    }
    if (model.unit === 'day') {
      const year = first + direction
      if (
        year < 1 ||
        year > MAX_YEAR ||
        (direction < 0 && minYear != null && year < minYear) ||
        (direction > 0 && maxYear != null && year > maxYear) ||
        !model.visibleMonth
      ) {
        return null
      }
      return {
        kind: 'month',
        value: clampMonth(model, addMonthsToMonth(model.visibleMonth, 12 * direction)),
      }
    }
    const count = model.visibleYears
    const step = model.pageBehavior === 'visible' ? count : 1
    let candidate = first + direction * step
    if (direction > 0) {
      const last = Math.min(maxYear ?? MAX_YEAR, MAX_YEAR)
      if (last - candidate < count - 1) {
        candidate = last - (count - 1)
      }
      return candidate > first ? { kind: 'year', value: formatYear(candidate) } : null
    }
    const firstAllowed = Math.max(minYear ?? 1, 1)
    if (candidate < firstAllowed) {
      candidate = firstAllowed
    }
    return candidate < first ? { kind: 'year', value: formatYear(candidate) } : null
  }
  const page = parseYear(model.yearPage)
  if (page == null) {
    return null
  }
  const size = model.yearsPerPage
  const kind = model.unit === 'year' ? 'year' : 'page'
  if (direction > 0) {
    const next = page + size
    if (next > MAX_YEAR || (maxYear != null && next > maxYear)) {
      return null
    }
    return { kind, value: formatYear(next) }
  }
  if (page - 1 < 1 || (minYear != null && page - 1 < minYear)) {
    return null
  }
  return { kind, value: formatYear(Math.max(page - size, 1)) }
}

/** The name of Previous (`-1`) or Next (`1`) in the shown view. */
export function getCalendarNavLabel(model: CalendarModel, direction: -1 | 1) {
  const view = model.view ?? 'day'
  const { labels } = model
  if (view === 'month') {
    return direction < 0 ? labels.previousYear : labels.nextYear
  }
  if (view === 'year') {
    return direction < 0 ? labels.previousYears : labels.nextYears
  }
  return direction < 0 ? labels.previousMonth : labels.nextMonth
}

/** The view a ViewTrigger press shows: the next coarser one in `views`, else the unit's. */
export function getCalendarNextView(model: CalendarModel): CalendarView {
  let next: CalendarView | null = null
  for (const view of model.views) {
    if (
      UNIT_ORDER[view] > UNIT_ORDER[model.view] &&
      (next == null || UNIT_ORDER[view] < UNIT_ORDER[next])
    ) {
      next = view
    }
  }
  return next ?? model.unit
}

/** The view a navigation press shows: the next finer one in `views`. */
export function getCalendarFinerView(model: CalendarModel): CalendarView {
  let next: CalendarView | null = null
  for (const view of model.views) {
    if (
      UNIT_ORDER[view] < UNIT_ORDER[model.view] &&
      (next == null || UNIT_ORDER[view] > UNIT_ORDER[next])
    ) {
      next = view
    }
  }
  return next ?? model.unit
}

/** The ViewTrigger's name: the heading's text and what a press shows (`November 2026, choose month`). */
export function getCalendarViewTriggerLabel(model: CalendarModel) {
  const next = getCalendarNextView(model)
  const { labels } = model
  const label =
    next === 'day' ? labels.chooseDay : next === 'month' ? labels.chooseMonth : labels.chooseYear
  const heading = getCalendarHeading(model, 0)
  return heading ? `${heading}, ${label}` : label
}

export interface CalendarNavigationPress {
  /** The view the press shows. */
  view: CalendarView
  /** The new first visible month (a day calendar). */
  visibleMonth?: MonthString | undefined
  /** The new first visible year (a month calendar). */
  visibleYear?: YearString | undefined
}

/**
 * What pressing a navigation cell does, or `null` when it is disabled (row 38 of the record): a
 * month sets the visible month; a year sets the visible month's year, its month number kept and
 * clamped into `min`/`max` (a day calendar), or the visible year (a month calendar). No value
 * changes; the finer view in `views` is shown.
 */
export function getCalendarNavigationPress(
  model: CalendarModel,
  value: string,
): CalendarNavigationPress | null {
  const view = model.view
  if (view === model.unit || isCalendarPeriodDisabled(model, view, value)) {
    return null
  }
  const next = getCalendarFinerView(model)
  if (view === 'month') {
    return { view: next, visibleMonth: value as MonthString }
  }
  if (model.unit === 'month') {
    return { view: next, visibleYear: value as YearString }
  }
  const year = parseYear(value)
  if (year == null) {
    return null
  }
  const month = model.visibleMonth ? (parseMonth(model.visibleMonth)?.month ?? 1) : 1
  return { view: next, visibleMonth: clampMonth(model, formatMonth({ year, month })) }
}

/** The month a target date needs as first visible month, moving the window as little as possible. */
export function getCalendarMonthForDate(model: CalendarModel, date: string): MonthString | null {
  const target = getMonthOf(date)
  if (!target || !model.visibleMonth) {
    return target
  }
  if (isCalendarMonthVisible(model, date)) {
    return model.visibleMonth
  }
  return differenceInMonths(model.visibleMonth, target) < 0
    ? target
    : addMonthsToMonth(target, -(model.visibleMonths - 1))
}

/**
 * The first visible month after Previous (`-1`) or Next (`1`), or `null` at the bounds (the button
 * is `aria-disabled`). `pageBehavior: 'visible'` moves by the number of visible months.
 */
export function getCalendarPageMonth(model: CalendarModel, direction: -1 | 1): MonthString | null {
  const first = model.visibleMonth
  if (!first) {
    return null
  }
  const step = model.pageBehavior === 'visible' ? model.visibleMonths : 1
  let candidate = addMonthsToMonth(first, direction * step)
  if (direction > 0) {
    const maxMonth = model.max ? getMonthOf(model.max) : null
    if (maxMonth && differenceInMonths(candidate, maxMonth) < model.visibleMonths - 1) {
      candidate = addMonthsToMonth(maxMonth, -(model.visibleMonths - 1))
    }
    return differenceInMonths(first, candidate) > 0 ? candidate : null
  }
  const minMonth = model.min ? getMonthOf(model.min) : null
  if (minMonth && differenceInMonths(minMonth, candidate) < 0) {
    candidate = minMonth
  }
  return differenceInMonths(candidate, first) > 0 ? candidate : null
}

export interface CalendarPress {
  /** Whether the value changes. */
  commit: boolean
  /** The new value when `commit`. */
  value?: CalendarValue
  /** The pending start of a range after the press. */
  anchor: DateString | null
}

/**
 * What pressing a day does, or `null` when nothing happens (disabled, unavailable, read only,
 * or a limit such as `maxSelected` or `disallowEmptySelection`).
 *
 * - single: selects, and deselects when the selected day is pressed again.
 * - multiple: toggles, ascending.
 * - range: the first press sets the anchor, the second commits `{ start, end }` ordered.
 */
export function getCalendarPress(model: CalendarModel, date: DateString): CalendarPress | null {
  if (
    model.readOnly ||
    isCalendarDateDisabled(model, date) ||
    isCalendarDateUnavailable(model, date)
  ) {
    return null
  }
  if (model.mode === 'range') {
    if (!model.anchor) {
      return { commit: false, anchor: date }
    }
    const anchor = model.anchor as DateString
    const [start, end] = compareDates(anchor, date) <= 0 ? [anchor, date] : [date, anchor]
    return { commit: true, value: { start, end }, anchor: null }
  }
  const dates = model.dates as DateString[]
  const selected = dates.includes(date)
  if (model.mode === 'single') {
    if (selected) {
      return model.disallowEmptySelection ? null : { commit: true, value: null, anchor: null }
    }
    return { commit: true, value: date, anchor: null }
  }
  if (selected) {
    return model.disallowEmptySelection && model.dates.length === 1
      ? null
      : { commit: true, value: dates.filter((entry) => entry !== date), anchor: null }
  }
  if (model.maxSelected != null && dates.length >= model.maxSelected) {
    return null
  }
  return { commit: true, value: [...dates, date].sort(compareDates), anchor: null }
}

/** Whether a key is one the calendar's grid handles. */
export function isCalendarNavigationKey(key: string) {
  return (
    key === 'ArrowLeft' ||
    key === 'ArrowRight' ||
    key === 'ArrowUp' ||
    key === 'ArrowDown' ||
    key === 'Home' ||
    key === 'End' ||
    key === 'PageUp' ||
    key === 'PageDown'
  )
}

/** The state object of the root, filling the `undefined` flags with `false`. */
export function getCalendarState<FieldState extends { disabled: boolean }>(
  fieldState: FieldState,
  options: {
    disabled: boolean | undefined
    readOnly: boolean | undefined
    required: boolean | undefined
    mode: CalendarMode
    empty: boolean
    view?: CalendarView | undefined
  },
) {
  return {
    ...fieldState,
    disabled: options.disabled ?? false,
    readOnly: options.readOnly ?? false,
    required: options.required ?? false,
    multiple: options.mode === 'multiple',
    range: options.mode === 'range',
    empty: options.empty,
    view: options.view ?? 'day',
  }
}

function isInBounds(value: string, unit: CalendarUnit, min?: string | null, max?: string | null) {
  return isDateInRange(
    value,
    min ? toCalendarUnit(unit, min, 'start') : null,
    max ? toCalendarUnit(unit, max, 'end') : null,
  )
}

/**
 * The twelve months of a year for a select: the long standalone name, and `disabled` when no day
 * of the month is inside `min` and `max` (any of a date, a month or a year).
 */
export function getCalendarMonthOptions(
  locale: string,
  year: YearString,
  min?: string | null,
  max?: string | null,
): CalendarOption<MonthString>[] {
  const parsed = parseYear(year)
  if (parsed == null) {
    return []
  }
  return Array.from({ length: 12 }, (_, index) => {
    const value = formatMonth({ year: parsed, month: index + 1 })
    return {
      value,
      label: formatMonthCell(locale, value, 'long'),
      disabled: !isInBounds(value, 'month', min, max),
    }
  })
}

/** The years from `from` to `to` for a select, ascending, at most 10000 of them. */
export function getCalendarYearOptions(
  locale: string,
  from: YearString,
  to: YearString,
  min?: string | null,
  max?: string | null,
): CalendarOption<YearString>[] {
  const first = parseYear(from)
  const last = parseYear(to)
  if (first == null || last == null) {
    return []
  }
  const options: CalendarOption<YearString>[] = []
  for (let year = first; year <= last && options.length < 10000; year += 1) {
    const value = formatYear(year)
    options.push({
      value,
      label: formatYearName(locale, value),
      disabled: !isInBounds(value, 'year', min, max),
    })
  }
  return options
}
