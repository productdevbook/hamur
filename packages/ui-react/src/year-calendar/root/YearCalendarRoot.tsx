'use client'
import type * as React from 'react'
import type { DateString, MonthString, YearString } from '@hamur/ui-core'
import { yearCalendarPrimitive } from '@hamur/ui-dom/year-calendar'
import { createCalendarRoot } from '../../internals/calendar/calendar'
import type {
  CalendarRootChangeEventDetails,
  CalendarRootChangeEventReason,
  CalendarRootSharedProps,
  CalendarRootState,
  CalendarRootViewProps,
  CalendarRootVisibleYearChangeEventDetails,
  CalendarRootVisibleYearChangeEventReason,
} from '../../calendar/root/CalendarRootImpl'

/**
 * Groups all parts of a calendar that selects one year, or several with `multiple`. Values are
 * `'2026'` strings, shown a page of `yearsPerPage` years at a time.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Year Calendar](https://base-ui.com/react/components/year-calendar)
 */
export const YearCalendarRoot = createCalendarRoot(yearCalendarPrimitive) as <
  Multiple extends boolean | undefined = false,
>(
  componentProps: YearCalendarRoot.Props<Multiple>,
) => React.JSX.Element

type YearCalendarInputValue<Multiple extends boolean | undefined> = Multiple extends true
  ? readonly YearString[]
  : YearString

type YearCalendarOutputValue<Multiple extends boolean | undefined> = Multiple extends true
  ? YearString[]
  : YearString | null

/** The props the year calendars share. */
export interface YearCalendarRootBaseProps
  extends CalendarRootSharedProps, Pick<CalendarRootViewProps<'year'>, 'columns' | 'yearsPerPage'> {
  /**
   * The earliest year that can be focused or chosen: a date, a month or a year.
   */
  min?: DateString | MonthString | YearString | undefined
  /**
   * The latest year that can be focused or chosen: a date, a month or a year.
   */
  max?: DateString | MonthString | YearString | undefined
  /**
   * Whether a year can be focused but not chosen. In a range calendar, `anchor` is the start of
   * the range that waits for its end (`null` when there is none).
   */
  isYearUnavailable?: ((year: YearString, anchor: YearString | null) => boolean) | undefined
  /**
   * Whether a year is disabled: navigation skips it and it cannot be chosen.
   */
  isYearDisabled?: ((year: YearString) => boolean) | undefined
  /**
   * The first year of the shown page. Use when controlled.
   */
  visibleYear?: YearString | null | undefined
  /**
   * The first year of the page shown when initially rendered. The page of the value, else of
   * today, within `min` and `max`.
   */
  defaultVisibleYear?: YearString | undefined
  /**
   * Event handler called when the shown page changes, with its first year.
   */
  onVisibleYearChange?:
    | ((year: YearString, eventDetails: CalendarRootVisibleYearChangeEventDetails) => void)
    | undefined
  /**
   * The date that decides the current year. Read after mount when not given, so a server render
   * and the client agree.
   */
  today?: DateString | MonthString | YearString | undefined
  /**
   * The year that holds focus.
   */
  highlightedYear?: YearString | null | undefined
  /**
   * Event handler called when the focused year changes.
   */
  onHighlightChange?: ((year: YearString | null) => void) | undefined
}

export interface YearCalendarRootProps<
  Multiple extends boolean | undefined = false,
> extends YearCalendarRootBaseProps {
  /**
   * The selected year, `null` for none. An array of years when `multiple` is `true`.
   * Use when controlled.
   */
  value?: YearCalendarInputValue<Multiple> | null | undefined
  /**
   * The selected year when initially rendered. Use when uncontrolled.
   */
  defaultValue?: YearCalendarInputValue<Multiple> | null | undefined
  /**
   * Event handler called when the selection changes. A single calendar reports `null` when the
   * selected year is pressed again, unless `disallowEmptySelection`.
   */
  onValueChange?:
    | ((
        value: YearCalendarOutputValue<Multiple>,
        eventDetails: CalendarRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Whether several years can be selected.
   * @default false
   */
  multiple?: Multiple | undefined
}

export namespace YearCalendarRoot {
  export type State = CalendarRootState
  export type Props<Multiple extends boolean | undefined = false> = YearCalendarRootProps<Multiple>
  export type ChangeEventReason = CalendarRootChangeEventReason
  export type ChangeEventDetails = CalendarRootChangeEventDetails
  export type VisibleYearChangeEventReason = CalendarRootVisibleYearChangeEventReason
  export type VisibleYearChangeEventDetails = CalendarRootVisibleYearChangeEventDetails
}
