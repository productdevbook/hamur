import type { MenuRuntime } from '@hamur/ui-dom/popups/menuRuntime'

export interface MenuChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface MenuOpenChangeEvent {
  open: boolean
  details: MenuChangeEventDetails
}

export interface MenuRootActions {
  unmount: () => void
  close: () => void
}

export interface MenuItemHighlightedEvent {
  item: HTMLElement | undefined
  details: { reason: string; event: Event; label: string | undefined }
}

export interface MenuCheckedChangeEvent {
  checked: boolean
  details: MenuChangeEventDetails
}

export interface MenuValueChangeEvent {
  value: any
  details: MenuChangeEventDetails
}

export type MenuStore = MenuRuntime['store']
