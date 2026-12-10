'use client'
import type * as React from 'react'
import { schedulerHeadingText } from '@hamur/ui-dom/scheduler-primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { selectSchedulerModel, useSchedulerInstance } from '../root/SchedulerRoot'
import type { SchedulerRootState } from '../root/SchedulerRoot'

/**
 * The range shown, which names the Root and the Grid and is spoken when it changes.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerHeading = function SchedulerHeading(componentProps: SchedulerHeading.Props) {
  const instance = useSchedulerInstance('Heading')
  const model = useSelect(instance, selectSchedulerModel)
  const id = useBaseUiId(componentProps.id)
  const { children } = componentProps
  return usePart(
    instance,
    'heading',
    { ...componentProps, id, children: children ?? schedulerHeadingText(model) },
    'h2',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerHeading.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface SchedulerHeadingState extends SchedulerRootState {}

export interface SchedulerHeadingProps extends BaseUIComponentProps<'h2', SchedulerHeadingState> {}

export namespace SchedulerHeading {
  export type State = SchedulerHeadingState
  export type Props = SchedulerHeadingProps
}
