import { useContext } from 'solid-js'
import { drawerProviderPrimitive } from '@hamur/ui-dom/drawer'
import type { DrawerProviderApi } from '@hamur/ui-dom/drawer'
import { instanceContext } from '../../../src/internals/primitive'

/** The nearest `Drawer.Provider`'s registry, `undefined` without one. */
export function useDrawerProviderContext(): DrawerProviderApi | undefined {
  return (
    (useContext(instanceContext(drawerProviderPrimitive))?.api as DrawerProviderApi) ?? undefined
  )
}
