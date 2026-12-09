import type { MenuChangeEventDetails, MenuRootActions, MenuStore } from '../menu'

export interface ContextMenuOpenChangeEvent {
  open: boolean
  details: MenuChangeEventDetails
}

export type ContextMenuRootActions = MenuRootActions

export type ContextMenuStore = MenuStore
