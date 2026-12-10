'use client'
import type { StepperOrientation } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useStepperInstance } from '../root/StepperRoot'

/**
 * Goes to the previous enabled step, without validating. It is `aria-disabled`, not
 * `disabled`, at the first enabled step, so it keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperPrevious(componentProps: StepperPrevious.Props) {
  return usePart(useStepperInstance(), 'previous', componentProps as UsePartProps, 'button')
}

export interface StepperPreviousState {
  /**
   * Whether the button cannot be used: at the first enabled step, or when the stepper is disabled.
   */
  disabled: boolean
  /**
   * The orientation of the step list.
   */
  orientation: StepperOrientation
}

export interface StepperPreviousProps
  extends NativeButtonProps, BaseUIComponentProps<'button', StepperPreviousState> {
  /**
   * Whether the button stays focusable while it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace StepperPrevious {
  export type State = StepperPreviousState
  export type Props = StepperPreviousProps
}
