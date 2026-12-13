import type { Snippet } from 'svelte'
import type {
  CalendarHeatmapActiveDay as CalendarHeatmapActiveDayData,
  CalendarHeatmapCellState,
  CalendarHeatmapData,
  CalendarHeatmapGetAriaValueText,
  CalendarHeatmapGetLevel,
  CalendarHeatmapLabels,
  CalendarHeatmapLayout,
  CalendarHeatmapOrientation,
  CalendarHeatmapRootState,
  CalendarHeatmapSelectionMode,
  ChangeEventDetails,
  DateRange,
  DateString,
  MonthString,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type {
  CalendarHeatmapActiveDayData,
  CalendarHeatmapCellState,
  CalendarHeatmapData,
  CalendarHeatmapGetAriaValueText,
  CalendarHeatmapGetLevel,
  CalendarHeatmapLabels,
  CalendarHeatmapLayout,
  CalendarHeatmapOrientation,
  CalendarHeatmapRootState,
  CalendarHeatmapSelectionMode,
}
export type {
  CalendarHeatmapDay,
  CalendarHeatmapMonth,
  CalendarHeatmapRow,
  CalendarHeatmapWeek,
  CalendarHeatmapWeekday,
} from '@hamur/ui-core'

export type CalendarHeatmapRootValue<Mode extends CalendarHeatmapSelectionMode> =
  Mode extends 'range' ? DateRange | null : DateString | null
export type CalendarHeatmapRootChangeEventReason = 'pointer' | 'keyboard'
export type CalendarHeatmapRootChangeEventDetails =
  ChangeEventDetails<CalendarHeatmapRootChangeEventReason>

export interface CalendarHeatmapRootProps<
  Mode extends CalendarHeatmapSelectionMode = CalendarHeatmapSelectionMode,
> extends PartProps<CalendarHeatmapRootState> {
  /** The value of each day, keyed by its date `YYYY-MM-DD`. */
  data?: CalendarHeatmapData | undefined
  /** The first day shown. The day after `end` one year earlier when not given. */
  start?: string | undefined
  /** The last day shown. Today when not given. */
  end?: string | undefined
  /** The date of today. Read from the clock after mount when not given. */
  today?: string | undefined
  /** The time zone that decides what today is, when `today` is not given. */
  timeZone?: string | undefined
  /**
   * The BCP 47 locale of the names, the numbers and the first day of the week.
   * @default 'en-US'
   */
  locale?: string | undefined
  /** The first day of the week, 0 (Sunday) to 6 (Saturday). The locale's when not given. */
  firstDayOfWeek?: number | undefined
  /**
   * Weeks as columns (`horizontal`) or as rows (`vertical`).
   * @default 'horizontal'
   */
  orientation?: CalendarHeatmapOrientation | undefined
  /**
   * The number of levels the values map to, level 0 included. At least 2.
   * @default 5
   */
  levels?: number | undefined
  /** Maps a day's value to its level, replacing the linear mapping to the largest value. */
  getLevel?: CalendarHeatmapGetLevel | undefined
  /** The text of a day's value in its name. The value in the locale's format when not given. */
  getAriaValueText?: CalendarHeatmapGetAriaValueText | undefined
  /**
   * Whether a day (`single`) or a range of days (`range`) can be selected.
   * @default 'none'
   */
  selectionMode?: Mode | undefined
  /** The selected day, or range with `selectionMode="range"`. Bindable. */
  value?: CalendarHeatmapRootValue<Mode> | undefined
  /**
   * The selected day or range when the component is initially rendered. Use when uncontrolled.
   * @default null
   */
  defaultValue?: CalendarHeatmapRootValue<Mode> | undefined
  /** Event handler called when the selection changes. */
  onValueChange?:
    | ((value: CalendarHeatmapRootValue<Mode>, details: CalendarHeatmapRootChangeEventDetails) => void)
    | undefined
  /** The day that holds the tab stop, and focus while focus is in the grid. */
  highlightedDate?: string | null | undefined
  /** Event handler called when the focused day changes; `null` when focus leaves the grid. */
  onHighlightChange?: ((date: DateString | null) => void) | undefined
  /** The texts the heatmap adds. */
  labels?: Partial<CalendarHeatmapLabels> | undefined
}

export interface CalendarHeatmapViewportState {
  /** Weeks as columns or as rows. */
  orientation: CalendarHeatmapOrientation
}
export interface CalendarHeatmapViewportProps extends PartProps<CalendarHeatmapViewportState> {}

export interface CalendarHeatmapGridState {
  /** Weeks as columns or as rows. */
  orientation: CalendarHeatmapOrientation
}
export interface CalendarHeatmapGridProps
  extends Omit<PartProps<CalendarHeatmapGridState>, 'children'> {
  /** The content, a snippet of the layout: `weeks`, `months`, `weekdays` and `rows`. */
  children?: Snippet<[layout: CalendarHeatmapLayout]> | undefined
}

export interface CalendarHeatmapCaptionProps extends PartProps<{}> {}
export interface CalendarHeatmapGridHeaderProps extends PartProps<{}> {}
export interface CalendarHeatmapGridBodyProps extends PartProps<{}> {}
export interface CalendarHeatmapGridRowProps extends PartProps<{}> {}
export interface CalendarHeatmapCornerCellProps extends PartProps<{}> {}
export interface CalendarHeatmapLegendProps extends PartProps<{}> {}

export interface CalendarHeatmapMonthHeaderState {
  /** The month, `YYYY-MM`. */
  month: MonthString
}
export interface CalendarHeatmapMonthHeaderProps extends PartProps<CalendarHeatmapMonthHeaderState> {
  /** The month of the header, `YYYY-MM`: a month of the layout's `months`. */
  month: string
}

export interface CalendarHeatmapWeekdayHeaderState {
  /** The weekday: 0 is Sunday, 6 is Saturday. */
  weekday: number
  /** Whether the weekday is a weekend day in the locale. */
  weekend: boolean
}
export interface CalendarHeatmapWeekdayHeaderProps
  extends PartProps<CalendarHeatmapWeekdayHeaderState> {
  /** The weekday of the header: 0 is Sunday, 6 is Saturday. */
  weekday: number
}

export interface CalendarHeatmapCellProps extends PartProps<CalendarHeatmapCellState> {
  /** The date of the cell, `YYYY-MM-DD`: a day of the layout's `rows`. */
  date: string
}

export interface CalendarHeatmapLegendItemState {
  /** The level of the item. */
  level: number
}
export interface CalendarHeatmapLegendItemProps extends PartProps<CalendarHeatmapLegendItemState> {
  /** The level of the item, 0 to `levels - 1`. */
  level: number
}

export interface CalendarHeatmapActiveDayState {
  /** The day shown, `null` while no day is hovered or focused. */
  day: CalendarHeatmapActiveDayData | null
}
export interface CalendarHeatmapActiveDayProps
  extends Omit<PartProps<CalendarHeatmapActiveDayState>, 'children'> {
  /** The content, a snippet of the day: its `date`, `value`, `level` and `text`, or `null`. */
  children?: Snippet<[day: CalendarHeatmapActiveDayData | null]> | undefined
}
