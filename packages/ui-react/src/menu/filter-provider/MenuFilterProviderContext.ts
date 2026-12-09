'use client'
import * as React from 'react'
import type { MenuFilterProviderOptions } from './MenuFilterProviderOptions'

/** What `Menu.FilterProvider` hands to the root directly inside it: the `filter` option. */
export interface MenuFilterProviderContext {
  options: MenuFilterProviderOptions
}

/**
 * Non-null only directly below a provider. The root that consumes it resets it, so a plain
 * `Menu.SubmenuRoot` inside a filterable menu stays plain.
 */
export const MenuFilterProviderContext = React.createContext<MenuFilterProviderContext | null>(null)
