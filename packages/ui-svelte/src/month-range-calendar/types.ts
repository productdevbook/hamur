import type { MonthRange } from '@hamur/ui-core'
import type { CalendarRootChangeEventDetails } from '../calendar/types'
import type { MonthCalendarRootBaseProps } from '../month-calendar/types'

export type {
  CalendarRootState as MonthRangeCalendarRootState,
  CalendarRootChangeEventReason as MonthRangeCalendarRootChangeEventReason,
  CalendarRootChangeEventDetails as MonthRangeCalendarRootChangeEventDetails,
  CalendarRootViewChangeEventReason as MonthRangeCalendarRootViewChangeEventReason,
  CalendarRootViewChangeEventDetails as MonthRangeCalendarRootViewChangeEventDetails,
  CalendarRootVisibleYearChangeEventReason as MonthRangeCalendarRootVisibleYearChangeEventReason,
  CalendarRootVisibleYearChangeEventDetails as MonthRangeCalendarRootVisibleYearChangeEventDetails,
} from '../calendar/types'

export interface MonthRangeCalendarRootProps extends MonthCalendarRootBaseProps {
  /** The selected range, `null` for none. Use when controlled. */
  value?: MonthRange | null | undefined
  /** The selected range when initially rendered. Use when uncontrolled. */
  defaultValue?: MonthRange | null | undefined
  /**
   * Called when a range is committed (the second press). The ends are ordered. Call
   * `details.cancel()` to keep the old range.
   */
  onValueChange?: ((value: MonthRange, details: CalendarRootChangeEventDetails) => void) | undefined
}

export type {
  CalendarPrevButtonProps as MonthRangeCalendarPrevButtonProps,
  CalendarPrevButtonState as MonthRangeCalendarPrevButtonState,
  CalendarNextButtonProps as MonthRangeCalendarNextButtonProps,
  CalendarNextButtonState as MonthRangeCalendarNextButtonState,
  CalendarHeadingProps as MonthRangeCalendarHeadingProps,
  CalendarViewTriggerProps as MonthRangeCalendarViewTriggerProps,
  CalendarViewTriggerState as MonthRangeCalendarViewTriggerState,
  CalendarMonthGridProps as MonthRangeCalendarMonthGridProps,
  CalendarMonthGridState as MonthRangeCalendarMonthGridState,
  CalendarMonthGridData as MonthRangeCalendarMonthGridData,
  CalendarYearGridProps as MonthRangeCalendarYearGridProps,
  CalendarYearGridState as MonthRangeCalendarYearGridState,
  CalendarYearGridData as MonthRangeCalendarYearGridData,
  CalendarGridBodyProps as MonthRangeCalendarGridBodyProps,
  CalendarGridRowProps as MonthRangeCalendarGridRowProps,
  CalendarCellProps as MonthRangeCalendarCellProps,
  CalendarCellState as MonthRangeCalendarCellState,
  CalendarMonthProps as MonthRangeCalendarMonthProps,
  CalendarMonthState as MonthRangeCalendarMonthState,
  CalendarYearProps as MonthRangeCalendarYearProps,
  CalendarYearState as MonthRangeCalendarYearState,
} from '../calendar/types'
