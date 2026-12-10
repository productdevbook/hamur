'use client'
import type * as React from 'react'
import type { DateString } from '@hamur/ui-core'
import { calendarPrimitive } from '@hamur/ui-dom/calendar-primitive'
import { createCalendarRoot } from '../../internals/calendar/calendar'
import type {
  CalendarRootBaseProps,
  CalendarRootChangeEventDetails,
  CalendarRootChangeEventReason,
  CalendarRootState,
  CalendarRootViewChangeEventDetails,
  CalendarRootViewChangeEventReason,
  CalendarRootVisibleMonthChangeEventDetails,
  CalendarRootVisibleMonthChangeEventReason,
} from './CalendarRootImpl'

/**
 * Groups all parts of a calendar that selects one date, or several with `multiple`.
 * Values are ISO 8601 strings such as `'2026-11-07'`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarRoot = createCalendarRoot(calendarPrimitive) as <
  Multiple extends boolean | undefined = false,
>(
  componentProps: CalendarRoot.Props<Multiple>,
) => React.JSX.Element

type CalendarInputValue<Multiple extends boolean | undefined> = Multiple extends true
  ? readonly DateString[]
  : DateString

type CalendarOutputValue<Multiple extends boolean | undefined> = Multiple extends true
  ? DateString[]
  : DateString | null

export interface CalendarRootProps<
  Multiple extends boolean | undefined = false,
> extends CalendarRootBaseProps {
  /**
   * The selected date, `null` for none. An array of dates when `multiple` is `true`.
   * Use when controlled.
   */
  value?: CalendarInputValue<Multiple> | null | undefined
  /**
   * The selected date when initially rendered. Use when uncontrolled.
   */
  defaultValue?: CalendarInputValue<Multiple> | null | undefined
  /**
   * Event handler called when the selection changes. A single calendar reports `null` when the
   * selected date is pressed again, unless `disallowEmptySelection`.
   */
  onValueChange?:
    | ((value: CalendarOutputValue<Multiple>, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether several dates can be selected.
   * @default false
   */
  multiple?: Multiple | undefined
}

export namespace CalendarRoot {
  export type State = CalendarRootState
  export type Props<Multiple extends boolean | undefined = false> = CalendarRootProps<Multiple>
  export type ChangeEventReason = CalendarRootChangeEventReason
  export type ChangeEventDetails = CalendarRootChangeEventDetails
  export type VisibleMonthChangeEventReason = CalendarRootVisibleMonthChangeEventReason
  export type VisibleMonthChangeEventDetails = CalendarRootVisibleMonthChangeEventDetails
  export type ViewChangeEventReason = CalendarRootViewChangeEventReason
  export type ViewChangeEventDetails = CalendarRootViewChangeEventDetails
}

export type {
  CalendarRootState,
  CalendarRootChangeEventDetails,
  CalendarRootChangeEventReason,
  CalendarRootVisibleMonthChangeEventDetails,
  CalendarRootVisibleMonthChangeEventReason,
  CalendarRootViewChangeEventDetails,
  CalendarRootViewChangeEventReason,
}
