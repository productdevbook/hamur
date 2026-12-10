import { merge } from 'solid-js'
import type { PartProps } from '../internals/Element'
import type { JSX } from '@solidjs/web'
import { MenuRadioItemContext, useMenuItemPart, useMenuRadioGroup } from './parts'

export interface MenuRadioItemState {
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
  /** Whether the radio item is currently selected. */
  checked: boolean
}

export interface MenuRadioItemProps extends PartProps<MenuRadioItemState> {
  /** Value of the radio item. This is the value that will be set in the MenuRadioGroup when the item is selected. */
  value: any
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
  [attribute: string]: any
}

/**
 * A menu item that works like a radio button in a given group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuRadioItem(props: MenuRadioItemProps): JSX.Element {
  const group = useMenuRadioGroup()
  return useMenuItemPart(
    'radioItem',
    merge(props, {
      get disabled() {
        return Boolean(props.disabled) || group.disabled
      },
      group: group.key,
    }),
    'div',
    MenuRadioItemContext,
  )
}
