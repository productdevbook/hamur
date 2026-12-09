import { createTextVNode, h, inject, onMounted, onUpdated, provide, useId, watchEffect } from 'vue'
import type { InjectionKey, PropType, VNode } from 'vue'
import { getSchedulerHeaderCellText } from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  SchedulerActions,
  SchedulerAgendaData,
  SchedulerDateChangeReason,
  SchedulerEvent as SchedulerEventData,
  SchedulerEventActionReason,
  SchedulerEventChange,
  SchedulerEventChangeReason,
  SchedulerEventState,
  SchedulerGridData,
  SchedulerHandleState,
  SchedulerLabels,
  SchedulerRange,
  SchedulerRootState,
  SchedulerSegment,
  SchedulerSlotState,
  SchedulerValueChangeReason,
  SchedulerView,
  SchedulerViewChangeReason,
} from '@hamur/ui-core'
import { warnSchedulerPartOutsideRoot } from '@hamur/ui-dom/scheduler'
import {
  schedulerAgendaOf,
  schedulerGridOf,
  schedulerHeadingText,
  schedulerModelOf,
  schedulerPrimitive,
  schedulerRowHeaderText,
  schedulerTags,
} from '@hamur/ui-dom/scheduler-primitive'
import type { SchedulerApi } from '@hamur/ui-dom/scheduler-primitive'
import { useDirectionContext } from '../direction'
import { useBaseUiId } from '../internals'
import { withProps } from '../listbox/lives'
import { createParts, useOption, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { useSelect } from '../primitive-form'

export type {
  SchedulerAgendaData,
  SchedulerEventChange,
  SchedulerEventData,
  SchedulerGridData,
  SchedulerLabels,
  SchedulerRange,
  SchedulerSegment,
  SchedulerView,
}
export type { SchedulerDay, SchedulerSegmentLayout } from '@hamur/ui-core'

export type { SchedulerRootState }
export type SchedulerHeadingState = SchedulerRootState
export type SchedulerPrevButtonState = SchedulerRootState
export type SchedulerNextButtonState = SchedulerRootState
export type SchedulerTodayButtonState = SchedulerRootState
export type SchedulerGridState = SchedulerRootState
export type SchedulerGridHeaderState = SchedulerRootState
export type SchedulerGridBodyState = SchedulerRootState
export type SchedulerGridRowState = SchedulerRootState
export type SchedulerAgendaState = SchedulerRootState
export type { SchedulerSlotState, SchedulerEventState }
export type SchedulerMoveHandleState = SchedulerHandleState
export type SchedulerResizeHandleState = SchedulerHandleState

export interface SchedulerHeaderCellState {
  today: boolean
  weekend: boolean
  outsideMonth: boolean
}
export interface SchedulerRowHeaderState {
  /** Whether the row is the first of an hour. */
  hour: boolean
  /** Whether it is the all-day row's header. */
  allDay: boolean
}
export interface SchedulerPlaceholderState {
  /** What the preview is of. */
  kind: 'move' | 'resize' | 'select' | undefined
  /** Whether the preview lies over an unavailable slot. */
  invalid: boolean
}
export interface SchedulerNowIndicatorState {}
export interface SchedulerMoreButtonState {
  /** The day's events the app does not draw. */
  count: number
}
export interface SchedulerAgendaDayState {
  today: boolean
  /** Whether the day has no events. */
  empty: boolean
}
export interface SchedulerAgendaHeadingState {}
export interface SchedulerEmptyState {
  view: string
}

export type SchedulerRootActions = SchedulerActions
export type SchedulerRootLabels = SchedulerLabels
export type SchedulerRootDateChangeEventReason = SchedulerDateChangeReason
export type SchedulerRootDateChangeEventDetails = ChangeEventDetails<SchedulerDateChangeReason>
export type SchedulerRootViewChangeEventReason = SchedulerViewChangeReason
export type SchedulerRootViewChangeEventDetails = ChangeEventDetails<SchedulerViewChangeReason>
export type SchedulerRootValueChangeEventReason = SchedulerValueChangeReason
export type SchedulerRootValueChangeEventDetails = ChangeEventDetails<SchedulerValueChangeReason>
export type SchedulerRootEventChangeEventReason = SchedulerEventChangeReason
export type SchedulerRootEventChangeEventDetails = ChangeEventDetails<SchedulerEventChangeReason>
export type SchedulerRootChangeEventDetails =
  | SchedulerRootDateChangeEventDetails
  | SchedulerRootViewChangeEventDetails
  | SchedulerRootValueChangeEventDetails
  | SchedulerRootEventChangeEventDetails
export type SchedulerEventActionDetails = ChangeEventDetails<SchedulerEventActionReason>

/** Whether a part is in the GridHeader (`header`) or the GridBody (`body`). */
const SchedulerGridSectionKey: InjectionKey<'header' | 'body'> = Symbol('SchedulerGridSection')
/** Whether the Events below are in the Agenda, where each one is a Tab stop. */
const SchedulerAgendaKey: InjectionKey<boolean> = Symbol('SchedulerAgenda')
interface SchedulerAgendaDayContext {
  readonly date: () => string | undefined
  readonly headingId: string
}
const SchedulerAgendaDayKey: InjectionKey<SchedulerAgendaDayContext> = Symbol('SchedulerAgendaDay')

/** A part outside a Root warns and throws: it has no model to render from. */
function warnOutside(part: string): never {
  warnSchedulerPartOutsideRoot(part)
  throw new Error(
    `Base UI: Scheduler.${part} is rendered outside Scheduler.Root, so it has no model to ` +
      `render from. Render Scheduler.${part} inside Scheduler.Root.`,
  )
}

const selectModel = (state: unknown, options: unknown) => schedulerModelOf(state, options)
const selectGrid = (state: unknown, options: unknown) => schedulerGridOf(state, options)
const selectAgenda = (state: unknown, options: unknown) => schedulerAgendaOf(state, options)
const selectRevision = (view: { state: { revision: number } }) => view.state.revision

const text = (content: unknown): VNode[] =>
  content == null || content === false ? [] : [createTextVNode(String(content))]

/** The text of a slot's vnodes, without `aria-hidden` subtrees (the server-safe first guess). */
function getSlotText(nodes: unknown): string {
  if (typeof nodes === 'string' || typeof nodes === 'number') {
    return String(nodes)
  }
  if (Array.isArray(nodes)) {
    return nodes.map(getSlotText).join('')
  }
  if (nodes && typeof nodes === 'object') {
    const vnode = nodes as VNode
    const hidden = vnode.props?.['aria-hidden']
    if (hidden === true || hidden === 'true') {
      return ''
    }
    const children = vnode.children as unknown
    if (typeof children === 'string' || Array.isArray(children)) {
      return getSlotText(children)
    }
    if (
      children &&
      typeof children === 'object' &&
      typeof (children as any).default === 'function'
    ) {
      return getSlotText((children as any).default())
    }
  }
  return ''
}

/**
 * The Root is the primitive's root part: it re-renders for the controller's snapshot and the model,
 * syncs the controller after each update, renders the live region last, exposes the controller's
 * actions through `actionsRef` and takes the text direction of a `DirectionProvider`, else the
 * locale's.
 */
const schedulerRoot: RootCapability<{
  actionsRef?: { current: SchedulerActions | null } | undefined
}> = {
  props: {
    actionsRef: {
      type: Object as PropType<{ current: SchedulerActions | null }>,
      default: undefined,
    },
  },
  late: true,
  warnOutside,
  before() {
    const direction = useDirectionContext()
    const idPrefix = useBaseUiId().value
    return () => ({ direction: direction?.value, idPrefix })
  },
  setup(instance, props) {
    const api = instance.api as unknown as SchedulerApi
    const revision = useSelect(instance, selectRevision)
    const model = useOption(instance, selectModel)
    const status = usePart(instance, 'status', 'div')
    const sync = () => api.sync()
    onMounted(sync)
    onUpdated(sync)
    watchEffect(() => {
      const actionsRef = props.actionsRef as { current: SchedulerActions | null } | undefined
      if (actionsRef) actionsRef.current = api.controller.actions
    })
    return {
      attrs(rest) {
        void [revision.value, model.value]
        return rest
      },
      after: () => [],
      end: () => [status({}, {}) as VNode],
    }
  },
}

const keyedLife: PartLife = (_instance, props) => {
  const key = useId()
  return { props: withProps(props, { partKey: () => key }) }
}

const headingLife: PartLife = (instance, props, attrs) => {
  const model = useOption(instance, selectModel)
  const generated = useBaseUiId(() => undefined)
  return {
    props: withProps(props, { id: () => (attrs.id as string | undefined) ?? generated.value }),
    children: (slot) => slot ?? (() => text(schedulerHeadingText(model.value))),
  }
}

/** A navigation button's name: its own label, else the text of its children, else where it goes. */
const navLife: PartLife = (_instance, props, attrs) => {
  let content = ''
  return {
    props: withProps(props, {
      ariaLabel: () => attrs['aria-label'],
      ariaLabelledby: () => attrs['aria-labelledby'],
      text: () => content,
    }),
    children: (slot) => {
      const nodes = slot?.({ state: {} } as never)
      content = getSlotText(nodes)
      return nodes ? () => nodes : undefined
    },
  }
}

/** The Grid's and the Agenda's function child get the view's data; the Grid is named by its Heading. */
const gridLife: PartLife<{}, { default?: (grid: SchedulerGridData) => VNode[] }> = (
  instance,
  props,
  attrs,
) => {
  const grid = useOption(instance, selectGrid)
  return {
    props: withProps(props, {
      ariaLabel: () => attrs['aria-label'],
      ariaLabelledby: () => attrs['aria-labelledby'],
    }),
    children: (slot) =>
      slot && (() => (slot as unknown as (grid: SchedulerGridData) => VNode[])(grid.value)),
  }
}

const sectionLife =
  (section: 'header' | 'body'): PartLife =>
  () => {
    provide(SchedulerGridSectionKey, section)
  }

const headerCellLife: PartLife = (instance, props) => {
  const key = useId()
  const model = useOption(instance, selectModel)
  return {
    props: withProps(props, { partKey: () => key }),
    children: (slot) =>
      slot ??
      (() => {
        const cell = getSchedulerHeaderCellText(model.value, {
          date: props.date as string | undefined,
          weekday: props.weekday as number | undefined,
        })
        return cell.datetime
          ? [h('time', { datetime: cell.datetime }, cell.short)]
          : text(cell.short)
      }),
  }
}

const rowHeaderLife: PartLife = (instance, props) => {
  const key = useId()
  const model = useOption(instance, selectModel)
  const section = inject(SchedulerGridSectionKey, undefined)
  return {
    props: withProps(props, { partKey: () => key, section: () => section }),
    children: (slot) =>
      slot ??
      (() =>
        text(
          schedulerRowHeaderText(model.value, { time: props.time as string | undefined, section }),
        )),
  }
}

const eventLife: PartLife = (_instance, props) => {
  const key = useId()
  const inAgenda = inject(SchedulerAgendaKey, false)
  return { props: withProps(props, { partKey: () => key, inAgenda: () => inAgenda }) }
}

/** A handle is named with its Event: its id is the author's, else generated. */
const handleLife: PartLife = (_instance, props, attrs) => {
  const key = useId()
  const generated = useBaseUiId(() => undefined)
  return {
    props: withProps(props, {
      partKey: () => key,
      id: () => (attrs.id as string | undefined) ?? generated.value,
    }),
  }
}

const agendaLife: PartLife<{}, { default?: (agenda: SchedulerAgendaData) => VNode[] }> = (
  instance,
) => {
  const agenda = useOption(instance, selectAgenda)
  provide(SchedulerAgendaKey, true)
  return {
    children: (slot) =>
      slot && (() => (slot as unknown as (agenda: SchedulerAgendaData) => VNode[])(agenda.value)),
  }
}

const agendaDayLife: PartLife = (_instance, props) => {
  const key = useId()
  const headingId = `base-ui-${useId()}`
  provide(SchedulerAgendaDayKey, { date: () => props.date as string | undefined, headingId })
  return { props: withProps(props, { partKey: () => key, headingId: () => headingId }) }
}

const agendaHeadingLife: PartLife = (instance, props, attrs) => {
  const key = useId()
  const agenda = useOption(instance, selectAgenda)
  const day = inject(SchedulerAgendaDayKey, undefined)
  return {
    props: withProps(props, {
      partKey: () => key,
      id: () => attrs.id,
      date: () => day?.date(),
      headingId: () => day?.headingId,
    }),
    children: (slot) =>
      slot ??
      (() => {
        const date = day?.date()
        const label = agenda.value.days.find((entry) => entry.date === date)?.label
        return day && label ? [h('time', { datetime: date }, label)] : []
      }),
  }
}

const parts = createParts(schedulerPrimitive, schedulerTags, schedulerRoot, {
  heading: headingLife,
  prevButton: navLife,
  nextButton: navLife,
  todayButton: navLife,
  grid: gridLife,
  gridHeader: sectionLife('header'),
  gridBody: sectionLife('body'),
  gridRow: keyedLife,
  headerCell: headerCellLife,
  rowHeader: rowHeaderLife,
  slot: keyedLife,
  event: eventLife,
  moveHandle: handleLife,
  resizeHandle: handleLife,
  nowIndicator: keyedLife,
  moreButton: keyedLife,
  agenda: agendaLife,
  agendaDay: agendaDayLife,
  agendaHeading: agendaHeadingLife,
})

/**
 * Groups all parts of the scheduler: a calendar of events by day, week, work week, month or
 * agenda, where slots are selected and events are moved and resized. Renders a `<div>` element.
 */
export const SchedulerRoot = parts.Root

/** The visible range in words, the Root's name; a polite live region. Renders an `<h2>` element. */
export const SchedulerHeading = parts.Heading

/** Moves the range back by one view. Renders a `<button>` element. */
export const SchedulerPrevButton = parts.PrevButton
/** Moves the range forward by one view. Renders a `<button>` element. */
export const SchedulerNextButton = parts.NextButton
/** Moves the range to today. Renders a `<button>` element. */
export const SchedulerTodayButton = parts.TodayButton

/**
 * The time grid (`day`, `week`, `workWeek`) or the month grid. Its default scoped slot takes the
 * grid's model (`SchedulerGridData`), which the app maps to rows, cells and events.
 * Renders a `<div>` element.
 */
export const SchedulerGrid = parts.Grid

/** The header rows: the days' names and the all-day row. Renders a `<div>` element. */
export const SchedulerGridHeader = parts.GridHeader
/** The body rows: the time rows or the month's weeks. Renders a `<div>` element. */
export const SchedulerGridBody = parts.GridBody
/** A row of the grid. Renders a `<div>` element. */
export const SchedulerGridRow = parts.GridRow

/**
 * A day's or a weekday's column header; without `date` and `weekday`, the empty corner.
 * Renders a `<div>` element.
 */
export const SchedulerHeaderCell = parts.HeaderCell

/**
 * A row's header: the time on an hour's first row, "All day" in the header's all-day row, and
 * hidden on the other rows. Renders a `<div>` element.
 */
export const SchedulerRowHeader = parts.RowHeader

/**
 * A cell that can be selected and dropped on: a time slot (`start`), an all-day cell or a month
 * day (`date`). Renders a `<div>` element.
 */
export const SchedulerSlot = parts.Slot

/**
 * An event, or its segment on one day. Enter, Space and a click call the `action` emit.
 * Renders a `<div>` element.
 */
export const SchedulerEvent = parts.Event

/** Grabs the event to move it: Enter or Space, then the arrow keys. Renders a `<button>` element. */
export const SchedulerMoveHandle = parts.MoveHandle
/** Grabs one end of the event to resize it. Renders a `<button>` element. */
export const SchedulerResizeHandle = parts.ResizeHandle

/**
 * The preview of a move, a resize or a selection, where the Grid's model names its slot.
 * Renders a `<div>` element.
 */
export const SchedulerPlaceholder = parts.Placeholder

/** The line at the current time, in today's column. Renders a `<div>` element. */
export const SchedulerNowIndicator = parts.NowIndicator

/** Names the day's events a month cell does not draw. Renders a `<button>` element. */
export const SchedulerMoreButton = parts.MoreButton

/**
 * The `agenda` view: the range's days, each a group of its events. Its default scoped slot takes
 * the agenda's model (`SchedulerAgendaData`).
 * Renders a `<div>` element.
 */
export const SchedulerAgenda = parts.Agenda

/** One day of the agenda, a group named by its AgendaHeading. Renders a `<div>` element. */
export const SchedulerAgendaDay = parts.AgendaDay

/** The day's name in the agenda. Renders an `<h3>` element. */
export const SchedulerAgendaHeading = parts.AgendaHeading

/** Rendered only while the range has no events. Renders a `<div>` element. */
export const SchedulerEmpty = parts.Empty

export const Scheduler: {
  Root: typeof SchedulerRoot
  Heading: typeof SchedulerHeading
  PrevButton: typeof SchedulerPrevButton
  NextButton: typeof SchedulerNextButton
  TodayButton: typeof SchedulerTodayButton
  Grid: typeof SchedulerGrid
  GridHeader: typeof SchedulerGridHeader
  GridBody: typeof SchedulerGridBody
  GridRow: typeof SchedulerGridRow
  HeaderCell: typeof SchedulerHeaderCell
  RowHeader: typeof SchedulerRowHeader
  Slot: typeof SchedulerSlot
  Event: typeof SchedulerEvent
  MoveHandle: typeof SchedulerMoveHandle
  ResizeHandle: typeof SchedulerResizeHandle
  Placeholder: typeof SchedulerPlaceholder
  NowIndicator: typeof SchedulerNowIndicator
  MoreButton: typeof SchedulerMoreButton
  Agenda: typeof SchedulerAgenda
  AgendaDay: typeof SchedulerAgendaDay
  AgendaHeading: typeof SchedulerAgendaHeading
  Empty: typeof SchedulerEmpty
} = {
  Root: SchedulerRoot,
  Heading: SchedulerHeading,
  PrevButton: SchedulerPrevButton,
  NextButton: SchedulerNextButton,
  TodayButton: SchedulerTodayButton,
  Grid: SchedulerGrid,
  GridHeader: SchedulerGridHeader,
  GridBody: SchedulerGridBody,
  GridRow: SchedulerGridRow,
  HeaderCell: SchedulerHeaderCell,
  RowHeader: SchedulerRowHeader,
  Slot: SchedulerSlot,
  Event: SchedulerEvent,
  MoveHandle: SchedulerMoveHandle,
  ResizeHandle: SchedulerResizeHandle,
  Placeholder: SchedulerPlaceholder,
  NowIndicator: SchedulerNowIndicator,
  MoreButton: SchedulerMoreButton,
  Agenda: SchedulerAgenda,
  AgendaDay: SchedulerAgendaDay,
  AgendaHeading: SchedulerAgendaHeading,
  Empty: SchedulerEmpty,
}
