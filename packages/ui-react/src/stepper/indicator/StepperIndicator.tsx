'use client'
import * as React from 'react'
import type { StepperItemState } from '@hamur/ui-core'
import { getStepperItemInfo } from '@hamur/ui-dom/stepper'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useStepperInstance } from '../root/StepperRoot'
import { useStepperItemContext } from '../item/StepperItemContext'

/**
 * The step's marker, hidden from assistive technology. Shows the step's 1-based position unless
 * it has children.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperIndicator(componentProps: StepperIndicator.Props) {
  const instance = useStepperInstance()
  const item = useStepperItemContext()
  let { children } = componentProps
  if (children == null) {
    const { index } = getStepperItemInfo(instance.state as never, instance.options as never, item)
    children = index >= 0 ? index + 1 : null
  }
  return usePart(
    instance,
    'indicator',
    { ...componentProps, item, children, partKey: React.useId() } as UsePartProps,
    'span',
  )
}

export interface StepperIndicatorState extends StepperItemState {}

export interface StepperIndicatorProps extends BaseUIComponentProps<
  'span',
  StepperIndicatorState
> {}

export namespace StepperIndicator {
  export type State = StepperIndicatorState
  export type Props = StepperIndicatorProps
}
