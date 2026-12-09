'use client'
import type * as React from 'react'
import { usePart } from '../../internals/primitive'
import { useMenuFilterInstance } from '../item/useMenuItemPart'
import type {
  FilterDropdownEmptyProps,
  FilterDropdownEmptyState,
} from '../../filter-dropdown/empty/FilterDropdownEmpty'

function MenuEmptyPart(props: MenuEmpty.Props) {
  return usePart(useMenuFilterInstance('Empty'), 'empty', { ...props }, 'div')
}

/**
 * A message shown when the menu has no matching items.
 * Requires the menu to be wrapped in `Menu.FilterProvider`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuEmpty = MenuEmptyPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuEmpty.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MenuEmptyState extends FilterDropdownEmptyState {}
export interface MenuEmptyProps extends FilterDropdownEmptyProps {}

export namespace MenuEmpty {
  export type State = MenuEmptyState
  export type Props = MenuEmptyProps
}
