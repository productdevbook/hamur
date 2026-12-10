'use client'
import type * as React from 'react'
import type { YearRange } from '@hamur/ui-core'
import { yearRangeCalendarPrimitive } from '@hamur/ui-dom/year-range-calendar'
import { createCalendarRoot } from '../../internals/calendar/calendar'
import type {
  CalendarRootChangeEventDetails,
  CalendarRootState,
  CalendarRootVisibleYearChangeEventDetails,
} from '../../calendar/root/CalendarRootImpl'
import type { YearCalendarRootBaseProps } from '../../year-calendar/root/YearCalendarRoot'

/**
 * Groups all parts of a calendar that selects a range of years. The first press sets the start,
 * the second commits the range; arrows or the pointer preview it and Escape cancels.
 * Values are `{ start, end }` with `'2026'` strings.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Year Range Calendar](https://base-ui.com/react/components/year-range-calendar)
 */
export const YearRangeCalendarRoot = createCalendarRoot(yearRangeCalendarPrimitive) as (
  componentProps: YearRangeCalendarRoot.Props,
) => React.JSX.Element

export interface YearRangeCalendarRootProps extends Omit<YearCalendarRootBaseProps, 'maxSelected'> {
  /**
   * The selected range, `null` for none. Use when controlled.
   */
  value?: YearRange | null | undefined
  /**
   * The selected range when initially rendered. Use when uncontrolled.
   */
  defaultValue?: YearRange | null | undefined
  /**
   * Event handler called when a range is committed (the second press). The ends are ordered.
   */
  onValueChange?:
    | ((value: YearRange, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
}

export namespace YearRangeCalendarRoot {
  export type State = CalendarRootState
  export type Props = YearRangeCalendarRootProps
  export type ChangeEventDetails = CalendarRootChangeEventDetails
  export type VisibleYearChangeEventDetails = CalendarRootVisibleYearChangeEventDetails
}
