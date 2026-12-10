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
import { yearCalendarPrimitive } from '@hamur/ui-dom/year-calendar'

const parts = createParts(yearCalendarPrimitive, { root: 'div' }, calendarRoot)

export const YearCalendarRoot: CalendarRootOf<typeof yearCalendarPrimitive> = parts.Root

export {
  CalendarCellDataAttributes as YearCalendarCellDataAttributes,
  CalendarRootDataAttributes as YearCalendarRootDataAttributes,
} from '../calendar'
export type {
  CalendarCellState as YearCalendarCellState,
  CalendarNavButtonState as YearCalendarNavButtonState,
  CalendarRootChangeEventDetails as YearCalendarRootChangeEventDetails,
  CalendarRootState as YearCalendarRootState,
  CalendarRootVisibleYearChangeEventDetails as YearCalendarRootVisibleYearChangeEventDetails,
  CalendarYearGridState as YearCalendarYearGridState,
  CalendarYearState as YearCalendarYearState,
} from '../calendar'

export const YearCalendar: {
  Root: typeof YearCalendarRoot
  PrevButton: typeof CalendarPrevButton
  NextButton: typeof CalendarNextButton
  Heading: typeof CalendarHeading
  YearGrid: typeof CalendarYearGrid
  GridBody: typeof CalendarGridBody
  GridRow: typeof CalendarGridRow
  Cell: typeof CalendarCell
  Year: typeof CalendarYear
} = {
  Root: YearCalendarRoot,
  PrevButton: CalendarPrevButton,
  NextButton: CalendarNextButton,
  Heading: CalendarHeading,
  YearGrid: CalendarYearGrid,
  GridBody: CalendarGridBody,
  GridRow: CalendarGridRow,
  Cell: CalendarCell,
  Year: CalendarYear,
}
