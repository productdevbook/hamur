import type { PartProps } from '../internals/Element'
import type { JSX } from '@solidjs/web'
import { useMenuItemPart } from './parts'

export interface MenuLinkItemState {
  /** Whether the item is highlighted. */
  highlighted: boolean
}

export interface MenuLinkItemProps extends PartProps<MenuLinkItemState> {
  id?: string | undefined
  /**
   * Overrides the text label to use when the item is matched during keyboard text navigation.
   */
  label?: string | undefined
  /**
   * Whether to close the menu when the item is clicked.
   * @default false
   */
  closeOnClick?: boolean | undefined
  [attribute: string]: any
}

/**
 * A link in the menu that can be used to navigate to a different page or section.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuLinkItem(props: MenuLinkItemProps): JSX.Element {
  return useMenuItemPart('linkItem', props, 'a')
}
