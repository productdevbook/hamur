import type { PreviewCardRuntime } from '@hamur/ui-dom/popups/previewCardRuntime'
import type { PopupChangeEventDetails, PopupRootActions } from '../internals/popupTypes'

export type PreviewCardChangeEventDetails = PopupChangeEventDetails
export type PreviewCardRootActions = PopupRootActions

export interface PreviewCardOpenChangeEvent {
  open: boolean
  details: PreviewCardChangeEventDetails
}

export type PreviewCardStore = PreviewCardRuntime['store']
