import { CalendarGridBody, CalendarGridHeader, CalendarGridRow } from '../calendar'
import { WeekCalendarGridContent } from './WeekCalendarGridContent'
import {
  WeekCalendarCell,
  WeekCalendarDay,
  WeekCalendarGrid,
  WeekCalendarHeaderCell,
  WeekCalendarHeading,
  WeekCalendarNextButton,
  WeekCalendarPrevButton,
  WeekCalendarRoot,
  WeekCalendarRow,
  WeekCalendarWeekNumber,
  WeekCalendarWeekNumberHeaderCell,
} from './parts'

export {
  WeekCalendarCell,
  WeekCalendarDay,
  WeekCalendarGrid,
  WeekCalendarHeaderCell,
  WeekCalendarHeading,
  WeekCalendarNextButton,
  WeekCalendarPrevButton,
  WeekCalendarRoot,
  WeekCalendarRow,
  WeekCalendarWeekNumber,
  WeekCalendarWeekNumberHeaderCell,
} from './parts'
export { WeekCalendarRootBase } from './parts'
export type {
  WeekCalendarCellState,
  WeekCalendarDayState,
  WeekCalendarGridState,
  WeekCalendarHeaderCellState,
  WeekCalendarHeadingState,
  WeekCalendarNextButtonState,
  WeekCalendarPrevButtonState,
  WeekCalendarRootState,
  WeekCalendarRowState,
  WeekCalendarWeekNumberHeaderCellState,
  WeekCalendarWeekNumberState,
} from './parts'
export type { WeekCalendarPrevButtonState as WeekCalendarNavButtonState } from './parts'
export { WeekCalendarGridContent } from './WeekCalendarGridContent'
export type { WeekCalendarGridContentContext } from './WeekCalendarGridContent'
export {
  CalendarGridBody as WeekCalendarGridBody,
  CalendarGridHeader as WeekCalendarGridHeader,
  CalendarGridRow as WeekCalendarGridRow,
} from '../calendar'
export type {
  WeekCalendarRootChangeEventDetails,
  WeekCalendarRootChangeEventReason,
  WeekCalendarRootVisibleMonthChangeEventDetails,
  WeekCalendarValueChangeEvent,
  WeekCalendarVisibleMonthChangeEvent,
} from './types'
export type {
  Week,
  WeekRule,
  WeekRuleName,
  WeekCalendarGrid as WeekCalendarGridData,
  WeekCalendarGridWeek,
  WeekCalendarLabels,
} from '@hamur/ui-core'
export {
  ISO_WEEK_RULE,
  formatWeekString,
  getWeekOfDate,
  getWeekRule,
  getWeekStart,
  getWeeksInWeekYear,
  parseWeekString,
} from '@hamur/ui-core'

/** The parts after the root, which `WeekPicker.Calendar` takes as its content. */
export const WEEK_CALENDAR_PARTS = [
  WeekCalendarPrevButton,
  WeekCalendarNextButton,
  WeekCalendarHeading,
  WeekCalendarGrid,
  WeekCalendarGridContent,
  CalendarGridHeader,
  CalendarGridRow,
  WeekCalendarWeekNumberHeaderCell,
  WeekCalendarHeaderCell,
  CalendarGridBody,
  WeekCalendarRow,
  WeekCalendarWeekNumber,
  WeekCalendarCell,
  WeekCalendarDay,
] as const

/** Every part of the week calendar, for `imports: [WeekCalendar]`. */
export const WeekCalendar = [
  WeekCalendarRoot,
  WeekCalendarPrevButton,
  WeekCalendarNextButton,
  WeekCalendarHeading,
  WeekCalendarGrid,
  WeekCalendarGridContent,
  CalendarGridHeader,
  CalendarGridRow,
  WeekCalendarWeekNumberHeaderCell,
  WeekCalendarHeaderCell,
  CalendarGridBody,
  WeekCalendarRow,
  WeekCalendarWeekNumber,
  WeekCalendarCell,
  WeekCalendarDay,
] as const
