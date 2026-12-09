import type { DrawerSnapPoint, SwipeDirection } from '@hamur/ui-core'

export type DrawerSwipeDirection = SwipeDirection
export type { DrawerSnapPoint }
export { DrawerHandle, createDrawerHandle } from '@hamur/ui-dom/drawer'

export interface DrawerChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface DrawerSnapPointChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}
