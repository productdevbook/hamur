/**
 * The date engine of Calendar: proleptic Gregorian arithmetic on ISO 8601 strings, and the
 * locale data the calendar needs (`Intl`). It never reads the clock; "today" is always an input.
 *
 * Values are strings (`'2026-11-07'`), so they compare with `===`, serialize, submit through a
 * form unchanged and cross the hydration boundary without a codec.
 */

/** A calendar date as an ISO 8601 string: `'2026-11-07'`. */
export type DateString = `${number}-${number}-${number}`

/** A calendar month as an ISO 8601 string: `'2026-11'`. A full date is accepted where a month is. */
export type MonthString = `${number}-${number}`

export type YearString = `${number}`

/** A range of dates, both ends included. */
export interface DateRange {
  start: DateString
  end: DateString
}

export interface MonthRange {
  start: MonthString
  end: MonthString
}

export interface YearRange {
  start: YearString
  end: YearString
}

/** A date as numbers. `month` is 1 to 12. */
export interface CalendarDate {
  year: number
  month: number
  day: number
}

/** A weekday: 0 is Sunday, 6 is Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

/**
 * The seam for other calendar systems. Only `gregorian` is implemented; the grid, the keyboard
 * model and the selection work through these functions and the helpers below.
 */
export interface CalendarSystem {
  id: string
  isLeapYear(year: number): boolean
  monthsInYear(year: number): number
  daysInMonth(year: number, month: number): number
  /** Days since 1970-01-01. */
  toEpochDay(date: CalendarDate): number
  fromEpochDay(epochDay: number): CalendarDate
}

export function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

export function getDaysInMonth(year: number, month: number) {
  return month === 2 && isLeapYear(year) ? 29 : MONTH_LENGTHS[month - 1]
}

// Howard Hinnant's `days_from_civil` and `civil_from_days`.
function toEpochDay({ year, month, day }: CalendarDate) {
  const y = month <= 2 ? year - 1 : year
  const era = Math.floor(y / 400)
  const yoe = y - era * 400
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy
  return era * 146097 + doe - 719468
}

function fromEpochDay(epochDay: number): CalendarDate {
  const z = epochDay + 719468
  const era = Math.floor(z / 146097)
  const doe = z - era * 146097
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  )
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1
  const month = mp < 10 ? mp + 3 : mp - 9
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0)
  return { year, month, day }
}

export const gregorian: CalendarSystem = {
  id: 'gregorian',
  isLeapYear,
  monthsInYear: () => 12,
  daysInMonth: getDaysInMonth,
  toEpochDay,
  fromEpochDay,
}

const pad = (value: number, length: number) => String(value).padStart(length, '0')

/** Formats a date as `YYYY-MM-DD`. */
export function formatDate({ year, month, day }: CalendarDate): DateString {
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}` as DateString
}

/** Formats a month as `YYYY-MM`. */
export function formatMonth({ year, month }: { year: number; month: number }): MonthString {
  return `${pad(year, 4)}-${pad(month, 2)}` as MonthString
}

export function formatYear(year: number): YearString {
  return pad(year, 4) as YearString
}

// `setUTCFullYear` past 275760-09-13 is an Invalid Date.
export const MAX_YEAR = 275759

const DATE_PATTERN = /^(\d{4,})-(\d{2})-(\d{2})$/
const MONTH_PATTERN = /^(\d{4,})-(\d{2})(?:-(\d{2}))?$/
const STRICT_MONTH_PATTERN = /^\d{4,}-\d{2}$/
const YEAR_PATTERN = /^\d{4,}$/

/**
 * Parses `YYYY-MM-DD`. Returns `null` for anything else, including a day the month does not have
 * (`2026-02-30`) and year 0.
 */
export function parseDate(value: unknown): CalendarDate | null {
  if (typeof value !== 'string') {
    return null
  }
  const match = DATE_PATTERN.exec(value)
  if (!match) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > getDaysInMonth(year, month)) {
    return null
  }
  return { year, month, day }
}

/** Parses `YYYY-MM`, or a full date (the day is dropped). Returns `null` for anything else. */
export function parseMonth(value: unknown): { year: number; month: number } | null {
  if (typeof value !== 'string') {
    return null
  }
  const match = MONTH_PATTERN.exec(value)
  if (!match) {
    return null
  }
  if (match[3] !== undefined && parseDate(value) === null) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2])
  if (year < 1 || month < 1 || month > 12) {
    return null
  }
  return { year, month }
}

export function isValidDate(value: unknown): value is DateString {
  return parseDate(value) !== null
}

export function parseYear(value: unknown): number | null {
  if (typeof value !== 'string' || !YEAR_PATTERN.test(value)) {
    return null
  }
  const year = Number(value)
  return year >= 1 && year <= MAX_YEAR ? year : null
}

export function isValidYear(value: unknown): value is YearString {
  const year = parseYear(value)
  return year !== null && formatYear(year) === value
}

export function isValidMonth(value: unknown): value is MonthString {
  if (typeof value !== 'string' || !STRICT_MONTH_PATTERN.test(value)) {
    return false
  }
  const parsed = parseMonth(value)
  return parsed !== null && parsed.year <= MAX_YEAR && formatMonth(parsed) === value
}

/**
 * Compares two valid date, month or year strings: negative when `a` is earlier. The year is
 * compared as a number, since it can have more than four digits.
 */
export function compareDates(a: string, b: string) {
  const first = a.includes('-') ? a.indexOf('-') : a.length
  const second = b.includes('-') ? b.indexOf('-') : b.length
  const yearA = Number(a.slice(0, first))
  const yearB = Number(b.slice(0, second))
  if (yearA !== yearB) {
    return yearA < yearB ? -1 : 1
  }
  const restA = a.slice(first)
  const restB = b.slice(second)
  return restA < restB ? -1 : restA > restB ? 1 : 0
}

/** The earliest date a calendar shows or navigates to. */
export const MIN_DATE = '0001-01-01' as DateString

function shift(date: DateString, apply: (parsed: CalendarDate) => CalendarDate): DateString {
  const parsed = parseDate(date)
  if (!parsed) {
    return date
  }
  const next = apply(parsed)
  // The HTML date format starts at year 1.
  return next.year < 1 ? MIN_DATE : formatDate(next)
}

export function addDays(date: DateString, days: number): DateString {
  return shift(date, (parsed) => fromEpochDay(toEpochDay(parsed) + days))
}

/** Adds months and keeps the day, or the last day of the target month when it has fewer days. */
export function addMonths(date: DateString, months: number): DateString {
  return shift(date, ({ year, month, day }) => {
    const index = year * 12 + (month - 1) + months
    const nextYear = Math.floor(index / 12)
    const nextMonth = (((index % 12) + 12) % 12) + 1
    return {
      year: nextYear,
      month: nextMonth,
      day: Math.min(day, getDaysInMonth(nextYear, nextMonth)),
    }
  })
}

/** Adds years with the same clamping (Feb 29 becomes Feb 28 in a common year). */
export function addYears(date: DateString, years: number): DateString {
  return addMonths(date, years * 12)
}

/** The day of the week of a date: 0 is Sunday. */
export function getDayOfWeek(date: DateString): Weekday {
  const parsed = parseDate(date)
  if (!parsed) {
    return 0
  }
  // 1970-01-01 was a Thursday.
  return ((((toEpochDay(parsed) + 4) % 7) + 7) % 7) as Weekday
}

/** The number of days from `a` to `b` (negative when `b` is earlier). */
export function differenceInDays(a: DateString, b: DateString) {
  const first = parseDate(a)
  const second = parseDate(b)
  return first && second ? toEpochDay(second) - toEpochDay(first) : 0
}

/** The first date of the week that contains `date`, for a week that starts on `firstDayOfWeek`. */
export function startOfWeek(date: DateString, firstDayOfWeek: number): DateString {
  const offset = (getDayOfWeek(date) - firstDayOfWeek + 7) % 7
  return addDays(date, -offset)
}

/** The last date of the week that contains `date`. */
export function endOfWeek(date: DateString, firstDayOfWeek: number): DateString {
  return addDays(startOfWeek(date, firstDayOfWeek), 6)
}

export function startOfMonth(date: string): DateString {
  const parsed = parseMonth(date)
  return parsed ? (`${formatMonth(parsed)}-01` as DateString) : (date as DateString)
}

export function endOfMonth(date: string): DateString {
  const parsed = parseMonth(date)
  return parsed
    ? formatDate({ ...parsed, day: getDaysInMonth(parsed.year, parsed.month) })
    : (date as DateString)
}

/** The month (`YYYY-MM`) of a date or a month string. */
export function getMonthOf(date: string): MonthString | null {
  const parsed = parseMonth(date)
  return parsed ? formatMonth(parsed) : null
}

/** Adds months to a month string. */
export function addMonthsToMonth(month: MonthString, months: number): MonthString {
  return getMonthOf(addMonths(`${month}-01` as DateString, months)) ?? month
}

/** Whole months from month `a` to month `b`. */
export function differenceInMonths(a: string, b: string) {
  const first = parseMonth(a)
  const second = parseMonth(b)
  return first && second ? (second.year - first.year) * 12 + (second.month - first.month) : 0
}

export function getYearOf(date: string): YearString | null {
  const year = YEAR_PATTERN.test(date) ? parseYear(date) : parseMonth(date)?.year
  return year == null || year > MAX_YEAR ? null : formatYear(year)
}

export function addYearsToYear(year: YearString, years: number): YearString {
  const parsed = parseYear(year)
  return parsed === null ? year : formatYear(Math.min(Math.max(parsed + years, 1), MAX_YEAR))
}

export function getYearPageStart(year: YearString, yearsPerPage: number): YearString {
  const parsed = parseYear(year)
  if (parsed === null) {
    return year
  }
  const size = yearsPerPage >= 10 ? 10 : yearsPerPage
  return formatYear(Math.max(parsed - (parsed % size), 1))
}

/** Limits `date` to `[min, max]`; either bound may be missing. */
export function clampDate(date: DateString, min?: string | null, max?: string | null): DateString {
  if (min && compareDates(date, min) < 0) {
    return min as DateString
  }
  if (max && compareDates(date, max) > 0) {
    return max as DateString
  }
  return date
}

/** Every date of a month, in order. */
export function getMonthDates(month: MonthString): DateString[] {
  const parsed = parseMonth(month)
  if (!parsed) {
    return []
  }
  return Array.from({ length: getDaysInMonth(parsed.year, parsed.month) }, (_, index) =>
    formatDate({ ...parsed, day: index + 1 }),
  )
}

// ---------------------------------------------------------------------------------------------
// Locale data
// ---------------------------------------------------------------------------------------------

export interface WeekInfo {
  /** 0 is Sunday. */
  firstDay: Weekday
  /** The weekend days, 0 is Sunday. */
  weekend: Weekday[]
  minimalDays: MinimalDays
}

// The fallback table for engines without `Intl.Locale#getWeekInfo` (Firefox), from CLDR's
// `weekData`: regions whose week starts on Saturday or Sunday (the rest start on Monday), and
// whose weekend is not Saturday and Sunday.
const SATURDAY_START = new Set('AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'.split(' '))
const SUNDAY_START = new Set(
  (
    'AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX ' +
    'MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'
  ).split(' '),
)
const FRIDAY_SATURDAY_WEEKEND = new Set('BH DZ EG IL IQ JO KW LY OM QA SA SD SY YE'.split(' '))
const MINIMAL_DAYS_FOUR = new Set(
  (
    'AD AN AT AX BE BG CH CZ DE DK EE ES FI FJ FO FR GB GF GG GI GP GR HU IE IM IS IT JE LI LT LU ' +
    'MC MQ NL NO PL PT RE RU SE SJ SK SM VA'
  ).split(' '),
)

function isMinimalDays(value: unknown): value is MinimalDays {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 7
}

function getLocaleRegion(locale: string): string | undefined {
  try {
    const parsed = new Intl.Locale(locale)
    return parsed.region ?? parsed.maximize().region
  } catch {
    return undefined
  }
}

function getRegionMinimalDays(locale: string): MinimalDays {
  const region = getLocaleRegion(locale)
  return region && MINIMAL_DAYS_FOUR.has(region) ? 4 : 1
}

const weekInfoCache = new Map<string, WeekInfo>()

/** The first day of the week and the weekend of a locale. */
export function getWeekInfo(locale: string): WeekInfo {
  const cached = weekInfoCache.get(locale)
  if (cached) {
    return cached
  }
  let info: WeekInfo | undefined
  try {
    const parsed: any = new Intl.Locale(locale)
    const native = typeof parsed.getWeekInfo === 'function' ? parsed.getWeekInfo() : parsed.weekInfo
    if (native && typeof native.firstDay === 'number' && Array.isArray(native.weekend)) {
      info = {
        firstDay: (native.firstDay % 7) as Weekday,
        weekend: native.weekend.map((day: number) => (day % 7) as Weekday),
        minimalDays: isMinimalDays(native.minimalDays)
          ? native.minimalDays
          : getRegionMinimalDays(locale),
      }
    }
  } catch {
    // An invalid locale falls through to the table.
  }
  if (!info) {
    const region = getLocaleRegion(locale)
    info = {
      firstDay:
        region && SATURDAY_START.has(region) ? 6 : region && SUNDAY_START.has(region) ? 0 : 1,
      weekend:
        region === 'IR' ? [5] : region && FRIDAY_SATURDAY_WEEKEND.has(region) ? [5, 6] : [6, 0],
      minimalDays: getRegionMinimalDays(locale),
    }
  }
  weekInfoCache.set(locale, info)
  return info
}

const RTL_LANGUAGES = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv', 'ckb', 'iw'])

/** Whether a locale is written right to left. */
export function isLocaleRtl(locale: string): boolean {
  try {
    const parsed: any = new Intl.Locale(locale)
    const info = typeof parsed.getTextInfo === 'function' ? parsed.getTextInfo() : parsed.textInfo
    if (info && typeof info.direction === 'string') {
      return info.direction === 'rtl'
    }
    return RTL_LANGUAGES.has(parsed.language)
  } catch {
    return false
  }
}

const formatterCache = new Map<string, Intl.DateTimeFormat>()

function getFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const gregorianOptions: Intl.DateTimeFormatOptions = {
    ...options,
    calendar: 'gregory',
    timeZone: 'UTC',
  }
  const key = `${locale}|${JSON.stringify(gregorianOptions)}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat(locale, gregorianOptions)
    } catch {
      formatter = new Intl.DateTimeFormat('en-US', gregorianOptions)
    }
    formatterCache.set(key, formatter)
  }
  return formatter
}

/** A `Date` at UTC midnight, so formatting in UTC never shifts the day. */
function toUtcDate({ year, month, day }: CalendarDate) {
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  return date
}

/** `November 2026`. */
export function formatMonthName(locale: string, month: MonthString): string {
  const parsed = parseMonth(month)
  return parsed
    ? getFormatter(locale, { month: 'long', year: 'numeric' }).format(
        toUtcDate({ ...parsed, day: 1 }),
      )
    : ''
}

// ICU builds differ on the spaces around the range dash (thin spaces in Node's, plain ones in the
// browsers'); plain spaces keep a server-rendered heading equal to the hydrated one.
export function formatDateRange(formatter: Intl.DateTimeFormat, start: Date, end: Date): string {
  if (typeof formatter.formatRange === 'function') {
    return formatter.formatRange(start, end).replace(/[\u2009\u202f]/g, ' ')
  }
  return `${formatter.format(start)} – ${formatter.format(end)}`
}

/** `November – December 2026` for several months. */
export function formatMonthRange(locale: string, first: MonthString, last: MonthString): string {
  if (first === last) {
    return formatMonthName(locale, first)
  }
  const a = parseMonth(first)
  const b = parseMonth(last)
  if (!a || !b) {
    return ''
  }
  const formatter = getFormatter(locale, { month: 'long', year: 'numeric' })
  return formatDateRange(formatter, toUtcDate({ ...a, day: 1 }), toUtcDate({ ...b, day: 1 }))
}

/** `Saturday, November 7, 2026`. */
export function formatFullDate(locale: string, date: DateString): string {
  const parsed = parseDate(date)
  return parsed
    ? getFormatter(locale, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(toUtcDate(parsed))
    : ''
}

export function formatMonthCell(
  locale: string,
  month: MonthString,
  style: 'long' | 'short' | 'narrow',
): string {
  const parsed = parseMonth(month)
  return parsed
    ? getFormatter(locale, { month: style }).format(toUtcDate({ ...parsed, day: 1 }))
    : ''
}

export function formatYearName(locale: string, year: YearString): string {
  const parsed = parseYear(year)
  return parsed === null
    ? ''
    : getFormatter(locale, { year: 'numeric' }).format(
        toUtcDate({ year: parsed, month: 1, day: 1 }),
      )
}

export function formatYearRange(locale: string, first: YearString, last: YearString): string {
  if (first === last) {
    return formatYearName(locale, first)
  }
  const a = parseYear(first)
  const b = parseYear(last)
  if (a === null || b === null) {
    return ''
  }
  const formatter = getFormatter(locale, { year: 'numeric' })
  return formatDateRange(
    formatter,
    toUtcDate({ year: a, month: 1, day: 1 }),
    toUtcDate({ year: b, month: 1, day: 1 }),
  )
}

const numberFormatterCache = new Map<string, Intl.NumberFormat>()

/** The day number in the locale's digits: `7`, or `٧` for `ar-EG`. */
export function formatDayNumber(locale: string, day: number): string {
  let formatter = numberFormatterCache.get(locale)
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat(locale, { useGrouping: false })
    } catch {
      formatter = new Intl.NumberFormat('en-US', { useGrouping: false })
    }
    numberFormatterCache.set(locale, formatter)
  }
  return formatter.format(day)
}

export type WeekdayStyle = 'long' | 'short' | 'narrow'

/** The name of a weekday (0 is Sunday). */
export function getWeekdayName(locale: string, weekday: number, style: WeekdayStyle = 'long') {
  // 2023-01-01 was a Sunday.
  return getFormatter(locale, { weekday: style }).format(
    toUtcDate({ year: 2023, month: 1, day: 1 + (((weekday % 7) + 7) % 7) }),
  )
}

// ---------------------------------------------------------------------------------------------
// Weeks
// ---------------------------------------------------------------------------------------------

export type MinimalDays = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type WeekRuleName = 'locale' | 'iso'

export interface WeekRule {
  firstDay: Weekday
  minimalDays: MinimalDays
}

export interface Week {
  start: DateString
  end: DateString
  weekYear: number
  week: number
}

export const ISO_WEEK_RULE: WeekRule = Object.freeze({ firstDay: 1, minimalDays: 4 })

export interface WeekRuleOverrides {
  weekRule?: WeekRuleName | undefined
  firstDayOfWeek?: number | null | undefined
  minimalDays?: number | null | undefined
}

export function getWeekRule(locale: string, overrides: WeekRuleOverrides = {}): WeekRule {
  let base: WeekRule
  if (overrides.weekRule === 'iso') {
    base = ISO_WEEK_RULE
  } else {
    const info = getWeekInfo(locale)
    base = { firstDay: info.firstDay, minimalDays: info.minimalDays }
  }
  const { firstDayOfWeek, minimalDays } = overrides
  return {
    firstDay:
      typeof firstDayOfWeek === 'number' &&
      Number.isInteger(firstDayOfWeek) &&
      firstDayOfWeek >= 0 &&
      firstDayOfWeek <= 6
        ? (firstDayOfWeek as Weekday)
        : base.firstDay,
    minimalDays: isMinimalDays(minimalDays) ? minimalDays : base.minimalDays,
  }
}

export function getWeekStart(date: DateString, rule: WeekRule): DateString {
  return startOfWeek(date, rule.firstDay)
}

function getFirstWeekStart(weekYear: number, rule: WeekRule): DateString {
  return getWeekStart(formatDate({ year: weekYear, month: 1, day: rule.minimalDays }), rule)
}

export function getWeekOfDate(date: DateString, rule: WeekRule): Week {
  const start = getWeekStart(date, rule)
  const weekYear = parseDate(addDays(start, 7 - rule.minimalDays))?.year ?? 1
  return {
    start,
    end: addDays(start, 6),
    weekYear,
    week: Math.floor(differenceInDays(getFirstWeekStart(weekYear, rule), start) / 7) + 1,
  }
}

export function getWeeksInWeekYear(weekYear: number, rule: WeekRule): number {
  return (
    differenceInDays(getFirstWeekStart(weekYear, rule), getFirstWeekStart(weekYear + 1, rule)) / 7
  )
}

export function formatWeekString(week: Pick<Week, 'weekYear' | 'week'>): string {
  return `${pad(week.weekYear, 4)}-W${pad(week.week, 2)}`
}

const WEEK_PATTERN = /^(\d{4,})-W(\d{2})$/

export function parseWeekString(value: unknown): Week | null {
  if (typeof value !== 'string') {
    return null
  }
  const match = WEEK_PATTERN.exec(value)
  if (!match) {
    return null
  }
  const weekYear = Number(match[1])
  const week = Number(match[2])
  if (weekYear < 1 || week < 1 || week > getWeeksInWeekYear(weekYear, ISO_WEEK_RULE)) {
    return null
  }
  const start = addDays(getFirstWeekStart(weekYear, ISO_WEEK_RULE), (week - 1) * 7)
  return { start, end: addDays(start, 6), weekYear, week }
}

export function formatWeekRange(
  locale: string,
  week: Pick<Week, 'start' | 'end'>,
  options: { month: 'long' | 'short'; to?: string | undefined },
): string {
  const start = parseDate(week.start)
  const end = parseDate(week.end)
  if (!start || !end) {
    return ''
  }
  const formatter = getFormatter(locale, {
    year: 'numeric',
    month: options.month,
    day: 'numeric',
    calendar: 'gregory',
  })
  const from = toUtcDate(start)
  const until = toUtcDate(end)
  if (typeof formatter.formatRangeToParts !== 'function') {
    return `${formatter.format(from)} ${options.to ?? '–'} ${formatter.format(until)}`
  }
  if (options.to == null) {
    return formatter.formatRange(from, until)
  }
  const parts = formatter.formatRangeToParts(from, until)
  const endIndex = parts.findIndex((part) => part.source === 'endRange')
  const separator = endIndex - 1
  return parts
    .map((part, index) =>
      index === separator && part.type === 'literal' && part.source === 'shared'
        ? ` ${options.to} `
        : part.value,
    )
    .join('')
}
