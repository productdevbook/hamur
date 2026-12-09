import { createComponent, createMemo, createUniqueId, merge, untrack, useContext } from 'solid-js'
import { getSchedulerHeaderCellText } from '@hamur/ui-core'
import {
  schedulerGridOf,
  schedulerModelOf,
  schedulerRowHeaderText,
} from '@hamur/ui-dom/scheduler-primitive'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { SchedulerGridSectionContext, useSchedulerInstance } from './context'
import type { JSX } from '@solidjs/web'
import type { SchedulerGridData } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import type { SchedulerRootState } from './SchedulerRoot'

const selectModel = schedulerModelOf
const selectGrid = schedulerGridOf

const same = (a: unknown, b: unknown) => {
  if (a === b) return true
  if (!a || !b) return false
  const [left, right] = [a as Record<string, unknown>, b as Record<string, unknown>]
  const keys = Object.keys(left)
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.is(left[key], right[key]))
  )
}

/**
 * The Grid's data as a live object: the lists keep their identity while the model holds, so the
 * rows an app maps from them are not made again by a gesture's preview, which changes only the
 * placeholder.
 */
function useLiveGrid(instance: Parameters<typeof useSelect>[0]): SchedulerGridData {
  const model = useSelect(instance, selectModel)
  const grid = useSelect(instance, selectGrid)
  const read = <K extends keyof SchedulerGridData>(key: K) =>
    createMemo(() => {
      model()
      return untrack(() => selectGrid(instance.state, instance.options))[key]
    })
  const lists = {
    view: read('view'),
    label: read('label'),
    days: read('days'),
    weekdays: read('weekdays'),
    rows: read('rows'),
    allDay: read('allDay'),
    weeks: read('weeks'),
    now: read('now'),
  }
  const placeholder = createMemo(() => grid().placeholder, { equals: same })
  const view = {} as SchedulerGridData
  for (const key of Object.keys(lists) as (keyof typeof lists)[]) {
    Object.defineProperty(view, key, { enumerable: true, get: () => lists[key]() })
  }
  Object.defineProperty(view, 'placeholder', { enumerable: true, get: () => placeholder() })
  return view
}

// ---------------------------------------------------------------------------------------------
// Grid
// ---------------------------------------------------------------------------------------------

/**
 * The grid of the time views and the month. Its children are a function of the grid's data,
 * called once with a live object whose fields follow the model.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerGrid(props: SchedulerGridProps): JSX.Element {
  const instance = useSchedulerInstance('Grid')
  const grid = useLiveGrid(instance)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return usePart(
    instance,
    'grid',
    merge(props, {
      get children() {
        const child = children()
        // A function without parameters is an accessor of JSX, not a function of the grid.
        if (typeof child === 'function' && child.length > 0) {
          return untrack(() => (child as (grid: SchedulerGridData) => JSX.Element)(grid))
        }
        return child
      },
    }) as UsePartProps,
    'div',
  )
}

// ---------------------------------------------------------------------------------------------
// Sections and rows
// ---------------------------------------------------------------------------------------------

function section(part: string, slot: 'gridHeader' | 'gridBody', value: 'header' | 'body') {
  return (props: object): JSX.Element => {
    const instance = useSchedulerInstance(part)
    return createComponent(SchedulerGridSectionContext, {
      value,
      get children() {
        return usePart(instance, slot, props as UsePartProps, 'div')
      },
    })
  }
}

/**
 * The header rows: the day or weekday headers and the all-day row. Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerGridHeader(props: SchedulerGridHeaderProps): JSX.Element {
  return section('GridHeader', 'gridHeader', 'header')(props)
}

/**
 * The rows of slots, or the month's weeks. Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerGridBody(props: SchedulerGridBodyProps): JSX.Element {
  return section('GridBody', 'gridBody', 'body')(props)
}

/**
 * A row of the Grid. Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerGridRow(props: SchedulerGridRowProps): JSX.Element {
  return usePart(
    useSchedulerInstance('GridRow'),
    'gridRow',
    merge(props, { partKey: createUniqueId() }) as UsePartProps,
    'div',
  )
}

/**
 * A column header: a day of the time grid (`date`), a weekday of the month grid (`weekday`), or
 * the empty corner over the row headers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerHeaderCell(props: SchedulerHeaderCellProps): JSX.Element {
  const instance = useSchedulerInstance('HeaderCell')
  const model = useSelect(instance, selectModel)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return usePart(
    instance,
    'headerCell',
    merge(props, {
      partKey: createUniqueId(),
      get children() {
        const child = children()
        if (child !== undefined) return child
        const text = getSchedulerHeaderCellText(model(), {
          date: props.date,
          weekday: props.weekday,
        })
        return text.datetime ? <time datetime={text.datetime}>{text.short}</time> : text.short
      },
    }) as UsePartProps,
    'div',
  )
}

/**
 * A row's header: the time of the hour's first slot, nothing on the hour's other rows, or the
 * all-day row's "All day" in the GridHeader.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerRowHeader(props: SchedulerRowHeaderProps): JSX.Element {
  const instance = useSchedulerInstance('RowHeader')
  const model = useSelect(instance, selectModel)
  const section = useContext(SchedulerGridSectionContext)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return usePart(
    instance,
    'rowHeader',
    merge(props, {
      partKey: createUniqueId(),
      section: section ?? undefined,
      get children() {
        const child = children()
        return child === undefined
          ? schedulerRowHeaderText(model(), { time: props.time, section: section ?? undefined })
          : child
      },
    }) as UsePartProps,
    'div',
  )
}

/**
 * The box of a pending move, resize or selection, rendered by the app in the Slot the Grid's data
 * names (`grid.placeholder.slot`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerPlaceholder(props: SchedulerPlaceholderProps): JSX.Element {
  return usePart(useSchedulerInstance('Placeholder'), 'placeholder', props as UsePartProps, 'div')
}

/**
 * The current time, rendered by the app in today's first visible slot while now is inside the
 * window (`grid.now`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerNowIndicator(props: SchedulerNowIndicatorProps): JSX.Element {
  return usePart(
    useSchedulerInstance('NowIndicator'),
    'nowIndicator',
    merge(props, { partKey: createUniqueId() }) as UsePartProps,
    'div',
  )
}

type DivAttributes = Omit<
  JSX.HTMLAttributes<HTMLDivElement>,
  'class' | 'style' | 'ref' | 'children'
>

export interface SchedulerGridState extends SchedulerRootState {}

export interface SchedulerGridProps
  extends
    Omit<PartProps<SchedulerGridState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The content, or a function of the grid's data: `days`, `rows` and `allDay` in the time
   * views, `weekdays` and `weeks` in the month, `placeholder` and `now`. The function is called
   * once with a live object whose fields follow the model.
   */
  children?: JSX.Element | ((grid: SchedulerGridData) => JSX.Element) | undefined
}

export namespace SchedulerGrid {
  export type State = SchedulerGridState
  export type Props = SchedulerGridProps
  export type Data = SchedulerGridData
}

export interface SchedulerGridHeaderState extends SchedulerRootState {}

export interface SchedulerGridHeaderProps
  extends PartProps<SchedulerGridHeaderState>, DivAttributes {}

export interface SchedulerGridBodyState extends SchedulerRootState {}

export interface SchedulerGridBodyProps extends PartProps<SchedulerGridBodyState>, DivAttributes {}

export interface SchedulerGridRowState extends SchedulerRootState {}

export interface SchedulerGridRowProps extends PartProps<SchedulerGridRowState>, DivAttributes {}

export namespace SchedulerGridHeader {
  export type State = SchedulerGridHeaderState
  export type Props = SchedulerGridHeaderProps
}

export namespace SchedulerGridBody {
  export type State = SchedulerGridBodyState
  export type Props = SchedulerGridBodyProps
}

export namespace SchedulerGridRow {
  export type State = SchedulerGridRowState
  export type Props = SchedulerGridRowProps
}

export interface SchedulerHeaderCellState {
  /** Whether the column is today. */
  today: boolean
  /** Whether the column is a weekend day of the locale. */
  weekend: boolean
  /** Whether the day is outside the month shown. */
  outsideMonth: boolean
}

export interface SchedulerHeaderCellProps
  extends PartProps<SchedulerHeaderCellState>, DivAttributes {
  /**
   * The day of the column (`YYYY-MM-DD`), in the time views.
   */
  date?: string | undefined
  /**
   * The weekday of the column, 0 is Sunday, in the month.
   */
  weekday?: number | undefined
}

export namespace SchedulerHeaderCell {
  export type State = SchedulerHeaderCellState
  export type Props = SchedulerHeaderCellProps
}

export interface SchedulerRowHeaderState {
  /** Whether the row header shows a time. */
  hour: boolean
  /** Whether it is the all-day row's header. */
  allDay: boolean
}

export interface SchedulerRowHeaderProps extends PartProps<SchedulerRowHeaderState>, DivAttributes {
  /**
   * The time of the row (`HH:MM`); the app passes it on the hour's first row.
   */
  time?: string | undefined
}

export namespace SchedulerRowHeader {
  export type State = SchedulerRowHeaderState
  export type Props = SchedulerRowHeaderProps
}

export interface SchedulerPlaceholderState {
  /** What the pending gesture does. */
  kind: 'move' | 'resize' | 'select' | undefined
  /** Whether the pending range cannot be dropped or selected. */
  invalid: boolean
}

export interface SchedulerPlaceholderProps
  extends PartProps<SchedulerPlaceholderState>, DivAttributes {}

export namespace SchedulerPlaceholder {
  export type State = SchedulerPlaceholderState
  export type Props = SchedulerPlaceholderProps
}

export interface SchedulerNowIndicatorState {}

export interface SchedulerNowIndicatorProps
  extends PartProps<SchedulerNowIndicatorState>, DivAttributes {}

export namespace SchedulerNowIndicator {
  export type State = SchedulerNowIndicatorState
  export type Props = SchedulerNowIndicatorProps
}
