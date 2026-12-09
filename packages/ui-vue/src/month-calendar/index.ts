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
import { monthCalendarPrimitive } from '@hamur/ui-dom/month-calendar'

const parts = createParts(monthCalendarPrimitive, { root: 'div' }, calendarRoot)

export const MonthCalendarRoot: CalendarRootOf<typeof monthCalendarPrimitive> = parts.Root

export {
  CalendarCellDataAttributes as MonthCalendarCellDataAttributes,
  CalendarRootDataAttributes as MonthCalendarRootDataAttributes,
} from '../calendar'
export type {
  CalendarCellState as MonthCalendarCellState,
  CalendarNavButtonState as MonthCalendarNavButtonState,
  CalendarRootChangeEventDetails as MonthCalendarRootChangeEventDetails,
  CalendarRootState as MonthCalendarRootState,
  CalendarMonthGridState as MonthCalendarMonthGridState,
  CalendarMonthState as MonthCalendarMonthState,
  CalendarRootViewChangeEventDetails as MonthCalendarRootViewChangeEventDetails,
  CalendarViewTriggerState as MonthCalendarViewTriggerState,
  CalendarRootVisibleYearChangeEventDetails as MonthCalendarRootVisibleYearChangeEventDetails,
  CalendarYearGridState as MonthCalendarYearGridState,
  CalendarYearState as MonthCalendarYearState,
} from '../calendar'

export const MonthCalendar: {
  Root: typeof MonthCalendarRoot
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
  Root: MonthCalendarRoot,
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
