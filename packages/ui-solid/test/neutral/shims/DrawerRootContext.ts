import { useContext } from 'solid-js'
import { drawerContext, drawerPrimitive, nearestDrawer } from '@hamur/ui-dom/drawer'
import type { DrawerContext } from '@hamur/ui-dom/drawer'
import { detachedInstance, instanceContext, useSelect } from '../../../src/internals/primitive'

const fallback = detachedInstance(drawerPrimitive)
const rendered = (state: Record<string, unknown>) =>
  [
    typeof state.snapPoint,
    state.snapPoint,
    state.popupHeight,
    state.frontmostHeight,
    state.hasNestedDrawer,
    state.nestedSwiping,
  ].join('|')

/** The root's context as upstream's tests read it; the test-file component follows what it reads. */
export function useDrawerRootContext(optional?: false): DrawerContext
export function useDrawerRootContext(optional: true): DrawerContext | undefined
export function useDrawerRootContext(optional?: boolean) {
  const instance = nearestDrawer(useContext(instanceContext(drawerPrimitive)))
  useSelect(instance ?? fallback, rendered)()
  if (!instance) {
    if (optional) return undefined
    throw new Error(
      'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
    )
  }
  return drawerContext(instance)
}
