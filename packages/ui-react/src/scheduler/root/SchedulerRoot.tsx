'use client'
import * as React from 'react'
import type {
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
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { warnSchedulerPartOutsideRoot } from '@hamur/ui-dom/scheduler'
import {
  schedulerAgendaOf,
  schedulerGridOf,
  schedulerModelOf,
  schedulerPrimitive,
} from '@hamur/ui-dom/scheduler-primitive'
import type { SchedulerApi, SchedulerState } from '@hamur/ui-dom/scheduler-primitive'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { useDirectionContext } from '../../internals/direction-context/DirectionContext'
import { createParts, instanceContext, usePart, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'

const Context = instanceContext(schedulerPrimitive)

/** The instance of the Scheduler the part is placed in; outside a Root it warns and throws. */
export function useSchedulerInstance(part: string): AnyInstance {
  const instance = React.useContext(Context)
  if (!instance) {
    warnSchedulerPartOutsideRoot(part)
    throw new Error(
      `Base UI: Scheduler.${part} is rendered outside Scheduler.Root, so it has no model to ` +
        `render from. Render Scheduler.${part} inside Scheduler.Root.`,
    )
  }
  return instance
}

export const schedulerApi = (instance: AnyInstance) => instance.api as unknown as SchedulerApi

/** The section of the Grid around a RowHeader. */
export const SchedulerGridSectionContext = React.createContext<'header' | 'body' | undefined>(
  undefined,
)
/** Whether the Events below are in the Agenda, where each one is a Tab stop (row 17). */
export const SchedulerAgendaContext = React.createContext(false)
/** The date of the AgendaDay around an AgendaHeading, and the id it gives that heading. */
export const SchedulerAgendaDayContext = React.createContext<
  { date: string; headingId: string | undefined } | undefined
>(undefined)

export const selectSchedulerModel = (state: unknown, options: unknown) =>
  schedulerModelOf(state, options)
export const selectSchedulerGrid = (state: unknown, options: unknown) =>
  schedulerGridOf(state, options)
export const selectSchedulerAgenda = (state: unknown, options: unknown) =>
  schedulerAgendaOf(state, options)
const selectRevision = (state: SchedulerState) => state.revision

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

/** The Root's actions, the status region after its children, and the sync after each commit. */
const schedulerCapability: RootCapability = (instance, _options, props) => {
  const { actionsRef, children, ...rest } = props as {
    actionsRef?: React.Ref<SchedulerActions> | undefined
    children?: React.ReactNode
  }
  const api = schedulerApi(instance)
  // Each change of the controller or the model renders the Root, whose commit syncs it.
  useSelect(instance, selectRevision)
  useSelect(instance, selectSchedulerModel)
  React.useImperativeHandle(actionsRef, () => api.controller.actions, [api.controller])
  return {
    props: {
      ...rest,
      children: (
        <React.Fragment>
          {children}
          <Status instance={instance} />
        </React.Fragment>
      ),
    },
    commit: () => api.sync(),
    deps: [{}],
  }
}

const { Root } = createParts(
  schedulerPrimitive,
  { root: 'div' },
  schedulerCapability,
) as unknown as {
  Root: React.FC<Record<string, unknown>>
}

/**
 * Groups all parts of the scheduler: a calendar of events by day, week, work week, month or
 * agenda, where slots are selected and events are moved and resized. Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerRoot = function SchedulerRoot(componentProps: SchedulerRoot.Props) {
  const direction = useDirectionContext()?.direction
  const idPrefix = useBaseUiId() ?? 'base-ui-scheduler'
  return <Root {...componentProps} direction={direction} idPrefix={idPrefix} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerRootState extends CoreSchedulerRootState {}

export type SchedulerRootDateChangeEventReason = SchedulerDateChangeReason
export type SchedulerRootDateChangeEventDetails =
  BaseUIChangeEventDetails<SchedulerRoot.DateChangeEventReason>
export type SchedulerRootViewChangeEventReason = SchedulerViewChangeReason
export type SchedulerRootViewChangeEventDetails =
  BaseUIChangeEventDetails<SchedulerRoot.ViewChangeEventReason>
export type SchedulerRootValueChangeEventReason = SchedulerValueChangeReason
export type SchedulerRootValueChangeEventDetails =
  BaseUIChangeEventDetails<SchedulerRoot.ValueChangeEventReason>
export type SchedulerRootEventChangeEventReason = SchedulerEventChangeReason
export type SchedulerRootEventChangeEventDetails =
  BaseUIChangeEventDetails<SchedulerRoot.EventChangeEventReason>
export type SchedulerRootChangeEventDetails =
  | SchedulerRootDateChangeEventDetails
  | SchedulerRootViewChangeEventDetails
  | SchedulerRootValueChangeEventDetails
  | SchedulerRootEventChangeEventDetails

export interface SchedulerRootProps extends BaseUIComponentProps<'div', SchedulerRootState> {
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
    | ((view: SchedulerView, eventDetails: SchedulerRoot.ViewChangeEventDetails) => void)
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
    | ((date: DateString, eventDetails: SchedulerRoot.DateChangeEventDetails) => void)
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
    | ((change: SchedulerEventChange, eventDetails: SchedulerRoot.EventChangeEventDetails) => void)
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
    | ((value: SchedulerRange | null, eventDetails: SchedulerRoot.ValueChangeEventDetails) => void)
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
  actionsRef?: React.RefObject<SchedulerRoot.Actions | null> | undefined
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
