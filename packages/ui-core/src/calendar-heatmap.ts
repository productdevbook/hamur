import { DEFAULT_CALENDAR_LABELS, getCalendarDayState, resolveCalendarModel } from './calendar'
import type { CalendarInteraction, CalendarModel } from './calendar'
import {
  addDays,
  addYears,
  compareDates,
  differenceInMonths,
  endOfWeek,
  formatDateRange,
  formatFullDate,
  formatMonthCell,
  formatMonthName,
  getDayOfWeek,
  getMonthOf,
  getWeekdayName,
  isValidDate,
  parseDate,
  startOfWeek,
} from './date'
import type { DateRange, DateString, MonthString, Weekday } from './date'
import type { Props } from './props'

/**
 * The pure decisions of CalendarHeatmap, a component upstream does not have
 * (`docs/design/log/calendar-heatmap-research.md`, decision of 2026-12-12): the range, the
 * week-column layout and its month spans, the value-to-level mapping and the legend's bounds, the
 * day's text, the ARIA of the grid, its headers and cells, and the arrow keys transposed onto
 * Calendar's date map. Dates are `YYYY-MM-DD` strings end to end: no local `Date` is built.
 */

export type CalendarHeatmapOrientation = 'horizontal' | 'vertical'
export type CalendarHeatmapSelectionMode = 'none' | 'single' | 'range'
export type CalendarHeatmapValue = DateString | DateRange | null
export type CalendarHeatmapData = Readonly<Record<string, number>>

/** Maps a day's value to its level, `0` to `levels - 1`; `max` is the range's largest value. */
export type CalendarHeatmapGetLevel = (
  value: number,
  context: { max: number; levels: number },
) => number

/** The text of a day's value in its name, the tooltip and ActiveDay. */
export type CalendarHeatmapGetAriaValueText = (value: number, date: DateString) => string

/** The English texts the heatmap adds to what the application renders. */
export interface CalendarHeatmapLabels {
  /** The grid's name without a Caption. `{range}` is the range's first and last day. */
  grid: string
  /** A day's name. `{value}` is the value's text, `{date}` the full date. */
  cell: string
  /** The name of a day without a value. `{date}` is the full date. */
  empty: string
  /** A legend level's text. `{min}` and `{max}` are the values it covers. */
  level: string
  /** The text of the legend's level 0. */
  levelEmpty: string
  /** Added to the name of today's day. */
  today: string
  /** Added to the name of a selected day. */
  selected: string
  /** Range status text when the start is chosen. `{date}` is the start. */
  rangeStart: string
  /** Range status text when a range is committed. `{start}` and `{end}` are the dates. */
  rangeSelected: string
  /** Range status text when the pending range is canceled. */
  rangeCanceled: string
}

export const DEFAULT_CALENDAR_HEATMAP_LABELS: CalendarHeatmapLabels = {
  grid: 'Activity, {range}',
  cell: '{value} on {date}',
  empty: 'No data on {date}',
  level: '{min} to {max}',
  levelEmpty: 'None',
  today: DEFAULT_CALENDAR_LABELS.today,
  selected: DEFAULT_CALENDAR_LABELS.selected,
  rangeStart: DEFAULT_CALENDAR_LABELS.rangeStart,
  rangeSelected: DEFAULT_CALENDAR_LABELS.rangeSelected,
  rangeCanceled: DEFAULT_CALENDAR_LABELS.rangeCanceled,
}

/** The labels with the defaults filled; an `undefined` override keeps the default. */
export function getCalendarHeatmapLabels(
  labels: Partial<CalendarHeatmapLabels> | undefined,
): CalendarHeatmapLabels {
  if (!labels) return DEFAULT_CALENDAR_HEATMAP_LABELS
  const out = { ...DEFAULT_CALENDAR_HEATMAP_LABELS }
  for (const key of Object.keys(labels) as (keyof CalendarHeatmapLabels)[]) {
    const value = labels[key]
    if (value !== undefined) out[key] = value
  }
  return out
}

/** The Root's defaults. */
export const CALENDAR_HEATMAP_DEFAULTS = {
  locale: 'en-US',
  orientation: 'horizontal' as CalendarHeatmapOrientation,
  levels: 5,
  selectionMode: 'none' as CalendarHeatmapSelectionMode,
}

/** The development warnings. */
export const CALENDAR_HEATMAP_WARNINGS = {
  invalidData:
    'CalendarHeatmap ignores the `data` entries {keys}: a key must be a date ' +
    '`YYYY-MM-DD` and a value a finite number. Bucket timestamps into calendar days in the ' +
    "application's time zone before passing them.",
  invertedRange:
    'CalendarHeatmap got a `start` after its `end`, so it renders no weeks. ' +
    'Pass a `start` on or before the `end`.',
  levels:
    'CalendarHeatmap needs at least 2 `levels`, so it uses 2. ' +
    'Pass an integer of 2 or more.',
  getLevel:
    'CalendarHeatmap `getLevel` returned {level} for {value}, outside 0 to {top}, so ' +
    'the level was clamped. Return an integer from 0 to `levels - 1`.',
}

/** What an adapter hands over about the heatmap, before it is resolved into a model. */
export interface CalendarHeatmapInput {
  data?: CalendarHeatmapData | undefined
  start?: string | null | undefined
  end?: string | null | undefined
  /** The date of today; the heatmap never reads the clock. `null` until known. */
  today?: string | null | undefined
  locale: string
  /** 0 (Sunday) to 6. The locale's first day when missing. */
  firstDayOfWeek?: number | null | undefined
  orientation?: CalendarHeatmapOrientation | undefined
  levels?: number | undefined
  getLevel?: CalendarHeatmapGetLevel | undefined
  getAriaValueText?: CalendarHeatmapGetAriaValueText | undefined
  selectionMode?: CalendarHeatmapSelectionMode | undefined
  value?: unknown
  labels?: Partial<CalendarHeatmapLabels> | undefined
  /** `true` when a direction provider says right to left; the locale decides otherwise. */
  rtl?: boolean | undefined
}

/** The inclusive range the heatmap shows. */
export interface CalendarHeatmapRange {
  start: DateString
  end: DateString
}

/**
 * The range: `end` defaults to today and `start` to the day after `end` minus one year. `null`
 * while neither `end` nor today is known (the server render before mount), or when `start` is
 * after `end`.
 */
export function getCalendarHeatmapRange(
  start: string | null | undefined,
  end: string | null | undefined,
  today: string | null | undefined,
): CalendarHeatmapRange | null {
  const last = isValidDate(end) ? end : isValidDate(today) ? today : null
  if (!last) return null
  const first = isValidDate(start) ? start : addDays(addYears(last, -1), 1)
  return compareDates(first, last) > 0 ? null : { start: first, end: last }
}

/** Whether `start` and `end` are both given and `start` is after `end`. */
export function isCalendarHeatmapRangeInverted(
  start: string | null | undefined,
  end: string | null | undefined,
) {
  return isValidDate(start) && isValidDate(end) && compareDates(start, end) > 0
}

/** The keys of `data` that are not dates, or whose value is not a finite number. */
export function getCalendarHeatmapInvalidKeys(data: CalendarHeatmapData | undefined): string[] {
  if (!data) return []
  return Object.keys(data).filter(
    (key) => !isValidDate(key) || typeof data[key] !== 'number' || !Number.isFinite(data[key]),
  )
}

/** The value of a day, `null` without a usable one. */
export function getCalendarHeatmapValue(
  data: CalendarHeatmapData | undefined,
  date: string,
): number | null {
  const value =
    data && Object.prototype.hasOwnProperty.call(data, date) ? data[date] : undefined
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** The values inside the range: the largest, the sum, how many days have one, all integers. */
export interface CalendarHeatmapStats {
  max: number
  total: number
  count: number
  integer: boolean
}

export function getCalendarHeatmapStats(
  data: CalendarHeatmapData | undefined,
  range: CalendarHeatmapRange | null,
): CalendarHeatmapStats {
  let max = -Infinity
  let total = 0
  let count = 0
  let integer = true
  if (data && range) {
    for (const key of Object.keys(data)) {
      if (!isValidDate(key)) continue
      if (compareDates(key, range.start) < 0 || compareDates(key, range.end) > 0) continue
      const value = getCalendarHeatmapValue(data, key)
      if (value === null) continue
      count += 1
      total += value
      if (value > max) max = value
      if (!Number.isInteger(value)) integer = false
    }
  }
  return { max: count ? max : 0, total, count, integer }
}

/** `levels` read as an integer of at least 2. */
export function getCalendarHeatmapLevelCount(levels: number | undefined) {
  const count = Math.floor(Number(levels ?? CALENDAR_HEATMAP_DEFAULTS.levels))
  return Number.isFinite(count) && count >= 2 ? count : 2
}

/** The default mapping: 0 at or below 0, else linear to the range's largest value. */
export function getDefaultCalendarHeatmapLevel(value: number, max: number, levels: number) {
  if (!(value > 0) || !(max > 0)) return 0
  return Math.min(levels - 1, 1 + Math.floor((value / max) * (levels - 1)))
}

/**
 * A value's level: `getLevel`'s result rounded and clamped to `0..levels - 1`, else the default
 * mapping. `clamped` tells that `getLevel` returned a level outside.
 */
export function getCalendarHeatmapLevel(
  value: number,
  max: number,
  levels: number,
  getLevel?: CalendarHeatmapGetLevel,
): { level: number; clamped: boolean } {
  if (!getLevel) return { level: getDefaultCalendarHeatmapLevel(value, max, levels), clamped: false }
  const raw = Math.round(Number(getLevel(value, { max, levels })))
  const level = Number.isFinite(raw) ? Math.min(levels - 1, Math.max(0, raw)) : 0
  return { level, clamped: level !== raw }
}

const numberFormatters = new Map<string, Intl.NumberFormat>()

/** A number in the locale's format, as `Intl.NumberFormat(locale)` writes it. */
export function formatCalendarHeatmapNumber(locale: string, value: number) {
  let formatter = numberFormatters.get(locale)
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat(locale)
    } catch {
      formatter = new Intl.NumberFormat('en-US')
    }
    numberFormatters.set(locale, formatter)
  }
  return formatter.format(value)
}

const rangeFormatters = new Map<string, Intl.DateTimeFormat>()


function utc(date: DateString) {
  const parsed = parseDate(date)!
  const out = new Date(0)
  out.setUTCFullYear(parsed.year, parsed.month - 1, parsed.day)
  return out
}

/** `December 14, 2025 – December 13, 2026`, in UTC so the day never shifts. */
export function formatCalendarHeatmapRange(locale: string, range: CalendarHeatmapRange) {
  let formatter = rangeFormatters.get(locale)
  if (!formatter) {
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      calendar: 'gregory',
      timeZone: 'UTC',
    }
    try {
      formatter = new Intl.DateTimeFormat(locale, options)
    } catch {
      formatter = new Intl.DateTimeFormat('en-US', options)
    }
    rangeFormatters.set(locale, formatter)
  }
  return formatDateRange(formatter, utc(range.start), utc(range.end))
}

/** One level of the legend: the values it covers under the default mapping, and its text. */
export interface CalendarHeatmapLegendLevel {
  level: number
  /** The smallest value of the level, `null` when the mapping is the application's or no day has a value. */
  min: number | null
  max: number | null
  text: string
}

export interface CalendarHeatmapDay {
  date: DateString
  weekday: Weekday
  /** A day of a first or last week outside the range: an empty cell. */
  padding: boolean
}

export interface CalendarHeatmapWeek {
  /** The week's first day, inside the range or not. */
  start: DateString
  /** The week's seven days, from the first day of the week. */
  days: CalendarHeatmapDay[]
}

export interface CalendarHeatmapMonth {
  month: MonthString
  /** The index of the month's first week. */
  start: number
  /** The number of weeks the month's header spans. */
  span: number
  /** The visible name: `Dec`. */
  short: string
  /** The name: `December`, with the year when the range spans years. */
  long: string
}

export interface CalendarHeatmapWeekday {
  weekday: Weekday
  short: string
  long: string
  weekend: boolean
}

/**
 * A row of the grid's body in DOM order: a weekday's days across the weeks (horizontal), or a
 * week's days (vertical) with the month whose header starts at it.
 */
export interface CalendarHeatmapRow {
  key: string
  weekday: CalendarHeatmapWeekday | null
  month: CalendarHeatmapMonth | null
  days: CalendarHeatmapDay[]
}

/** What a Grid's function child gets. */
export interface CalendarHeatmapLayout {
  orientation: CalendarHeatmapOrientation
  weeks: CalendarHeatmapWeek[]
  months: CalendarHeatmapMonth[]
  weekdays: CalendarHeatmapWeekday[]
  rows: CalendarHeatmapRow[]
}

/** The state of the heatmap, resolved from its input and the interaction state. */
export interface CalendarHeatmapModel {
  range: CalendarHeatmapRange | null
  locale: string
  firstDay: Weekday
  rtl: boolean
  orientation: CalendarHeatmapOrientation
  levels: number
  selectionMode: CalendarHeatmapSelectionMode
  labels: CalendarHeatmapLabels
  data: CalendarHeatmapData
  stats: CalendarHeatmapStats
  getLevel: CalendarHeatmapGetLevel | undefined
  getAriaValueText: CalendarHeatmapGetAriaValueText | undefined
  /** Calendar's model over the range: today, the selection, the preview and the keys. */
  calendar: CalendarModel
  /** The day that holds the roving tab stop. */
  tabStop: DateString | null
}

const ORIENTATIONS: readonly string[] = ['horizontal', 'vertical']
const SELECTION_MODES: readonly string[] = ['none', 'single', 'range']

function readValue(mode: CalendarHeatmapSelectionMode, value: unknown) {
  if (mode === 'single') return isValidDate(value) ? value : null
  if (mode === 'range') {
    const range = value as Partial<DateRange> | null | undefined
    return range && isValidDate(range.start) && isValidDate(range.end) ? range : null
  }
  return null
}

/** The model of the input and the interaction state (`CalendarInteraction`). */
export function resolveCalendarHeatmapModel(
  input: CalendarHeatmapInput,
  interaction?: CalendarInteraction,
): CalendarHeatmapModel {
  const selectionMode = (
    SELECTION_MODES.includes(input.selectionMode as string) ? input.selectionMode : 'none'
  ) as CalendarHeatmapSelectionMode
  const orientation = (
    ORIENTATIONS.includes(input.orientation as string) ? input.orientation : 'horizontal'
  ) as CalendarHeatmapOrientation
  const labels = getCalendarHeatmapLabels(input.labels)
  const range = getCalendarHeatmapRange(input.start, input.end, input.today)
  const data = input.data ?? {}
  const calendar = resolveCalendarModel(
    {
      mode: selectionMode === 'range' ? 'range' : 'single',
      value: readValue(selectionMode, input.value),
      min: range?.start,
      max: range?.end,
      locale: input.locale,
      firstDayOfWeek: input.firstDayOfWeek,
      visibleMonth: range ? getMonthOf(range.start) : null,
      visibleMonths: range ? differenceInMonths(range.start, range.end) + 1 : 1,
      today: input.today,
      readOnly: selectionMode === 'none',
      rtl: input.rtl,
      labels: {
        today: labels.today,
        selected: labels.selected,
        rangeStart: labels.rangeStart,
        rangeSelected: labels.rangeSelected,
        rangeCanceled: labels.rangeCanceled,
      },
    },
    interaction,
  )
  const model: CalendarHeatmapModel = {
    range,
    locale: input.locale,
    firstDay: calendar.firstDay,
    rtl: calendar.rtl,
    orientation,
    levels: getCalendarHeatmapLevelCount(input.levels),
    selectionMode,
    labels,
    data,
    stats: getCalendarHeatmapStats(data, range),
    getLevel: input.getLevel,
    getAriaValueText: input.getAriaValueText,
    calendar,
    tabStop: null,
  }
  model.tabStop = getCalendarHeatmapTabStop(model)
  return model
}

const inRange = (model: CalendarHeatmapModel, date: string | null | undefined): date is DateString =>
  model.range != null &&
  isValidDate(date) &&
  compareDates(date, model.range.start) >= 0 &&
  compareDates(date, model.range.end) <= 0

/**
 * The day that holds the tab stop: the last focused day in the range, else the selected day (a
 * range's end, a pending range's start), else today in the range, else the range's last day.
 */
export function getCalendarHeatmapTabStop(model: CalendarHeatmapModel): DateString | null {
  const { calendar } = model
  const candidates = [
    calendar.activeDate,
    model.selectionMode === 'range' ? calendar.range?.end : calendar.dates[0],
    calendar.anchor,
    calendar.today,
    model.range?.end,
  ]
  return candidates.find((date) => inRange(model, date)) ?? null
}

/** The weeks from the first day of the week of `start` to the last of `end`'s. */
export function getCalendarHeatmapWeeks(model: CalendarHeatmapModel): CalendarHeatmapWeek[] {
  const { range } = model
  if (!range) return []
  const weeks: CalendarHeatmapWeek[] = []
  const last = endOfWeek(range.end, model.firstDay)
  for (
    let start = startOfWeek(range.start, model.firstDay);
    compareDates(start, last) <= 0;
    start = addDays(start, 7)
  ) {
    const days: CalendarHeatmapDay[] = []
    for (let offset = 0; offset < 7; offset += 1) {
      const date = addDays(start, offset)
      days.push({ date, weekday: getDayOfWeek(date), padding: !inRange(model, date) })
    }
    weeks.push({ start, days })
  }
  return weeks
}

/** Whether the range's first and last days are in different years. */
const spansYears = (model: CalendarHeatmapModel) =>
  model.range != null && model.range.start.slice(0, 4) !== model.range.end.slice(0, 4)

/** The month of a week: the month of its first day inside the range. */
export function getCalendarHeatmapWeekMonth(model: CalendarHeatmapModel, week: CalendarHeatmapWeek) {
  const first = week.days.find((day) => !day.padding)
  return first ? getMonthOf(first.date) : null
}

/** Each month with a week, its first week and the number of weeks it spans. */
export function getCalendarHeatmapMonths(
  model: CalendarHeatmapModel,
  weeks: CalendarHeatmapWeek[] = getCalendarHeatmapWeeks(model),
): CalendarHeatmapMonth[] {
  const months: CalendarHeatmapMonth[] = []
  const years = spansYears(model)
  weeks.forEach((week, index) => {
    const month = getCalendarHeatmapWeekMonth(model, week)
    if (!month) return
    const last = months[months.length - 1]
    if (last?.month === month) {
      last.span += 1
      return
    }
    months.push({
      month,
      start: index,
      span: 1,
      short: formatMonthCell(model.locale, month, 'short'),
      long: years ? formatMonthName(model.locale, month) : formatMonthCell(model.locale, month, 'long'),
    })
  })
  return months
}

/** The seven weekdays from the first day of the week. */
export function getCalendarHeatmapWeekdays(model: CalendarHeatmapModel): CalendarHeatmapWeekday[] {
  return Array.from({ length: 7 }, (_, offset) => {
    const weekday = ((model.firstDay + offset) % 7) as Weekday
    return {
      weekday,
      short: getWeekdayName(model.locale, weekday, 'short'),
      long: getWeekdayName(model.locale, weekday, 'long'),
      weekend: model.calendar.weekend.includes(weekday),
    }
  })
}

/**
 * The layouts by what they are made of, so a selection, a focus or new data keeps the same layout
 * object and a renderer keyed by identity keeps its cells (and the focus in them).
 */
const layouts = new Map<string, CalendarHeatmapLayout>()
const LAYOUTS_KEPT = 32

/** The grid: the weeks, the months, the weekdays and the body's rows of the orientation. */
export function getCalendarHeatmapLayout(model: CalendarHeatmapModel): CalendarHeatmapLayout {
  const key = [
    model.orientation,
    model.range?.start,
    model.range?.end,
    model.firstDay,
    model.locale,
    model.calendar.weekend.join(','),
  ].join('|')
  const cached = layouts.get(key)
  if (cached) return cached
  const weeks = getCalendarHeatmapWeeks(model)
  const months = getCalendarHeatmapMonths(model, weeks)
  const weekdays = getCalendarHeatmapWeekdays(model)
  const rows: CalendarHeatmapRow[] =
    model.orientation === 'horizontal'
      ? weekdays.map((weekday, index) => ({
          key: `weekday-${weekday.weekday}`,
          weekday,
          month: null,
          days: weeks.map((week) => week.days[index]),
        }))
      : weeks.map((week, index) => ({
          key: week.start,
          weekday: null,
          month: months.find((month) => month.start === index) ?? null,
          days: week.days,
        }))
  const layout = { orientation: model.orientation, weeks, months, weekdays, rows }
  if (layouts.size >= LAYOUTS_KEPT) layouts.clear()
  layouts.set(key, layout)
  return layout
}

/** The level and the bounds of every level, with the legend's texts. */
export function getCalendarHeatmapLegend(model: CalendarHeatmapModel): CalendarHeatmapLegendLevel[] {
  const { levels, stats, labels, locale } = model
  const format = (value: number) => formatCalendarHeatmapNumber(locale, value)
  const known = !model.getLevel && stats.max > 0
  const level = (value: number) => getDefaultCalendarHeatmapLevel(value, stats.max, levels)
  return Array.from({ length: levels }, (_, index) => {
    if (index === 0) return { level: 0, min: null, max: 0, text: labels.levelEmpty }
    if (!known) return { level: index, min: null, max: null, text: format(index) }
    const low = ((index - 1) * stats.max) / (levels - 1)
    const high = index === levels - 1 ? stats.max : (index * stats.max) / (levels - 1)
    let min = low
    let max = high
    if (stats.integer) {
      let first = Math.max(1, Math.ceil(low))
      while (first > 1 && level(first - 1) >= index) first -= 1
      while (first <= stats.max && level(first) < index) first += 1
      let last = index === levels - 1 ? stats.max : Math.max(first, Math.ceil(high) - 1)
      while (last > first && level(last) > index) last -= 1
      while (last < stats.max && level(last + 1) === index) last += 1
      if (first <= last && level(first) === index && level(last) === index) {
        min = first
        max = last
      }
    }
    return {
      level: index,
      min,
      max,
      text: labels.level.replace('{min}', format(min)).replace('{max}', format(max)),
    }
  })
}

/** The state of one day, the data its Cell and ActiveDay show. */
export interface CalendarHeatmapDayState {
  date: DateString
  value: number | null
  level: number
  /** No value. */
  empty: boolean
  /** Outside the range: an empty cell with no name. */
  padding: boolean
  today: boolean
  weekend: boolean
  /** The day has focus. */
  highlighted: boolean
  /** The day holds the roving tab stop. */
  tabStop: boolean
  selected: boolean
  rangeStart: boolean
  rangeEnd: boolean
  inRange: boolean
  preview: boolean
  /** The day's text: its name, the tooltip's and ActiveDay's. */
  text: string
}

/** A day's value and level; `clamped` tells that `getLevel` returned a level outside. */
export function getCalendarHeatmapDayLevel(model: CalendarHeatmapModel, date: string) {
  const value = inRange(model, date) ? getCalendarHeatmapValue(model.data, date) : null
  if (value === null) return { value, level: 0, clamped: false }
  return { value, ...getCalendarHeatmapLevel(value, model.stats.max, model.levels, model.getLevel) }
}

/** The text of a day: the value, then the full date, then the state words. */
export function getCalendarHeatmapDayText(
  model: CalendarHeatmapModel,
  date: DateString,
  value: number | null,
  words: { today: boolean; selected: boolean },
) {
  const full = formatFullDate(model.locale, date)
  const parts = [
    value === null
      ? model.labels.empty.replace('{date}', full)
      : model.labels.cell
          .replace(
            '{value}',
            model.getAriaValueText?.(value, date) ?? formatCalendarHeatmapNumber(model.locale, value),
          )
          .replace('{date}', full),
  ]
  if (words.today) parts.push(model.labels.today)
  if (words.selected) parts.push(model.labels.selected)
  return parts.join(', ')
}

export function getCalendarHeatmapDayState(
  model: CalendarHeatmapModel,
  date: DateString,
): CalendarHeatmapDayState {
  const day = getCalendarDayState(model.calendar, date)
  const padding = !inRange(model, date)
  const { value, level } = getCalendarHeatmapDayLevel(model, date)
  const selectable = model.selectionMode !== 'none' && !padding
  const selected = selectable && day.selected
  const today = !padding && day.today
  return {
    date,
    value,
    level,
    empty: value === null,
    padding,
    today,
    weekend: day.weekend,
    highlighted: !padding && day.highlighted,
    tabStop: !padding && model.tabStop === date,
    selected,
    rangeStart: selectable && day.rangeStart,
    rangeEnd: selectable && day.rangeEnd,
    inRange: selectable && day.inRange,
    preview: selectable && day.preview,
    text: padding ? '' : getCalendarHeatmapDayText(model, date, value, { today, selected }),
  }
}

/** The state a Cell exposes to `className`, `style` and `render`. */
export interface CalendarHeatmapCellState {
  date: DateString
  value: number | null
  level: number
  empty: boolean
  padding: boolean
  today: boolean
  weekend: boolean
  highlighted: boolean
  selected: boolean
  rangeStart: boolean
  rangeEnd: boolean
  inRange: boolean
  preview: boolean
}

export function getCalendarHeatmapCellState(day: CalendarHeatmapDayState): CalendarHeatmapCellState {
  return {
    date: day.date,
    value: day.value,
    level: day.level,
    empty: day.empty,
    padding: day.padding,
    today: day.today,
    weekend: day.weekend,
    highlighted: day.highlighted,
    selected: day.selected,
    rangeStart: day.rangeStart,
    rangeEnd: day.rangeEnd,
    inRange: day.inRange,
    preview: day.preview,
  }
}

const flag = (value: boolean) => (value ? '' : undefined)

/**
 * A Cell's attributes: the focus holder with the roving tab stop, the day's text as its name,
 * `aria-selected` only with selection, `aria-current="date"` on today; a padding cell has no tab
 * index, no name and no `aria-selected`. `aria-describedby` is the renderer's (the legend item).
 */
export function getCalendarHeatmapCellAttributes(
  model: CalendarHeatmapModel,
  day: CalendarHeatmapDayState,
): Record<string, string | undefined> {
  const pad = day.padding
  return {
    role: 'gridcell',
    tabindex: pad ? undefined : day.tabStop ? '0' : '-1',
    'aria-label': pad ? undefined : day.text,
    'aria-selected': pad || model.selectionMode === 'none' ? undefined : String(day.selected),
    'aria-current': day.today ? 'date' : undefined,
    'data-date': day.date,
    'data-level': pad ? undefined : String(day.level),
    'data-empty': flag(!pad && day.empty),
    'data-padding': flag(pad),
    'data-today': flag(day.today),
    'data-weekend': flag(day.weekend),
    'data-highlighted': flag(day.highlighted),
    'data-selected': flag(day.selected),
    'data-range-start': flag(day.rangeStart),
    'data-range-end': flag(day.rangeEnd),
    'data-in-range': flag(day.inRange),
    'data-preview': flag(day.preview),
    style: pad ? undefined : `--calendar-heatmap-level: ${day.level}`,
  }
}

/** The Grid's name and selection: `aria-label` until a Caption names it, `aria-multiselectable` for a range. */
export function getCalendarHeatmapGridLabel(model: CalendarHeatmapModel) {
  return model.range
    ? model.labels.grid.replace('{range}', formatCalendarHeatmapRange(model.locale, model.range))
    : model.labels.grid.replace(/[,\s]*\{range\}/, '')
}

export function getCalendarHeatmapGridAriaProps(model: CalendarHeatmapModel): Props {
  return {
    role: 'grid',
    'aria-multiselectable': model.selectionMode === 'range' ? 'true' : undefined,
  }
}

/** A MonthHeader's attributes: the scope and span of its orientation, the long name. */
export function getCalendarHeatmapMonthHeaderAttributes(
  model: CalendarHeatmapModel,
  month: string | undefined,
): Record<string, string | undefined> {
  const entry = month
    ? getCalendarHeatmapLayout(model).months.find((each) => each.month === month)
    : undefined
  const horizontal = model.orientation === 'horizontal'
  return {
    scope: horizontal ? 'col' : 'row',
    colspan: horizontal && entry ? String(entry.span) : undefined,
    rowspan: !horizontal && entry ? String(entry.span) : undefined,
    abbr: entry?.long,
    'aria-label': entry?.long,
    'data-month': month,
  }
}

/** The visible text of a MonthHeader without children: the short month name. */
export function getCalendarHeatmapMonthText(model: CalendarHeatmapModel, month: string | undefined) {
  const valid = month ? getMonthOf(month) : null
  return valid ? formatMonthCell(model.locale, valid, 'short') : ''
}

/** A WeekdayHeader's attributes: the scope of its orientation, the long name. */
export function getCalendarHeatmapWeekdayHeaderAttributes(
  model: CalendarHeatmapModel,
  weekday: number | undefined,
): Record<string, string | undefined> {
  const valid = typeof weekday === 'number' && weekday >= 0 && weekday <= 6
  const long = valid ? getWeekdayName(model.locale, weekday, 'long') : undefined
  return {
    scope: model.orientation === 'horizontal' ? 'row' : 'col',
    abbr: long,
    'aria-label': long,
    'data-weekday': valid ? String(weekday) : undefined,
    'data-weekend': flag(valid && model.calendar.weekend.includes(weekday as Weekday)),
  }
}

/** The visible text of a WeekdayHeader without children: the short weekday name. */
export function getCalendarHeatmapWeekdayText(model: CalendarHeatmapModel, weekday: number | undefined) {
  return typeof weekday === 'number' && weekday >= 0 && weekday <= 6
    ? getWeekdayName(model.locale, weekday, 'short')
    : ''
}

/**
 * The key Calendar's date map reads for a key of the heatmap. Horizontal (weeks as columns):
 * Down and Up move a day, Right and Left a week (swapped in right to left). Vertical is
 * Calendar's map unchanged.
 */
export function getCalendarHeatmapCalendarKey(
  key: string,
  orientation: CalendarHeatmapOrientation,
  rtl: boolean,
) {
  if (orientation === 'vertical') return key
  switch (key) {
    case 'ArrowDown':
      return rtl ? 'ArrowLeft' : 'ArrowRight'
    case 'ArrowUp':
      return rtl ? 'ArrowRight' : 'ArrowLeft'
    case 'ArrowRight':
      return rtl ? 'ArrowUp' : 'ArrowDown'
    case 'ArrowLeft':
      return rtl ? 'ArrowDown' : 'ArrowUp'
    default:
      return key
  }
}

/** What ActiveDay shows: the active day's date, value, level and text. */
export interface CalendarHeatmapActiveDay {
  date: DateString
  value: number | null
  level: number
  text: string
}

export function getCalendarHeatmapActiveDay(
  model: CalendarHeatmapModel,
  date: string | null | undefined,
): CalendarHeatmapActiveDay | null {
  if (!inRange(model, date)) return null
  const day = getCalendarHeatmapDayState(model, date)
  return { date, value: day.value, level: day.level, text: day.text }
}

/** The state the Root passes to its render functions. */
export interface CalendarHeatmapRootState {
  start: DateString | null
  end: DateString | null
  max: number
  total: number
  levels: number
  orientation: CalendarHeatmapOrientation
  selectionMode: CalendarHeatmapSelectionMode
  highlightedDate: DateString | null
}

export function getCalendarHeatmapRootState(model: CalendarHeatmapModel): CalendarHeatmapRootState {
  return {
    start: model.range?.start ?? null,
    end: model.range?.end ?? null,
    max: model.stats.max,
    total: model.stats.total,
    levels: model.levels,
    orientation: model.orientation,
    selectionMode: model.selectionMode,
    highlightedDate: (model.calendar.focusedDate as DateString | null) ?? null,
  }
}
