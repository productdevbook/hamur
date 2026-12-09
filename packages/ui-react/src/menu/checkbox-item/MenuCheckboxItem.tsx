'use client'
import * as React from 'react'
import { useMenuItemPart } from '../item/useMenuItemPart'
import { MenuCheckboxItemContext } from './MenuCheckboxItemContext'
import type { MenuRoot } from '../root/MenuRoot'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'

function MenuCheckboxItemPart(props: MenuCheckboxItem.Props) {
  return useMenuItemPart('checkboxItem', props, MenuCheckboxItemContext)
}

/**
 * A menu item that toggles a setting on or off.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuCheckboxItem = MenuCheckboxItemPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuCheckboxItem.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface MenuCheckboxItemState {
  /**
   * Whether the checkbox item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the checkbox item is currently highlighted.
   */
  highlighted: boolean
  /**
   * Whether the checkbox item is currently ticked.
   */
  checked: boolean
}

export interface MenuCheckboxItemProps
  extends NonNativeButtonProps, BaseUIComponentProps<'div', MenuCheckboxItemState> {
  /**
   * Whether the checkbox item is currently ticked.
   *
   * To render an uncontrolled checkbox item, use the `defaultChecked` prop instead.
   */
  checked?: boolean | undefined
  /**
   * Whether the checkbox item is initially ticked.
   *
   * To render a controlled checkbox item, use the `checked` prop instead.
   * @default false
   */
  defaultChecked?: boolean | undefined
  /**
   * Event handler called when the checkbox item is ticked or unticked.
   */
  onCheckedChange?:
    | ((checked: boolean, eventDetails: MenuCheckboxItem.ChangeEventDetails) => void)
    | undefined
  /**
   * The click handler for the menu item.
   */
  onClick?: BaseUIComponentProps<'div', MenuCheckboxItemState>['onClick'] | undefined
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
   * @default false
   */
  closeOnClick?: boolean | undefined
}

export type MenuCheckboxItemChangeEventReason = MenuRoot.ChangeEventReason
export type MenuCheckboxItemChangeEventDetails = MenuRoot.ChangeEventDetails

export namespace MenuCheckboxItem {
  export type State = MenuCheckboxItemState
  export type Props = MenuCheckboxItemProps
  export type ChangeEventReason = MenuCheckboxItemChangeEventReason
  export type ChangeEventDetails = MenuCheckboxItemChangeEventDetails
}
