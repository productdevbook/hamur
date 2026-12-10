'use client'
import * as React from 'react'

/** `true` inside a Positioner: an Input there is the popup's own (`insidePopup`). */
export const ComboboxPositionerContext = React.createContext<boolean>(false)

const Required = React.createContext<true | undefined>(undefined)
export const ComboboxPositionerRequired = Required

export function useComboboxPositionerContext() {
  const context = React.useContext(Required)
  if (context === undefined) {
    throw new Error(
      'Base UI: <Combobox.Popup> and <Combobox.Arrow> must be used within the <Combobox.Positioner> component',
    )
  }
  return context
}
