'use client'
import * as React from 'react'
import type {
  ChangeEventDetails,
  SchedulerEvent as SchedulerEventData,
  SchedulerEventActionReason,
  SchedulerEventState,
  SchedulerSegment,
} from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { SchedulerAgendaContext, useSchedulerInstance } from '../root/SchedulerRoot'

/**
 * An event's segment on one day. Its handles are its siblings, right after it in the same Slot.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerEvent = function SchedulerEvent(componentProps: SchedulerEvent.Props) {
  const instance = useSchedulerInstance('Event')
  const inAgenda = React.useContext(SchedulerAgendaContext)
  const partKey = React.useId()
  return usePart(instance, 'event', { ...componentProps, inAgenda, partKey }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerEvent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerEventProps extends BaseUIComponentProps<'div', SchedulerEventState> {
  /**
   * The event, one of the Root's `events`.
   */
  event: SchedulerEventData
  /**
   * The segment of the event this part draws, from the Grid's or the Agenda's model.
   */
  segment?: SchedulerSegment | undefined
  /**
   * Whether the event cannot be activated, moved or resized. It stays focusable.
   */
  disabled?: boolean | undefined
  /**
   * Called when the event is activated by a click, Enter or Space.
   */
  onAction?: ((details: SchedulerEvent.ActionDetails) => void) | undefined
}

export namespace SchedulerEvent {
  export type State = SchedulerEventState
  export type Props = SchedulerEventProps
  export type ActionDetails = ChangeEventDetails<SchedulerEventActionReason>
}
