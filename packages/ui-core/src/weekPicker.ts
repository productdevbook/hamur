import { formatDayNumber, formatWeekRange, getMonthOf, isValidDate } from './date'
import type { DateString, MonthString, Week, WeekRule } from './date'
import { DEFAULT_WEEK_CALENDAR_LABELS, snapWeekValue } from './weekCalendar'
import type { WeekCalendarLabels } from './weekCalendar'

export interface WeekPickerLabels extends WeekCalendarLabels {
  value: string
  placeholder: string
  popup: string
  close: string
}

export const DEFAULT_WEEK_PICKER_LABELS: WeekPickerLabels = {
  ...DEFAULT_WEEK_CALENDAR_LABELS,
  value: '{week}, {range}',
  placeholder: 'Choose week',
  popup: 'Choose week',
  close: 'Close',
}

export function getWeekPickerLabels(
  labels: Partial<WeekPickerLabels> | undefined,
): WeekPickerLabels {
  return { ...DEFAULT_WEEK_PICKER_LABELS, ...labels }
}

export function getWeekPickerValueText(
  locale: string,
  week: Week,
  labels: Pick<WeekPickerLabels, 'value' | 'week'>,
): string {
  return labels.value
    .replace('{week}', labels.week.replace('{week}', formatDayNumber(locale, week.week)))
    .replace('{range}', formatWeekRange(locale, week, { month: 'short' }))
}

export function getWeekPickerOpenMonth(
  value: unknown,
  rule: WeekRule,
  today: DateString | null | undefined,
): MonthString | null {
  const start = snapWeekValue(value, rule)
  if (start) {
    return getMonthOf(start)
  }
  return today && isValidDate(today) ? getMonthOf(today) : null
}

export const WEEK_PICKER_INITIAL_FOCUS_SELECTOR = '[role="row"][tabindex="0"]'

export const WEEK_PICKER_WARNINGS = {
  triggerName:
    'WeekPicker.Trigger has no text and no accessible name, so a screen reader announces only "button". ' +
    'Render a WeekPicker.Value inside it, or give it an aria-label.',
}
