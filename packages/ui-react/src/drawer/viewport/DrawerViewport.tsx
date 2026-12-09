'use client'
import type * as React from 'react'
import { drawerPrimitive, drawerTags } from '@hamur/ui-dom/drawer'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, TransitionStatus } from '../../internals/primitive-popup'

const parts = popupParts(drawerPrimitive, drawerTags, 'Drawer')

/**
 * A positioning container for the drawer popup that can be made scrollable.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export const DrawerViewport = parts.Viewport as unknown as React.ForwardRefExoticComponent<
  Omit<DrawerViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DrawerViewportState {
  /**
   * Whether the drawer is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether the drawer is nested within another drawer.
   */
  nested: boolean
  /**
   * Whether the drawer has nested drawers open.
   */
  nestedDialogOpen: boolean
}

export interface DrawerViewportProps extends BaseUIComponentProps<'div', DrawerViewportState> {}

export namespace DrawerViewport {
  export type Props = DrawerViewportProps
  export type State = DrawerViewportState
}
