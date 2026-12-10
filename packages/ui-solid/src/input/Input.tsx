import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { inputPrimitive, inputTags } from '@hamur/ui-core/input'
import { createParts } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'
import type {
  FieldControlChangeEventDetails,
  FieldControlChangeEventReason,
  FieldControlProps,
  FieldControlState,
} from '../field/FieldControl'

const parts = createParts(inputPrimitive, inputTags, formControl)

/**
 * A native input element that automatically works with [Field](https://base-ui.com/react/components/field).
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Input](https://base-ui.com/react/components/input)
 */
export function Input(props: InputProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface InputProps extends FieldControlProps {}

export interface InputState extends FieldControlState {}

export type InputChangeEventReason = FieldControlChangeEventReason
export type InputChangeEventDetails = FieldControlChangeEventDetails

export namespace Input {
  export type Props = InputProps
  export type State = InputState
  export type ChangeEventReason = InputChangeEventReason
  export type ChangeEventDetails = InputChangeEventDetails
}
