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

export interface ComboboxOpenChangeEventDetails extends ComboboxChangeEventDetails {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose(): void
}
