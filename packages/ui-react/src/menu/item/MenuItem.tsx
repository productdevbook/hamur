'use client'
import * as React from 'react'
import { useMenuItemPart } from '../item/useMenuItemPart'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'

function MenuItemPart(props: MenuItem.Props) {
  return useMenuItemPart('item', props)
}

/**
 * An individual interactive item in the menu.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuItem = MenuItemPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuItem.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface MenuItemState {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
}

export interface MenuItemProps
  extends NonNativeButtonProps, BaseUIComponentProps<'div', MenuItemState> {
  /**
   * The click handler for the menu item.
   */
  onClick?: BaseUIComponentProps<'div', MenuItemState>['onClick'] | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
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
   *
   * @default true
   */
  closeOnClick?: boolean | undefined
}

export namespace MenuItem {
  export type State = MenuItemState
  export type Props = MenuItemProps
}
