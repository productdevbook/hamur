import { createComponent, createMemo, createUniqueId, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  CalendarWeekday,
  DateString,
  WeekCalendarGrid as WeekCalendarGridData,
  WeekCalendarGridWeek,
  WeekCellPartState,
  WeekRowPartState,
} from '@hamur/ui-core'
import {
  getWeekCalendarDayLabel,
  getWeekCalendarGridData,
  getWeekCalendarHeadingLabel,
  getWeekCalendarWeekNumberLabel,
  getWeekCalendarWeekdayLabel,
} from '@hamur/ui-dom/week-calendar'
import type { PartProps } from '../internals/Element'
import { calendarSection } from '../calendar/CalendarParts'
import type {
  CalendarGridBodyProps,
  CalendarGridHeaderProps,
  CalendarGridRowProps,
} from '../calendar/CalendarParts'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import {
  WeekCalendarContext,
  selectWeekCalendarModel,
  useWeekCalendarInstance,
} from '../internals/week-calendar'
import {
  WeekCalendarCellContextProvider,
  WeekCalendarGridContextProvider,
  WeekCalendarRowContextProvider,
  useWeekCalendarCellContext,
  useWeekCalendarGridContext,
  useWeekCalendarRowContext,
} from './context'

/**
 * The part's props with `children` replaced by `fallback()` when it is not given. The children
 * are read once, in a memo: a JSX children getter creates its nodes on every read.
 */
function withDefaultChildren<P extends { children?: unknown }>(props: P, fallback: () => unknown) {
  const children = createMemo(() => props.children)
  return merge(omit(props as any, 'children'), {
    get children() {
      const value = children()
      return value === undefined ? fallback() : value
    },
  }) as PartProps<any> & Record<string, any>
}

// ---------------------------------------------------------------------------------------------
// Previous and Next
// ---------------------------------------------------------------------------------------------

export interface WeekCalendarPrevButtonState {
  /** Whether there is no earlier month to show. */
  disabled: boolean
}

export interface WeekCalendarPrevButtonProps extends PartProps<WeekCalendarPrevButtonState> {
  [attribute: string]: any
}

export interface WeekCalendarNextButtonState {
  /** Whether there is no later month to show. */
  disabled: boolean
}

export interface WeekCalendarNextButtonProps extends PartProps<WeekCalendarNextButtonState> {
  [attribute: string]: any
}

/**
 * Shows the previous month. It is `aria-disabled`, not `disabled`, at the `min` bound, so it
 * keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarPrevButton(props: WeekCalendarPrevButtonProps) {
  return usePart(useWeekCalendarInstance(), 'prevButton', props as UsePartProps, 'button')
}

/**
 * Shows the next month. It is `aria-disabled`, not `disabled`, at the `max` bound, so it keeps
 * focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarNextButton(props: WeekCalendarNextButtonProps) {
  return usePart(useWeekCalendarInstance(), 'nextButton', props as UsePartProps, 'button')
}

// ---------------------------------------------------------------------------------------------
// Heading
// ---------------------------------------------------------------------------------------------

export interface WeekCalendarHeadingState {}

export interface WeekCalendarHeadingProps extends PartProps<WeekCalendarHeadingState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * The name of the visible month, for example "November 2026", and the label of the grid. It is a
 * polite live region, so a screen reader announces a new month.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarHeading(props: WeekCalendarHeadingProps) {
  const instance = useWeekCalendarInstance()
  const model = useSelect(instance, selectWeekCalendarModel)
  const part = withDefaultChildren(props, () => getWeekCalendarHeadingLabel(model()))
  return usePart(instance, 'heading', part as UsePartProps, 'h2')
}

// ---------------------------------------------------------------------------------------------
// Grid
// ---------------------------------------------------------------------------------------------

const sameWeekdays = (a: CalendarWeekday[], b: CalendarWeekday[]) =>
  a.length === b.length &&
  a.every(
    (weekday, i) =>
      weekday.index === b[i].index &&
      weekday.long === b[i].long &&
      weekday.short === b[i].short &&
      weekday.narrow === b[i].narrow,
  )

const sameWeek = (a: WeekCalendarGridWeek, b: WeekCalendarGridWeek) =>
  a.week.start === b.week.start &&
  a.week.end === b.week.end &&
  a.week.week === b.week.week &&
  a.week.weekYear === b.week.weekYear &&
  a.number === b.number &&
  a.days.length === b.days.length &&
  a.days.every(
    (day, i) =>
      day.date === b.days[i].date &&
      day.day === b.days[i].day &&
      day.outsideMonth === b.days[i].outsideMonth,
  )

const sameWeeks = (a: WeekCalendarGridWeek[], b: WeekCalendarGridWeek[]) =>
  a.length === b.length && a.every((week, i) => sameWeek(week, b[i]))

export interface WeekCalendarGridState {
  /** The month of the grid, `YYYY-MM`. */
  month: string
}

export interface WeekCalendarGridProps extends Omit<PartProps<WeekCalendarGridState>, 'children'> {
  /**
   * The content, or a function of the month's weeks and weekdays. The function is called once
   * with a live object: its `weeks`, `weekdays`, `month` and `label` follow the visible month.
   */
  children?: JSX.Element | ((grid: WeekCalendarGridData) => JSX.Element) | undefined
  [attribute: string]: any
}

/**
 * The grid of the visible month, one row per week. Its children are a function of the month:
 * `weeks` (each week with its number and days), `weekdays` (the header cells, starting with the
 * first day of the week), `month` and `label`.
 * Renders a `<table>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarGrid(props: WeekCalendarGridProps) {
  const instance = useWeekCalendarInstance()
  const model = useSelect(instance, selectWeekCalendarModel)
  const grid = createMemo(() => getWeekCalendarGridData(model()))
  const month = createMemo(() => grid().month)
  const label = createMemo(() => grid().label)
  const weeks = createMemo(() => grid().weeks, { equals: sameWeeks })
  const weekdays = createMemo(() => grid().weekdays, { equals: sameWeekdays })
  const view: WeekCalendarGridData = {
    get month() {
      return month()
    },
    get label() {
      return label()
    },
    get weeks() {
      return weeks()
    },
    get weekdays() {
      return weekdays()
    },
  }
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    partKey: createUniqueId(),
    get children() {
      const child = children()
      // A function without parameters is an accessor of JSX, not a function of the grid.
      if (typeof child === 'function' && child.length > 0) {
        return untrack(() => (child as (grid: WeekCalendarGridData) => JSX.Element)(view))
      }
      return child
    },
  })
  return createComponent(WeekCalendarGridContextProvider, {
    value: {
      get month() {
        return month()
      },
    },
    get children() {
      return usePart(instance, 'grid', part as UsePartProps, 'table')
    },
  })
}

// ---------------------------------------------------------------------------------------------
// Header cells
// ---------------------------------------------------------------------------------------------

/**
 * The header of a grid: the row of weekday names.
 * Renders a `<thead>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarGridHeader(props: CalendarGridHeaderProps) {
  return calendarSection(WeekCalendarContext, 'gridHeader', props, 'thead')
}

/**
 * The body of a grid: the rows of weeks.
 * Renders a `<tbody>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarGridBody(props: CalendarGridBodyProps) {
  return calendarSection(WeekCalendarContext, 'gridBody', props, 'tbody')
}

/**
 * A row of a grid: the weekday names in the header.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarGridRow(props: CalendarGridRowProps) {
  return calendarSection(WeekCalendarContext, 'gridRow', props, 'tr')
}

export interface WeekCalendarWeekNumberHeaderCellState {}

export interface WeekCalendarWeekNumberHeaderCellProps extends PartProps<WeekCalendarWeekNumberHeaderCellState> {
  [attribute: string]: any
}

/**
 * The header of the week number column, named "Week number". Its children are the visible text.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarWeekNumberHeaderCell(props: WeekCalendarWeekNumberHeaderCellProps) {
  return usePart(useWeekCalendarInstance(), 'weekNumberHeaderCell', props as UsePartProps, 'th')
}

export interface WeekCalendarHeaderCellState {}

export interface WeekCalendarHeaderCellProps extends PartProps<WeekCalendarHeaderCellState> {
  /** The weekday of the column: 0 is Sunday, 6 is Saturday. `weekdays[n].index` of the grid. */
  weekday: number
  [attribute: string]: any
}

/**
 * The name of a weekday above its column. `abbr` and `aria-label` are the long name.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarHeaderCell(props: WeekCalendarHeaderCellProps) {
  const instance = useWeekCalendarInstance()
  const model = useSelect(instance, selectWeekCalendarModel)
  const part = withDefaultChildren(props, () => getWeekCalendarWeekdayLabel(model(), props.weekday))
  return usePart(
    instance,
    'headerCell',
    merge(part, { partKey: createUniqueId() }) as UsePartProps,
    'th',
  )
}

// ---------------------------------------------------------------------------------------------
// Row and WeekNumber
// ---------------------------------------------------------------------------------------------

export interface WeekCalendarRowState extends WeekRowPartState {}

export interface WeekCalendarRowProps extends PartProps<WeekCalendarRowState> {
  /** The week's first day, `week.start` of one of the grid's `weeks`. */
  value: DateString
  [attribute: string]: any
}

/**
 * A week, and the thing chosen: the roving tab stop, `aria-selected` and the week's name are on
 * the row. A click anywhere in it, Enter or Space chooses the week.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarRow(props: WeekCalendarRowProps) {
  const instance = useWeekCalendarInstance()
  const grid = useWeekCalendarGridContext()
  const part = merge(props, {
    partKey: createUniqueId(),
    get gridMonth() {
      return grid?.month
    },
  })
  return createComponent(WeekCalendarRowContextProvider, {
    value: {
      get value() {
        return props.value
      },
    },
    get children() {
      return usePart(instance, 'row', part as UsePartProps, 'tr')
    },
  })
}

export interface WeekCalendarWeekNumberState extends WeekRowPartState {}

export interface WeekCalendarWeekNumberProps extends PartProps<WeekCalendarWeekNumberState> {
  [attribute: string]: any
}

/**
 * The number of the row's week, in the locale's digits, as the row's header. Named "Week 46".
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarWeekNumber(props: WeekCalendarWeekNumberProps) {
  const instance = useWeekCalendarInstance()
  const model = useSelect(instance, selectWeekCalendarModel)
  const row = useWeekCalendarRowContext()
  const part = withDefaultChildren(props, () =>
    getWeekCalendarWeekNumberLabel(model(), row?.value as DateString | undefined),
  )
  return usePart(
    instance,
    'weekNumber',
    merge(part, {
      partKey: createUniqueId(),
      get rowValue() {
        return row?.value
      },
    }) as UsePartProps,
    'th',
  )
}

// ---------------------------------------------------------------------------------------------
// Cell and Day
// ---------------------------------------------------------------------------------------------

export interface WeekCalendarCellState extends WeekCellPartState {}

export interface WeekCalendarCellProps extends PartProps<WeekCalendarCellState> {
  /** The date of the cell, `'2026-11-08'`. A day of the grid's `weeks`. */
  date: DateString
  [attribute: string]: any
}

/**
 * A day of a week, named by its full date. It is not focusable and carries no `aria-selected`:
 * the row holds focus and the selection. Put a `WeekCalendar.Day` inside for styling.
 * Renders a `<td>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarCell(props: WeekCalendarCellProps) {
  const instance = useWeekCalendarInstance()
  const grid = useWeekCalendarGridContext()
  const row = useWeekCalendarRowContext()
  const part = merge(props, {
    partKey: createUniqueId(),
    get gridMonth() {
      return grid?.month
    },
    get rowValue() {
      return row?.value
    },
  })
  return createComponent(WeekCalendarCellContextProvider, {
    value: {
      get date() {
        return props.date
      },
    },
    get children() {
      return usePart(instance, 'cell', part as UsePartProps, 'td')
    },
  })
}

export interface WeekCalendarDayState extends WeekCellPartState {}

export interface WeekCalendarDayProps extends PartProps<WeekCalendarDayState> {
  [attribute: string]: any
}

/**
 * The content of a `WeekCalendar.Cell`: the day number in the locale's digits, for styling. It
 * carries the same `data-*` attributes as the cell.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export function WeekCalendarDay(props: WeekCalendarDayProps) {
  const instance = useWeekCalendarInstance()
  const model = useSelect(instance, selectWeekCalendarModel)
  const grid = useWeekCalendarGridContext()
  const row = useWeekCalendarRowContext()
  const cell = useWeekCalendarCellContext()
  const part = withDefaultChildren(props, () => getWeekCalendarDayLabel(model(), cell.date))
  return usePart(
    instance,
    'day',
    merge(part, {
      partKey: createUniqueId(),
      get date() {
        return cell.date
      },
      get gridMonth() {
        return grid?.month
      },
      get rowValue() {
        return row?.value
      },
    }) as UsePartProps,
    'span',
  )
}
