'use client'
import type * as React from 'react'
import type { SchedulerGridData } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import { selectSchedulerGrid, useSchedulerInstance } from '../root/SchedulerRoot'
import type { SchedulerRootState } from '../root/SchedulerRoot'

/**
 * The time grid (`day`, `week`, `workWeek`) or the month grid. Its children are a function of
 * the grid's model, which the app maps to rows, cells and events.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerGrid = function SchedulerGrid(componentProps: SchedulerGrid.Props) {
  const instance = useSchedulerInstance('Grid')
  const grid = useSelect(instance, selectSchedulerGrid)
  const { children } = componentProps
  return usePart(
    instance,
    'grid',
    {
      ...componentProps,
      children: typeof children === 'function' ? children(grid) : children,
    },
    'div',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerGrid.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerGridState extends SchedulerRootState {}

export interface SchedulerGridProps extends Omit<
  BaseUIComponentProps<'div', SchedulerGridState>,
  'children'
> {
  /**
   * The rows of the grid, a function of the grid's model (`SchedulerGridData`).
   */
  children?: ((grid: SchedulerGridData) => React.ReactNode) | React.ReactNode
}

export namespace SchedulerGrid {
  export type State = SchedulerGridState
  export type Props = SchedulerGridProps
  export type Data = SchedulerGridData
}
