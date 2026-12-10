'use client'
import * as React from 'react'
import type { DrawerVirtualKeyboard } from '@hamur/ui-dom/drawer'

export type DrawerVirtualKeyboardContext = DrawerVirtualKeyboard

export const DrawerVirtualKeyboardContext = React.createContext<
  DrawerVirtualKeyboardContext | undefined
>(undefined)

/** The enclosing `Drawer.VirtualKeyboardProvider`'s touch handlers, `undefined` without one. */
export function useDrawerVirtualKeyboardContext() {
  return React.useContext(DrawerVirtualKeyboardContext)
}
