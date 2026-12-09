import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { parts } from './ComboboxRoot'

export interface ComboboxInputGroupState extends FieldRootState {
  open: boolean
  disabled: boolean
  readOnly: boolean
  popupSide: string | null
  listEmpty: boolean
  placeholder: boolean
}

export interface ComboboxInputGroupProps extends PartProps<ComboboxInputGroupState> {
  [attribute: string]: any
}

/**
 * A wrapper for the input and its associated controls, such as the clear and trigger buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxInputGroup(props: ComboboxInputGroupProps): JSX.Element {
  return createComponent(parts.InputGroup, props as never)
}
