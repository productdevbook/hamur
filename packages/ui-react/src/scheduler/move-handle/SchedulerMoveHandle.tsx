'use client'
import type * as React from 'react'
import type { SchedulerHandleState } from '@hamur/ui-core'
import { useSchedulerHandle } from '../handle/useSchedulerHandle'
import type { SchedulerHandleProps } from '../handle/useSchedulerHandle'

/**
 * Moves its event by pointer, touch, keys or click-to-place. Rendered right after its Event.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerMoveHandle = function SchedulerMoveHandle(
  componentProps: SchedulerMoveHandle.Props,
) {
  return useSchedulerHandle('moveHandle', 'MoveHandle', componentProps)
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerMoveHandle.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SchedulerMoveHandleState extends SchedulerHandleState {}

export interface SchedulerMoveHandleProps extends SchedulerHandleProps {}

export namespace SchedulerMoveHandle {
  export type State = SchedulerMoveHandleState
  export type Props = SchedulerMoveHandleProps
}
