import type { DialogRuntime } from '@hamur/ui-dom/dialog'
import type { PopupChangeEventDetails, PopupRootActions } from '../internals/popupTypes'

export type DialogChangeEventDetails = PopupChangeEventDetails
export type DialogRootActions = PopupRootActions

export interface DialogOpenChangeEvent {
  open: boolean
  details: DialogChangeEventDetails
}

export type DialogStore = DialogRuntime['store']
