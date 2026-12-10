'use client'
import type * as React from 'react'
import { usePart } from '../../internals/primitive'
import { useMenuFilterInstance } from '../item/useMenuItemPart'
import type {
  FilterDropdownClearProps,
  FilterDropdownClearState,
} from '../../filter-dropdown/clear/FilterDropdownClear'

function MenuClearPart(props: MenuClear.Props) {
  return usePart(useMenuFilterInstance('Clear'), 'clear', { ...props }, 'button')
}

/**
 * A button that clears the input text.
 * Requires the menu to be wrapped in `Menu.FilterProvider`.
 * Renders a `<button>` element when the input has text.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuClear = MenuClearPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuClear.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface MenuClearState extends FilterDropdownClearState {}
export interface MenuClearProps extends FilterDropdownClearProps {}

export namespace MenuClear {
  export type State = MenuClearState
  export type Props = MenuClearProps
}
