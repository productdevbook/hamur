import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { parts } from './NumberFieldRoot'
import type {
  NumberFieldStepperButtonBaseProps,
  NumberFieldStepperButtonState,
} from './NumberFieldStepperButton'

/**
 * A stepper button that increases the field value when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldIncrement(props: NumberFieldIncrementProps): JSX.Element {
  return createComponent(parts.Increment, props as never)
}

export interface NumberFieldIncrementState extends NumberFieldStepperButtonState {}

export interface NumberFieldIncrementProps extends NumberFieldStepperButtonBaseProps {}

export namespace NumberFieldIncrement {
  export type State = NumberFieldIncrementState
  export type Props = NumberFieldIncrementProps
}
