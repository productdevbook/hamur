'use client'
import * as React from 'react'

/** The radio group its items name: its key and its `disabled`. */
export interface MenuRadioGroupContext {
  key?: string | undefined
  disabled: boolean
}

export const MenuRadioGroupContext = React.createContext<MenuRadioGroupContext | undefined>(
  undefined,
)

export function useMenuRadioGroupContext() {
  const context = React.useContext(MenuRadioGroupContext)
  if (context === undefined) {
    throw new Error(
      'Base UI: MenuRadioGroupContext is missing. MenuRadioGroup parts must be placed within <Menu.RadioGroup>.',
    )
  }
  return context
}
