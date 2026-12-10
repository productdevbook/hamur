'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useComboboxInstance } from '../root/useComboboxInstance'
import type { FieldRoot } from '../../field/root/FieldRoot'
import type { Side } from '../../internals/useAnchorPositioning'

/**
 * A wrapper for the input and its associated controls.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxInputGroup(
  props: ComboboxInputGroup.Props & React.RefAttributes<HTMLDivElement>,
) {
  return usePart(useComboboxInstance(), 'inputGroup', { ...props }, 'div')
}

export interface ComboboxInputGroupState extends FieldRoot.State {
  /**
   * Whether the corresponding popup is open.
   */
  open: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the component should ignore user edits.
   */
  readOnly: boolean
  /**
   * Indicates which side the corresponding popup is positioned relative to its anchor.
   */
  popupSide: Side | null
  /**
   * Present when the corresponding items list is empty.
   */
  listEmpty: boolean
  /**
   * Whether the combobox doesn't have a value.
   */
  placeholder: boolean
}

export interface ComboboxInputGroupProps extends BaseUIComponentProps<
  'div',
  ComboboxInputGroup.State
> {}

export namespace ComboboxInputGroup {
  export type State = ComboboxInputGroupState
  export type Props = ComboboxInputGroupProps
}
