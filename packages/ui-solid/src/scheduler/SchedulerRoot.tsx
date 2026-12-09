import { createComponent, createEffect, merge, omit, untrack } from 'solid-js'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  schedulerModelOf,
  schedulerPrimitive,
  schedulerTags,
} from '@hamur/ui-dom/scheduler-primitive'
import type { SchedulerState } from '@hamur/ui-dom/scheduler-primitive'
import { useProvidedDirection } from '../direction-provider'
import { followedBy } from '../internals/children'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { schedulerApi } from './context'
import type { JSX } from '@solidjs/web'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  DateString,
  DateTimeString,
  SchedulerActions,
  SchedulerDateChangeReason,
  SchedulerEvent,
  SchedulerEventChange,
  SchedulerEventChangeReason,
  SchedulerLabels,
  SchedulerRange,
  SchedulerRootState as CoreSchedulerRootState,
  SchedulerValueChangeReason,
  SchedulerView,
  SchedulerViewChangeReason,
  TimeString,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'

const selectRevision = (state: SchedulerState) => state.revision

function Status(host: { instance: AnyInstance }): JSX.Element {
  return usePart(host.instance, 'status', {}, 'div')
}

/**
 * The Root's actions, the status region as the last child of its element, and the sync after each
 * update of the parts: the focus moves that wait for a render, the scroll, the checks.
 */
const schedulerRoot: RootCapability = (instance, options, props) => {
  const api = schedulerApi(instance)
  const revision = useSelect(instance, selectRevision)
  const model = useSelect(instance, schedulerModelOf)
  createEffect(
    () => [revision(), model(), options.today, options.now, options.scrollToTime] as const,
    () => untrack(() => api.sync()),
  )
  createEffect(
    () => options.actionsRef as { current: SchedulerActions | null } | undefined,
    (actionsRef) => {
      if (actionsRef) actionsRef.current = api.controller.actions
    },
  )
  return {
    props: merge(omit(props, 'actionsRef'), {
      get children() {
        return followedBy(props.children, createComponent(Status, { instance }))
      },
    }),
  }
}

const parts = createParts(schedulerPrimitive, { root: schedulerTags.root }, schedulerRoot, () => {
  const direction = useProvidedDirection()
  const idPrefix = useBaseUiId()()
  return () => ({ direction: direction?.(), idPrefix })
})

/**
 * Groups all parts of the scheduler: a calendar of events by day, week, work week, month or
 * agenda, where slots are selected and events are moved and resized. Renders a `<div>` element,
 * with the status region as its last child.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerRoot(props: SchedulerRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface SchedulerRootState extends CoreSchedulerRootState {}

export type SchedulerRootDateChangeEventReason = SchedulerDateChangeReason

export type SchedulerRootDateChangeEventDetails =
  CoreChangeEventDetails<SchedulerRootDateChangeEventReason>

export type SchedulerRootViewChangeEventReason = SchedulerViewChangeReason

export type SchedulerRootViewChangeEventDetails =
  CoreChangeEventDetails<SchedulerRootViewChangeEventReason>

export type SchedulerRootValueChangeEventReason = SchedulerValueChangeReason

export type SchedulerRootValueChangeEventDetails =
  CoreChangeEventDetails<SchedulerRootValueChangeEventReason>

export type SchedulerRootEventChangeEventReason = SchedulerEventChangeReason

export type SchedulerRootEventChangeEventDetails =
  CoreChangeEventDetails<SchedulerRootEventChangeEventReason>

export type SchedulerRootChangeEventDetails =
  | SchedulerRootDateChangeEventDetails
  | SchedulerRootViewChangeEventDetails
  | SchedulerRootValueChangeEventDetails
  | SchedulerRootEventChangeEventDetails

export interface SchedulerRootProps
  extends
    PartProps<SchedulerRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The view. To render an uncontrolled scheduler, use `defaultView` instead.
   */
  view?: SchedulerView | undefined
  /**
   * The view when the component is initially rendered.
   * @default 'week'
   */
  defaultView?: SchedulerView | undefined
  /**
   * Event handler called when `actionsRef.setView` changes the view.
   */
  onViewChange?:
    | ((view: SchedulerView, eventDetails: SchedulerRootViewChangeEventDetails) => void)
    | undefined
  /**
   * The anchor of the range shown (`YYYY-MM-DD`). To render an uncontrolled scheduler, use
   * `defaultDate` instead.
   */
  date?: DateString | undefined
  /**
   * The anchor of the range when the component is initially rendered. Today when missing.
   */
  defaultDate?: DateString | undefined
  /**
   * Event handler called when the range moves: the buttons, Page Up and Page Down, `actionsRef`.
   */
  onDateChange?:
    | ((date: DateString, eventDetails: SchedulerRootDateChangeEventDetails) => void)
    | undefined
  /**
   * The events, never written: a move or a resize is a request through `onEventChange`.
   * @default []
   */
  events?: readonly SchedulerEvent[] | undefined
  /**
   * Event handler called once per gesture, at the drop, with the event's new and previous range.
   */
  onEventChange?:
    | ((change: SchedulerEventChange, eventDetails: SchedulerRootEventChangeEventDetails) => void)
    | undefined
  /**
   * The selected range of a new event. To render an uncontrolled scheduler, use `defaultValue`.
   */
  value?: SchedulerRange | null | undefined
  /**
   * The selected range when the component is initially rendered.
   * @default null
   */
  defaultValue?: SchedulerRange | null | undefined
  /**
   * Event handler called when a selection is committed.
   */
  onValueChange?:
    | ((value: SchedulerRange | null, eventDetails: SchedulerRootValueChangeEventDetails) => void)
    | undefined
  /**
   * The minutes of a slot (a row of the time grid).
   * @default 30
   */
  slotDuration?: number | undefined
  /**
   * The minutes of a drag step and of an arrow key while grabbed.
   * @default 15
   */
  snapDuration?: number | undefined
  /**
   * The minutes of Shift and an arrow key while grabbed.
   * @default 60
   */
  largeStep?: number | undefined
  /**
   * The minutes a click or Enter on a slot selects.
   * @default 60
   */
  defaultEventDuration?: number | undefined
  /**
   * The start of each day's visible window.
   * @default '00:00'
   */
  minTime?: TimeString | undefined
  /**
   * The end of each day's visible window; `'24:00'` is the end of the day.
   * @default '24:00'
   */
  maxTime?: TimeString | undefined
  /**
   * The time the Grid scrolls to on mount. The current hour when missing.
   */
  scrollToTime?: TimeString | undefined
  /**
   * The days the `agenda` view lists from `date`.
   * @default 7
   */
  agendaDays?: number | undefined
  /**
   * Whether the `month` view always shows six weeks.
   * @default false
   */
  fixedWeeks?: boolean | undefined
  /**
   * The locale of the texts and of the week.
   * @default 'en-US'
   */
  locale?: string | undefined
  /**
   * The first day of the week, 0 is Sunday. The locale's when missing.
   */
  firstDayOfWeek?: number | null | undefined
  /**
   * Whether a slot cannot be selected or dropped on; gets its start and exclusive end.
   */
  isSlotUnavailable?: ((start: string, end: string) => boolean) | undefined
  /**
   * Whether nothing can be selected, moved or resized; navigation and `onAction` work.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the scheduler ignores every interaction but moving focus.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The milliseconds a touch or pen holds an Event or a Slot before a gesture starts.
   * @default 250
   */
  longPressDelay?: number | undefined
  /**
   * Today (`YYYY-MM-DD`). Read after mount in `timeZone` when missing.
   */
  today?: DateString | undefined
  /**
   * Now (`YYYY-MM-DDTHH:MM`). Read after mount in `timeZone`, and each minute, when missing.
   */
  now?: DateTimeString | undefined
  /**
   * The IANA time zone that decides today and now when they are read. The runtime's when missing.
   */
  timeZone?: string | undefined
  /**
   * The texts of the parts and the status messages, in English by default.
   */
  labels?: Partial<SchedulerLabels> | undefined
  /**
   * A ref to imperative actions.
   */
  actionsRef?: { current: SchedulerActions | null } | undefined
}

export namespace SchedulerRoot {
  export type State = SchedulerRootState
  export type Props = SchedulerRootProps
  export type Actions = SchedulerActions
  export type Labels = SchedulerLabels
  export type ChangeEventDetails = SchedulerRootChangeEventDetails
  export type DateChangeEventReason = SchedulerRootDateChangeEventReason
  export type DateChangeEventDetails = SchedulerRootDateChangeEventDetails
  export type ViewChangeEventReason = SchedulerRootViewChangeEventReason
  export type ViewChangeEventDetails = SchedulerRootViewChangeEventDetails
  export type ValueChangeEventReason = SchedulerRootValueChangeEventReason
  export type ValueChangeEventDetails = SchedulerRootValueChangeEventDetails
  export type EventChangeEventReason = SchedulerRootEventChangeEventReason
  export type EventChangeEventDetails = SchedulerRootEventChangeEventDetails
}
