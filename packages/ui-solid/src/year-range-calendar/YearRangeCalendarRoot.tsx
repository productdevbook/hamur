import type { YearRange } from '@hamur/ui-core'
import { yearRangeCalendarPrimitive } from '@hamur/ui-dom/year-range-calendar'
import { createCalendarRoot } from '../internals/calendar'
import type {
  CalendarRootChangeEventDetails,
  CalendarRootState,
  CalendarRootVisibleYearChangeEventDetails,
} from '../calendar/CalendarRoot'
import type { YearCalendarRootBaseProps } from '../year-calendar/YearCalendarRoot'

/**
 * Groups all parts of a calendar that selects a range of years. The first press sets the start,
 * the second commits the range; arrows or the pointer preview it and Escape cancels.
 * Values are `{ start, end }` with `'2026'` strings.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Year Range Calendar](https://base-ui.com/react/components/year-range-calendar)
 */
export function YearRangeCalendarRoot(props: YearRangeCalendarRootProps) {
  return createCalendarRoot(yearRangeCalendarPrimitive)(props as Record<string, unknown>)
}

export interface YearRangeCalendarRootProps extends Omit<YearCalendarRootBaseProps, 'maxSelected'> {
  /** The selected range, `null` for none. Use when controlled. */
  value?: YearRange | null | undefined
  /** The selected range when initially rendered. Use when uncontrolled. */
  defaultValue?: YearRange | null | undefined
  /** Event handler called when a range is committed (the second press). The ends are ordered. */
  onValueChange?:
    | ((value: YearRange, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
}

export type YearRangeCalendarRootState = CalendarRootState

export namespace YearRangeCalendarRoot {
  export type State = CalendarRootState
  export type Props = YearRangeCalendarRootProps
  export type ChangeEventDetails = CalendarRootChangeEventDetails
  export type VisibleYearChangeEventDetails = CalendarRootVisibleYearChangeEventDetails
}
