'use client'
import type * as React from 'react'
import { drawerProviderPrimitive, drawerProviderTags } from '@hamur/ui-dom/drawer'
import { createParts } from '../../internals/primitive'

/**
 * Provides a shared context for coordinating global Drawer UI, such as indent/background effects based on whether any Drawer is open.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export const DrawerProvider: React.FC<DrawerProvider.Props> = createParts(
  drawerProviderPrimitive,
  drawerProviderTags,
).Root

export interface DrawerProviderState {}

export interface DrawerProviderProps {
  children?: React.ReactNode
}

export namespace DrawerProvider {
  export type State = DrawerProviderState
  export type Props = DrawerProviderProps
}
