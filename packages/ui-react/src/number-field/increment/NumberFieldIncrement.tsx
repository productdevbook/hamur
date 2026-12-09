'use client'
import type * as React from 'react'
import { parts } from '../root/NumberFieldRoot'
import type { NumberFieldRootState } from '../root/NumberFieldRoot'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

/**
 * A stepper button that increases the field value when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export const NumberFieldIncrement = parts.Increment as unknown as (
  props: NumberFieldIncrement.Props,
) => React.JSX.Element

export interface NumberFieldIncrementState extends NumberFieldRootState {}

export interface NumberFieldIncrementProps
  extends NativeButtonProps, BaseUIComponentProps<'button', NumberFieldIncrementState> {}

export namespace NumberFieldIncrement {
  export type State = NumberFieldIncrementState
  export type Props = NumberFieldIncrementProps
}
