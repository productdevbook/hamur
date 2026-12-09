'use client'
import * as React from 'react'

/** The key of the enclosing Group, which its GroupLabel names. */
export const GridListGroupContext = React.createContext<string | undefined>(undefined)

export function useGridListGroupContext() {
  const context = React.useContext(GridListGroupContext)
  if (context === undefined) {
    throw new Error(
      'Base UI: GridListGroupContext is missing. GridListGroup parts must be placed within <GridList.Group>.',
    )
  }
  return context
}
