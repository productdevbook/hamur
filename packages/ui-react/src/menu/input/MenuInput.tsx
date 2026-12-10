'use client'
import type * as React from 'react'
import { usePart } from '../../internals/primitive'
import { useMenuFilterInstance } from '../item/useMenuItemPart'
import type {
  FilterDropdownInputProps,
  FilterDropdownInputState,
} from '../../filter-dropdown/input/FilterDropdownInput'

// React wants a handler beside `value`; the slot's own `input` handler writes the query.
const noop = () => {}

function MenuInputPart(props: MenuInput.Props) {
  return usePart(useMenuFilterInstance('Input'), 'input', { onChange: noop, ...props }, 'input')
}

/**
 * A search field that filters the menu items.
 * Requires the menu to be wrapped in `Menu.FilterProvider`.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuInput = MenuInputPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface MenuInputState extends FilterDropdownInputState {}
export interface MenuInputProps extends FilterDropdownInputProps {}

export namespace MenuInput {
  export type State = MenuInputState
  export type Props = MenuInputProps
}
