import {
  CalendarCell,
  CalendarGridBody,
  CalendarGridRow,
  CalendarHeading,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarYear,
  CalendarYearGrid,
  CalendarYearGridContent,
} from '../calendar'
import { YearRangeCalendarRoot } from './parts'

export { YearRangeCalendarRoot } from './parts'
export type { YearRangeCalendarRootState } from './parts'
// The shared parts, so an ahead-of-time compiler finds each directive of the array here.
export {
  CalendarCell,
  CalendarGridBody,
  CalendarGridRow,
  CalendarHeading,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarYear,
  CalendarYearGrid,
  CalendarYearGridContent,
} from '../calendar'
export type {
  CalendarCellState as YearRangeCalendarCellState,
  CalendarRootChangeEventDetails as YearRangeCalendarRootChangeEventDetails,
  CalendarRootVisibleYearChangeEventDetails as YearRangeCalendarRootVisibleYearChangeEventDetails,
  CalendarValueChangeEvent as YearRangeCalendarValueChangeEvent,
  CalendarVisibleYearChangeEvent as YearRangeCalendarVisibleYearChangeEvent,
  CalendarYearGridContentContext as YearRangeCalendarYearGridContentContext,
  CalendarYearGridState as YearRangeCalendarYearGridState,
  CalendarYearState as YearRangeCalendarYearState,
} from '../calendar'

/** Every part of the year range calendar, for `imports: [YearRangeCalendar]`. The parts are Calendar's. */
export const YearRangeCalendar = [
  YearRangeCalendarRoot,
  CalendarPrevButton,
  CalendarNextButton,
  CalendarHeading,
  CalendarYearGrid,
  CalendarYearGridContent,
  CalendarGridBody,
  CalendarGridRow,
  CalendarCell,
  CalendarYear,
] as const
