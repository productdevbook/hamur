'use client'
import * as React from 'react'

/** `true` inside a Chip: its remove button removes the chip it is in. */
export const ComboboxChipContext = React.createContext<true | undefined>(undefined)

export function useComboboxChipContext() {
  const context = React.useContext(ComboboxChipContext)
  if (!context) {
    throw new Error(
      'Base UI: ComboboxChipContext is missing. ComboboxChip parts must be placed within <Combobox.Chip>.',
    )
  }
  return context
}
