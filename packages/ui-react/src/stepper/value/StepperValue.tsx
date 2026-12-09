'use client'
import type * as React from 'react'
import { getStepperValueValues } from '@hamur/ui-dom/stepper'
import type { BaseUIComponentProps } from '../../internals/types'
import { useSelect } from '../../internals/primitive'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useStepperInstance } from '../root/StepperRoot'

const selectVersion = (state: { version: number }) => state.version

/**
 * The current step's position as text: "Step 2 of 4". Plain text, not a live region.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperValue(componentProps: StepperValue.Props) {
  const instance = useStepperInstance()
  useSelect(instance, selectVersion)
  const { children } = componentProps
  const { values, text } = getStepperValueValues(instance.state as never, instance.options as never)
  return usePart(
    instance,
    'value',
    {
      ...componentProps,
      children: typeof children === 'function' ? children(values) : (children ?? text),
    } as UsePartProps,
    'span',
  )
}

export interface StepperValueValues {
  /** The current step's 1-based position. */
  index: number
  /** The number of steps. */
  count: number
  /** The current step's value. */
  value: any
  /** The current step's title. */
  title: string
}

export interface StepperValueState {}

export interface StepperValueProps extends Omit<
  BaseUIComponentProps<'span', StepperValueState>,
  'children'
> {
  /**
   * The text, or a function of the current step's position, the number of steps, its value and
   * its title.
   */
  children?: React.ReactNode | ((values: StepperValueValues) => React.ReactNode) | undefined
}

export namespace StepperValue {
  export type State = StepperValueState
  export type Props = StepperValueProps
  export type Values = StepperValueValues
}
