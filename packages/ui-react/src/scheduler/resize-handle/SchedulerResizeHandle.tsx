'use client'
import type * as React from 'react'
import type { SchedulerHandleState } from '@hamur/ui-core'
import { useSchedulerHandle } from '../handle/useSchedulerHandle'
import type { SchedulerHandleProps } from '../handle/useSchedulerHandle'

/**
 * Moves the start or the end of its event. Rendered right after its Event and MoveHandle.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerResizeHandle = function SchedulerResizeHandle(
  componentProps: SchedulerResizeHandle.Props,
) {
  return useSchedulerHandle('resizeHandle', 'ResizeHandle', componentProps)
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerResizeHandle.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SchedulerResizeHandleState extends SchedulerHandleState {}

export interface SchedulerResizeHandleProps extends SchedulerHandleProps {
  /**
   * The edge of the event this handle moves.
   */
  edge: 'start' | 'end'
}

export namespace SchedulerResizeHandle {
  export type State = SchedulerResizeHandleState
  export type Props = SchedulerResizeHandleProps
}
