'use client'
import * as React from 'react'
import type { SchedulerSlotState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useSchedulerInstance } from '../root/SchedulerRoot'

/**
 * A cell of the grid: a timed slot (`start`), an all-day cell or a month cell (`date`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerSlot = function SchedulerSlot(componentProps: SchedulerSlot.Props) {
  const instance = useSchedulerInstance('Slot')
  const partKey = React.useId()
  return usePart(instance, 'slot', { ...componentProps, partKey }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerSlot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerSlotProps extends BaseUIComponentProps<'div', SchedulerSlotState> {
  /**
   * The start of a timed slot, a `DateTimeString`.
   */
  start?: string | undefined
  /**
   * The day of an all-day cell or a month cell, a `DateString`.
   */
  date?: string | undefined
}

export namespace SchedulerSlot {
  export type State = SchedulerSlotState
  export type Props = SchedulerSlotProps
}
