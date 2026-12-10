'use client'
import * as React from 'react'
import { useMenuItemPart } from '../item/useMenuItemPart'
import type { BaseUIComponentProps } from '../../internals/types'

function MenuLinkItemPart(props: MenuLinkItem.Props) {
  return useMenuItemPart('linkItem', props)
}

/**
 * A link in the menu that can be used to navigate to a different page or section.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuLinkItem = MenuLinkItemPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuLinkItem.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface MenuLinkItemState {
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
}

export interface MenuLinkItemProps extends BaseUIComponentProps<
  'a',
  MenuLinkItemState,
  React.ComponentPropsWithRef<'a'>
> {
  /**
   * Overrides the text used for keyboard text navigation and filtering.
   * Falls back to the rendered text when not provided.
   */
  label?: string | undefined
  /**
   * @ignore
   */
  id?: string | undefined
  /**
   * Whether to close the menu when the item is clicked.
   * @default false
   */
  closeOnClick?: boolean | undefined
}

export namespace MenuLinkItem {
  export type State = MenuLinkItemState
  export type Props = MenuLinkItemProps
}
