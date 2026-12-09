import {
  CalendarCell,
  CalendarGridBody,
  CalendarGridRow,
  CalendarHeading,
  CalendarMonth,
  CalendarMonthGrid,
  CalendarMonthGridContent,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarViewTrigger,
  CalendarYear,
  CalendarYearGrid,
  CalendarYearGridContent,
} from '../calendar'
import { MonthCalendarRoot } from './parts'

export { MonthCalendarRoot } from './parts'
export type { MonthCalendarRootState } from './parts'
// The shared parts, so an ahead-of-time compiler finds each directive of the array here.
export {
  CalendarCell,
  CalendarGridBody,
  CalendarGridRow,
  CalendarHeading,
  CalendarMonth,
  CalendarMonthGrid,
  CalendarMonthGridContent,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarViewTrigger,
  CalendarYear,
  CalendarYearGrid,
  CalendarYearGridContent,
} from '../calendar'
export type {
  CalendarCellState as MonthCalendarCellState,
  CalendarMonthGridContentContext as MonthCalendarMonthGridContentContext,
  CalendarMonthGridState as MonthCalendarMonthGridState,
  CalendarMonthState as MonthCalendarMonthState,
  CalendarRootChangeEventDetails as MonthCalendarRootChangeEventDetails,
  CalendarRootViewChangeEventDetails as MonthCalendarRootViewChangeEventDetails,
  CalendarRootVisibleYearChangeEventDetails as MonthCalendarRootVisibleYearChangeEventDetails,
  CalendarValueChangeEvent as MonthCalendarValueChangeEvent,
  CalendarViewChangeEvent as MonthCalendarViewChangeEvent,
  CalendarViewTriggerState as MonthCalendarViewTriggerState,
  CalendarVisibleYearChangeEvent as MonthCalendarVisibleYearChangeEvent,
  CalendarYearGridContentContext as MonthCalendarYearGridContentContext,
  CalendarYearGridState as MonthCalendarYearGridState,
  CalendarYearState as MonthCalendarYearState,
} from '../calendar'

/** The parts both month calendars share, after their Root. */
export const MONTH_CALENDAR_PARTS = [
  CalendarPrevButton,
  CalendarNextButton,
  CalendarHeading,
  CalendarViewTrigger,
  CalendarMonthGrid,
  CalendarMonthGridContent,
  CalendarYearGrid,
  CalendarYearGridContent,
  CalendarGridBody,
  CalendarGridRow,
  CalendarCell,
  CalendarMonth,
  CalendarYear,
] as const

/** Every part of the month calendar, for `imports: [MonthCalendar]`. The parts are Calendar's. */
export const MonthCalendar = [
  MonthCalendarRoot,
  CalendarPrevButton,
  CalendarNextButton,
  CalendarHeading,
  CalendarViewTrigger,
  CalendarMonthGrid,
  CalendarMonthGridContent,
  CalendarYearGrid,
  CalendarYearGridContent,
  CalendarGridBody,
  CalendarGridRow,
  CalendarCell,
  CalendarMonth,
  CalendarYear,
] as const
