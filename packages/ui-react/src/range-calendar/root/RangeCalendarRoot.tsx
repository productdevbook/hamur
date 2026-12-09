'use client'
import type * as React from 'react'
import type { DateRange } from '@hamur/ui-core'
import { rangeCalendarPrimitive } from '@hamur/ui-dom/range-calendar'
import { createCalendarRoot } from '../../internals/calendar/calendar'
import type {
  CalendarRootBaseProps,
  CalendarRootChangeEventDetails,
  CalendarRootState,
  CalendarRootViewChangeEventDetails,
} from '../../calendar/root/CalendarRootImpl'

/**
 * Groups all parts of a calendar that selects a range of dates. The first press sets the start,
 * the second commits the range; arrows or the pointer preview it and Escape cancels.
 * Values are `{ start, end }` with ISO 8601 strings.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Range Calendar](https://base-ui.com/react/components/range-calendar)
 */
export const RangeCalendarRoot = createCalendarRoot(rangeCalendarPrimitive) as (
  componentProps: RangeCalendarRoot.Props,
) => React.JSX.Element

export interface RangeCalendarRootProps extends CalendarRootBaseProps {
  /**
   * The selected range, `null` for none. Use when controlled.
   */
  value?: DateRange | null | undefined
  /**
   * The selected range when initially rendered. Use when uncontrolled.
   */
  defaultValue?: DateRange | null | undefined
  /**
   * Event handler called when a range is committed (the second press). The ends are ordered.
   */
  onValueChange?:
    | ((value: DateRange, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
}

export namespace RangeCalendarRoot {
  export type State = CalendarRootState
  export type Props = RangeCalendarRootProps
  export type ChangeEventDetails = CalendarRootChangeEventDetails
  export type ViewChangeEventDetails = CalendarRootViewChangeEventDetails
}
