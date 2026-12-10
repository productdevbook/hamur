'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { SchedulerGridSectionContext, useSchedulerInstance } from '../root/SchedulerRoot'
import type { SchedulerRootState } from '../root/SchedulerRoot'

/**
 * The rows above the slots: the day headers and the all-day row.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerGridHeader = function SchedulerGridHeader(
  componentProps: SchedulerGridHeader.Props,
) {
  return (
    <SchedulerGridSectionContext.Provider value="header">
      {usePart(useSchedulerInstance('GridHeader'), 'gridHeader', componentProps, 'div')}
    </SchedulerGridSectionContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerGridHeader.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerGridHeaderState extends SchedulerRootState {}

export interface SchedulerGridHeaderProps extends BaseUIComponentProps<
  'div',
  SchedulerGridHeaderState
> {}

export namespace SchedulerGridHeader {
  export type State = SchedulerGridHeaderState
  export type Props = SchedulerGridHeaderProps
}
