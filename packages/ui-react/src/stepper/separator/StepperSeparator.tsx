'use client'
import * as React from 'react'
import type { StepperItemState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useStepperInstance } from '../root/StepperRoot'
import { useStepperItemContext } from '../item/StepperItemContext'

/**
 * The line between steps, hidden from assistive technology and styled by its step's state.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperSeparator(componentProps: StepperSeparator.Props) {
  const instance = useStepperInstance()
  const item = useStepperItemContext()
  return usePart(
    instance,
    'separator',
    { ...componentProps, item, partKey: React.useId() } as UsePartProps,
    'div',
  )
}

export interface StepperSeparatorState extends StepperItemState {}

export interface StepperSeparatorProps extends BaseUIComponentProps<'div', StepperSeparatorState> {}

export namespace StepperSeparator {
  export type State = StepperSeparatorState
  export type Props = StepperSeparatorProps
}
