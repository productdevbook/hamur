import {
  CalendarCell,
  CalendarDay,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridContent,
  CalendarGridHeader,
  CalendarGridRow,
  CalendarHeaderCell,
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
import { RangeCalendarRoot } from './parts'

export { RangeCalendarRoot } from './parts'
export type { RangeCalendarRootState } from './parts'
// The shared parts, so an ahead-of-time compiler finds each directive of the array here.
export {
  CalendarCell,
  CalendarDay,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridContent,
  CalendarGridHeader,
  CalendarGridRow,
  CalendarHeaderCell,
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

/** Every part of the range calendar, for `imports: [RangeCalendar]`. The parts are Calendar's. */
export const RangeCalendar = [
  RangeCalendarRoot,
  CalendarPrevButton,
  CalendarNextButton,
  CalendarHeading,
  CalendarViewTrigger,
  CalendarGrid,
  CalendarGridContent,
  CalendarMonthGrid,
  CalendarMonthGridContent,
  CalendarYearGrid,
  CalendarYearGridContent,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarGridBody,
  CalendarGridRow,
  CalendarCell,
  CalendarDay,
  CalendarMonth,
  CalendarYear,
] as const
