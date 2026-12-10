import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './NumberFieldRoot'
import type { NumberFieldRootState } from './context'

/**
 * Groups the input with the increment and decrement buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldGroup(props: NumberFieldGroupProps): JSX.Element {
  return createComponent(parts.Group, props as never)
}

export interface NumberFieldGroupState extends NumberFieldRootState {}

export interface NumberFieldGroupProps
  extends
    PartProps<NumberFieldGroupState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace NumberFieldGroup {
  export type State = NumberFieldGroupState
  export type Props = NumberFieldGroupProps
}
