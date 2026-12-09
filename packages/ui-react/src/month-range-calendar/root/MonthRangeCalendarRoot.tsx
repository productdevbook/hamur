'use client'
import type * as React from 'react'
import type { MonthRange } from '@hamur/ui-core'
import { monthRangeCalendarPrimitive } from '@hamur/ui-dom/month-range-calendar'
import { createCalendarRoot } from '../../internals/calendar/calendar'
import type {
  CalendarRootChangeEventDetails,
  CalendarRootState,
  CalendarRootViewChangeEventDetails,
  CalendarRootVisibleYearChangeEventDetails,
} from '../../calendar/root/CalendarRootImpl'
import type { MonthCalendarRootBaseProps } from '../../month-calendar/root/MonthCalendarRoot'

/**
 * Groups all parts of a calendar that selects a range of months. The first press sets the start,
 * the second commits the range; arrows or the pointer preview it and Escape cancels.
 * Values are `{ start, end }` with `'2026-11'` strings.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Month Range Calendar](https://base-ui.com/react/components/month-range-calendar)
 */
export const MonthRangeCalendarRoot = createCalendarRoot(monthRangeCalendarPrimitive) as (
  componentProps: MonthRangeCalendarRoot.Props,
) => React.JSX.Element

export interface MonthRangeCalendarRootProps extends Omit<
  MonthCalendarRootBaseProps,
  'maxSelected'
> {
  /**
   * The selected range, `null` for none. Use when controlled.
   */
  value?: MonthRange | null | undefined
  /**
   * The selected range when initially rendered. Use when uncontrolled.
   */
  defaultValue?: MonthRange | null | undefined
  /**
   * Event handler called when a range is committed (the second press). The ends are ordered.
   */
  onValueChange?:
    | ((value: MonthRange, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
}

export namespace MonthRangeCalendarRoot {
  export type State = CalendarRootState
  export type Props = MonthRangeCalendarRootProps
  export type ChangeEventDetails = CalendarRootChangeEventDetails
  export type ViewChangeEventDetails = CalendarRootViewChangeEventDetails
  export type VisibleYearChangeEventDetails = CalendarRootVisibleYearChangeEventDetails
}
