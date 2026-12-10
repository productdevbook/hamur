'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useSchedulerInstance } from '../root/SchedulerRoot'

/**
 * The current time, rendered by the app in today's first visible slot while now is inside the
 * window (`grid.now`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerNowIndicator = function SchedulerNowIndicator(
  componentProps: SchedulerNowIndicator.Props,
) {
  const instance = useSchedulerInstance('NowIndicator')
  const partKey = React.useId()
  return usePart(instance, 'nowIndicator', { ...componentProps, partKey }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerNowIndicator.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerNowIndicatorState {}

export interface SchedulerNowIndicatorProps extends BaseUIComponentProps<
  'div',
  SchedulerNowIndicatorState
> {}

export namespace SchedulerNowIndicator {
  export type State = SchedulerNowIndicatorState
  export type Props = SchedulerNowIndicatorProps
}
