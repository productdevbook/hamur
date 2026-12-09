import {
  CalendarCell,
  CalendarGridBody,
  CalendarGridRow,
  CalendarHeading,
  CalendarMonth,
  CalendarMonthGrid,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarViewTrigger,
  CalendarYear,
  CalendarYearGrid,
} from '../calendar'
import { calendarRoot } from '../calendar-primitive'
import type { CalendarRootOf } from '../calendar-primitive'
import { createParts } from '../primitive'
import { monthRangeCalendarPrimitive } from '@hamur/ui-dom/month-range-calendar'

const parts = createParts(monthRangeCalendarPrimitive, { root: 'div' }, calendarRoot)

export const MonthRangeCalendarRoot: CalendarRootOf<typeof monthRangeCalendarPrimitive> = parts.Root

export {
  CalendarCellDataAttributes as MonthRangeCalendarCellDataAttributes,
  CalendarRootDataAttributes as MonthRangeCalendarRootDataAttributes,
} from '../calendar'
export type {
  CalendarCellState as MonthRangeCalendarCellState,
  CalendarNavButtonState as MonthRangeCalendarNavButtonState,
  CalendarRootChangeEventDetails as MonthRangeCalendarRootChangeEventDetails,
  CalendarRootState as MonthRangeCalendarRootState,
  CalendarMonthGridState as MonthRangeCalendarMonthGridState,
  CalendarMonthState as MonthRangeCalendarMonthState,
  CalendarRootViewChangeEventDetails as MonthRangeCalendarRootViewChangeEventDetails,
  CalendarViewTriggerState as MonthRangeCalendarViewTriggerState,
  CalendarRootVisibleYearChangeEventDetails as MonthRangeCalendarRootVisibleYearChangeEventDetails,
  CalendarYearGridState as MonthRangeCalendarYearGridState,
  CalendarYearState as MonthRangeCalendarYearState,
} from '../calendar'

export const MonthRangeCalendar: {
  Root: typeof MonthRangeCalendarRoot
  PrevButton: typeof CalendarPrevButton
  NextButton: typeof CalendarNextButton
  Heading: typeof CalendarHeading
  ViewTrigger: typeof CalendarViewTrigger
  MonthGrid: typeof CalendarMonthGrid
  YearGrid: typeof CalendarYearGrid
  GridBody: typeof CalendarGridBody
  GridRow: typeof CalendarGridRow
  Cell: typeof CalendarCell
  Month: typeof CalendarMonth
  Year: typeof CalendarYear
} = {
  Root: MonthRangeCalendarRoot,
  PrevButton: CalendarPrevButton,
  NextButton: CalendarNextButton,
  Heading: CalendarHeading,
  ViewTrigger: CalendarViewTrigger,
  MonthGrid: CalendarMonthGrid,
  YearGrid: CalendarYearGrid,
  GridBody: CalendarGridBody,
  GridRow: CalendarGridRow,
  Cell: CalendarCell,
  Month: CalendarMonth,
  Year: CalendarYear,
}
