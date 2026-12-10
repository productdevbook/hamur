'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useSchedulerInstance } from '../root/SchedulerRoot'

/**
 * Shown only while the range has no events.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerEmpty = function SchedulerEmpty(componentProps: SchedulerEmpty.Props) {
  return usePart(useSchedulerInstance('Empty'), 'empty', componentProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerEmpty.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerEmptyState {
  view: string
}

export interface SchedulerEmptyProps extends BaseUIComponentProps<'div', SchedulerEmptyState> {}

export namespace SchedulerEmpty {
  export type State = SchedulerEmptyState
  export type Props = SchedulerEmptyProps
}
