/** The change details and actions the popups of the popup layer share. */
export interface PopupChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface PopupRootActions {
  unmount: () => void
  close: () => void
}
