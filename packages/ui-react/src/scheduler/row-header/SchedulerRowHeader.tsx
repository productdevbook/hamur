'use client'
import * as React from 'react'
import { schedulerRowHeaderText } from '@hamur/ui-dom/scheduler-primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  SchedulerGridSectionContext,
  selectSchedulerModel,
  useSchedulerInstance,
} from '../root/SchedulerRoot'

/**
 * A row's header: the time of the hour's first slot, nothing on the hour's other rows, or the
 * all-day row's “All day” in the GridHeader.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerRowHeader = function SchedulerRowHeader(
  componentProps: SchedulerRowHeader.Props,
) {
  const instance = useSchedulerInstance('RowHeader')
  const model = useSelect(instance, selectSchedulerModel)
  const section = React.useContext(SchedulerGridSectionContext)
  const partKey = React.useId()
  const { time, children } = componentProps
  return usePart(
    instance,
    'rowHeader',
    {
      ...componentProps,
      section,
      partKey,
      children:
        children === undefined ? schedulerRowHeaderText(model, { time, section }) : children,
    },
    'div',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerRowHeader.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerRowHeaderState {
  /** Whether the row is the first of an hour. */
  hour: boolean
  /** Whether it is the all-day row's header. */
  allDay: boolean
}

export interface SchedulerRowHeaderProps extends BaseUIComponentProps<
  'div',
  SchedulerRowHeaderState
> {
  /**
   * The time of the hour's first slot, a `TimeString`; the hour's other rows leave it out.
   */
  time?: string | undefined
}

export namespace SchedulerRowHeader {
  export type State = SchedulerRowHeaderState
  export type Props = SchedulerRowHeaderProps
}
