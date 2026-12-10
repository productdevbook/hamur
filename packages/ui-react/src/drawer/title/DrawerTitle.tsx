'use client'
import type * as React from 'react'
import { drawerPrimitive, drawerTags } from '@hamur/ui-dom/drawer'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

const parts = popupParts(drawerPrimitive, drawerTags, 'Drawer')

/**
 * A heading that labels the drawer.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export const DrawerTitle = parts.Title as unknown as DrawerTitle

export interface DrawerTitleProps extends BaseUIComponentProps<'h2', DrawerTitleState> {}

export interface DrawerTitleState {}

export interface DrawerTitle {
  (componentProps: DrawerTitleProps): React.JSX.Element
}

export namespace DrawerTitle {
  export type Props = DrawerTitleProps
  export type State = DrawerTitleState
}
