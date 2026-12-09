'use client'
import type * as React from 'react'
import { useMenuGroupPart } from '../item/useMenuItemPart'
import type { BaseUIComponentProps } from '../../internals/types'

function MenuGroupPart(props: MenuGroup.Props) {
  return useMenuGroupPart('group', props)
}

/**
 * Groups related menu items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuGroup = MenuGroupPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuGroup.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MenuGroupProps extends BaseUIComponentProps<'div', MenuGroupState> {
  /**
   * The content of the component.
   */
  children?: React.ReactNode
}

export interface MenuGroupState {}

export namespace MenuGroup {
  export type Props = MenuGroupProps
  export type State = MenuGroupState
}
