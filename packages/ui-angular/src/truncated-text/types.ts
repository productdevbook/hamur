import type { TruncatedTextChangeEventDetails as TruncatedChangeDetails } from '@hamur/ui-core'
import type { TooltipRuntime } from '@hamur/ui-dom/popups/tooltipRuntime'
import type { PopupChangeEventDetails, PopupRootActions } from '../internals/popupTypes'

export type TruncatedTextChangeEventDetails = PopupChangeEventDetails
export type TruncatedTextRootActions = PopupRootActions
export type TruncatedTextTruncatedChangeEventDetails = TruncatedChangeDetails

export interface TruncatedTextOpenChangeEvent {
  open: boolean
  details: TruncatedTextChangeEventDetails
}

export interface TruncatedTextTruncatedChangeEvent {
  value: boolean
  details: TruncatedTextTruncatedChangeEventDetails
}

export type TruncatedTextStore = TooltipRuntime['store']
