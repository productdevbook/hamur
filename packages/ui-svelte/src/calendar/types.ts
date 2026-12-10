import type { Snippet } from 'svelte'
import type {
  CalendarDayPartState,
  CalendarGrid as CalendarGridData,
  CalendarInput,
  CalendarLabels,
  CalendarMode,
  CalendarMonthGridData,
  CalendarPageBehavior,
  CalendarPeriodPartState,
  CalendarUnit,
  CalendarView,
  CalendarYearGridData,
  ChangeEventDetails,
  DateString,
  FieldRootState,
  MonthString,
  YearString,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element.svelte'

export type CalendarRootChangeEventReason = 'pointer' | 'keyboard'
export type CalendarRootChangeEventDetails = ChangeEventDetails<CalendarRootChangeEventReason>
export type CalendarRootVisibleMonthChangeEventReason = 'pointer' | 'keyboard' | 'none'
export type CalendarRootVisibleMonthChangeEventDetails =
  ChangeEventDetails<CalendarRootVisibleMonthChangeEventReason>
export type CalendarRootVisibleYearChangeEventReason = CalendarRootVisibleMonthChangeEventReason
export type CalendarRootVisibleYearChangeEventDetails =
  ChangeEventDetails<CalendarRootVisibleYearChangeEventReason>
export type CalendarRootViewChangeEventReason = CalendarRootVisibleMonthChangeEventReason
export type CalendarRootViewChangeEventDetails =
  ChangeEventDetails<CalendarRootViewChangeEventReason>

export interface CalendarRootState extends FieldRootState {
  /** Whether the user should be unable to change the selection. */
  readOnly: boolean
  /** Whether the user must choose a date before submitting a form. */
  required: boolean
  /** Whether several dates can be selected. */
  multiple: boolean
  /** Whether the calendar selects a range of dates. */
  range: boolean
  /** Whether nothing is selected. */
  empty: boolean
  /** The view shown: `'day'`, `'month'` or `'year'`. */
  view: CalendarView
}

/** The view props of every calendar root that shows more than one view. */
export interface CalendarRootViewProps<View extends CalendarView> {
  /** The view shown. Use when controlled. */
  view?: View | undefined
  /**
   * Called when the view changes: a ViewTrigger press, or a press on a month or a year that
   * shows a finer view. Call `details.cancel()` to keep the view.
   */
  onViewChange?: ((view: View, details: CalendarRootViewChangeEventDetails) => void) | undefined
  /** The views the user can reach, in any order. It must contain the value's unit. */
  views?: readonly View[] | undefined
  /**
   * The number of cells in a row of a month or year grid, and the step of ArrowUp and ArrowDown
   * there. It should divide 12 and `yearsPerPage`.
   * @default 4
   */
  columns?: number | undefined
  /**
   * The number of years a year grid shows.
   * @default 12
   */
  yearsPerPage?: number | undefined
}

/** The props every calendar root shares. */
export interface CalendarRootSharedProps extends PartProps<CalendarRootState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the selection. Navigation still works.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted. A range submits `name-start` and `name-end`. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. */
  form?: string | undefined
  /**
   * The BCP 47 locale of the month names, weekday names, digits and first day of the week. It is
   * not read from the browser, so a server render and the client agree.
   * @default 'en-US'
   */
  locale?: string | undefined
  /** The time zone that decides what today is, when `today` is not given. */
  timeZone?: string | undefined
  /**
   * Whether the last selected value cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /** The texts the calendar adds: the Previous and Next labels and the words after a cell's name. */
  labels?: Partial<CalendarLabels> | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  id?: string | undefined
}

/** The prop of the calendars that select several values. */
export interface CalendarRootMultipleProps {
  /** `multiple` only: the most values that can be selected. */
  maxSelected?: number | undefined
}

/** The props of the day calendars that the other roots do not take. */
interface CalendarRootDayProps {
  /**
   * Whether a date can be focused but not chosen. In a range calendar, `anchor` is the start of
   * the range that waits for its end (`null` when there is none).
   */
  isDateUnavailable?: ((date: DateString, anchor: DateString | null) => boolean) | undefined
  /** Whether a date is disabled: navigation skips it and it cannot be chosen. */
  isDateDisabled?: ((date: DateString) => boolean) | undefined
  /**
   * The view shown when initially rendered. Use when uncontrolled.
   * @default 'day'
   */
  defaultView?: CalendarView | undefined
  /** The first day of the week, 0 (Sunday) to 6 (Saturday). The locale's by default. */
  firstDayOfWeek?: number | undefined
  /** The first visible month (`'2026-11'` or a date). Use when controlled. */
  visibleMonth?: MonthString | DateString | null | undefined
  /** The first visible month when initially rendered. The month of the selection, else of today. */
  defaultVisibleMonth?: MonthString | DateString | undefined
  /** Called when the first visible month changes. Call `details.cancel()` to keep it. */
  onVisibleMonthChange?:
    | ((month: MonthString, details: CalendarRootVisibleMonthChangeEventDetails) => void)
    | undefined
  /**
   * The number of months shown.
   * @default 1
   */
  visibleMonths?: number | undefined
  /**
   * Whether Previous and Next move by the number of visible months or by one.
   * @default 'visible'
   */
  pageBehavior?: CalendarPageBehavior | undefined
  /**
   * Whether every month shows six weeks.
   * @default false
   */
  fixedWeeks?: boolean | undefined
  /**
   * The date that holds focus. When it changes while focus is inside the calendar, focus moves to
   * it, and the visible month follows. It never moves focus into the calendar.
   */
  highlightedDate?: DateString | null | undefined
}

/** The props both day calendars share. The value types differ and are added by each Root. */
export interface CalendarRootBaseProps
  extends
    CalendarRootSharedProps,
    CalendarRootMultipleProps,
    CalendarRootViewProps<CalendarView>,
    CalendarRootDayProps {
  /** The earliest date that can be focused or chosen (`'2026-11-07'`). */
  min?: DateString | undefined
  /** The latest date that can be focused or chosen. */
  max?: DateString | undefined
  /**
   * The date of today (`'2026-11-07'`). Without it, today is read from the clock after mount, so
   * the server render has no `data-today` and no month unless the selection gives one. Pass it
   * from the server to render today's month there.
   */
  today?: DateString | undefined
  /** Called when the focused date changes. `null` when focus leaves the calendar. */
  onHighlightChange?: ((date: DateString | null) => void) | undefined
}

/** Everything a calendar root hands to the shared implementation. */
export interface CalendarRootImplProps
  extends
    CalendarRootSharedProps,
    CalendarRootMultipleProps,
    Omit<CalendarRootViewProps<CalendarView>, 'onViewChange'>,
    CalendarRootDayProps {
  mode: CalendarMode
  unit?: CalendarUnit | undefined
  /** The public name the development warnings use. */
  componentName?: string | undefined
  value?: unknown
  defaultValue?: unknown
  onValueChange?: ((value: any, details: CalendarRootChangeEventDetails) => void) | undefined
  onViewChange?: ((view: any, details: CalendarRootViewChangeEventDetails) => void) | undefined
  onHighlightChange?: ((value: any) => void) | undefined
  min?: string | undefined
  max?: string | undefined
  today?: string | undefined
  visibleYear?: string | null | undefined
  defaultVisibleYear?: string | undefined
  onVisibleYearChange?:
    | ((year: YearString, details: CalendarRootVisibleYearChangeEventDetails) => void)
    | undefined
  visibleYears?: number | undefined
  isMonthDisabled?: CalendarInput['isMonthDisabled']
  isMonthUnavailable?: CalendarInput['isMonthUnavailable']
  isYearDisabled?: CalendarInput['isYearDisabled']
  isYearUnavailable?: CalendarInput['isYearUnavailable']
  highlightedMonth?: string | null | undefined
  highlightedYear?: string | null | undefined
}

export interface CalendarRootProps extends CalendarRootBaseProps {
  /**
   * The selected date, `null` for none. An array of dates when `multiple` is `true`.
   * Use when controlled.
   */
  value?: DateString | readonly DateString[] | null | undefined
  /** The selected date when initially rendered. Use when uncontrolled. */
  defaultValue?: DateString | readonly DateString[] | null | undefined
  /**
   * Called when the selection changes. A single calendar reports `null` when the selected date
   * is pressed again, unless `disallowEmptySelection`. Call `details.cancel()` to keep the old
   * value.
   */
  onValueChange?: ((value: any, details: CalendarRootChangeEventDetails) => void) | undefined
  /**
   * Whether several dates can be selected.
   * @default false
   */
  multiple?: boolean | undefined
}

export interface CalendarPrevButtonState {
  /** Whether there is no earlier month to show. */
  disabled: boolean
}

export interface CalendarPrevButtonProps extends PartProps<CalendarPrevButtonState> {}

export interface CalendarNextButtonState {
  /** Whether there is no later month to show. */
  disabled: boolean
}

export interface CalendarNextButtonProps extends PartProps<CalendarNextButtonState> {}

export interface CalendarHeadingProps extends PartProps<Record<string, never>> {
  /**
   * Which of the visible months this heading names: 0 is the first.
   * @default 0
   */
  offset?: number | undefined
  id?: string | undefined
}

export interface CalendarViewTriggerState {
  /** The view shown. */
  view: CalendarView
  /** Whether the calendar is disabled. */
  disabled: boolean
}

export interface CalendarViewTriggerProps extends PartProps<
  CalendarViewTriggerState,
  HTMLButtonElement
> {}

export type { CalendarGridData }

export interface CalendarGridState {
  /** The month of the grid, `YYYY-MM`. */
  month: string
}

export interface CalendarGridProps extends Pick<
  PartProps<CalendarGridState>,
  'render' | 'class' | 'style' | 'ref'
> {
  /**
   * Which of the visible months this grid shows: 0 is the first.
   * @default 0
   */
  offset?: number | undefined
  /** The content: a snippet of the month's `{ month, label, weeks, weekdays }`. */
  children?: Snippet<[grid: CalendarGridData]> | undefined
  [attribute: string]: unknown
}

export type { CalendarMonthGridData }

export interface CalendarMonthGridState {
  /** The year of the grid, `YYYY`. */
  year: string
}

export interface CalendarMonthGridProps extends Pick<
  PartProps<CalendarMonthGridState>,
  'render' | 'class' | 'style' | 'ref'
> {
  /**
   * Which of the visible years this grid shows: 0 is the first.
   * @default 0
   */
  offset?: number | undefined
  /** The content: a snippet of the year's `{ year, label, rows }`. */
  children?: Snippet<[grid: CalendarMonthGridData]> | undefined
  [attribute: string]: unknown
}

export type { CalendarYearGridData }

export interface CalendarYearGridState {
  /** The first year of the page, `YYYY`. */
  first: string
  /** The last year of the page, `YYYY`. */
  last: string
}

export interface CalendarYearGridProps extends Pick<
  PartProps<CalendarYearGridState>,
  'render' | 'class' | 'style' | 'ref'
> {
  /**
   * Which of the visible pages this grid shows: 0 is the first.
   * @default 0
   */
  offset?: number | undefined
  /** The content: a snippet of the page's `{ first, last, label, rows }`. */
  children?: Snippet<[grid: CalendarYearGridData]> | undefined
  [attribute: string]: unknown
}

export interface CalendarHeaderCellProps extends PartProps<Record<string, never>> {
  /** The weekday of the column: 0 is Sunday, 6 is Saturday. `weekdays[n].index` of the grid. */
  weekday: number
}

export interface CalendarCellState extends CalendarDayPartState {
  /** Whether the cell is the current month or year. */
  current: boolean
  /** Whether the cell shows a finer view and its period holds a selected value. */
  hasSelection: boolean
}

export interface CalendarCellProps extends PartProps<CalendarCellState> {
  /** The date of the cell, `'2026-11-07'`. A day of the grid's `weeks`. */
  date?: DateString | undefined
  /** The month of the cell, `'2026-11'`. A month of the MonthGrid's `rows`. */
  month?: MonthString | undefined
  /** The year of the cell, `'2026'`. A year of the YearGrid's `rows`. */
  year?: YearString | undefined
}

export interface CalendarDayState extends CalendarDayPartState {}

export interface CalendarDayProps extends PartProps<CalendarDayState> {}

export interface CalendarMonthState extends CalendarPeriodPartState {}

export interface CalendarMonthProps extends PartProps<CalendarMonthState> {}

export interface CalendarYearState extends CalendarPeriodPartState {}

export interface CalendarYearProps extends PartProps<CalendarYearState> {}

export interface CalendarGridHeaderProps extends PartProps<Record<string, never>> {}

export interface CalendarGridBodyProps extends PartProps<Record<string, never>> {}

export interface CalendarGridRowProps extends PartProps<Record<string, never>> {}
