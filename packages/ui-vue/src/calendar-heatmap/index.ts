import { createTextVNode } from 'vue'
import type { VNode } from 'vue'
import {
  getCalendarHeatmapLayout,
  getCalendarHeatmapLegend,
  getCalendarHeatmapMonthText,
  getCalendarHeatmapWeekdayText,
} from '@hamur/ui-core'
import type {
  CalendarHeatmapActiveDay as CalendarHeatmapActiveDayData,
  CalendarHeatmapCellState,
  CalendarHeatmapLayout,
  CalendarHeatmapOrientation,
  ChangeEventDetails,
  MonthString,
} from '@hamur/ui-core'
import {
  calendarHeatmapModel,
  calendarHeatmapPrimitive,
  calendarHeatmapStatus,
  calendarHeatmapTags,
  getCalendarHeatmapActiveDayData,
} from '@hamur/ui-dom/calendar-heatmap'
import { keyed, stateSlot } from '../calendar-primitive'
import { useDirection } from '../direction'
import { createParts, useOption, usePart } from '../primitive'
import type { Parts, PartLife, RootCapability } from '../primitive'

export type {
  CalendarHeatmapData,
  CalendarHeatmapDay,
  CalendarHeatmapGetAriaValueText,
  CalendarHeatmapGetLevel,
  CalendarHeatmapLabels,
  CalendarHeatmapLayout,
  CalendarHeatmapMonth,
  CalendarHeatmapOrientation,
  CalendarHeatmapRootState,
  CalendarHeatmapRow,
  CalendarHeatmapSelectionMode,
  CalendarHeatmapWeek,
  CalendarHeatmapWeekday,
} from '@hamur/ui-core'
export type { CalendarHeatmapActiveDayData, CalendarHeatmapCellState }

export type CalendarHeatmapRootChangeEventReason = 'pointer' | 'keyboard'
export type CalendarHeatmapRootChangeEventDetails =
  ChangeEventDetails<CalendarHeatmapRootChangeEventReason>

export interface CalendarHeatmapGridState {
  /** Weeks as columns or as rows. */
  orientation: CalendarHeatmapOrientation
}
export interface CalendarHeatmapMonthHeaderState {
  /** The month, `YYYY-MM`. */
  month: MonthString
}
export interface CalendarHeatmapWeekdayHeaderState {
  /** The weekday: 0 is Sunday, 6 is Saturday. */
  weekday: number
  /** Whether the weekday is a weekend day in the locale. */
  weekend: boolean
}
export interface CalendarHeatmapLegendItemState {
  /** The level of the item. */
  level: number
}
export interface CalendarHeatmapActiveDayState {
  /** The day shown, `null` while no day is hovered or focused. */
  day: CalendarHeatmapActiveDayData | null
}

const selectModel = (state: unknown, options: unknown) => calendarHeatmapModel(state, options)
const selectStatus = (state: unknown, options: unknown) => calendarHeatmapStatus(state, options)

const text = (value: string | null | undefined) =>
  (value ? [createTextVNode(value)] : []) as unknown as VNode[]

/** The Root takes the text direction and renders the status region as its last child. */
const root: RootCapability = {
  props: {},
  before() {
    const direction = useDirection()
    return () => ({ direction: direction.value })
  },
  setup(instance) {
    const status = usePart(instance, 'status', 'span')
    const statusText = useOption(instance, selectStatus)
    return {
      attrs: (rest) => rest,
      after: () => [],
      end: () => [status({}, {}, () => text(statusText.value)) as VNode],
    }
  },
}

const gridLife: PartLife<{}, { default?: (layout: CalendarHeatmapLayout) => VNode[] }> = (
  instance,
) => {
  const model = useOption(instance, selectModel)
  return {
    children: (slot) =>
      slot && (() => (slot as unknown as (layout: CalendarHeatmapLayout) => VNode[])(getCalendarHeatmapLayout(model.value))),
  }
}

const keyedLife: PartLife = (_instance, props) => ({ props: keyed(props), children: stateSlot as never })

/** A keyed part whose content without a slot is a text of the model. */
const textLife =
  (read: (model: ReturnType<typeof selectModel>, props: Record<string, unknown>) => string): PartLife =>
  (instance, props) => {
    const model = useOption(instance, selectModel)
    return {
      props: keyed(props),
      children: (slot) => (slot ? (stateSlot(slot) as never) : () => text(read(model.value, props))),
    }
  }

const activeDayLife: PartLife<{}, { default?: (day: CalendarHeatmapActiveDayData | null) => VNode[] }> = (
  instance,
) => {
  const day = useOption(instance, getCalendarHeatmapActiveDayData)
  return {
    children: (slot) => () =>
      slot
        ? (slot as unknown as (day: CalendarHeatmapActiveDayData | null) => VNode[])(day.value)
        : text(day.value?.text),
  }
}

const lives = {
  grid: gridLife,
  gridHeader: keyedLife,
  gridBody: keyedLife,
  gridRow: keyedLife,
  cornerCell: keyedLife,
  cell: keyedLife,
  monthHeader: textLife((model, props) =>
    getCalendarHeatmapMonthText(model, props.month as string | undefined),
  ),
  weekdayHeader: textLife((model, props) =>
    getCalendarHeatmapWeekdayText(model, props.weekday as number | undefined),
  ),
  legendItem: textLife(
    (model, props) => getCalendarHeatmapLegend(model)[props.level as number]?.text ?? '',
  ),
  activeDay: activeDayLife,
}

/** The parts of a CalendarHeatmap, written out so that a declaration file names them. */
export type CalendarHeatmapParts = Parts<
  typeof calendarHeatmapPrimitive,
  Omit<typeof calendarHeatmapTags, 'status'>,
  {},
  typeof lives
>

const parts: CalendarHeatmapParts = createParts(
  calendarHeatmapPrimitive,
  {
    root: calendarHeatmapTags.root,
    viewport: calendarHeatmapTags.viewport,
    grid: calendarHeatmapTags.grid,
    caption: calendarHeatmapTags.caption,
    gridHeader: calendarHeatmapTags.gridHeader,
    gridBody: calendarHeatmapTags.gridBody,
    gridRow: calendarHeatmapTags.gridRow,
    monthHeader: calendarHeatmapTags.monthHeader,
    weekdayHeader: calendarHeatmapTags.weekdayHeader,
    cornerCell: calendarHeatmapTags.cornerCell,
    cell: calendarHeatmapTags.cell,
    legend: calendarHeatmapTags.legend,
    legendItem: calendarHeatmapTags.legendItem,
    activeDay: calendarHeatmapTags.activeDay,
  },
  root,
  lives,
)

/**
 * Groups all parts of the calendar heatmap: a range of days in week columns, each day's value
 * mapped to a level. Renders a `<div>` element.
 */
export const CalendarHeatmapRoot = parts.Root
/** The scroll container of the grid; it scrolls the range's end into view. Renders a `<div>` element. */
export const CalendarHeatmapViewport = parts.Viewport
/**
 * The grid of days; its default slot gets the layout: `weeks`, `months`, `weekdays` and `rows`.
 * Renders a `<table>` element.
 */
export const CalendarHeatmapGrid = parts.Grid
/** The visible name of the grid. Renders a `<caption>` element. */
export const CalendarHeatmapCaption = parts.Caption
/** The header rows of the grid. Renders a `<thead>` element. */
export const CalendarHeatmapGridHeader = parts.GridHeader
/** The body of the grid. Renders a `<tbody>` element. */
export const CalendarHeatmapGridBody = parts.GridBody
/** A row of the grid. Renders a `<tr>` element. */
export const CalendarHeatmapGridRow = parts.GridRow
/** The header of a month, its short name shown. Renders a `<th>` element. */
export const CalendarHeatmapMonthHeader = parts.MonthHeader
/** The header of a weekday, its short name shown. Renders a `<th>` element. */
export const CalendarHeatmapWeekdayHeader = parts.WeekdayHeader
/** The cell where the header row and column meet. Renders a `<td>` element. */
export const CalendarHeatmapCornerCell = parts.CornerCell
/** A day, named by its value and full date. Renders a `<td>` element. */
export const CalendarHeatmapCell = parts.Cell
/** The legend of the levels. Renders a `<div>` element. */
export const CalendarHeatmapLegend = parts.Legend
/** A level of the legend, the values it covers shown. Renders a `<span>` element. */
export const CalendarHeatmapLegendItem = parts.LegendItem
/** The hovered or focused day, hidden from assistive technology. Renders a `<div>` element. */
export const CalendarHeatmapActiveDay = parts.ActiveDay

export const CalendarHeatmap = {
  Root: CalendarHeatmapRoot,
  Viewport: CalendarHeatmapViewport,
  Grid: CalendarHeatmapGrid,
  Caption: CalendarHeatmapCaption,
  GridHeader: CalendarHeatmapGridHeader,
  GridBody: CalendarHeatmapGridBody,
  GridRow: CalendarHeatmapGridRow,
  MonthHeader: CalendarHeatmapMonthHeader,
  WeekdayHeader: CalendarHeatmapWeekdayHeader,
  CornerCell: CalendarHeatmapCornerCell,
  Cell: CalendarHeatmapCell,
  Legend: CalendarHeatmapLegend,
  LegendItem: CalendarHeatmapLegendItem,
  ActiveDay: CalendarHeatmapActiveDay,
}
