'use client'
import * as React from 'react'
import type {
  CalendarHeatmapActiveDay as ActiveDayData,
  CalendarHeatmapCellState as CellState,
  CalendarHeatmapData,
  CalendarHeatmapGetAriaValueText,
  CalendarHeatmapGetLevel,
  CalendarHeatmapLabels,
  CalendarHeatmapLayout,
  CalendarHeatmapOrientation,
  CalendarHeatmapRootState as RootState,
  CalendarHeatmapSelectionMode,
  DateRange,
  DateString,
  MonthString,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  calendarHeatmapPrimitive,
  calendarHeatmapStatus,
  calendarHeatmapTags,
  getCalendarHeatmapActiveDayData,
  getCalendarHeatmapGridData,
  getCalendarHeatmapLevelLabel,
  getCalendarHeatmapMonthLabel,
  getCalendarHeatmapWeekdayLabel,
} from '@hamur/ui-dom/calendar-heatmap'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { createParts, instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { RootCapability, UsePartProps } from '../../internals/primitive'

function Status(props: { instance: AnyInstance }) {
  const text = useSelect(props.instance, calendarHeatmapStatus)
  return usePart(props.instance, 'status', { children: text }, 'span')
}

/** The status region as the Root's last child: it renders only with range selection. */
const calendarHeatmapRoot: RootCapability = (instance, _options, props) => ({
  props: {
    ...props,
    children: (
      <React.Fragment>
        {props.children as React.ReactNode}
        <Status instance={instance} />
      </React.Fragment>
    ),
  },
})

const parts = createParts(calendarHeatmapPrimitive, calendarHeatmapTags, calendarHeatmapRoot)
const RootContext = instanceContext(calendarHeatmapPrimitive)
const useCalendarHeatmapInstance = () => useRootInstance(RootContext, 'CalendarHeatmap')
const Root = parts.Root as unknown as React.FC<Record<string, unknown>>

/** The default text of a part, by the prop it reads. */
function useText<Arg>(read: (state: unknown, options: unknown, arg: Arg) => string, arg: Arg) {
  const instance = useCalendarHeatmapInstance()
  const select = React.useCallback(
    (state: unknown, options: unknown) => read(state, options, arg),
    [read, arg],
  )
  return useSelect(instance, select)
}

/** A part rendered once per key: its own `partKey`. */
function useKeyedPart(slot: string, props: object, tag: string) {
  const instance = useCalendarHeatmapInstance()
  const partKey = React.useId()
  return usePart(instance, slot, { ...props, partKey } as UsePartProps, tag)
}

/**
 * Groups all parts of the calendar heatmap: a range of days in week columns, each day's value
 * mapped to a level.
 * Renders a `<div>` element.
 */
export const CalendarHeatmapRoot = function CalendarHeatmapRoot(
  componentProps: CalendarHeatmapRoot.Props,
) {
  return <Root {...(componentProps as object)} direction={useDirection()} />
} as unknown as <Mode extends CalendarHeatmapSelectionMode = 'none'>(
  props: CalendarHeatmapRoot.Props<Mode> & React.RefAttributes<HTMLDivElement>,
) => React.JSX.Element

/**
 * The scroll container of the grid. On mount it scrolls the range's end into view.
 * Renders a `<div>` element.
 */
export const CalendarHeatmapViewport = parts.Viewport as unknown as React.FC<
  CalendarHeatmapViewport.Props & React.RefAttributes<HTMLDivElement>
>

/**
 * The grid of days. Its children are a function of the layout: `weeks`, `months`, `weekdays` and
 * the body's `rows` in the orientation's order.
 * Renders a `<table>` element.
 */
export function CalendarHeatmapGrid(componentProps: CalendarHeatmapGrid.Props) {
  const instance = useCalendarHeatmapInstance()
  const layout = useSelect(instance, getCalendarHeatmapGridData)
  const { children } = componentProps
  return usePart(
    instance,
    'grid',
    {
      ...componentProps,
      children: typeof children === 'function' ? children(layout) : children,
    } as UsePartProps,
    'table',
  )
}

/**
 * The visible name of the grid. While it is rendered it names the grid in place of the default
 * label.
 * Renders a `<caption>` element.
 */
export const CalendarHeatmapCaption = parts.Caption as unknown as React.FC<
  CalendarHeatmapCaption.Props & React.RefAttributes<HTMLTableCaptionElement>
>

/**
 * The header rows of the grid.
 * Renders a `<thead>` element.
 */
export function CalendarHeatmapGridHeader(componentProps: CalendarHeatmapGridHeader.Props) {
  return useKeyedPart('gridHeader', componentProps, 'thead')
}

/**
 * The body of the grid.
 * Renders a `<tbody>` element.
 */
export function CalendarHeatmapGridBody(componentProps: CalendarHeatmapGridBody.Props) {
  return useKeyedPart('gridBody', componentProps, 'tbody')
}

/**
 * A row of the grid.
 * Renders a `<tr>` element.
 */
export function CalendarHeatmapGridRow(componentProps: CalendarHeatmapGridRow.Props) {
  return useKeyedPart('gridRow', componentProps, 'tr')
}

/**
 * The header of a month: the columns of its weeks (horizontal), or the rows (vertical). Shows the
 * short month name; its accessible name is the long one.
 * Renders a `<th>` element.
 */
export function CalendarHeatmapMonthHeader(componentProps: CalendarHeatmapMonthHeader.Props) {
  const text = useText(getCalendarHeatmapMonthLabel, componentProps.month)
  return useKeyedPart(
    'monthHeader',
    { ...componentProps, children: componentProps.children ?? text },
    'th',
  )
}

/**
 * The header of a weekday: its row (horizontal), or its column (vertical). Shows the short
 * weekday name; its accessible name is the long one.
 * Renders a `<th>` element.
 */
export function CalendarHeatmapWeekdayHeader(componentProps: CalendarHeatmapWeekdayHeader.Props) {
  const text = useText(getCalendarHeatmapWeekdayLabel, componentProps.weekday)
  return useKeyedPart(
    'weekdayHeader',
    { ...componentProps, children: componentProps.children ?? text },
    'th',
  )
}

/**
 * The cell where the header row and the header column meet.
 * Renders a `<td>` element.
 */
export function CalendarHeatmapCornerCell(componentProps: CalendarHeatmapCornerCell.Props) {
  return useKeyedPart('cornerCell', componentProps, 'td')
}

/**
 * A day. Named by its value and full date, focusable with the arrow keys, described by the
 * legend item of its level. A day outside the range is an empty cell.
 * Renders a `<td>` element.
 */
export function CalendarHeatmapCell(componentProps: CalendarHeatmapCell.Props) {
  return useKeyedPart('cell', componentProps, 'td')
}

/**
 * The legend of the levels.
 * Renders a `<div>` element.
 */
export const CalendarHeatmapLegend = parts.Legend as unknown as React.FC<
  CalendarHeatmapLegend.Props & React.RefAttributes<HTMLDivElement>
>

/**
 * A level of the legend. Shows the values it covers; the days of its level are described by it.
 * Renders a `<span>` element.
 */
export function CalendarHeatmapLegendItem(componentProps: CalendarHeatmapLegendItem.Props) {
  const text = useText(getCalendarHeatmapLevelLabel, componentProps.level)
  return useKeyedPart(
    'legendItem',
    { ...componentProps, children: componentProps.children ?? text },
    'span',
  )
}

/**
 * The day under the pointer, else the focused day, for a visible readout. Hidden from assistive
 * technology: each day's name already says it.
 * Renders a `<div>` element.
 */
export function CalendarHeatmapActiveDay(componentProps: CalendarHeatmapActiveDay.Props) {
  const instance = useCalendarHeatmapInstance()
  const day = useSelect(instance, getCalendarHeatmapActiveDayData)
  const { children } = componentProps
  return usePart(
    instance,
    'activeDay',
    {
      ...componentProps,
      children: typeof children === 'function' ? children(day) : (children ?? day?.text),
    } as UsePartProps,
    'div',
  )
}

export type CalendarHeatmapRootValue<Mode extends CalendarHeatmapSelectionMode> =
  Mode extends 'range' ? DateRange | null : DateString | null

export interface CalendarHeatmapRootState extends RootState {}

export type CalendarHeatmapRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard
export type CalendarHeatmapRootChangeEventDetails =
  BaseUIChangeEventDetails<CalendarHeatmapRootChangeEventReason>

export interface CalendarHeatmapRootProps<
  Mode extends CalendarHeatmapSelectionMode = CalendarHeatmapSelectionMode,
> extends BaseUIComponentProps<'div', CalendarHeatmapRootState> {
  /**
   * The value of each day, keyed by its date `YYYY-MM-DD`. Days without an entry have no data.
   * @default {}
   */
  data?: CalendarHeatmapData | undefined
  /**
   * The first day shown, `YYYY-MM-DD`. The day after `end` one year earlier when not given.
   */
  start?: string | undefined
  /**
   * The last day shown, `YYYY-MM-DD`. Today when not given.
   */
  end?: string | undefined
  /**
   * The date of today, `YYYY-MM-DD`. Read from the clock after mount when not given.
   */
  today?: string | undefined
  /**
   * The time zone that decides what today is, when `today` is not given.
   */
  timeZone?: string | undefined
  /**
   * The BCP 47 locale of the names, the numbers and the first day of the week.
   * @default 'en-US'
   */
  locale?: string | undefined
  /**
   * The first day of the week, 0 (Sunday) to 6 (Saturday). The locale's when not given.
   */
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
  /**
   * Maps a day's value to its level, `0` to `levels - 1`, replacing the linear mapping to the
   * range's largest value.
   */
  getLevel?: CalendarHeatmapGetLevel | undefined
  /**
   * The text of a day's value in its name. The value in the locale's number format when not given.
   */
  getAriaValueText?: CalendarHeatmapGetAriaValueText | undefined
  /**
   * Whether a day (`single`) or a range of days (`range`) can be selected.
   * @default 'none'
   */
  selectionMode?: Mode | undefined
  /**
   * The selected day, or the selected range with `selectionMode="range"`. Use when controlled.
   */
  value?: CalendarHeatmapRootValue<Mode> | undefined
  /**
   * The selected day or range when the component is initially rendered. Use when uncontrolled.
   * @default null
   */
  defaultValue?: CalendarHeatmapRootValue<Mode> | undefined
  /**
   * Event handler called when the selection changes.
   */
  onValueChange?:
    | ((
        value: CalendarHeatmapRootValue<Mode>,
        eventDetails: CalendarHeatmapRoot.ChangeEventDetails,
      ) => void)
    | undefined
  /**
   * The day that holds the tab stop, and focus while focus is in the grid.
   */
  highlightedDate?: string | null | undefined
  /**
   * Event handler called when the focused day changes; `null` when focus leaves the grid.
   */
  onHighlightChange?: ((date: DateString | null) => void) | undefined
  /**
   * The texts the heatmap adds: the grid's name, a day's name, the legend's and the range
   * announcements.
   */
  labels?: Partial<CalendarHeatmapLabels> | undefined
}

export interface CalendarHeatmapViewportState {
  /** Weeks as columns or as rows. */
  orientation: CalendarHeatmapOrientation
}
export interface CalendarHeatmapViewportProps
  extends BaseUIComponentProps<'div', CalendarHeatmapViewportState> {}

export interface CalendarHeatmapGridState {
  /** Weeks as columns or as rows. */
  orientation: CalendarHeatmapOrientation
}
export interface CalendarHeatmapGridProps
  extends Omit<BaseUIComponentProps<'table', CalendarHeatmapGridState>, 'children'> {
  /**
   * The content, or a function of the layout: `weeks`, `months`, `weekdays` and `rows`.
   */
  children?: React.ReactNode | ((layout: CalendarHeatmapLayout) => React.ReactNode) | undefined
}

export interface CalendarHeatmapPlainState {}
export interface CalendarHeatmapCaptionProps
  extends BaseUIComponentProps<'caption', CalendarHeatmapPlainState> {}
export interface CalendarHeatmapGridHeaderProps
  extends BaseUIComponentProps<'thead', CalendarHeatmapPlainState> {}
export interface CalendarHeatmapGridBodyProps
  extends BaseUIComponentProps<'tbody', CalendarHeatmapPlainState> {}
export interface CalendarHeatmapGridRowProps
  extends BaseUIComponentProps<'tr', CalendarHeatmapPlainState> {}
export interface CalendarHeatmapCornerCellProps
  extends BaseUIComponentProps<'td', CalendarHeatmapPlainState> {}
export interface CalendarHeatmapLegendProps
  extends BaseUIComponentProps<'div', CalendarHeatmapPlainState> {}

export interface CalendarHeatmapMonthHeaderState {
  /** The month, `YYYY-MM`. */
  month: MonthString
}
export interface CalendarHeatmapMonthHeaderProps
  extends BaseUIComponentProps<'th', CalendarHeatmapMonthHeaderState> {
  /**
   * The month of the header, `YYYY-MM`: a month of the layout's `months`.
   */
  month: string
}

export interface CalendarHeatmapWeekdayHeaderState {
  /** The weekday: 0 is Sunday, 6 is Saturday. */
  weekday: number
  /** Whether the weekday is a weekend day in the locale. */
  weekend: boolean
}
export interface CalendarHeatmapWeekdayHeaderProps
  extends BaseUIComponentProps<'th', CalendarHeatmapWeekdayHeaderState> {
  /**
   * The weekday of the header: 0 is Sunday, 6 is Saturday.
   */
  weekday: number
}

export interface CalendarHeatmapCellState extends CellState {}
export interface CalendarHeatmapCellProps
  extends BaseUIComponentProps<'td', CalendarHeatmapCellState> {
  /**
   * The date of the cell, `YYYY-MM-DD`: a day of the layout's `rows`.
   */
  date: string
}

export interface CalendarHeatmapLegendItemState {
  /** The level of the item. */
  level: number
}
export interface CalendarHeatmapLegendItemProps
  extends BaseUIComponentProps<'span', CalendarHeatmapLegendItemState> {
  /**
   * The level of the item, 0 to `levels - 1`.
   */
  level: number
}

export interface CalendarHeatmapActiveDayState {
  /** The day shown, `null` while no day is hovered or focused. */
  day: ActiveDayData | null
}
export interface CalendarHeatmapActiveDayProps
  extends Omit<BaseUIComponentProps<'div', CalendarHeatmapActiveDayState>, 'children'> {
  /**
   * The content, or a function of the day: its `date`, `value`, `level` and `text`, or `null`.
   */
  children?:
    | React.ReactNode
    | ((day: ActiveDayData | null) => React.ReactNode)
    | undefined
}

export namespace CalendarHeatmapRoot {
  export type State = CalendarHeatmapRootState
  export type Props<Mode extends CalendarHeatmapSelectionMode = CalendarHeatmapSelectionMode> =
    CalendarHeatmapRootProps<Mode>
  export type ChangeEventReason = CalendarHeatmapRootChangeEventReason
  export type ChangeEventDetails = CalendarHeatmapRootChangeEventDetails
  export type Labels = CalendarHeatmapLabels
}
export namespace CalendarHeatmapViewport {
  export type State = CalendarHeatmapViewportState
  export type Props = CalendarHeatmapViewportProps
}
export namespace CalendarHeatmapGrid {
  export type State = CalendarHeatmapGridState
  export type Props = CalendarHeatmapGridProps
  export type Layout = CalendarHeatmapLayout
}
export namespace CalendarHeatmapCaption {
  export type State = CalendarHeatmapPlainState
  export type Props = CalendarHeatmapCaptionProps
}
export namespace CalendarHeatmapGridHeader {
  export type State = CalendarHeatmapPlainState
  export type Props = CalendarHeatmapGridHeaderProps
}
export namespace CalendarHeatmapGridBody {
  export type State = CalendarHeatmapPlainState
  export type Props = CalendarHeatmapGridBodyProps
}
export namespace CalendarHeatmapGridRow {
  export type State = CalendarHeatmapPlainState
  export type Props = CalendarHeatmapGridRowProps
}
export namespace CalendarHeatmapMonthHeader {
  export type State = CalendarHeatmapMonthHeaderState
  export type Props = CalendarHeatmapMonthHeaderProps
}
export namespace CalendarHeatmapWeekdayHeader {
  export type State = CalendarHeatmapWeekdayHeaderState
  export type Props = CalendarHeatmapWeekdayHeaderProps
}
export namespace CalendarHeatmapCornerCell {
  export type State = CalendarHeatmapPlainState
  export type Props = CalendarHeatmapCornerCellProps
}
export namespace CalendarHeatmapCell {
  export type State = CalendarHeatmapCellState
  export type Props = CalendarHeatmapCellProps
}
export namespace CalendarHeatmapLegend {
  export type State = CalendarHeatmapPlainState
  export type Props = CalendarHeatmapLegendProps
}
export namespace CalendarHeatmapLegendItem {
  export type State = CalendarHeatmapLegendItemState
  export type Props = CalendarHeatmapLegendItemProps
}
export namespace CalendarHeatmapActiveDay {
  export type State = CalendarHeatmapActiveDayState
  export type Props = CalendarHeatmapActiveDayProps
}
