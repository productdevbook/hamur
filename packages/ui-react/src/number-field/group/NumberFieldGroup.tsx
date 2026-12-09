'use client'
import type * as React from 'react'
import { parts } from '../root/NumberFieldRoot'
import type { NumberFieldRootState } from '../root/NumberFieldRoot'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * Groups the input with the increment and decrement buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export const NumberFieldGroup = parts.Group as unknown as (
  props: NumberFieldGroup.Props,
) => React.JSX.Element

export interface NumberFieldGroupState extends NumberFieldRootState {}

export interface NumberFieldGroupProps extends BaseUIComponentProps<'div', NumberFieldGroupState> {}

export namespace NumberFieldGroup {
  export type State = NumberFieldGroupState
  export type Props = NumberFieldGroupProps
}
