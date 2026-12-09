import { getCalendarGrid, resolveCalendarModel } from './calendar'
import type { CalendarInput, CalendarModel, CalendarWeekday } from './calendar'
import {
  addDays,
  addMonths,
  addMonthsToMonth,
  addYears,
  compareDates,
  formatDayNumber,
  formatFullDate,
  formatWeekRange,
  getDayOfWeek,
  getMonthOf,
  getWeekOfDate,
  getWeekRule,
  getWeekStart,
  isValidDate,
  startOfMonth,
} from './date'
import type { DateString, MonthString, Week, WeekRule, WeekRuleName } from './date'
import type { Props } from './props'

export interface WeekCalendarLabels {
  previousMonth: string
  nextMonth: string
  today: string
  week: string
  weekNumberHeader: string
  to: string
  currentWeek: string
  selected: string
  unavailable: string
  weekSelected: string
  weekCleared: string
}

export const DEFAULT_WEEK_CALENDAR_LABELS: WeekCalendarLabels = {
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  today: 'today',
  week: 'Week {week}',
  weekNumberHeader: 'Week number',
  to: 'to',
  currentWeek: 'current week',
  selected: 'selected',
  unavailable: 'unavailable',
  weekSelected: '{name} selected',
  weekCleared: 'Week selection cleared',
}

export type WeekCalendarChangeReason = 'pointer' | 'keyboard'

export type WeekFocusHolder = 'row' | 'cell'

export interface WeekCalendarInput {
  value: unknown
  min?: string | null | undefined
  max?: string | null | undefined
  isWeekDisabled?: ((week: Week) => boolean) | undefined
  isWeekUnavailable?: ((week: Week) => boolean) | undefined
  locale: string
  weekRule?: WeekRuleName | undefined
  firstDayOfWeek?: number | null | undefined
  minimalDays?: number | null | undefined
  visibleMonth?: string | null | undefined
  fixedWeeks?: boolean | undefined
  today?: string | null | undefined
  disabled?: boolean | undefined
  readOnly?: boolean | undefined
  rtl?: boolean | undefined
  disallowEmptySelection?: boolean | undefined
  labels?: Partial<WeekCalendarLabels> | undefined
}

export interface WeekCalendarInteraction {
  activeWeek: DateString | null
  focusedWeek: DateString | null
  status: string
}

export const EMPTY_WEEK_CALENDAR_INTERACTION: WeekCalendarInteraction = {
  activeWeek: null,
  focusedWeek: null,
  status: '',
}

export interface WeekCalendarModel {
  calendar: CalendarModel
  rule: WeekRule
  locale: string
  rtl: boolean
  min: DateString | null
  max: DateString | null
  today: DateString | null
  visibleMonth: MonthString | null
  disabled: boolean
  readOnly: boolean
  disallowEmptySelection: boolean
  labels: WeekCalendarLabels
  value: DateString | null
  rows: DateString[]
  activeWeek: DateString | null
  focusedWeek: DateString | null
  tabStop: DateString | null
  isWeekDisabled: WeekCalendarInput['isWeekDisabled']
  isWeekUnavailable: WeekCalendarInput['isWeekUnavailable']
}

export function resolveWeekCalendarRule(
  input: Pick<WeekCalendarInput, 'locale' | 'weekRule' | 'firstDayOfWeek' | 'minimalDays'>,
): WeekRule {
  return getWeekRule(input.locale, {
    weekRule: input.weekRule,
    firstDayOfWeek: input.firstDayOfWeek,
    minimalDays: input.minimalDays,
  })
}

export function snapWeekValue(value: unknown, rule: WeekRule): DateString | null {
  return isValidDate(value) ? getWeekStart(value, rule) : null
}

export function getWeekCalendarInitialMonth(
  value: unknown,
  rule: WeekRule,
  defaultVisibleMonth?: string | null,
): MonthString | null {
  const start = snapWeekValue(value, rule)
  return (
    (defaultVisibleMonth ? getMonthOf(defaultVisibleMonth) : null) ??
    (start ? getMonthOf(start) : null)
  )
}

export function getWeekCalendarFieldValue(value: unknown, rule: WeekRule): string {
  return snapWeekValue(value, rule) ?? ''
}

export function isWeekCalendarValueEqual(a: unknown, b: unknown, rule: WeekRule) {
  return snapWeekValue(a, rule) === snapWeekValue(b, rule)
}

export function getWeekCalendarCalendarInput(
  input: WeekCalendarInput,
  rule: WeekRule,
): CalendarInput {
  const labels = { ...DEFAULT_WEEK_CALENDAR_LABELS, ...input.labels }
  return {
    mode: 'single',
    value: snapWeekValue(input.value, rule),
    min: input.min,
    max: input.max,
    locale: input.locale,
    firstDayOfWeek: rule.firstDay,
    visibleMonth: input.visibleMonth,
    fixedWeeks: input.fixedWeeks,
    today: input.today,
    disabled: input.disabled,
    readOnly: input.readOnly,
    rtl: input.rtl,
    disallowEmptySelection: input.disallowEmptySelection,
    labels: {
      previousMonth: labels.previousMonth,
      nextMonth: labels.nextMonth,
      today: labels.today,
    },
  }
}

function getGridRows(calendar: CalendarModel, month?: MonthString): DateString[] {
  const model = month ? { ...calendar, visibleMonth: month } : calendar
  return getCalendarGrid(model).weeks.map((days) => days[0].date)
}

function isRowDisabled(model: WeekCalendarModel, start: DateString) {
  return (
    model.disabled ||
    getWeekStart(start, model.rule) !== start ||
    (model.min != null && compareDates(start, model.min) < 0) ||
    (model.max != null && compareDates(start, model.max) > 0) ||
    model.isWeekDisabled?.(getWeekOfDate(start, model.rule)) === true
  )
}

export function isWeekRowDisabled(model: WeekCalendarModel, start: DateString) {
  return isRowDisabled(model, start)
}

export function isWeekRowUnavailable(model: WeekCalendarModel, start: DateString) {
  return model.isWeekUnavailable?.(getWeekOfDate(start, model.rule)) === true
}

export function resolveWeekCalendarModel(
  input: WeekCalendarInput,
  interaction: WeekCalendarInteraction = EMPTY_WEEK_CALENDAR_INTERACTION,
  calendar?: CalendarModel,
): WeekCalendarModel {
  const rule = resolveWeekCalendarRule(input)
  const calendarModel = calendar ?? resolveCalendarModel(getWeekCalendarCalendarInput(input, rule))
  const model: WeekCalendarModel = {
    calendar: calendarModel,
    rule,
    locale: input.locale,
    rtl: calendarModel.rtl,
    min: calendarModel.min as DateString | null,
    max: calendarModel.max as DateString | null,
    today: calendarModel.today as DateString | null,
    visibleMonth: calendarModel.visibleMonth,
    disabled: calendarModel.disabled,
    readOnly: calendarModel.readOnly,
    disallowEmptySelection: calendarModel.disallowEmptySelection,
    labels: { ...DEFAULT_WEEK_CALENDAR_LABELS, ...input.labels },
    value: snapWeekValue(input.value, rule),
    rows: calendarModel.visibleMonth ? getGridRows(calendarModel) : [],
    activeWeek: interaction.activeWeek,
    focusedWeek: interaction.focusedWeek,
    tabStop: null,
    isWeekDisabled: input.isWeekDisabled,
    isWeekUnavailable: input.isWeekUnavailable,
  }
  const candidates = [
    model.activeWeek,
    model.value,
    model.today ? getWeekStart(model.today, rule) : null,
  ]
  model.tabStop =
    candidates.find(
      (start): start is DateString =>
        start != null && model.rows.includes(start) && !isRowDisabled(model, start),
    ) ??
    model.rows.find((start) => !isRowDisabled(model, start)) ??
    null
  return model
}

export interface WeekCalendarGridWeek {
  week: Week
  number: string
  days: { date: DateString; day: string; outsideMonth: boolean }[]
}

export interface WeekCalendarGrid {
  month: MonthString
  label: string
  weekdays: CalendarWeekday[]
  weeks: WeekCalendarGridWeek[]
}

export function getWeekCalendarGrid(model: WeekCalendarModel): WeekCalendarGrid {
  const grid = getCalendarGrid(model.calendar)
  return {
    month: grid.month,
    label: grid.label,
    weekdays: grid.weekdays,
    weeks: grid.weeks.map((days) => {
      const week = getWeekOfDate(days[0].date, model.rule)
      return {
        week,
        number: formatDayNumber(model.locale, week.week),
        days: days.map(({ date, day, outsideMonth }) => ({ date, day, outsideMonth })),
      }
    }),
  }
}

export function getWeekLabel(model: Pick<WeekCalendarModel, 'locale' | 'labels'>, week: Week) {
  return model.labels.week.replace('{week}', formatDayNumber(model.locale, week.week))
}

export function getWeekName(model: Pick<WeekCalendarModel, 'locale' | 'labels'>, week: Week) {
  return `${getWeekLabel(model, week)}, ${formatWeekRange(model.locale, week, {
    month: 'long',
    to: model.labels.to,
  })}`
}

export interface WeekRowState {
  value: DateString
  week: Week
  number: string
  selected: boolean
  current: boolean
  disabled: boolean
  unavailable: boolean
  highlighted: boolean
  tabStop: boolean
  weekLabel: string
  name: string
  label: string
}

export function getWeekRowState(model: WeekCalendarModel, start: DateString): WeekRowState {
  const week = getWeekOfDate(start, model.rule)
  const disabled = isRowDisabled(model, start)
  const unavailable = isWeekRowUnavailable(model, start)
  const selected = model.value === start && getWeekStart(start, model.rule) === start
  const current = model.today != null && getWeekStart(model.today, model.rule) === start
  const name = getWeekName(model, week)
  const words = [name]
  if (current) {
    words.push(model.labels.currentWeek)
  }
  if (selected) {
    words.push(model.labels.selected)
  }
  if (unavailable) {
    words.push(model.labels.unavailable)
  }
  return {
    value: start,
    week,
    number: formatDayNumber(model.locale, week.week),
    selected,
    current,
    disabled,
    unavailable,
    highlighted: model.focusedWeek === start,
    tabStop: model.tabStop === start,
    weekLabel: getWeekLabel(model, week),
    name,
    label: words.join(', '),
  }
}

export interface WeekRowPartState {
  week: Week
  selected: boolean
  current: boolean
  disabled: boolean
  unavailable: boolean
  highlighted: boolean
}

export function getWeekRowPartState(row: WeekRowState): WeekRowPartState {
  return {
    week: row.week,
    selected: row.selected,
    current: row.current,
    disabled: row.disabled,
    unavailable: row.unavailable,
    highlighted: row.highlighted,
  }
}

export interface WeekCellState {
  date: DateString
  today: boolean
  outsideMonth: boolean
  weekend: boolean
  label: string
}

export function getWeekCellState(
  model: WeekCalendarModel,
  date: DateString,
  gridMonth?: string | null,
): WeekCellState {
  const today = model.today === date
  const outsideMonth = gridMonth != null && gridMonth !== '' && getMonthOf(date) !== gridMonth
  const full = formatFullDate(model.locale, date)
  return {
    date,
    today,
    outsideMonth,
    weekend: model.calendar.weekend.includes(getDayOfWeek(date)),
    label: today ? `${full}, ${model.labels.today}` : full,
  }
}

export interface WeekCellPartState extends WeekRowPartState {
  today: boolean
  outsideMonth: boolean
  weekend: boolean
}

export function getWeekCellPartState(row: WeekRowState, cell: WeekCellState): WeekCellPartState {
  return {
    ...getWeekRowPartState(row),
    today: cell.today,
    outsideMonth: cell.outsideMonth,
    weekend: cell.weekend,
  }
}

function isRowInert(row: WeekRowState) {
  return row.disabled || row.unavailable
}

export function getWeekRowAriaProps(row: WeekRowState, holder: WeekFocusHolder = 'row'): Props {
  const data = {
    'data-value': row.value,
    'data-week': String(row.week.week),
    'data-week-year': String(row.week.weekYear),
  }
  if (holder === 'cell') {
    return { role: 'row', ...data }
  }
  return {
    role: 'row',
    tabIndex: row.tabStop ? 0 : -1,
    'aria-selected': isRowInert(row) ? undefined : row.selected,
    'aria-disabled': isRowInert(row) || undefined,
    'aria-label': row.label,
    ...data,
  }
}

export function getWeekCellAriaProps(
  row: WeekRowState,
  cell: WeekCellState,
  holder: WeekFocusHolder = 'row',
): Props {
  const base = {
    role: 'gridcell',
    'aria-label': cell.label,
    'aria-current': cell.today && !cell.outsideMonth ? 'date' : undefined,
    'data-value': cell.date,
  }
  if (holder === 'row') {
    return base
  }
  const first = cell.date === row.value
  return {
    ...base,
    'aria-selected': isRowInert(row) ? undefined : row.selected,
    ...(first
      ? {
          tabIndex: row.tabStop ? 0 : -1,
          'aria-label': row.label,
          'aria-disabled': isRowInert(row) || undefined,
        }
      : {}),
  }
}

export function getWeekNumberAriaProps(row: WeekRowState): Props {
  return { role: 'rowheader', scope: 'row', 'aria-label': row.weekLabel }
}

export function getWeekNumberHeaderAriaProps(labels: WeekCalendarLabels): Props {
  return { scope: 'col', 'aria-label': labels.weekNumberHeader }
}

const SEARCH_LIMIT = 750

function isInBounds(model: WeekCalendarModel, start: DateString) {
  return (
    (model.min == null || compareDates(start, model.min) >= 0) &&
    (model.max == null || compareDates(start, model.max) <= 0)
  )
}

function clampWeek(model: WeekCalendarModel, start: DateString): DateString {
  if (model.min && compareDates(start, model.min) < 0) {
    const first = getWeekStart(model.min, model.rule)
    return first === model.min ? first : addDays(first, 7)
  }
  if (model.max && compareDates(start, model.max) > 0) {
    return getWeekStart(model.max, model.rule)
  }
  return start
}

function getDayInMonth(model: WeekCalendarModel, start: DateString): DateString {
  if (!model.visibleMonth) {
    return start
  }
  const first = startOfMonth(model.visibleMonth)
  return compareDates(start, first) < 0 && compareDates(addDays(start, 6), first) >= 0
    ? first
    : start
}

export function isWeekNavigationKey(key: string) {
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

export function getWeekFocusTarget(
  model: WeekCalendarModel,
  from: DateString,
  key: string,
  shiftKey = false,
): DateString | null {
  if (key === 'Home' || key === 'End') {
    const enabled = model.rows.filter((start) => !isRowDisabled(model, start))
    const found = key === 'Home' ? enabled[0] : enabled[enabled.length - 1]
    return found && found !== from ? found : null
  }
  const horizontal = model.rtl ? -1 : 1
  let raw: DateString
  switch (key) {
    case 'ArrowUp':
      raw = addDays(from, -7)
      break
    case 'ArrowDown':
      raw = addDays(from, 7)
      break
    case 'ArrowLeft':
      raw = addDays(from, -7 * horizontal)
      break
    case 'ArrowRight':
      raw = addDays(from, 7 * horizontal)
      break
    case 'PageUp':
    case 'PageDown': {
      const sign = key === 'PageUp' ? -1 : 1
      const day = getDayInMonth(model, from)
      raw = getWeekStart(shiftKey ? addYears(day, sign) : addMonths(day, sign), model.rule)
      break
    }
    default:
      return null
  }
  const clamped = clampWeek(model, raw)
  const direction = compareDates(raw, from) || 0
  if (direction === 0) {
    return null
  }
  const search = (step: number): DateString | null => {
    let start = clamped
    for (let guard = 0; guard < SEARCH_LIMIT; guard += 1) {
      if (!isInBounds(model, start) || start === from) {
        return null
      }
      if (!isRowDisabled(model, start)) {
        return start
      }
      start = addDays(start, step * 7)
    }
    return null
  }
  const found = search(direction)
  if (found || (key !== 'PageUp' && key !== 'PageDown')) {
    return found
  }
  return search(-direction)
}

export function isWeekRowInMonth(model: WeekCalendarModel, start: DateString, month: MonthString) {
  return getGridRows(model.calendar, month).includes(start)
}

export function getWeekFocusMonth(
  model: WeekCalendarModel,
  from: DateString,
  target: DateString,
  key: string,
  shiftKey = false,
): MonthString | null {
  const visible = model.visibleMonth
  if (!visible) {
    return getMonthOf(target)
  }
  if (key === 'PageUp' || key === 'PageDown') {
    const sign = key === 'PageUp' ? -1 : 1
    const desired = addMonthsToMonth(visible, sign * (shiftKey ? 12 : 1))
    if (isWeekRowInMonth(model, target, desired)) {
      return desired
    }
  } else if (model.rows.includes(target)) {
    return visible
  }
  return compareDates(target, from) > 0 ? getMonthOf(target) : getMonthOf(addDays(target, 6))
}

export interface WeekPress {
  value: DateString | null
}

export function getWeekPress(model: WeekCalendarModel, start: DateString): WeekPress | null {
  if (model.readOnly || isRowDisabled(model, start) || isWeekRowUnavailable(model, start)) {
    return null
  }
  if (model.value === start) {
    return model.disallowEmptySelection ? null : { value: null }
  }
  return { value: start }
}

export function getWeekStatusMessage(
  model: WeekCalendarModel,
  event: { type: 'select'; start: DateString } | { type: 'clear' },
): string {
  if (event.type === 'clear') {
    return model.labels.weekCleared
  }
  return model.labels.weekSelected.replace(
    '{name}',
    getWeekName(model, getWeekOfDate(event.start, model.rule)),
  )
}

export function getWeekOfValue(value: DateString | null, rule: WeekRule): Week | null {
  return value && isValidDate(value) ? getWeekOfDate(value, rule) : null
}

export function isValidMinimalDays(value: unknown) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 7
}

export const WEEK_CALENDAR_WARNINGS = {
  value: (value: unknown) =>
    `WeekCalendar \`value\` must be an ISO 8601 date such as "2026-11-09", but received ${JSON.stringify(value)}. ` +
    "It is read as no week. Pass the week's first day, or null.",
  minimalDays: (value: unknown, used: number) =>
    `WeekCalendar minimalDays must be an integer from 1 to 7, but received ${String(value)}. ` +
    `The week rule uses ${used} instead. Pass a whole number of days from 1 to 7.`,
  isoOverride: (prop: string, value: unknown) =>
    `WeekCalendar has weekRule="iso" with ${prop} ${String(value)}, so its weeks are not ISO weeks. ` +
    `${prop} is used, and formatWeekString gives strings that name other weeks. ` +
    `Remove ${prop}, or use weekRule="locale".`,
  rowValue: (value: unknown) =>
    `WeekCalendar.Row received ${String(value)}, which is not the first day of a week under this calendar's rule. ` +
    "The row cannot be chosen. Pass week.start from the Grid's children function.",
  rowOutsideGrid:
    'WeekCalendar.Row must be inside WeekCalendar.Grid. Outside it, it has no keyboard or selection. ' +
    "Render rows from the Grid's children function.",
  weekNumberOutsideRow:
    'WeekCalendar.WeekNumber must be inside WeekCalendar.Row. Outside a row it has no week to number. ' +
    "Render it as the row's first cell.",
  name:
    'A WeekCalendar has no accessible name. Add `aria-label` or `aria-labelledby` to the root, ' +
    'or render it inside <Field.Root> with a <Field.Label>, so screen readers can announce it.',
}
