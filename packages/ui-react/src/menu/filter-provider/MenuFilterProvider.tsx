'use client'
import { withMenuFilter } from '@hamur/ui-dom/popups/menuRuntime'
import * as React from 'react'
import type { MenuFilterProviderOptions } from './MenuFilterProviderOptions'
import { MenuFilterProviderContext } from './MenuFilterProviderContext'
import type { FilterDropdownRoot } from '../../filter-dropdown/root/FilterDropdownRootContext'

/**
 * Enables filtering for the menu or submenu it wraps. Add `Menu.Input` to the popup and place
 * its items in `Menu.List`.
 * Wrap each searchable submenu in its own provider.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuFilterProvider(props: MenuFilterProvider.Props): React.JSX.Element {
  const { children, filter, value, defaultValue, onValueChange, autoHighlight, locale } = props
  const contextValue = React.useMemo(
    () => ({ options: withMenuFilter(props) }),
    [filter, value, defaultValue, onValueChange, autoHighlight, locale],
  )
  return (
    <MenuFilterProviderContext.Provider value={contextValue}>
      {children}
    </MenuFilterProviderContext.Provider>
  )
}

export interface MenuFilterProviderState {}

export interface MenuFilterProviderProps extends MenuFilterProviderOptions {
  /**
   * The `<Menu.Root>` or `<Menu.SubmenuRoot>` to make filterable.
   */
  children?: React.ReactNode
}

export type MenuFilterProviderChangeEventReason = FilterDropdownRoot.ChangeEventReason
export type MenuFilterProviderChangeEventDetails = FilterDropdownRoot.ChangeEventDetails

export namespace MenuFilterProvider {
  export type State = MenuFilterProviderState
  export type Props = MenuFilterProviderProps
  export type ChangeEventReason = MenuFilterProviderChangeEventReason
  export type ChangeEventDetails = MenuFilterProviderChangeEventDetails
}
