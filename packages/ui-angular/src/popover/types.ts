import type { PopoverRuntime } from '@hamur/ui-dom/popups/popoverRuntime'

export interface PopoverChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface PopoverOpenChangeEvent {
  open: boolean
  details: PopoverChangeEventDetails
}

export interface PopoverRootActions {
  unmount: () => void
  close: () => void
}

export type PopoverStore = PopoverRuntime['store']
