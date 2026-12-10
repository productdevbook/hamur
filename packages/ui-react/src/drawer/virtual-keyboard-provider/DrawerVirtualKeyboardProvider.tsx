'use client'
import * as React from 'react'
import { drawerPrimitive, drawerVirtualKeyboard, nearestDrawer } from '@hamur/ui-dom/drawer'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { instanceContext } from '../../internals/primitive'
import { DrawerVirtualKeyboardContext } from './DrawerVirtualKeyboardContext'

/**
 * Provides keyboard-aware focus and scroll handling for bottom-sheet drawers with form fields.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerVirtualKeyboardProvider(props: DrawerVirtualKeyboardProvider.Props) {
  const instance = nearestDrawer(React.useContext(instanceContext(drawerPrimitive)))
  if (!instance) {
    throw new Error(
      'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
    )
  }
  const keyboard = drawerVirtualKeyboard(instance)
  useIsoLayoutEffect(() => keyboard.connect(), [keyboard])
  return (
    <DrawerVirtualKeyboardContext.Provider value={keyboard}>
      {props.children}
    </DrawerVirtualKeyboardContext.Provider>
  )
}

export interface DrawerVirtualKeyboardProviderState {}

export interface DrawerVirtualKeyboardProviderProps {
  children?: React.ReactNode
}

export namespace DrawerVirtualKeyboardProvider {
  export type State = DrawerVirtualKeyboardProviderState
  export type Props = DrawerVirtualKeyboardProviderProps
}
