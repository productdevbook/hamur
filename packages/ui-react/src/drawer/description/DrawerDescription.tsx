'use client'
import type * as React from 'react'
import { drawerPrimitive, drawerTags } from '@hamur/ui-dom/drawer'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

const parts = popupParts(drawerPrimitive, drawerTags, 'Drawer')

/**
 * A paragraph with additional information about the drawer.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export const DrawerDescription = parts.Description as unknown as DrawerDescription

export interface DrawerDescriptionProps extends BaseUIComponentProps<'p', DrawerDescriptionState> {}

export interface DrawerDescriptionState {}

export interface DrawerDescription {
  (componentProps: DrawerDescriptionProps): React.JSX.Element
}

export namespace DrawerDescription {
  export type Props = DrawerDescriptionProps
  export type State = DrawerDescriptionState
}
