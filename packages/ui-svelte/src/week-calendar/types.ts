import type { Snippet } from 'svelte'
import type {
  ChangeEventDetails,
  DateString,
  FieldRootState,
  MonthString,
  Week,
  WeekCalendarGrid as WeekCalendarGridData,
  WeekCalendarLabels,
  WeekCellPartState,
  WeekRowPartState,
  WeekRuleName,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element.svelte'

export type { WeekCalendarGridData }

export type WeekCalendarRootChangeEventReason = 'pointer' | 'keyboard'
export type WeekCalendarRootChangeEventDetails =
  ChangeEventDetails<WeekCalendarRootChangeEventReason> & {
    /** The week of the new value, `null` when the selection is cleared. */
    week: Week | null
  }
export type WeekCalendarRootVisibleMonthChangeEventReason = 'pointer' | 'keyboard' | 'none'
export type WeekCalendarRootVisibleMonthChangeEventDetails =
  ChangeEventDetails<WeekCalendarRootVisibleMonthChangeEventReason>

export interface WeekCalendarRootState extends FieldRootState {
  /** Whether the user should be unable to change the selection. */
  readOnly: boolean
  /** Whether the user must choose a week before submitting a form. */
  required: boolean
  /** Whether no week is selected. */
  empty: boolean
}

/** The props the week calendar shares with the week picker. */
export interface WeekCalendarRootSharedProps {
  /** The earliest first day of a week that can be focused or chosen (`'2026-11-09'`). */
  min?: DateString | undefined
  /** The latest first day of a week that can be focused or chosen. */
  max?: DateString | undefined
  /** Whether a week is disabled: navigation skips it and it cannot be chosen. */
  isWeekDisabled?: ((week: Week) => boolean) | undefined
  /** Whether a week can be focused but not chosen. */
  isWeekUnavailable?: ((week: Week) => boolean) | undefined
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
   * Whether the user must choose a week before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted. The value is the week's first day. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. */
  form?: string | undefined
  /**
   * The BCP 47 locale of the names, the digits and the week rule.
   * @default 'en-US'
   */
  locale?: string | undefined
  /**
   * The week rule: the locale's, or ISO 8601's (weeks start on Monday, and week 1 holds the
   * year's first Thursday).
   * @default 'locale'
   */
  weekRule?: WeekRuleName | undefined
  /** The first day of the week, 0 (Sunday) to 6 (Saturday). Replaces the rule's. */
  firstDayOfWeek?: number | undefined
  /** The days, 1 to 7, the first week of a year has in that year. Replaces the rule's. */
  minimalDays?: number | undefined
  /** The visible month (`'2026-11'` or a date). Use when controlled. */
  visibleMonth?: MonthString | DateString | null | undefined
  /** Event handler called when the visible month changes. */
  onVisibleMonthChange?:
    | ((month: MonthString, details: WeekCalendarRootVisibleMonthChangeEventDetails) => void)
    | undefined
  /**
   * Whether every month shows six weeks.
   * @default false
   */
  fixedWeeks?: boolean | undefined
  /** The date of today (`'2026-11-11'`). Read from the clock after mount when missing. */
  today?: DateString | undefined
  /** The time zone that decides what today is, when `today` is not given. */
  timeZone?: string | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
}

export interface WeekCalendarRootProps
  extends WeekCalendarRootSharedProps, PartProps<WeekCalendarRootState, HTMLDivElement> {
  /**
   * The selected week's first day, `null` for none. Any day is read as the first day of its
   * week. Use when controlled.
   */
  value?: DateString | null | undefined
  /** The selected week when initially rendered. Use when uncontrolled. */
  defaultValue?: DateString | null | undefined
  /**
   * Event handler called when the selection changes, with the week's first day, or `null` when
   * the selected week is chosen again, unless `disallowEmptySelection`.
   */
  onValueChange?:
    | ((value: DateString | null, details: WeekCalendarRootChangeEventDetails) => void)
    | undefined
  /**
   * The first visible month when initially rendered. The month of the selected week's first
   * day, else of today.
   */
  defaultVisibleMonth?: MonthString | DateString | undefined
  /**
   * The first day of the week that holds focus. When it changes while focus is inside the
   * calendar, focus moves to it.
   */
  highlightedWeek?: DateString | null | undefined
  /**
   * Event handler called when the focused week changes, with its first day. `null` when focus
   * leaves the calendar.
   */
  onHighlightChange?: ((start: DateString | null) => void) | undefined
  /**
   * Whether the selected week cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /** The texts the calendar adds: the button labels, the week names and the status messages. */
  labels?: Partial<WeekCalendarLabels> | undefined
  id?: string | undefined
}

export interface WeekCalendarPrevButtonState {
  /** Whether there is no earlier month to show. */
  disabled: boolean
}

export interface WeekCalendarPrevButtonProps extends PartProps<
  WeekCalendarPrevButtonState,
  HTMLButtonElement
> {}

export interface WeekCalendarNextButtonState {
  /** Whether there is no later month to show. */
  disabled: boolean
}

export interface WeekCalendarNextButtonProps extends PartProps<
  WeekCalendarNextButtonState,
  HTMLButtonElement
> {}

export interface WeekCalendarHeadingProps extends PartProps<
  Record<string, never>,
  HTMLHeadingElement
> {
  id?: string | undefined
}

export interface WeekCalendarGridState {
  /** The month of the grid, `YYYY-MM`. */
  month: string
}

export interface WeekCalendarGridProps extends Pick<
  PartProps<WeekCalendarGridState, HTMLTableElement>,
  'render' | 'class' | 'style' | 'ref'
> {
  /** The content: a snippet of the month's `{ month, label, weeks, weekdays }`. */
  children?: Snippet<[grid: WeekCalendarGridData]> | undefined
  [attribute: string]: unknown
}

export interface WeekCalendarHeaderCellProps extends PartProps<
  Record<string, never>,
  HTMLTableCellElement
> {
  /** The weekday of the column: 0 is Sunday, 6 is Saturday. `weekdays[n].index` of the grid. */
  weekday: number
}

export interface WeekCalendarRowState extends WeekRowPartState {}

export interface WeekCalendarRowProps extends PartProps<WeekCalendarRowState, HTMLTableRowElement> {
  /** The week's first day, `week.start` of one of the grid's `weeks`. */
  value: DateString
}

export interface WeekCalendarWeekNumberState extends WeekRowPartState {}

export interface WeekCalendarWeekNumberProps extends PartProps<
  WeekCalendarWeekNumberState,
  HTMLTableCellElement
> {}

export interface WeekCalendarWeekNumberHeaderCellProps extends PartProps<
  Record<string, never>,
  HTMLTableCellElement
> {}

export interface WeekCalendarCellState extends WeekCellPartState {}

export interface WeekCalendarCellProps extends PartProps<
  WeekCalendarCellState,
  HTMLTableCellElement
> {
  /** The date of the cell, `'2026-11-08'`. A day of the grid's `weeks`. */
  date: DateString
}

export interface WeekCalendarDayState extends WeekCellPartState {}

export interface WeekCalendarDayProps extends PartProps<WeekCalendarDayState, HTMLSpanElement> {}
