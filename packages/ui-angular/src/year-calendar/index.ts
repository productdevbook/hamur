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
import { YearCalendarRoot } from './parts'

export { YearCalendarRoot } from './parts'
export type { YearCalendarRootState } from './parts'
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
  CalendarCellState as YearCalendarCellState,
  CalendarRootChangeEventDetails as YearCalendarRootChangeEventDetails,
  CalendarRootVisibleYearChangeEventDetails as YearCalendarRootVisibleYearChangeEventDetails,
  CalendarValueChangeEvent as YearCalendarValueChangeEvent,
  CalendarVisibleYearChangeEvent as YearCalendarVisibleYearChangeEvent,
  CalendarYearGridContentContext as YearCalendarYearGridContentContext,
  CalendarYearGridState as YearCalendarYearGridState,
  CalendarYearState as YearCalendarYearState,
} from '../calendar'

/** Every part of the year calendar, for `imports: [YearCalendar]`. The parts are Calendar's. */
export const YearCalendar = [
  YearCalendarRoot,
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
