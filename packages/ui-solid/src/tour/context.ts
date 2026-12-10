export interface TourChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface TourStepChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  /** The requested step's index. */
  index: number
  /** The number of steps. */
  count: number
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}
