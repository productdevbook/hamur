import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'

export interface ComboboxChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
  [key: string]: any
}

export type ComboboxOpenChangeEventDetails = ComboboxChangeEventDetails & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}

export interface ComboboxOpenChangeEvent {
  open: boolean
  details: ComboboxOpenChangeEventDetails
}

export interface ComboboxValueChangeEvent<Value = any> {
  value: Value
  details: ComboboxChangeEventDetails
}

export interface ComboboxInputValueChangeEvent {
  value: string
  details: ComboboxChangeEventDetails
}

export interface ComboboxItemHighlightedEvent {
  value: any
  details: { reason: string; event: Event; index: number }
}

export interface ComboboxRootActions {
  unmount: () => void
  close: () => void
}

export type ComboboxStore = ComboboxRuntime['store']
