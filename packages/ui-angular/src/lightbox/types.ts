import type { DialogStore } from '../dialog'
import type { PopupChangeEventDetails } from '../internals/popupTypes'

export type LightboxOpenChangeEventDetails = PopupChangeEventDetails

export interface LightboxOpenChangeEvent {
  open: boolean
  details: LightboxOpenChangeEventDetails
}

export type LightboxStore = DialogStore
