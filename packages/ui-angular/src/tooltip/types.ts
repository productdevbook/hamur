import type { TooltipRuntime } from '@hamur/ui-dom/popups/tooltipRuntime'
import type { PopupChangeEventDetails, PopupRootActions } from '../internals/popupTypes'

export type TooltipChangeEventDetails = PopupChangeEventDetails
export type TooltipRootActions = PopupRootActions

export interface TooltipOpenChangeEvent {
  open: boolean
  details: TooltipChangeEventDetails
}

export type TooltipStore = TooltipRuntime['store']
