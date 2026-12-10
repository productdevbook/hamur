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
import { MonthRangeCalendarRoot } from './parts'

export { MonthRangeCalendarRoot } from './parts'
export type { MonthRangeCalendarRootState } from './parts'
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
  CalendarCellState as MonthRangeCalendarCellState,
  CalendarMonthGridContentContext as MonthRangeCalendarMonthGridContentContext,
  CalendarMonthGridState as MonthRangeCalendarMonthGridState,
  CalendarMonthState as MonthRangeCalendarMonthState,
  CalendarRootChangeEventDetails as MonthRangeCalendarRootChangeEventDetails,
  CalendarRootViewChangeEventDetails as MonthRangeCalendarRootViewChangeEventDetails,
  CalendarRootVisibleYearChangeEventDetails as MonthRangeCalendarRootVisibleYearChangeEventDetails,
  CalendarValueChangeEvent as MonthRangeCalendarValueChangeEvent,
  CalendarViewChangeEvent as MonthRangeCalendarViewChangeEvent,
  CalendarViewTriggerState as MonthRangeCalendarViewTriggerState,
  CalendarVisibleYearChangeEvent as MonthRangeCalendarVisibleYearChangeEvent,
  CalendarYearGridContentContext as MonthRangeCalendarYearGridContentContext,
  CalendarYearGridState as MonthRangeCalendarYearGridState,
  CalendarYearState as MonthRangeCalendarYearState,
} from '../calendar'

/** Every part of the month range calendar, for `imports: [MonthRangeCalendar]`. The parts are Calendar's. */
export const MonthRangeCalendar = [
  MonthRangeCalendarRoot,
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
