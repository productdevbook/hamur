import {
  CalendarCell,
  CalendarDay,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarGridRow,
  CalendarHeaderCell,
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
import { rangeCalendarPrimitive } from '@hamur/ui-dom/range-calendar'

const parts = createParts(rangeCalendarPrimitive, { root: 'div' }, calendarRoot)

/**
 * Groups all parts of a calendar that selects a range of dates. The first press sets the start,
 * the second commits the range; arrows or the pointer preview it and Escape cancels. Values are
 * `{ start, end }` with ISO 8601 strings. Renders a `<div>` element.
 */
export const RangeCalendarRoot: CalendarRootOf<typeof rangeCalendarPrimitive> = parts.Root

export type {
  CalendarRootChangeEventDetails as RangeCalendarRootChangeEventDetails,
  CalendarRootState as RangeCalendarRootState,
  CalendarRootViewChangeEventDetails as RangeCalendarRootViewChangeEventDetails,
} from '../calendar'

export const RangeCalendar: {
  Root: typeof RangeCalendarRoot
  PrevButton: typeof CalendarPrevButton
  NextButton: typeof CalendarNextButton
  Heading: typeof CalendarHeading
  ViewTrigger: typeof CalendarViewTrigger
  Grid: typeof CalendarGrid
  MonthGrid: typeof CalendarMonthGrid
  YearGrid: typeof CalendarYearGrid
  GridHeader: typeof CalendarGridHeader
  HeaderCell: typeof CalendarHeaderCell
  GridBody: typeof CalendarGridBody
  GridRow: typeof CalendarGridRow
  Cell: typeof CalendarCell
  Day: typeof CalendarDay
  Month: typeof CalendarMonth
  Year: typeof CalendarYear
} = {
  Root: RangeCalendarRoot,
  PrevButton: CalendarPrevButton,
  NextButton: CalendarNextButton,
  Heading: CalendarHeading,
  ViewTrigger: CalendarViewTrigger,
  Grid: CalendarGrid,
  MonthGrid: CalendarMonthGrid,
  YearGrid: CalendarYearGrid,
  GridHeader: CalendarGridHeader,
  HeaderCell: CalendarHeaderCell,
  GridBody: CalendarGridBody,
  GridRow: CalendarGridRow,
  Cell: CalendarCell,
  Day: CalendarDay,
  Month: CalendarMonth,
  Year: CalendarYear,
}
