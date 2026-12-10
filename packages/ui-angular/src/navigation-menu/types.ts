export interface NavigationMenuChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface NavigationMenuValueChangeEvent<Value = any> {
  value: Value | null
  details: NavigationMenuChangeEventDetails
}

export interface NavigationMenuRootActions {
  unmount: () => void
  close: () => void
}
