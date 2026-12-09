'use client'
import type * as React from 'react'
import { inputPrimitive, inputTags } from '@hamur/ui-core/input'
import { createParts } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'
import type { BaseUIComponentProps } from '../internals/types'
import type { Field, FieldControlState } from '../field'

/**
 * A native input element that automatically works with [Field](https://base-ui.com/react/components/field).
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Input](https://base-ui.com/react/components/input)
 */
export const Input = createParts(inputPrimitive, inputTags, formControl)
  .Root as unknown as React.ForwardRefExoticComponent<
  Omit<Input.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface InputProps extends BaseUIComponentProps<'input', InputState> {
  /**
   * Callback fired when the `value` changes. Use when controlled.
   */
  onValueChange?: ((value: string, eventDetails: Input.ChangeEventDetails) => void) | undefined
  /**
   * The default value of the input. Use when uncontrolled.
   */
  defaultValue?: Field.Control.Props['defaultValue'] | undefined
  /**
   * The value of the input. Use when controlled.
   */
  value?: React.ComponentProps<'input'>['value'] | undefined
}

export interface InputState extends FieldControlState {}

export type InputChangeEventReason = Field.Control.ChangeEventReason
export type InputChangeEventDetails = Field.Control.ChangeEventDetails

export namespace Input {
  export type Props = InputProps
  export type State = InputState
  export type ChangeEventReason = InputChangeEventReason
  export type ChangeEventDetails = InputChangeEventDetails
}
