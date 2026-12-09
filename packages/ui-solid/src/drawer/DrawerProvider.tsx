import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { drawerProviderPrimitive, drawerProviderTags } from '@hamur/ui-dom/drawer'
import { createParts } from '../internals/primitive'

export interface DrawerProviderProps {
  children?: JSX.Element
}

const Root = createParts(drawerProviderPrimitive, drawerProviderTags).Root

/**
 * Provides a shared context for coordinating global Drawer UI, such as indent/background effects
 * based on whether any Drawer is open.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerProvider(props: DrawerProviderProps): JSX.Element {
  return createComponent(Root, props as never)
}
