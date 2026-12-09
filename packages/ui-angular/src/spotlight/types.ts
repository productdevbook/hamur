import type { DialogStore } from '../dialog'
import type { PopupChangeEventDetails, PopupRootActions } from '../internals/popupTypes'

export type SpotlightChangeEventDetails = PopupChangeEventDetails
export type SpotlightRootActions = PopupRootActions

export interface SpotlightOpenChangeEvent {
  open: boolean
  details: SpotlightChangeEventDetails
}

export type SpotlightStore = DialogStore
