import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { parts } from './NumberFieldRoot'
import type {
  NumberFieldStepperButtonBaseProps,
  NumberFieldStepperButtonState,
} from './NumberFieldStepperButton'

/**
 * A stepper button that decreases the field value when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldDecrement(props: NumberFieldDecrementProps): JSX.Element {
  return createComponent(parts.Decrement, props as never)
}

export interface NumberFieldDecrementState extends NumberFieldStepperButtonState {}

export interface NumberFieldDecrementProps extends NumberFieldStepperButtonBaseProps {}

export namespace NumberFieldDecrement {
  export type State = NumberFieldDecrementState
  export type Props = NumberFieldDecrementProps
}
