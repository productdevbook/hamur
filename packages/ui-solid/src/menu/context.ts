import { createContext } from 'solid-js'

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

export { MenuHandle, createMenuHandle } from '@hamur/ui-dom/menu'

/** Provided by `Menubar` for the menus it holds. */
export const MenubarContext = createContext<any>(null)
