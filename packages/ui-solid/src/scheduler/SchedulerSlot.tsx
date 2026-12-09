import { createUniqueId, merge, useContext } from 'solid-js'
import { useBaseUiId } from '../internals/ids'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { SchedulerAgendaContext, useSchedulerInstance } from './context'
import type { JSX } from '@solidjs/web'
import type {
  ChangeEventDetails,
  SchedulerEvent as SchedulerEventData,
  SchedulerEventActionReason,
  SchedulerEventState,
  SchedulerHandleState,
  SchedulerSegment,
  SchedulerSlotState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'

/**
 * A cell of the Grid: a timed slot (`start`), an all-day cell or a month day (`date`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerSlot(props: SchedulerSlotProps): JSX.Element {
  return usePart(
    useSchedulerInstance('Slot'),
    'slot',
    merge(props, { partKey: createUniqueId() }) as UsePartProps,
    'div',
  )
}

/**
 * An event's segment on one day. Its handles are its siblings, right after it in the same Slot.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerEvent(props: SchedulerEventProps): JSX.Element {
  const instance = useSchedulerInstance('Event')
  const inAgenda = useContext(SchedulerAgendaContext)
  return usePart(
    instance,
    'event',
    merge(props, { partKey: createUniqueId(), inAgenda }) as UsePartProps,
    'div',
  )
}

/** The MoveHandle and the ResizeHandle: the handle's id names it with its event. */
function handle(
  slot: 'moveHandle' | 'resizeHandle',
  part: string,
  props: SchedulerHandleProps,
): JSX.Element {
  const instance = useSchedulerInstance(part)
  const id = useBaseUiId(() => props.id as string | undefined)
  return usePart(
    instance,
    slot,
    merge(props, {
      partKey: createUniqueId(),
      get id() {
        return id()
      },
    }) as UsePartProps,
    'button',
  )
}

/**
 * The control that moves an event: Enter or Space grabs it, the arrows move it, Enter drops it
 * and Escape puts it back; a drag moves it too. Place it right after its Event.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerMoveHandle(props: SchedulerMoveHandleProps): JSX.Element {
  return handle('moveHandle', 'MoveHandle', props)
}

/**
 * The control that moves the start or the end of an event. Place it right after its Event and
 * its MoveHandle.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerResizeHandle(props: SchedulerResizeHandleProps): JSX.Element {
  return handle('resizeHandle', 'ResizeHandle', props)
}

/**
 * Stands for the events of a day the app does not draw. Its press is the app's.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerMoreButton(props: SchedulerMoreButtonProps): JSX.Element {
  return usePart(
    useSchedulerInstance('MoreButton'),
    'moreButton',
    merge(props, { partKey: createUniqueId() }) as UsePartProps,
    'button',
  )
}

type DivAttributes = Omit<
  JSX.HTMLAttributes<HTMLDivElement>,
  'class' | 'style' | 'ref' | 'children'
>

type ButtonAttributes = Omit<
  JSX.ButtonHTMLAttributes<HTMLButtonElement>,
  'class' | 'style' | 'ref' | 'children'
>

export interface SchedulerSlotProps extends PartProps<SchedulerSlotState>, DivAttributes {
  /**
   * The start of a timed slot (`YYYY-MM-DDTHH:MM`).
   */
  start?: string | undefined
  /**
   * The day of an all-day cell or a month cell (`YYYY-MM-DD`).
   */
  date?: string | undefined
}

export namespace SchedulerSlot {
  export type State = SchedulerSlotState
  export type Props = SchedulerSlotProps
}

export interface SchedulerEventProps extends PartProps<SchedulerEventState>, DivAttributes {
  /**
   * The event.
   */
  event: SchedulerEventData
  /**
   * The segment of the event this part draws, from the Grid's or the Agenda's data.
   */
  segment?: SchedulerSegment | undefined
  /**
   * Whether the event cannot be moved, resized or activated.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Event handler called when the event is activated: a click, a tap, Enter or Space.
   */
  onAction?: ((details: SchedulerEvent.ActionDetails) => void) | undefined
}

export namespace SchedulerEvent {
  export type State = SchedulerEventState
  export type Props = SchedulerEventProps
  export type ActionReason = SchedulerEventActionReason
  export type ActionDetails = ChangeEventDetails<SchedulerEventActionReason>
}

export interface SchedulerHandleProps extends PartProps<SchedulerHandleState>, ButtonAttributes {
  /**
   * The event the handle moves.
   */
  event: SchedulerEventData
  /**
   * The segment of the event the handle sits on.
   */
  segment?: SchedulerSegment | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface SchedulerMoveHandleState extends SchedulerHandleState {}

export interface SchedulerMoveHandleProps extends SchedulerHandleProps {}

export interface SchedulerResizeHandleState extends SchedulerHandleState {}

export interface SchedulerResizeHandleProps extends SchedulerHandleProps {
  /**
   * The edge of the event the handle moves.
   */
  edge: 'start' | 'end'
}

export namespace SchedulerMoveHandle {
  export type State = SchedulerMoveHandleState
  export type Props = SchedulerMoveHandleProps
}

export namespace SchedulerResizeHandle {
  export type State = SchedulerResizeHandleState
  export type Props = SchedulerResizeHandleProps
}

export interface SchedulerMoreButtonState {
  /** The events not drawn. */
  count: number
}

export interface SchedulerMoreButtonProps
  extends PartProps<SchedulerMoreButtonState>, ButtonAttributes {
  /**
   * The day of the cell (`YYYY-MM-DD`).
   */
  date: string
  /**
   * The events not drawn.
   */
  count: number
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace SchedulerMoreButton {
  export type State = SchedulerMoreButtonState
  export type Props = SchedulerMoreButtonProps
}
