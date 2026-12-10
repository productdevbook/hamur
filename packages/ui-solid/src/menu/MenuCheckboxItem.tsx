import type { PartProps } from '../internals/Element'
import type { JSX } from '@solidjs/web'
import type { MenuChangeEventDetails } from './context'
import { MenuCheckboxItemContext, useMenuItemPart } from './parts'

export interface MenuCheckboxItemState {
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
  /** Whether the checkbox item is currently ticked. */
  checked: boolean
}

export interface MenuCheckboxItemProps extends PartProps<MenuCheckboxItemState> {
  id?: string | undefined
  /**
   * Overrides the text label to use when the item is matched during keyboard text navigation.
   */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop.
   * @default false
   */
  nativeButton?: boolean | undefined
  /**
   * Whether to close the menu when the item is clicked.
   * @default false
   */
  closeOnClick?: boolean | undefined
  /** Whether the checkbox item is currently ticked. Controlled: pair with `onCheckedChange`. */
  checked?: boolean | undefined
  /**
   * Whether the checkbox item is initially ticked.
   * @default false
   */
  defaultChecked?: boolean | undefined
  /** Event handler called when the checkbox item is ticked or unticked. */
  onCheckedChange?: ((checked: boolean, details: MenuChangeEventDetails) => void) | undefined
  [attribute: string]: any
}

/**
 * A menu item that toggles a setting on or off.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuCheckboxItem(props: MenuCheckboxItemProps): JSX.Element {
  return useMenuItemPart('checkboxItem', props, 'div', MenuCheckboxItemContext)
}
