import { createComponent, createContext, onSettled, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { drawerPrimitive, drawerVirtualKeyboard, nearestDrawer } from '@hamur/ui-dom/drawer'
import type { DrawerVirtualKeyboard } from '@hamur/ui-dom/drawer'
import { instanceContext } from '../internals/primitive'

export interface DrawerVirtualKeyboardProviderProps {
  children?: JSX.Element
}

export const DrawerVirtualKeyboardContext = createContext<DrawerVirtualKeyboard | null>(null)

export const useDrawerVirtualKeyboardContext = () =>
  useContext(DrawerVirtualKeyboardContext) ?? undefined

/**
 * Provides keyboard-aware focus and scroll handling for bottom-sheet drawers with form fields.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerVirtualKeyboardProvider(props: DrawerVirtualKeyboardProviderProps) {
  const instance = nearestDrawer(useContext(instanceContext(drawerPrimitive)))
  if (!instance) {
    throw new Error(
      'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
    )
  }
  const keyboard = drawerVirtualKeyboard(instance)
  onSettled(() => keyboard.connect())
  return createComponent(DrawerVirtualKeyboardContext, {
    value: keyboard,
    get children() {
      return props.children
    },
  })
}
