import type { SwipeDirection } from '@hamur/ui-core'
import type { DrawerRuntime } from '@hamur/ui-dom/drawer'
import type { PopupChangeEventDetails, PopupRootActions } from '../internals/popupTypes'

export type DrawerSwipeDirection = SwipeDirection
export type DrawerSnapPoint = number | string
export type DrawerChangeEventDetails = PopupChangeEventDetails
export type DrawerRootActions = PopupRootActions

export interface DrawerOpenChangeEvent {
  open: boolean
  details: DrawerChangeEventDetails
}

export interface DrawerSnapPointChangeEvent {
  snapPoint: DrawerSnapPoint | null
  details: DrawerChangeEventDetails
}

export type DrawerStore = DrawerRuntime['store']
