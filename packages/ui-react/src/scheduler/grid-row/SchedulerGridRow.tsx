'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useSchedulerInstance } from '../root/SchedulerRoot'
import type { SchedulerRootState } from '../root/SchedulerRoot'

/**
 * A row of the grid: the day headers, the all-day row, a row of slots or a week.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerGridRow = function SchedulerGridRow(componentProps: SchedulerGridRow.Props) {
  const instance = useSchedulerInstance('GridRow')
  const partKey = React.useId()
  return usePart(instance, 'gridRow', { ...componentProps, partKey }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerGridRow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerGridRowState extends SchedulerRootState {}

export interface SchedulerGridRowProps extends BaseUIComponentProps<'div', SchedulerGridRowState> {}

export namespace SchedulerGridRow {
  export type State = SchedulerGridRowState
  export type Props = SchedulerGridRowProps
}
