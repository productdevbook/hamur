import type { CalendarPageBehavior, DateString, MonthString, YearString } from '@hamur/ui-core'
import type {
  CalendarRootChangeEventDetails,
  CalendarRootMultipleProps,
  CalendarRootSharedProps,
  CalendarRootViewProps,
  CalendarRootVisibleYearChangeEventDetails,
} from '../calendar/types'

export type {
  CalendarRootState as MonthCalendarRootState,
  CalendarRootChangeEventReason as MonthCalendarRootChangeEventReason,
  CalendarRootChangeEventDetails as MonthCalendarRootChangeEventDetails,
  CalendarRootViewChangeEventReason as MonthCalendarRootViewChangeEventReason,
  CalendarRootViewChangeEventDetails as MonthCalendarRootViewChangeEventDetails,
  CalendarRootVisibleYearChangeEventReason as MonthCalendarRootVisibleYearChangeEventReason,
  CalendarRootVisibleYearChangeEventDetails as MonthCalendarRootVisibleYearChangeEventDetails,
} from '../calendar/types'

/** The props the month calendars share. */
export interface MonthCalendarRootBaseProps
  extends CalendarRootSharedProps, CalendarRootViewProps<'month' | 'year'> {
  /** The earliest month that can be focused or chosen: a date, a month or a year. */
  min?: DateString | MonthString | YearString | undefined
  /** The latest month that can be focused or chosen: a date, a month or a year. */
  max?: DateString | MonthString | YearString | undefined
  /**
   * Whether a month can be focused but not chosen. In a range calendar, `anchor` is the start of
   * the range that waits for its end (`null` when there is none).
   */
  isMonthUnavailable?: ((month: MonthString, anchor: MonthString | null) => boolean) | undefined
  /** Whether a month is disabled: navigation skips it and it cannot be chosen. */
  isMonthDisabled?: ((month: MonthString) => boolean) | undefined
  /**
   * The view shown when initially rendered. Use when uncontrolled.
   * @default 'month'
   */
  defaultView?: 'month' | 'year' | undefined
  /** The first visible year. Use when controlled. */
  visibleYear?: YearString | null | undefined
  /** The first visible year when initially rendered. The value's year, else today's. */
  defaultVisibleYear?: YearString | undefined
  /** Called when the visible year changes. Call `details.cancel()` to keep it. */
  onVisibleYearChange?:
    | ((year: YearString, details: CalendarRootVisibleYearChangeEventDetails) => void)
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
  /** The month that holds focus. */
  highlightedMonth?: MonthString | null | undefined
  /** Called when the focused month changes. */
  onHighlightChange?: ((month: MonthString | null) => void) | undefined
}

export interface MonthCalendarRootProps
  extends MonthCalendarRootBaseProps, CalendarRootMultipleProps {
  /**
   * The selected month, `null` for none. An array of months when `multiple` is `true`.
   * Use when controlled.
   */
  value?: MonthString | readonly MonthString[] | null | undefined
  /** The selected month when initially rendered. Use when uncontrolled. */
  defaultValue?: MonthString | readonly MonthString[] | null | undefined
  /**
   * Called when the selection changes. A single calendar reports `null` when the selected month
   * is pressed again, unless `disallowEmptySelection`. Call `details.cancel()` to keep the old
   * value.
   */
  onValueChange?: ((value: any, details: CalendarRootChangeEventDetails) => void) | undefined
  /**
   * Whether several months can be selected.
   * @default false
   */
  multiple?: boolean | undefined
}

export type {
  CalendarPrevButtonProps as MonthCalendarPrevButtonProps,
  CalendarPrevButtonState as MonthCalendarPrevButtonState,
  CalendarNextButtonProps as MonthCalendarNextButtonProps,
  CalendarNextButtonState as MonthCalendarNextButtonState,
  CalendarHeadingProps as MonthCalendarHeadingProps,
  CalendarViewTriggerProps as MonthCalendarViewTriggerProps,
  CalendarViewTriggerState as MonthCalendarViewTriggerState,
  CalendarMonthGridProps as MonthCalendarMonthGridProps,
  CalendarMonthGridState as MonthCalendarMonthGridState,
  CalendarMonthGridData as MonthCalendarMonthGridData,
  CalendarYearGridProps as MonthCalendarYearGridProps,
  CalendarYearGridState as MonthCalendarYearGridState,
  CalendarYearGridData as MonthCalendarYearGridData,
  CalendarGridBodyProps as MonthCalendarGridBodyProps,
  CalendarGridRowProps as MonthCalendarGridRowProps,
  CalendarCellProps as MonthCalendarCellProps,
  CalendarCellState as MonthCalendarCellState,
  CalendarMonthProps as MonthCalendarMonthProps,
  CalendarMonthState as MonthCalendarMonthState,
  CalendarYearProps as MonthCalendarYearProps,
  CalendarYearState as MonthCalendarYearState,
} from '../calendar/types'
