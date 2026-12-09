import type { YearRange } from '@hamur/ui-core'
import type { CalendarRootChangeEventDetails } from '../calendar/types'
import type { YearCalendarRootBaseProps } from '../year-calendar/types'

export type {
  CalendarRootState as YearRangeCalendarRootState,
  CalendarRootChangeEventReason as YearRangeCalendarRootChangeEventReason,
  CalendarRootChangeEventDetails as YearRangeCalendarRootChangeEventDetails,
  CalendarRootVisibleYearChangeEventReason as YearRangeCalendarRootVisibleYearChangeEventReason,
  CalendarRootVisibleYearChangeEventDetails as YearRangeCalendarRootVisibleYearChangeEventDetails,
} from '../calendar/types'

export interface YearRangeCalendarRootProps extends YearCalendarRootBaseProps {
  /** The selected range, `null` for none. Use when controlled. */
  value?: YearRange | null | undefined
  /** The selected range when initially rendered. Use when uncontrolled. */
  defaultValue?: YearRange | null | undefined
  /**
   * Called when a range is committed (the second press). The ends are ordered. Call
   * `details.cancel()` to keep the old range.
   */
  onValueChange?: ((value: YearRange, details: CalendarRootChangeEventDetails) => void) | undefined
}

export type {
  CalendarPrevButtonProps as YearRangeCalendarPrevButtonProps,
  CalendarPrevButtonState as YearRangeCalendarPrevButtonState,
  CalendarNextButtonProps as YearRangeCalendarNextButtonProps,
  CalendarNextButtonState as YearRangeCalendarNextButtonState,
  CalendarHeadingProps as YearRangeCalendarHeadingProps,
  CalendarYearGridProps as YearRangeCalendarYearGridProps,
  CalendarYearGridState as YearRangeCalendarYearGridState,
  CalendarYearGridData as YearRangeCalendarYearGridData,
  CalendarGridBodyProps as YearRangeCalendarGridBodyProps,
  CalendarGridRowProps as YearRangeCalendarGridRowProps,
  CalendarCellProps as YearRangeCalendarCellProps,
  CalendarCellState as YearRangeCalendarCellState,
  CalendarYearProps as YearRangeCalendarYearProps,
  CalendarYearState as YearRangeCalendarYearState,
} from '../calendar/types'
