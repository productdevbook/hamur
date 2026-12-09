import { REASONS } from '@hamur/ui-core'
import type { StateAttributesMapping } from '@hamur/ui-core'
import type { MenuOpenEventDetails } from './menuPositioner'

type Ref<T> = { current: T }

export type MenubarOrientation = 'horizontal' | 'vertical'

/** What `Menubar` shares with the menus inside it (`{ type: 'menubar', context }`). */
export interface MenubarContextValue {
  modal: boolean
  disabled: boolean
  contentElement: HTMLElement | null
  setContentElement(element: HTMLElement | null): void
  hasSubmenuOpen: boolean
  setHasSubmenuOpen(open: boolean): void
  orientation: MenubarOrientation
  allowMouseUpTriggerRef: Ref<boolean>
  rootId: string | undefined
}

export interface MenubarState {
  orientation: MenubarOrientation
  modal: boolean
  hasSubmenuOpen: boolean
}

export const menubarStateAttributesMapping: StateAttributesMapping<MenubarState> = {
  hasSubmenuOpen(value) {
    return value ? { 'data-has-submenu-open': '' } : null
  },
}

/** The menubar element's own props, before the consumer's. */
export function getMenubarProps(id: string | undefined, orientation: MenubarOrientation) {
  return { role: 'menubar', id, 'aria-orientation': orientation }
}

export const MENUBAR_ERROR =
  'Base UI: MenubarContext is missing. Menubar parts must be placed within <Menubar>.'

interface TreeEvents {
  on(name: string, handler: (details: any) => void): void
  off(name: string, handler: (details: any) => void): void
}

/**
 * Tracks whether a menu of the menubar is open: `hasSubmenuOpen` turns on when one of the
 * menubar's own menus (`parentNodeId` is the menubar's node) opens, and off when it closes for
 * any reason but a sibling opening or arrow navigation to a sibling, which hand the open state
 * to the next menu.
 * @returns A function that stops tracking.
 */
export function trackMenubarSubmenuOpen(
  events: TreeEvents,
  nodeId: string | undefined,
  getContext: () => Pick<MenubarContextValue, 'hasSubmenuOpen' | 'setHasSubmenuOpen'>,
) {
  function onSubmenuOpenChange(details: MenuOpenEventDetails) {
    if (!details.nodeId || details.parentNodeId !== nodeId) {
      return
    }
    const context = getContext()
    if (details.open) {
      if (!context.hasSubmenuOpen) {
        context.setHasSubmenuOpen(true)
      }
    } else if (
      details.reason !== REASONS.siblingOpen &&
      details.reason !== REASONS.listNavigation
    ) {
      context.setHasSubmenuOpen(false)
    }
  }
  events.on('menuopenchange', onSubmenuOpenChange)
  return () => events.off('menuopenchange', onSubmenuOpenChange)
}
