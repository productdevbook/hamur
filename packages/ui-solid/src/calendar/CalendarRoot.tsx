import { merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  CalendarInput,
  CalendarLabels,
  CalendarMode,
  CalendarPageBehavior,
  CalendarUnit,
  CalendarView,
  ChangeEventDetails as CoreChangeEventDetails,
  DateString,
  FieldRootState,
  MonthString,
  YearString,
} from '@hamur/ui-core'
import { calendarPrimitive } from '@hamur/ui-dom/calendar-primitive'
import { monthCalendarPrimitive } from '@hamur/ui-dom/month-calendar'
import { monthRangeCalendarPrimitive } from '@hamur/ui-dom/month-range-calendar'
import { rangeCalendarPrimitive } from '@hamur/ui-dom/range-calendar'
import { yearCalendarPrimitive } from '@hamur/ui-dom/year-calendar'
import { yearRangeCalendarPrimitive } from '@hamur/ui-dom/year-range-calendar'
import type { PartProps } from '../internals/Element'
import { createCalendarRoot } from '../internals/calendar'

const ROOTS = {
  day: [calendarPrimitive, rangeCalendarPrimitive],
  month: [monthCalendarPrimitive, monthRangeCalendarPrimitive],
  year: [yearCalendarPrimitive, yearRangeCalendarPrimitive],
} as const

/** The unit of a calendar root and its public name, fixed for its lifetime. */
export interface CalendarRootConfig {
  unit?: CalendarUnit | undefined
  componentName?: string | undefined
}

/**
 * The root of every calendar for the pickers' `Calendar` part: the kind's Root of its `unit`
 * (`day` by default). `mode` is `single`, `multiple` or `range`.
 */
export function CalendarRootImpl(
  props: CalendarRootImplProps,
  mode: () => CalendarMode,
  config: CalendarRootConfig = {},
) {
  const Root = createCalendarRoot(ROOTS[config.unit ?? 'day'][untrack(mode) === 'range' ? 1 : 0])
  return Root(
    merge(props, {
      get multiple() {
        return mode() === 'multiple' ? true : (props as { multiple?: boolean }).multiple
      },
      get componentName() {
        return config.componentName
      },
    }) as Record<string, unknown>,
  )
}

/**
 * Groups all parts of a calendar that selects one date, or several with `multiple`.
 * Values are ISO 8601 strings such as `'2026-11-07'`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarRoot(props: CalendarRootProps) {
  return createCalendarRoot(calendarPrimitive)(props as Record<string, unknown>)
}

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

export type CalendarRootChangeEventReason = 'pointer' | 'keyboard'
export type CalendarRootChangeEventDetails = CoreChangeEventDetails<CalendarRootChangeEventReason>
export type CalendarRootVisibleMonthChangeEventReason = 'pointer' | 'keyboard' | 'none'
export type CalendarRootVisibleMonthChangeEventDetails =
  CoreChangeEventDetails<CalendarRootVisibleMonthChangeEventReason>
export type CalendarRootVisibleYearChangeEventReason = CalendarRootVisibleMonthChangeEventReason
export type CalendarRootVisibleYearChangeEventDetails =
  CoreChangeEventDetails<CalendarRootVisibleYearChangeEventReason>
export type CalendarRootViewChangeEventReason = CalendarRootVisibleMonthChangeEventReason
export type CalendarRootViewChangeEventDetails =
  CoreChangeEventDetails<CalendarRootViewChangeEventReason>

/** The view props of every calendar root that shows more than one view. */
export interface CalendarRootViewProps<View extends CalendarView> {
  /** The view shown. Use when controlled. */
  view?: View | undefined
  /**
   * Event handler called when the view changes: a ViewTrigger press, or a press on a month or a
   * year that shows a finer view.
   */
  onViewChange?:
    | ((view: View, eventDetails: CalendarRootViewChangeEventDetails) => void)
    | undefined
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
export interface CalendarRootSharedProps
  extends
    PartProps<CalendarRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value' | 'id'
    > {
  id?: string | undefined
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
  /** `multiple` only: the most values that can be selected. */
  maxSelected?: number | undefined
  /** The texts the calendar adds: the Previous and Next labels and the words after a cell's name. */
  labels?: Partial<CalendarLabels> | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | ((input: HTMLInputElement | null) => unknown)
    | { current: HTMLInputElement | null }
    | null
    | undefined
}

/** The props both day calendars share. The value types differ and are added by each Root. */
export interface CalendarRootBaseProps
  extends CalendarRootSharedProps, CalendarRootViewProps<CalendarView> {
  /** The earliest date that can be focused or chosen (`'2026-11-07'`). */
  min?: DateString | undefined
  /** The latest date that can be focused or chosen. */
  max?: DateString | undefined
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
  /** Event handler called when the first visible month changes. */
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
   * The date of today (`'2026-11-07'`). Without it, today is read from the clock after mount, so
   * the server render has no `data-today` and no month unless the selection gives one.
   */
  today?: DateString | undefined
  /**
   * The date that holds focus. When it changes while focus is inside the calendar, focus moves to
   * it, and the visible month follows. It never moves focus into the calendar.
   */
  highlightedDate?: DateString | null | undefined
  /** Event handler called when the focused date changes. `null` when focus leaves the calendar. */
  onHighlightChange?: ((date: DateString | null) => void) | undefined
}

/** Everything a calendar root hands to the shared implementation. */
export interface CalendarRootImplProps extends Omit<
  CalendarRootBaseProps,
  'min' | 'max' | 'today' | 'onHighlightChange' | 'onViewChange' | 'view' | 'views' | 'defaultView'
> {
  value?: unknown
  defaultValue?: unknown
  onValueChange?: ((value: any, eventDetails: CalendarRootChangeEventDetails) => void) | undefined
  view?: CalendarView | undefined
  defaultView?: CalendarView | undefined
  views?: readonly CalendarView[] | undefined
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

export interface CalendarRootProps extends CalendarRootBaseProps {
  /**
   * The selected date, `null` for none. An array of dates when `multiple` is `true`.
   * Use when controlled.
   */
  value?: DateString | readonly DateString[] | null | undefined
  /** The selected date when initially rendered. Use when uncontrolled. */
  defaultValue?: DateString | readonly DateString[] | null | undefined
  /**
   * Event handler called when the selection changes. A single calendar reports `null` when the
   * selected date is pressed again, unless `disallowEmptySelection`.
   */
  onValueChange?: ((value: any, eventDetails: CalendarRootChangeEventDetails) => void) | undefined
  /**
   * Whether several dates can be selected.
   * @default false
   */
  multiple?: boolean | undefined
}

export namespace CalendarRoot {
  export type State = CalendarRootState
  export type Props = CalendarRootProps
  export type ChangeEventReason = CalendarRootChangeEventReason
  export type ChangeEventDetails = CalendarRootChangeEventDetails
  export type VisibleMonthChangeEventReason = CalendarRootVisibleMonthChangeEventReason
  export type VisibleMonthChangeEventDetails = CalendarRootVisibleMonthChangeEventDetails
  export type ViewChangeEventReason = CalendarRootViewChangeEventReason
  export type ViewChangeEventDetails = CalendarRootViewChangeEventDetails
}
