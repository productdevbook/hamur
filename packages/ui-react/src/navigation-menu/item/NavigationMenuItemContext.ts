'use client'
import * as React from 'react'

export interface NavigationMenuItemContextValue {
  value: any
}

export const NavigationMenuItemContext = React.createContext<
  NavigationMenuItemContextValue | undefined
>(undefined)

export function useNavigationMenuItemContext() {
  const value = React.useContext(NavigationMenuItemContext)
  if (!value) {
    throw new Error(
      'Base UI: NavigationMenuItem parts must be used within a <NavigationMenu.Item>.',
    )
  }
  return value
}

/** Whether a positioner or a portal is above a part: the parts that need one check it. */
export const NavigationMenuWithinContext = React.createContext<'portal' | 'positioner' | null>(null)

export function useInPositioner() {
  if (React.useContext(NavigationMenuWithinContext) !== 'positioner') {
    throw new Error(
      'Base UI: NavigationMenuPositionerContext is missing. ' +
        'NavigationMenuPositioner parts must be placed within <NavigationMenu.Positioner>.',
    )
  }
}
