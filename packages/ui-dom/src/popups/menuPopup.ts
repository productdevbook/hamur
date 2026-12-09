import { createChangeEventDetails, REASONS } from '@hamur/ui-core'

/**
 * Resolves the popup's `aria-labelledby`: an explicit label wins, and otherwise the popup is
 * labelled by the trigger that opened it.
 */
export function resolvePopupLabelledBy(
  ariaLabel: string | undefined,
  ariaLabelledBy: string | undefined,
  activeTriggerElement: Element | null,
  activeTriggerId: string | null,
) {
  if (ariaLabelledBy == null && !ariaLabel) {
    // Prefer the element's live id: a `render` element's own id wins over the registered one.
    ariaLabelledBy = activeTriggerElement
      ? activeTriggerElement.id || undefined
      : activeTriggerId || undefined
  }

  return ariaLabelledBy
}

/**
 * The popup's `initialFocus` when the consumer sets none: a root menu focuses its popup, or its
 * list when one holds the `menu` role.
 */
export function getMenuPopupInitialFocus(input: {
  store: any
  initialFocusProp: unknown
  parentType: string | undefined
  listElement: HTMLElement | null
}) {
  const { store, initialFocusProp, parentType, listElement } = input
  let initialFocus: any = initialFocusProp ?? parentType !== 'menu'
  if (initialFocusProp === undefined && listElement && parentType !== 'menu') {
    initialFocus = () => {
      // A keyboard or screen reader open highlights an item, which list navigation focuses.
      if (store.state.activeIndex !== null) {
        return false
      }
      // The list holds the `menu` role, so a pointer open lands focus on it rather than on the
      // presentational popup.
      return listElement
    }
  }
  return initialFocus
}

/** Whether focus returns to the trigger by default when the popup closes. */
export function shouldReturnFocus(input: {
  parentType: string | undefined
  activeTriggerElement: Element | null
  lastOpenChangeReason: string | null
}) {
  const { parentType, activeTriggerElement, lastOpenChangeReason } = input
  let returnFocus = parentType === undefined || parentType === 'context-menu'
  if (
    activeTriggerElement ||
    (parentType === 'menubar' && lastOpenChangeReason !== REASONS.outsidePress)
  ) {
    returnFocus = true
  }
  return returnFocus
}

/**
 * Closes the menu when something in the tree asks it to, such as pressing an item.
 * @returns A function that stops listening.
 */
export function connectMenuTreeClose(
  store: { setOpen(open: boolean, details: any): void },
  floatingTreeRoot: {
    events: { on(n: string, h: any): void; off(n: string, h: any): void }
  },
) {
  function handleClose(event: { domEvent: Event | undefined; reason: string }) {
    store.setOpen(false, createChangeEventDetails(event.reason, event.domEvent))
  }

  floatingTreeRoot.events.on('close', handleClose)

  return () => {
    floatingTreeRoot.events.off('close', handleClose)
  }
}

/** The `aria-orientation` of a menu: `menu` is implicitly vertical. */
export function getMenuAriaOrientation(orientation: string) {
  return orientation === 'horizontal' ? 'horizontal' : undefined
}
