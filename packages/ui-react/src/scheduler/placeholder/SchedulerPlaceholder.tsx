'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useSchedulerInstance } from '../root/SchedulerRoot'

/**
 * The box of a pending move, resize or selection, rendered by the app in the Slot the Grid's
 * model names (`grid.placeholder.slot`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerPlaceholder = function SchedulerPlaceholder(
  componentProps: SchedulerPlaceholder.Props,
) {
  return usePart(useSchedulerInstance('Placeholder'), 'placeholder', componentProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerPlaceholder.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerPlaceholderState {
  /** What the preview is of. */
  kind: 'move' | 'resize' | 'select' | undefined
  /** Whether the preview lies over an unavailable slot. */
  invalid: boolean
}

export interface SchedulerPlaceholderProps extends BaseUIComponentProps<
  'div',
  SchedulerPlaceholderState
> {}

export namespace SchedulerPlaceholder {
  export type State = SchedulerPlaceholderState
  export type Props = SchedulerPlaceholderProps
}
