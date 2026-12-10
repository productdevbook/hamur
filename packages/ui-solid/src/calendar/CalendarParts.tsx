import {
  createComponent,
  createMemo,
  createUniqueId,
  merge,
  omit,
  untrack,
  useContext,
} from 'solid-js'
import type { Context } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { formatDayNumber, getCalendarPeriodText, getWeekdayName, parseDate } from '@hamur/ui-core'
import type {
  CalendarDayPartState,
  CalendarGrid as CalendarGridData,
  CalendarGridDay,
  CalendarMonthGridData,
  CalendarPeriodPartState,
  CalendarView,
  CalendarWeekday,
  CalendarYearGridData,
  DateString,
  MonthString,
  YearString,
} from '@hamur/ui-core'
import {
  getCalendarGridData,
  getCalendarHeadingLabel,
  getCalendarMonthGridData,
  getCalendarYearGridData,
  isCalendarViewShown,
} from '@hamur/ui-dom/calendar-primitive'
import { resolveCalendarCellUnit } from '@hamur/ui-dom/calendar'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { ATTRS, Element } from '../internals/Element'
import type { PartProps } from '../internals/Element'
import {
  CalendarContext,
  selectCalendarLocale,
  selectCalendarModel,
  useCalendarInstance,
} from '../internals/calendar'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import {
  CalendarCellContextProvider,
  CalendarGridContextProvider,
  useCalendarCellContext,
  useCalendarGridContext,
  useOptionalCalendarCellContext,
} from './context'

const EMPTY_STATE = {}

/** GridHeader, GridBody and GridRow: a keyed slot of the calendar they are in, a plain element outside one. */
export function calendarSection(
  context: Context<AnyInstance | null>,
  slot: string,
  props: PartProps<object>,
  tag: string,
) {
  const instance = useContext(context)
  if (!instance) {
    return <Element tag={tag} state={EMPTY_STATE} part={props} props={() => [ATTRS]} />
  }
  return usePart(instance, slot, merge(props, { partKey: createUniqueId() }) as UsePartProps, tag)
}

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

export interface CalendarPrevButtonState {
  /** Whether there is no earlier month to show. */
  disabled: boolean
}

export interface CalendarPrevButtonProps extends PartProps<CalendarPrevButtonState> {
  [attribute: string]: any
}

export interface CalendarNextButtonState {
  /** Whether there is no later month to show. */
  disabled: boolean
}

export interface CalendarNextButtonProps extends PartProps<CalendarNextButtonState> {
  [attribute: string]: any
}

function NavButton(props: CalendarPrevButtonProps, slot: 'prevButton' | 'nextButton') {
  return usePart(useCalendarInstance(), slot, props as UsePartProps, 'button')
}

/**
 * Shows the previous page: month(s) in the day view, year(s) in the month view, a page of years in
 * the year view. It is `aria-disabled`, not `disabled`, at the `min` bound, so it
 * keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarPrevButton(props: CalendarPrevButtonProps) {
  return NavButton(props, 'prevButton')
}

/**
 * Shows the next page: month(s) in the day view, year(s) in the month view, a page of years in the
 * year view. It is `aria-disabled`, not `disabled`, at the `max` bound, so it
 * keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarNextButton(props: CalendarNextButtonProps) {
  return NavButton(props, 'nextButton')
}

// ---------------------------------------------------------------------------------------------
// Heading
// ---------------------------------------------------------------------------------------------

export interface CalendarHeadingState {}

export interface CalendarHeadingProps extends PartProps<CalendarHeadingState> {
  id?: string | undefined
  /**
   * Which of the visible months this heading names: 0 is the first. Only the first one is a live
   * region.
   * @default 0
   */
  offset?: number | undefined
  [attribute: string]: any
}

/**
 * The name of a visible month, for example "November 2026". The first one is a polite live
 * region, so a screen reader announces the new month, and each names the grid of its month.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarHeading(props: CalendarHeadingProps) {
  const instance = useCalendarInstance()
  const model = useSelect(instance, selectCalendarModel)
  const part = withDefaultChildren(props, () => getCalendarHeadingLabel(model(), props.offset ?? 0))
  return usePart(
    instance,
    'heading',
    merge(part, { partKey: createUniqueId() }) as UsePartProps,
    'h2',
  )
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

const NO_DAY_GRID: CalendarGridData = {
  month: '' as MonthString,
  label: '',
  weeks: [],
  weekdays: [],
}

/**
 * A grid's function child is called once, untracked, with the live `view`; any other child is
 * rendered as given, where the grid's context is in place.
 */
function gridChildren(props: { children?: unknown }, view: object) {
  return {
    get children() {
      const child = props.children
      // A function without parameters is an accessor of JSX (as Solid's `children` helper reads
      // it), not a function of the grid.
      if (typeof child === 'function' && child.length > 0) {
        return untrack(() => (child as (grid: object) => JSX.Element)(view))
      }
      return child
    },
  }
}

const sameDay = (a: CalendarGridDay, b: CalendarGridDay) =>
  a.date === b.date && a.day === b.day && a.outsideMonth === b.outsideMonth && a.hidden === b.hidden

const sameWeeks = (a: CalendarGridDay[][], b: CalendarGridDay[][]) =>
  a.length === b.length &&
  a.every((week, i) => week.length === b[i].length && week.every((day, j) => sameDay(day, b[i][j])))

export interface CalendarGridState {
  /** The month of the grid, `YYYY-MM`. */
  month: string
}

export interface CalendarGridProps extends Omit<PartProps<CalendarGridState>, 'children'> {
  /**
   * Which of the visible months this grid shows: 0 is the first.
   * @default 0
   */
  offset?: number | undefined
  /**
   * The content, or a function of the month's weeks and weekdays. The function is called once
   * with a live object: its `weeks`, `weekdays`, `month` and `label` follow the visible month.
   */
  children?: JSX.Element | ((grid: CalendarGridData) => JSX.Element) | undefined
  [attribute: string]: any
}

/**
 * The grid of one month. Its children are a function of the month: `weeks` (the days of each
 * week), `weekdays` (the header cells, starting with the first day of the week), `month` and
 * `label`. It renders only while the day view is shown.
 * Renders a `<table>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarGrid(props: CalendarGridProps) {
  const instance = useCalendarInstance()
  const model = useSelect(instance, selectCalendarModel)
  const offset = () => props.offset ?? 0
  const grid = createMemo(() =>
    isCalendarViewShown(model(), 'day') ? getCalendarGridData(model(), offset()) : NO_DAY_GRID,
  )
  const month = createMemo(() => grid().month)
  const label = createMemo(() => grid().label)
  // The grid is computed again on every update; the weeks only change with the month, so a
  // `<For>` over them keeps its rows.
  const weeks = createMemo(() => grid().weeks, { equals: sameWeeks })
  const weekdays = createMemo(() => grid().weekdays, { equals: sameWeekdays })
  const view: CalendarGridData = {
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
  const part = merge(omit(props, 'children'), gridChildren(props, view), {
    partKey: createUniqueId(),
  })
  return createComponent(CalendarGridContextProvider, {
    value: {
      unit: 'day',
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
// Sections and rows
// ---------------------------------------------------------------------------------------------

export interface CalendarGridHeaderState {}
export interface CalendarGridHeaderProps extends PartProps<CalendarGridHeaderState> {
  [attribute: string]: any
}

/**
 * The header of a grid: the row of weekday names.
 * Renders a `<thead>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarGridHeader(props: CalendarGridHeaderProps) {
  return calendarSection(CalendarContext, 'gridHeader', props, 'thead')
}

export interface CalendarGridBodyState {}
export interface CalendarGridBodyProps extends PartProps<CalendarGridBodyState> {
  [attribute: string]: any
}

/**
 * The body of a grid: the rows of weeks.
 * Renders a `<tbody>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarGridBody(props: CalendarGridBodyProps) {
  return calendarSection(CalendarContext, 'gridBody', props, 'tbody')
}

export interface CalendarGridRowState {}
export interface CalendarGridRowProps extends PartProps<CalendarGridRowState> {
  [attribute: string]: any
}

/**
 * A row of a grid: a week, or the weekday names in the header.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarGridRow(props: CalendarGridRowProps) {
  return calendarSection(CalendarContext, 'gridRow', props, 'tr')
}

// ---------------------------------------------------------------------------------------------
// Header cell
// ---------------------------------------------------------------------------------------------

export interface CalendarHeaderCellState {}

export interface CalendarHeaderCellProps extends PartProps<CalendarHeaderCellState> {
  /** The weekday of the column: 0 is Sunday, 6 is Saturday. `weekdays[n].index` of the grid. */
  weekday: number
  [attribute: string]: any
}

/**
 * The name of a weekday above its column. `abbr` is the long name.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarHeaderCell(props: CalendarHeaderCellProps) {
  const instance = useCalendarInstance()
  const locale = useSelect(instance, selectCalendarLocale)
  const part = withDefaultChildren(props, () => getWeekdayName(locale(), props.weekday, 'short'))
  return usePart(
    instance,
    'headerCell',
    merge(part, { partKey: createUniqueId() }) as UsePartProps,
    'th',
  )
}

// ---------------------------------------------------------------------------------------------
// Cell and Day
// ---------------------------------------------------------------------------------------------

type CellUnit = ReturnType<typeof resolveCalendarCellUnit>

const sameCellUnit = (a: CellUnit, b: CellUnit) =>
  a === b || (a !== null && b !== null && a.unit === b.unit && a.value === b.value)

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
  [attribute: string]: any
}

/**
 * A cell of a grid, and the focus holder of its date, month or year: it holds the roving tab
 * stop, carries the selection (`aria-selected`) and the value's name, and is pressed by a click,
 * Enter or Space. It takes exactly one of `date`, `month` and `year`, the unit of its grid.
 * Renders a `<td>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarCell(props: CalendarCellProps) {
  const instance = useCalendarInstance()
  const grid = useCalendarGridContext()
  const resolved = createMemo(
    () =>
      resolveCalendarCellUnit(
        { date: props.date, month: props.month, year: props.year },
        grid.unit,
        undefined,
        false,
      ),
    { equals: sameCellUnit },
  )
  const part = merge(props, {
    partKey: createUniqueId(),
    get gridUnit() {
      return grid.unit
    },
    get gridMonth() {
      return grid.month
    },
  })
  return createComponent(CalendarCellContextProvider, {
    value: {
      get date() {
        return resolved()?.value ?? ''
      },
      get unit() {
        return resolved()?.unit ?? null
      },
    },
    get children() {
      return usePart(instance, 'cell', part as UsePartProps, 'td')
    },
  })
}

export interface CalendarDayState extends CalendarDayPartState {}

export interface CalendarDayProps extends PartProps<CalendarDayState> {
  [attribute: string]: any
}

/**
 * The visible content of a date, inside a `Calendar.Cell`: the day number by default. It is
 * presentational (the cell is the focus holder) and carries the same state attributes for
 * styling. Renders nothing for a hidden duplicate of another visible month.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarDay(props: CalendarDayProps) {
  const instance = useCalendarInstance()
  const locale = useSelect(instance, selectCalendarLocale)
  const grid = useCalendarGridContext()
  const cell = useCalendarCellContext()
  const part = withDefaultChildren(props, () =>
    formatDayNumber(locale(), parseDate(cell.date)?.day ?? 0),
  )
  return usePart(
    instance,
    'day',
    merge(part, {
      partKey: createUniqueId(),
      get date() {
        return cell.date
      },
      get gridMonth() {
        return grid.month
      },
    }) as UsePartProps,
    'span',
  )
}

// ---------------------------------------------------------------------------------------------
// ViewTrigger
// ---------------------------------------------------------------------------------------------

export interface CalendarViewTriggerState {
  /** The view shown. */
  view: CalendarView
  /** Whether the calendar is disabled. */
  disabled: boolean
}

export interface CalendarViewTriggerProps extends PartProps<CalendarViewTriggerState> {
  [attribute: string]: any
}

/**
 * Shows the next coarser view, and from the coarsest the finest: day, month, year. It is named by
 * the heading and what a press shows ("November 2026, choose month"). It renders nothing in a
 * year calendar.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarViewTrigger(props: CalendarViewTriggerProps) {
  return usePart(useCalendarInstance(), 'viewTrigger', props as UsePartProps, 'button')
}

// ---------------------------------------------------------------------------------------------
// MonthGrid and YearGrid
// ---------------------------------------------------------------------------------------------

const sameEntries = <Entry extends object>(a: Entry[][], b: Entry[][]) =>
  a.length === b.length &&
  a.every(
    (row, i) =>
      row.length === b[i].length &&
      row.every((entry, j) =>
        (Object.keys(entry) as (keyof Entry)[]).every((key) => entry[key] === b[i][j][key]),
      ),
  )

const MONTH_GRID_CONTEXT = { unit: 'month' as const, month: '' }
const YEAR_GRID_CONTEXT = { unit: 'year' as const, month: '' }
const NO_MONTH_GRID: CalendarMonthGridData = { year: '' as YearString, label: '', rows: [] }
const NO_YEAR_GRID: CalendarYearGridData = {
  first: '' as YearString,
  last: '' as YearString,
  label: '',
  rows: [],
}

export interface CalendarMonthGridState {
  /** The year of the grid, `YYYY`. */
  year: string
}

export interface CalendarMonthGridProps extends Omit<
  PartProps<CalendarMonthGridState>,
  'children'
> {
  /**
   * Which of the visible years this grid shows: 0 is the first.
   * @default 0
   */
  offset?: number | undefined
  /**
   * The content, or a function of the year's rows of months. The function is called once with a
   * live object: its `rows`, `year` and `label` follow the visible year.
   */
  children?: JSX.Element | ((grid: CalendarMonthGridData) => JSX.Element) | undefined
  [attribute: string]: any
}

/**
 * The grid of the months of one year. Its children are a function of the year: `rows` (the
 * months of each row, `columns` long), `year` and `label`. It renders only while the month view
 * is shown, and never in a year calendar.
 * Renders a `<table>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarMonthGrid(props: CalendarMonthGridProps) {
  const instance = useCalendarInstance()
  const model = useSelect(instance, selectCalendarModel)
  const offset = () => props.offset ?? 0
  const grid = createMemo(() =>
    isCalendarViewShown(model(), 'month')
      ? getCalendarMonthGridData(model(), offset())
      : NO_MONTH_GRID,
  )
  const year = createMemo(() => grid().year)
  const label = createMemo(() => grid().label)
  const rows = createMemo(() => grid().rows, { equals: sameEntries })
  const view: CalendarMonthGridData = {
    get year() {
      return year()
    },
    get label() {
      return label()
    },
    get rows() {
      return rows()
    },
  }
  const part = merge(omit(props, 'children'), gridChildren(props, view), {
    partKey: createUniqueId(),
  })
  return createComponent(CalendarGridContextProvider, {
    value: MONTH_GRID_CONTEXT,
    get children() {
      return usePart(instance, 'monthGrid', part as UsePartProps, 'table')
    },
  })
}

export interface CalendarYearGridState {
  /** The first year of the page, `YYYY`. */
  first: string
  /** The last year of the page, `YYYY`. */
  last: string
}

export interface CalendarYearGridProps extends Omit<PartProps<CalendarYearGridState>, 'children'> {
  /**
   * Which of the visible pages this grid shows: 0 is the first.
   * @default 0
   */
  offset?: number | undefined
  /**
   * The content, or a function of the page's rows of years. The function is called once with a
   * live object: its `rows`, `first`, `last` and `label` follow the shown page.
   */
  children?: JSX.Element | ((grid: CalendarYearGridData) => JSX.Element) | undefined
  [attribute: string]: any
}

/**
 * The grid of one page of years. Its children are a function of the page: `rows` (the years of
 * each row, `columns` long), `first`, `last` and `label`. It renders only while the year view is
 * shown.
 * Renders a `<table>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarYearGrid(props: CalendarYearGridProps) {
  const instance = useCalendarInstance()
  const model = useSelect(instance, selectCalendarModel)
  const offset = () => props.offset ?? 0
  const grid = createMemo(() =>
    isCalendarViewShown(model(), 'year')
      ? getCalendarYearGridData(model(), offset())
      : NO_YEAR_GRID,
  )
  const first = createMemo(() => grid().first)
  const last = createMemo(() => grid().last)
  const label = createMemo(() => grid().label)
  const rows = createMemo(() => grid().rows, { equals: sameEntries })
  const view: CalendarYearGridData = {
    get first() {
      return first()
    },
    get last() {
      return last()
    },
    get label() {
      return label()
    },
    get rows() {
      return rows()
    },
  }
  const part = merge(omit(props, 'children'), gridChildren(props, view), {
    partKey: createUniqueId(),
  })
  return createComponent(CalendarGridContextProvider, {
    value: YEAR_GRID_CONTEXT,
    get children() {
      return usePart(instance, 'yearGrid', part as UsePartProps, 'table')
    },
  })
}

// ---------------------------------------------------------------------------------------------
// Month and Year
// ---------------------------------------------------------------------------------------------

function PeriodContent(
  props: PartProps<CalendarPeriodPartState> & Record<string, any>,
  unit: 'month' | 'year',
) {
  const instance = useCalendarInstance()
  const locale = useSelect(instance, selectCalendarLocale)
  const cell = useOptionalCalendarCellContext()
  const part = withDefaultChildren(props, () =>
    cell?.unit === unit && cell.date ? getCalendarPeriodText(locale(), unit, cell.date) : null,
  )
  return usePart(
    instance,
    unit,
    merge(part, {
      partKey: createUniqueId(),
      get cellUnit() {
        return cell?.unit ?? undefined
      },
      get cellValue() {
        return cell?.date
      },
    }) as UsePartProps,
    'span',
  )
}

export interface CalendarMonthState extends CalendarPeriodPartState {}

export interface CalendarMonthProps extends PartProps<CalendarMonthState> {
  [attribute: string]: any
}

/**
 * The content of a month `Calendar.Cell`: the short month name, for styling. It is presentational
 * (no role, no tab stop): the cell holds focus and the state. It carries the same `data-*`
 * attributes as the cell, and none inside a Cell of another unit.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarMonth(props: CalendarMonthProps) {
  return PeriodContent(props, 'month')
}

export interface CalendarYearState extends CalendarPeriodPartState {}

export interface CalendarYearProps extends PartProps<CalendarYearState> {
  [attribute: string]: any
}

/**
 * The content of a year `Calendar.Cell`: the year in the locale's digits, for styling. It is
 * presentational (no role, no tab stop): the cell holds focus and the state. It carries the same
 * `data-*` attributes as the cell, and none inside a Cell of another unit.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export function CalendarYear(props: CalendarYearProps) {
  return PeriodContent(props, 'year')
}
