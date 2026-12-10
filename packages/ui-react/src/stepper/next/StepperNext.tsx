'use client'
import type { StepperOrientation } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useStepperInstance } from '../root/StepperRoot'

/**
 * Goes to the next enabled step, validating the current one with `linear`. It is never a submit
 * button, and is `aria-disabled`, not `disabled`, at the last enabled step.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperNext(componentProps: StepperNext.Props) {
  return usePart(useStepperInstance(), 'next', componentProps as UsePartProps, 'button')
}

export interface StepperNextState {
  /**
   * Whether the button cannot be used: at the last enabled step, or when the stepper is disabled.
   */
  disabled: boolean
  /**
   * The orientation of the step list.
   */
  orientation: StepperOrientation
}

export interface StepperNextProps
  extends NativeButtonProps, BaseUIComponentProps<'button', StepperNextState> {
  /**
   * Whether the button stays focusable while it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace StepperNext {
  export type State = StepperNextState
  export type Props = StepperNextProps
}
