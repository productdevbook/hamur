import type { DateString, MonthString, YearString } from '@hamur/ui-core'
import type {
  CalendarRootChangeEventDetails,
  CalendarRootMultipleProps,
  CalendarRootSharedProps,
  CalendarRootViewProps,
  CalendarRootVisibleYearChangeEventDetails,
} from '../calendar/types'

export type {
  CalendarRootState as YearCalendarRootState,
  CalendarRootChangeEventReason as YearCalendarRootChangeEventReason,
  CalendarRootChangeEventDetails as YearCalendarRootChangeEventDetails,
  CalendarRootVisibleYearChangeEventReason as YearCalendarRootVisibleYearChangeEventReason,
  CalendarRootVisibleYearChangeEventDetails as YearCalendarRootVisibleYearChangeEventDetails,
} from '../calendar/types'

/** The props the year calendars share. */
export interface YearCalendarRootBaseProps
  extends CalendarRootSharedProps, Pick<CalendarRootViewProps<'year'>, 'columns' | 'yearsPerPage'> {
  /** The earliest year that can be focused or chosen: a date, a month or a year. */
  min?: DateString | MonthString | YearString | undefined
  /** The latest year that can be focused or chosen: a date, a month or a year. */
  max?: DateString | MonthString | YearString | undefined
  /**
   * Whether a year can be focused but not chosen. In a range calendar, `anchor` is the start of
   * the range that waits for its end (`null` when there is none).
   */
  isYearUnavailable?: ((year: YearString, anchor: YearString | null) => boolean) | undefined
  /** Whether a year is disabled: navigation skips it and it cannot be chosen. */
  isYearDisabled?: ((year: YearString) => boolean) | undefined
  /** The first year of the shown page. Use when controlled. */
  visibleYear?: YearString | null | undefined
  /**
   * The first year of the page shown when initially rendered. The page of the value, else of
   * today, within `min` and `max`.
   */
  defaultVisibleYear?: YearString | undefined
  /** Called when the shown page changes, with its first year. */
  onVisibleYearChange?:
    | ((year: YearString, details: CalendarRootVisibleYearChangeEventDetails) => void)
    | undefined
  /**
   * The date that decides the current year. Read after mount when not given, so a server render
   * and the client agree.
   */
  today?: DateString | MonthString | YearString | undefined
  /** The year that holds focus. */
  highlightedYear?: YearString | null | undefined
  /** Called when the focused year changes. */
  onHighlightChange?: ((year: YearString | null) => void) | undefined
}

export interface YearCalendarRootProps
  extends YearCalendarRootBaseProps, CalendarRootMultipleProps {
  /**
   * The selected year, `null` for none. An array of years when `multiple` is `true`.
   * Use when controlled.
   */
  value?: YearString | readonly YearString[] | null | undefined
  /** The selected year when initially rendered. Use when uncontrolled. */
  defaultValue?: YearString | readonly YearString[] | null | undefined
  /**
   * Called when the selection changes. A single calendar reports `null` when the selected year
   * is pressed again, unless `disallowEmptySelection`. Call `details.cancel()` to keep the old
   * value.
   */
  onValueChange?: ((value: any, details: CalendarRootChangeEventDetails) => void) | undefined
  /**
   * Whether several years can be selected.
   * @default false
   */
  multiple?: boolean | undefined
}

export type {
  CalendarPrevButtonProps as YearCalendarPrevButtonProps,
  CalendarPrevButtonState as YearCalendarPrevButtonState,
  CalendarNextButtonProps as YearCalendarNextButtonProps,
  CalendarNextButtonState as YearCalendarNextButtonState,
  CalendarHeadingProps as YearCalendarHeadingProps,
  CalendarYearGridProps as YearCalendarYearGridProps,
  CalendarYearGridState as YearCalendarYearGridState,
  CalendarYearGridData as YearCalendarYearGridData,
  CalendarGridBodyProps as YearCalendarGridBodyProps,
  CalendarGridRowProps as YearCalendarGridRowProps,
  CalendarCellProps as YearCalendarCellProps,
  CalendarCellState as YearCalendarCellState,
  CalendarYearProps as YearCalendarYearProps,
  CalendarYearState as YearCalendarYearState,
} from '../calendar/types'
