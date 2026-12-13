import { createComponent, createMemo, createUniqueId, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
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
import { useDirection } from '../direction-provider'
import type { PartProps } from '../internals/Element'
import { createParts, usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { RootCapability, UsePartProps } from '../internals/primitive'

const useInstance = () => useRootInstance(calendarHeatmapPrimitive, 'CalendarHeatmap')

/** The status region, rendered only with range selection. */
function Status(props: { instance: AnyInstance }) {
  const text = useSelect(props.instance, calendarHeatmapStatus)
  return usePart(
    props.instance,
    'status',
    {
      get children() {
        return text()
      },
    },
    'span',
  )
}

/** The status region as the Root's last child. */
const capability: RootCapability = (instance, _options, props) => ({
  props: merge(props, {
    get children() {
      return (state: unknown) => {
        const children = props.children
        return [
          typeof children === 'function' && children.length
            ? (children as (state: unknown) => JSX.Element)(state)
            : (children as JSX.Element),
          createComponent(Status, { instance }),
        ]
      }
    },
  }),
})

const parts = createParts(calendarHeatmapPrimitive, calendarHeatmapTags, capability, () => {
  const direction = useDirection()
  return () => ({ direction: direction() })
}) as unknown as Record<string, (props: Record<string, unknown>) => JSX.Element>

/**
 * The part's props with `children` replaced by `fallback()` when it is not given. The children are
 * read once, in a memo: a JSX children getter creates its nodes on every read.
 */
function withDefaultChildren<P extends { children?: unknown }>(props: P, fallback: () => unknown) {
  const children = createMemo(() => props.children)
  return merge(omit(props as any, 'children'), {
    partKey: createUniqueId(),
    get children() {
      const value = children()
      return value === undefined ? fallback() : value
    },
  }) as Record<string, unknown>
}

const keyedPart = (slot: string, tag: string) => (props: Record<string, unknown>) =>
  usePart(useInstance(), slot, merge(props, { partKey: createUniqueId() }) as UsePartProps, tag)

/**
 * Groups all parts of the calendar heatmap: a range of days in week columns, each day's value
 * mapped to a level. Renders a `<div>` element.
 */
export function Root<Mode extends CalendarHeatmapSelectionMode = 'none'>(
  props: CalendarHeatmapRootProps<Mode>,
): JSX.Element {
  return createComponent(parts.Root, props as never)
}

/** The scroll container of the grid; it scrolls the range's end into view. Renders a `<div>` element. */
export function Viewport(props: CalendarHeatmapViewportProps): JSX.Element {
  return createComponent(parts.Viewport, props as never)
}

/**
 * The grid of days. Its children are a function of the layout, called once with a live object:
 * `weeks`, `months`, `weekdays` and `rows` follow the range.
 * Renders a `<table>` element.
 */
export function Grid(props: CalendarHeatmapGridProps): JSX.Element {
  const instance = useInstance()
  const layout = useSelect(instance, getCalendarHeatmapGridData)
  const view: CalendarHeatmapLayout = {
    get orientation() {
      return layout().orientation
    },
    get weeks() {
      return layout().weeks
    },
    get months() {
      return layout().months
    },
    get weekdays() {
      return layout().weekdays
    },
    get rows() {
      return layout().rows
    },
  }
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      const child = children()
      // A function without parameters is an accessor of JSX, not a function of the layout.
      if (typeof child === 'function' && child.length > 0) {
        return untrack(() => (child as (layout: CalendarHeatmapLayout) => JSX.Element)(view))
      }
      return child
    },
  })
  return usePart(instance, 'grid', part as UsePartProps, 'table')
}

/** The visible name of the grid; while rendered it names the grid. Renders a `<caption>` element. */
export function Caption(props: CalendarHeatmapPlainProps): JSX.Element {
  return createComponent(parts.Caption, props as never)
}

/** The header rows of the grid. Renders a `<thead>` element. */
export const GridHeader: (props: CalendarHeatmapPlainProps) => JSX.Element = keyedPart(
  'gridHeader',
  'thead',
) as never
/** The body of the grid. Renders a `<tbody>` element. */
export const GridBody: (props: CalendarHeatmapPlainProps) => JSX.Element = keyedPart(
  'gridBody',
  'tbody',
) as never
/** A row of the grid. Renders a `<tr>` element. */
export const GridRow: (props: CalendarHeatmapPlainProps) => JSX.Element = keyedPart(
  'gridRow',
  'tr',
) as never
/** The cell where the header row and column meet. Renders a `<td>` element. */
export const CornerCell: (props: CalendarHeatmapPlainProps) => JSX.Element = keyedPart(
  'cornerCell',
  'td',
) as never
/** A day, named by its value and full date. Renders a `<td>` element. */
export const Cell: (props: CalendarHeatmapCellProps) => JSX.Element = keyedPart(
  'cell',
  'td',
) as never

/** The header of a month, its short name shown and its long name as its name. Renders a `<th>` element. */
export function MonthHeader(props: CalendarHeatmapMonthHeaderProps): JSX.Element {
  const instance = useInstance()
  const text = useSelect(instance, (state, options) =>
    getCalendarHeatmapMonthLabel(state, options, untrack(() => props.month)),
  )
  return usePart(instance, 'monthHeader', withDefaultChildren(props, text) as UsePartProps, 'th')
}

/** The header of a weekday, its short name shown and its long name as its name. Renders a `<th>` element. */
export function WeekdayHeader(props: CalendarHeatmapWeekdayHeaderProps): JSX.Element {
  const instance = useInstance()
  const text = useSelect(instance, (state, options) =>
    getCalendarHeatmapWeekdayLabel(state, options, untrack(() => props.weekday)),
  )
  return usePart(instance, 'weekdayHeader', withDefaultChildren(props, text) as UsePartProps, 'th')
}

/** The legend of the levels. Renders a `<div>` element. */
export function Legend(props: CalendarHeatmapPlainProps): JSX.Element {
  return createComponent(parts.Legend, props as never)
}

/** A level of the legend, the values it covers shown. Renders a `<span>` element. */
export function LegendItem(props: CalendarHeatmapLegendItemProps): JSX.Element {
  const instance = useInstance()
  const text = useSelect(instance, (state, options) =>
    getCalendarHeatmapLevelLabel(state, options, untrack(() => props.level)),
  )
  return usePart(instance, 'legendItem', withDefaultChildren(props, text) as UsePartProps, 'span')
}

/**
 * The hovered day, else the focused one, for a visible readout; hidden from assistive technology.
 * Renders a `<div>` element.
 */
export function ActiveDay(props: CalendarHeatmapActiveDayProps): JSX.Element {
  const instance = useInstance()
  const day = useSelect(instance, getCalendarHeatmapActiveDayData)
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      const child = children()
      if (typeof child === 'function' && child.length > 0) {
        return (child as (day: CalendarHeatmapActiveDayData | null) => JSX.Element)(day())
      }
      return child === undefined ? (day()?.text ?? '') : child
    },
  })
  return usePart(instance, 'activeDay', part as UsePartProps, 'div')
}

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
  /** The selected day, or range with `selectionMode="range"`. Use when controlled. */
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
  [attribute: string]: any
}

export interface CalendarHeatmapViewportState {
  /** Weeks as columns or as rows. */
  orientation: CalendarHeatmapOrientation
}
export interface CalendarHeatmapViewportProps extends PartProps<CalendarHeatmapViewportState> {
  [attribute: string]: any
}
export interface CalendarHeatmapGridState {
  /** Weeks as columns or as rows. */
  orientation: CalendarHeatmapOrientation
}
export interface CalendarHeatmapGridProps
  extends Omit<PartProps<CalendarHeatmapGridState>, 'children'> {
  /** The content, or a function of the layout: `weeks`, `months`, `weekdays` and `rows`. */
  children?: JSX.Element | ((layout: CalendarHeatmapLayout) => JSX.Element) | undefined
  [attribute: string]: any
}
export interface CalendarHeatmapPlainProps extends PartProps<{}> {
  [attribute: string]: any
}
export interface CalendarHeatmapMonthHeaderState {
  /** The month, `YYYY-MM`. */
  month: MonthString
}
export interface CalendarHeatmapMonthHeaderProps extends PartProps<CalendarHeatmapMonthHeaderState> {
  /** The month of the header, `YYYY-MM`: a month of the layout's `months`. */
  month: string
  [attribute: string]: any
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
  [attribute: string]: any
}
export interface CalendarHeatmapCellProps extends PartProps<CalendarHeatmapCellState> {
  /** The date of the cell, `YYYY-MM-DD`: a day of the layout's `rows`. */
  date: string
  [attribute: string]: any
}
export interface CalendarHeatmapLegendItemState {
  /** The level of the item. */
  level: number
}
export interface CalendarHeatmapLegendItemProps extends PartProps<CalendarHeatmapLegendItemState> {
  /** The level of the item, 0 to `levels - 1`. */
  level: number
  [attribute: string]: any
}
export interface CalendarHeatmapActiveDayState {
  /** The day shown, `null` while no day is hovered or focused. */
  day: CalendarHeatmapActiveDayData | null
}
export interface CalendarHeatmapActiveDayProps
  extends Omit<PartProps<CalendarHeatmapActiveDayState>, 'children'> {
  /** The content, or a function of the day: its `date`, `value`, `level` and `text`, or `null`. */
  children?: JSX.Element | ((day: CalendarHeatmapActiveDayData | null) => JSX.Element) | undefined
  [attribute: string]: any
}
