'use client'
import * as React from 'react'
import { drawerProviderPrimitive } from '@hamur/ui-dom/drawer'
import type { DrawerProviderApi, DrawerVisualState } from '@hamur/ui-dom/drawer'
import { instanceContext } from '../../internals/primitive'

export type DrawerProviderContext = DrawerProviderApi
export type { DrawerVisualState }
export type DrawerVisualStateStore = DrawerProviderApi['visualStateStore']

/** The nearest `Drawer.Provider`'s registry, `undefined` without one. */
export function useDrawerProviderContext(): DrawerProviderContext | undefined {
  const instance = React.useContext(instanceContext(drawerProviderPrimitive))
  return (instance?.api as DrawerProviderContext | undefined) ?? undefined
}
