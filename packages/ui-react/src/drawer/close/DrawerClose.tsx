'use client'
import type * as React from 'react'
import { drawerPrimitive, drawerTags } from '@hamur/ui-dom/drawer'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/primitive-popup'

const parts = popupParts(drawerPrimitive, drawerTags, 'Drawer')

/**
 * A button that closes the drawer.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export const DrawerClose = parts.Close as unknown as DrawerClose

export interface DrawerCloseProps
  extends NativeButtonProps, BaseUIComponentProps<'button', DrawerCloseState> {}

export interface DrawerCloseState {
  /**
   * Whether the button is currently disabled.
   */
  disabled: boolean
}

export interface DrawerClose {
  (componentProps: DrawerCloseProps): React.JSX.Element
}

export namespace DrawerClose {
  export type Props = DrawerCloseProps
  export type State = DrawerCloseState
}
