'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { SchedulerGridSectionContext, useSchedulerInstance } from '../root/SchedulerRoot'
import type { SchedulerRootState } from '../root/SchedulerRoot'

/**
 * The rows of slots.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerGridBody = function SchedulerGridBody(
  componentProps: SchedulerGridBody.Props,
) {
  return (
    <SchedulerGridSectionContext.Provider value="body">
      {usePart(useSchedulerInstance('GridBody'), 'gridBody', componentProps, 'div')}
    </SchedulerGridSectionContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerGridBody.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerGridBodyState extends SchedulerRootState {}

export interface SchedulerGridBodyProps extends BaseUIComponentProps<
  'div',
  SchedulerGridBodyState
> {}

export namespace SchedulerGridBody {
  export type State = SchedulerGridBodyState
  export type Props = SchedulerGridBodyProps
}
