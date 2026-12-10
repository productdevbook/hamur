import type { PartProps } from '../internals/Element'
import type { JSX } from '@solidjs/web'
import type { MenuChangeEventDetails } from './context'
import { useMenuGroupPart } from './parts'

export interface MenuRadioGroupState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface MenuRadioGroupProps extends PartProps<MenuRadioGroupState> {
  /** The controlled value of the radio item that should be currently selected. */
  value?: any
  /** The uncontrolled value of the radio item that should be initially selected. */
  defaultValue?: any
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** Function called when the selected value changes. */
  onValueChange?: ((value: any, details: MenuChangeEventDetails) => void) | undefined
  [attribute: string]: any
}

/**
 * Groups related radio items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuRadioGroup(props: MenuRadioGroupProps): JSX.Element {
  return useMenuGroupPart('radioGroup', props)
}
