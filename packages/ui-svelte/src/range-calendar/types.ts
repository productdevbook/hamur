import type { DateRange } from '@hamur/ui-core'
import type { CalendarRootBaseProps, CalendarRootChangeEventDetails } from '../calendar/types'

export type {
  CalendarRootState as RangeCalendarRootState,
  CalendarRootChangeEventReason as RangeCalendarRootChangeEventReason,
  CalendarRootChangeEventDetails as RangeCalendarRootChangeEventDetails,
  CalendarRootVisibleMonthChangeEventReason as RangeCalendarRootVisibleMonthChangeEventReason,
  CalendarRootVisibleMonthChangeEventDetails as RangeCalendarRootVisibleMonthChangeEventDetails,
  CalendarRootViewChangeEventReason as RangeCalendarRootViewChangeEventReason,
  CalendarRootViewChangeEventDetails as RangeCalendarRootViewChangeEventDetails,
} from '../calendar/types'

export interface RangeCalendarRootProps extends CalendarRootBaseProps {
  /** The selected range, `null` for none. Use when controlled. */
  value?: DateRange | null | undefined
  /** The selected range when initially rendered. Use when uncontrolled. */
  defaultValue?: DateRange | null | undefined
  /**
   * Called when a range is committed (the second press). The ends are ordered. Call
   * `details.cancel()` to keep the old range.
   */
  onValueChange?: ((value: DateRange, details: CalendarRootChangeEventDetails) => void) | undefined
}
