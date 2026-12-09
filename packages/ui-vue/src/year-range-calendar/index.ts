import {
  CalendarCell,
  CalendarGridBody,
  CalendarGridRow,
  CalendarHeading,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarYear,
  CalendarYearGrid,
} from '../calendar'
import { calendarRoot } from '../calendar-primitive'
import type { CalendarRootOf } from '../calendar-primitive'
import { createParts } from '../primitive'
import { yearRangeCalendarPrimitive } from '@hamur/ui-dom/year-range-calendar'

const parts = createParts(yearRangeCalendarPrimitive, { root: 'div' }, calendarRoot)

export const YearRangeCalendarRoot: CalendarRootOf<typeof yearRangeCalendarPrimitive> = parts.Root

export {
  CalendarCellDataAttributes as YearRangeCalendarCellDataAttributes,
  CalendarRootDataAttributes as YearRangeCalendarRootDataAttributes,
} from '../calendar'
export type {
  CalendarCellState as YearRangeCalendarCellState,
  CalendarNavButtonState as YearRangeCalendarNavButtonState,
  CalendarRootChangeEventDetails as YearRangeCalendarRootChangeEventDetails,
  CalendarRootState as YearRangeCalendarRootState,
  CalendarRootVisibleYearChangeEventDetails as YearRangeCalendarRootVisibleYearChangeEventDetails,
  CalendarYearGridState as YearRangeCalendarYearGridState,
  CalendarYearState as YearRangeCalendarYearState,
} from '../calendar'

export const YearRangeCalendar: {
  Root: typeof YearRangeCalendarRoot
  PrevButton: typeof CalendarPrevButton
  NextButton: typeof CalendarNextButton
  Heading: typeof CalendarHeading
  YearGrid: typeof CalendarYearGrid
  GridBody: typeof CalendarGridBody
  GridRow: typeof CalendarGridRow
  Cell: typeof CalendarCell
  Year: typeof CalendarYear
} = {
  Root: YearRangeCalendarRoot,
  PrevButton: CalendarPrevButton,
  NextButton: CalendarNextButton,
  Heading: CalendarHeading,
  YearGrid: CalendarYearGrid,
  GridBody: CalendarGridBody,
  GridRow: CalendarGridRow,
  Cell: CalendarCell,
  Year: CalendarYear,
}
