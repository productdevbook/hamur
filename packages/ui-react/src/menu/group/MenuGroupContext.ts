'use client'
import * as React from 'react'

export type MenuGroupContext = React.Dispatch<React.SetStateAction<string | undefined>>

export const MenuGroupContext = React.createContext<MenuGroupContext | undefined>(undefined)

export function useMenuGroupRootContext() {
  const context = React.useContext(MenuGroupContext)
  if (context === undefined) {
    throw new Error(
      'Base UI: MenuGroupContext is missing. Menu group parts must be used within <Menu.Group> or <Menu.RadioGroup>.',
    )
  }
  return context
}

/** The key of the nearest Group or RadioGroup, which the items inside name as `filterGroup`. */
export const MenuGroupKeyContext = React.createContext<string | undefined>(undefined)
