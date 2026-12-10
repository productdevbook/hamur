'use client'
import * as React from 'react'
import type { StepperItemState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useStepperInstance } from '../root/StepperRoot'
import { useStepperItemContext } from '../item/StepperItemContext'
import { useBaseUiId } from '../../internals/useBaseUiId'

/**
 * A description of the step, which describes its Trigger.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperDescription(componentProps: StepperDescription.Props) {
  const instance = useStepperInstance()
  const item = useStepperItemContext()
  const id = useBaseUiId(componentProps.id)
  return usePart(
    instance,
    'description',
    { ...componentProps, item, id, partKey: React.useId() } as UsePartProps,
    'span',
  )
}

export interface StepperDescriptionState extends StepperItemState {}

export interface StepperDescriptionProps extends BaseUIComponentProps<
  'span',
  StepperDescriptionState
> {}

export namespace StepperDescription {
  export type State = StepperDescriptionState
  export type Props = StepperDescriptionProps
}
