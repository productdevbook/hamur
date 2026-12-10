import type { JSX } from '@solidjs/web'
import type { StepperOrientation } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useStepperInstance } from './StepperRoot'

interface StepperNavigationState {
  /**
   * Whether the button cannot be used: at its bound, or when the stepper is disabled.
   */
  disabled: boolean
  /**
   * The orientation of the step list.
   */
  orientation: StepperOrientation
}

interface StepperNavigationProps
  extends
    PartProps<StepperNavigationState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the button stays focusable while it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

/**
 * Goes to the previous enabled step, without validating. It is `aria-disabled`, not
 * `disabled`, at the first enabled step, so it keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperPrevious(props: StepperPreviousProps): JSX.Element {
  return usePart(useStepperInstance(), 'previous', props as UsePartProps, 'button')
}

export interface StepperPreviousState extends StepperNavigationState {}

export interface StepperPreviousProps extends StepperNavigationProps {}

export namespace StepperPrevious {
  export type State = StepperPreviousState
  export type Props = StepperPreviousProps
}

/**
 * Goes to the next enabled step, validating the current one with `linear`. It is never a submit
 * button, and is `aria-disabled`, not `disabled`, at the last enabled step.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperNext(props: StepperNextProps): JSX.Element {
  return usePart(useStepperInstance(), 'next', props as UsePartProps, 'button')
}

export interface StepperNextState extends StepperNavigationState {}

export interface StepperNextProps extends StepperNavigationProps {}

export namespace StepperNext {
  export type State = StepperNextState
  export type Props = StepperNextProps
}
