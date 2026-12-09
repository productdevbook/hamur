'use client'
import type * as React from 'react'
import type { CalendarPageBehavior, DateString, MonthString, YearString } from '@hamur/ui-core'
import { monthCalendarPrimitive } from '@hamur/ui-dom/month-calendar'
import { createCalendarRoot } from '../../internals/calendar/calendar'
import type {
  CalendarRootChangeEventDetails,
  CalendarRootChangeEventReason,
  CalendarRootSharedProps,
  CalendarRootState,
  CalendarRootViewChangeEventDetails,
  CalendarRootViewChangeEventReason,
  CalendarRootViewProps,
  CalendarRootVisibleYearChangeEventDetails,
  CalendarRootVisibleYearChangeEventReason,
} from '../../calendar/root/CalendarRootImpl'

/**
 * Groups all parts of a calendar that selects one month, or several with `multiple`. Values are
 * `'2026-11'` strings. A press on a year of the year view shows that year's months.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Month Calendar](https://base-ui.com/react/components/month-calendar)
 */
export const MonthCalendarRoot = createCalendarRoot(monthCalendarPrimitive) as <
  Multiple extends boolean | undefined = false,
>(
  componentProps: MonthCalendarRoot.Props<Multiple>,
) => React.JSX.Element

type MonthCalendarInputValue<Multiple extends boolean | undefined> = Multiple extends true
  ? readonly MonthString[]
  : MonthString

type MonthCalendarOutputValue<Multiple extends boolean | undefined> = Multiple extends true
  ? MonthString[]
  : MonthString | null

/** The props the month calendars share. */
export interface MonthCalendarRootBaseProps
  extends CalendarRootSharedProps, CalendarRootViewProps<'month' | 'year'> {
  /**
   * The earliest month that can be focused or chosen: a date, a month or a year.
   */
  min?: DateString | MonthString | YearString | undefined
  /**
   * The latest month that can be focused or chosen: a date, a month or a year.
   */
  max?: DateString | MonthString | YearString | undefined
  /**
   * Whether a month can be focused but not chosen. In a range calendar, `anchor` is the start of
   * the range that waits for its end (`null` when there is none).
   */
  isMonthUnavailable?: ((month: MonthString, anchor: MonthString | null) => boolean) | undefined
  /**
   * Whether a month is disabled: navigation skips it and it cannot be chosen.
   */
  isMonthDisabled?: ((month: MonthString) => boolean) | undefined
  /**
   * The view shown when initially rendered. Use when uncontrolled.
   * @default 'month'
   */
  defaultView?: 'month' | 'year' | undefined
  /**
   * The first visible year. Use when controlled.
   */
  visibleYear?: YearString | null | undefined
  /**
   * The first visible year when initially rendered. The value's year, else today's.
   */
  defaultVisibleYear?: YearString | undefined
  /**
   * Event handler called when the visible year changes.
   */
  onVisibleYearChange?:
    | ((year: YearString, eventDetails: CalendarRootVisibleYearChangeEventDetails) => void)
    | undefined
  /**
   * The number of years shown side by side.
   * @default 1
   */
  visibleYears?: number | undefined
  /**
   * Whether Previous and Next move by every visible year or by one.
   * @default 'visible'
   */
  pageBehavior?: CalendarPageBehavior | undefined
  /**
   * The date that decides the current month. Read after mount when not given, so a server render
   * and the client agree.
   */
  today?: DateString | MonthString | undefined
  /**
   * The month that holds focus.
   */
  highlightedMonth?: MonthString | null | undefined
  /**
   * Event handler called when the focused month changes.
   */
  onHighlightChange?: ((month: MonthString | null) => void) | undefined
}

export interface MonthCalendarRootProps<
  Multiple extends boolean | undefined = false,
> extends MonthCalendarRootBaseProps {
  /**
   * The selected month, `null` for none. An array of months when `multiple` is `true`.
   * Use when controlled.
   */
  value?: MonthCalendarInputValue<Multiple> | null | undefined
  /**
   * The selected month when initially rendered. Use when uncontrolled.
   */
  defaultValue?: MonthCalendarInputValue<Multiple> | null | undefined
  /**
   * Event handler called when the selection changes. A single calendar reports `null` when the
   * selected month is pressed again, unless `disallowEmptySelection`.
   */
  onValueChange?:
    | ((
        value: MonthCalendarOutputValue<Multiple>,
        eventDetails: CalendarRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Whether several months can be selected.
   * @default false
   */
  multiple?: Multiple | undefined
}

export namespace MonthCalendarRoot {
  export type State = CalendarRootState
  export type Props<Multiple extends boolean | undefined = false> = MonthCalendarRootProps<Multiple>
  export type ChangeEventReason = CalendarRootChangeEventReason
  export type ChangeEventDetails = CalendarRootChangeEventDetails
  export type ViewChangeEventReason = CalendarRootViewChangeEventReason
  export type ViewChangeEventDetails = CalendarRootViewChangeEventDetails
  export type VisibleYearChangeEventReason = CalendarRootVisibleYearChangeEventReason
  export type VisibleYearChangeEventDetails = CalendarRootVisibleYearChangeEventDetails
}
