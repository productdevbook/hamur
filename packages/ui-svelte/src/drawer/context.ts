import { getContext, setContext } from 'svelte'
import { drawerContext, drawerProviderPrimitive, nearestDrawer } from '@hamur/ui-dom/drawer'
import type { DrawerContext, DrawerProviderApi, DrawerVirtualKeyboard } from '@hamur/ui-dom/drawer'
import { useInstance, useSelect } from '../internals/primitive.svelte'

export type { DrawerContext, DrawerProviderApi, DrawerVirtualKeyboard }

const rendered = (state: Record<string, unknown>) =>
  [
    typeof state.snapPoint,
    state.snapPoint,
    state.popupHeight,
    state.frontmostHeight,
    state.hasNestedDrawer,
    state.nestedSwiping,
  ].join('|')

/**
 * The nearest drawer's context as upstream's tests read it (`DrawerRootContext`), over the
 * instance; reading it in a reactive scope follows the values it holds.
 */
export function useDrawerRootContext(optional?: false): DrawerContext
export function useDrawerRootContext(optional: true): DrawerContext | undefined
export function useDrawerRootContext(optional?: boolean) {
  const root = useInstance('dialog')
  const instance = root ? nearestDrawer(root) : null
  if (!instance) {
    if (optional) return undefined
    throw new Error(
      'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
    )
  }
  void useSelect(instance, rendered).value
  return drawerContext(instance)
}

/** The nearest `Drawer.Provider`'s registry, `undefined` without one. */
export function useDrawerProviderContext(): DrawerProviderApi | undefined {
  const instance = useInstance(drawerProviderPrimitive.name)
  return (instance?.api as DrawerProviderApi | undefined) ?? undefined
}

const keyboardKey = Symbol('DrawerVirtualKeyboard')

export const provideDrawerVirtualKeyboardContext = (keyboard: DrawerVirtualKeyboard) =>
  setContext(keyboardKey, keyboard)

/** The enclosing `Drawer.VirtualKeyboardProvider`'s touch handlers, `undefined` without one. */
export const useDrawerVirtualKeyboardContext = () =>
  getContext<DrawerVirtualKeyboard | undefined>(keyboardKey)
