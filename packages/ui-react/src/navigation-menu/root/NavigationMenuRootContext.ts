'use client'
import { NavigationMenuInstanceContext } from './NavigationMenuRoot'

/** The instance of the nearest root, as its parts read it. */
export const NavigationMenuRootContext = NavigationMenuInstanceContext

if (process.env.NODE_ENV !== 'production') {
  NavigationMenuRootContext.displayName = 'NavigationMenuRootContext'
}
