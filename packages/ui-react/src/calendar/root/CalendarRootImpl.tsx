'use client'
import type * as React from 'react'
import type {
  CalendarInput,
  CalendarLabels,
  CalendarMode,
  CalendarPageBehavior,
  CalendarUnit,
  CalendarView,
  DateString,
  MonthString,
  YearString,
} from '@hamur/ui-core'
import { calendarPrimitive } from '@hamur/ui-dom/calendar-primitive'
import { rangeCalendarPrimitive } from '@hamur/ui-dom/range-calendar'
import { monthCalendarPrimitive } from '@hamur/ui-dom/month-calendar'
import { monthRangeCalendarPrimitive } from '@hamur/ui-dom/month-range-calendar'
import { yearCalendarPrimitive } from '@hamur/ui-dom/year-calendar'
import { yearRangeCalendarPrimitive } from '@hamur/ui-dom/year-range-calendar'
import type { BaseUIComponentProps } from '../../internals/types'
import type { FieldRootState } from '../../field/root/FieldRoot'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { createCalendarRoot } from '../../internals/calendar/calendar'

export interface CalendarRootState extends FieldRootState {
  /**
   * Whether the user should be unable to change the selection.
   */
  readOnly: boolean
  /**
   * Whether the user must choose a date before submitting a form.
   */
  required: boolean
  /**
   * Whether several dates can be selected.
   */
  multiple: boolean
  /**
   * Whether the calendar selects a range of dates.
   */
  range: boolean
  /**
   * Whether nothing is selected.
   */
  empty: boolean
  /**
   * The view shown: `'day'`, `'month'` or `'year'`.
   */
  view: CalendarView
}

export type CalendarRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type CalendarRootChangeEventDetails = BaseUIChangeEventDetails<CalendarRootChangeEventReason>

export type CalendarRootVisibleMonthChangeEventReason =
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.none

export type CalendarRootVisibleMonthChangeEventDetails =
  BaseUIChangeEventDetails<CalendarRootVisibleMonthChangeEventReason>

export type CalendarRootVisibleYearChangeEventReason = CalendarRootVisibleMonthChangeEventReason

export type CalendarRootVisibleYearChangeEventDetails =
  BaseUIChangeEventDetails<CalendarRootVisibleYearChangeEventReason>

export type CalendarRootViewChangeEventReason = CalendarRootVisibleMonthChangeEventReason

export type CalendarRootViewChangeEventDetails =
  BaseUIChangeEventDetails<CalendarRootViewChangeEventReason>

/** The view props of every calendar root that shows more than one view. */
export interface CalendarRootViewProps<View extends CalendarView> {
  /**
   * The view shown. Use when controlled.
   */
  view?: View | undefined
  /**
   * Event handler called when the view changes: a ViewTrigger press, or a press on a month or a
   * year that shows a finer view.
   */
  onViewChange?:
    | ((view: View, eventDetails: CalendarRootViewChangeEventDetails) => void)
    | undefined
  /**
   * The views the user can reach, in any order. It must contain the value's unit.
   */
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
export interface CalendarRootSharedProps extends Omit<
  BaseUIComponentProps<'div', CalendarRootState>,
  'value' | 'defaultValue'
> {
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
   * Whether the user must choose a date before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted. A range submits `name-start` and `name-end`.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   */
  form?: string | undefined
  /**
   * The BCP 47 locale of the month names, weekday names, digits and first day of the week. It is
   * not read from the browser, so a server render and the client agree.
   * @default 'en-US'
   */
  locale?: string | undefined
  /**
   * The time zone that decides what today is, when `today` is not given.
   */
  timeZone?: string | undefined
  /**
   * Whether the last selected value cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * `multiple` only: the most values that can be selected.
   */
  maxSelected?: number | undefined
  /**
   * The texts the calendar adds: the Previous and Next labels and the words after a cell's name.
   */
  labels?: Partial<CalendarLabels> | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

/** The props both day calendars share. The value types differ and are added by each Root. */
export interface CalendarRootBaseProps
  extends CalendarRootSharedProps, CalendarRootViewProps<CalendarView> {
  /**
   * The earliest date that can be focused or chosen (`'2026-11-07'`).
   */
  min?: DateString | undefined
  /**
   * The latest date that can be focused or chosen.
   */
  max?: DateString | undefined
  /**
   * Whether a date can be focused but not chosen. In a range calendar, `anchor` is the start of
   * the range that waits for its end (`null` when there is none).
   */
  isDateUnavailable?: ((date: DateString, anchor: DateString | null) => boolean) | undefined
  /**
   * Whether a date is disabled: navigation skips it and it cannot be chosen.
   */
  isDateDisabled?: ((date: DateString) => boolean) | undefined
  /**
   * The view shown when initially rendered. Use when uncontrolled.
   * @default 'day'
   */
  defaultView?: CalendarView | undefined
  /**
   * The first day of the week, 0 (Sunday) to 6 (Saturday). The locale's by default.
   */
  firstDayOfWeek?: number | undefined
  /**
   * The first visible month (`'2026-11'` or a date). Use when controlled.
   */
  visibleMonth?: MonthString | DateString | null | undefined
  /**
   * The first visible month when initially rendered. The month of the selection, else of today.
   */
  defaultVisibleMonth?: MonthString | DateString | undefined
  /**
   * Event handler called when the first visible month changes.
   */
  onVisibleMonthChange?:
    | ((month: MonthString, eventDetails: CalendarRootVisibleMonthChangeEventDetails) => void)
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
   * The date of today (`'2026-11-07'`). Without it, today is read from the clock after the first
   * render, so the server render has no `data-today` and no month unless the selection gives one.
   * Pass it from the server to render today's month there.
   */
  today?: DateString | undefined
  /**
   * The date that holds focus. When it changes while focus is inside the calendar, focus moves to
   * it, and the visible month follows. It never moves focus into the calendar.
   */
  highlightedDate?: DateString | null | undefined
  /**
   * Event handler called when the focused date changes. `null` when focus leaves the calendar.
   */
  onHighlightChange?: ((date: DateString | null) => void) | undefined
}

/** Everything a calendar root hands to the shared implementation. */
export interface CalendarRootImplProps extends Omit<
  CalendarRootBaseProps,
  'min' | 'max' | 'today' | 'onHighlightChange' | 'onViewChange'
> {
  mode: CalendarMode
  unit?: CalendarUnit | undefined
  /** The public name the development warnings use. */
  componentName?: string | undefined
  value?: unknown
  defaultValue?: unknown
  onValueChange?: ((value: any, eventDetails: CalendarRootChangeEventDetails) => void) | undefined
  onViewChange?: ((view: any, eventDetails: CalendarRootViewChangeEventDetails) => void) | undefined
  onHighlightChange?: ((value: any) => void) | undefined
  min?: string | undefined
  max?: string | undefined
  today?: string | undefined
  visibleYear?: string | null | undefined
  defaultVisibleYear?: string | undefined
  onVisibleYearChange?:
    | ((year: YearString, eventDetails: CalendarRootVisibleYearChangeEventDetails) => void)
    | undefined
  visibleYears?: number | undefined
  isMonthDisabled?: CalendarInput['isMonthDisabled']
  isMonthUnavailable?: CalendarInput['isMonthUnavailable']
  isYearDisabled?: CalendarInput['isYearDisabled']
  isYearUnavailable?: CalendarInput['isYearUnavailable']
  highlightedMonth?: string | null | undefined
  highlightedYear?: string | null | undefined
}

const ROOTS = {
  day: [createCalendarRoot(calendarPrimitive), createCalendarRoot(rangeCalendarPrimitive)],
  month: [
    createCalendarRoot(monthCalendarPrimitive),
    createCalendarRoot(monthRangeCalendarPrimitive),
  ],
  year: [createCalendarRoot(yearCalendarPrimitive), createCalendarRoot(yearRangeCalendarPrimitive)],
}

/**
 * The root of every calendar: Calendar and RangeCalendar (`unit` day), the month and the year
 * calendars. `mode` is `single`, `multiple` or `range`. The pickers' calendars render it.
 */
export function CalendarRootImpl(componentProps: CalendarRootImplProps): React.JSX.Element {
  const { mode, unit = 'day', ...props } = componentProps
  const Root = ROOTS[unit][mode === 'range' ? 1 : 0]
  return <Root {...props} {...(mode === 'multiple' && { multiple: true })} />
}
