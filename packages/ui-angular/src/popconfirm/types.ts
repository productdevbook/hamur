import type { PopconfirmConfirmDetails } from '@hamur/ui-core'
import type { PopoverRuntime } from '@hamur/ui-dom/popups/popoverRuntime'

export type { PopconfirmConfirmDetails }

export interface PopconfirmChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface PopconfirmOpenChangeEvent {
  open: boolean
  details: PopconfirmChangeEventDetails
}

export interface PopconfirmRootActions {
  unmount: () => void
  close: () => void
}

export type PopconfirmStore = PopoverRuntime['store']
