import { ownerDocument } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { getParentNode, isHTMLElement, isLastTraversableNode } from '@floating-ui/utils/dom'
import { REASONS } from '@hamur/ui-core'
import { PATIENT_CLICK_THRESHOLD } from './constants'
import { isMouseWithinBounds } from './pointerBounds'
import { safePolygon } from './safePolygon'
import { Timeout } from './timeout'

export function findRootOwnerId(node: Node): string | undefined {
  if (isHTMLElement(node) && node.hasAttribute('data-rootownerid')) {
    return node.getAttribute('data-rootownerid')!
  }

  if (isLastTraversableNode(node)) {
    return undefined
  }

  return findRootOwnerId(getParentNode(node))
}

export interface MenuTriggerMouseUpParams {
  store: any
  /** The tree root whose events close the menu. */
  floatingTreeRoot: { events: { emit(name: string, data?: any): void } }
  getTriggerElement: () => Element | null
}

/**
 * Handles pressing the trigger and releasing the pointer over a menu item in one gesture, and
 * cancels a hover-opened menu when the pointer is released away from it.
 */
export class MenuTriggerMouseUp {
  private allowMouseUpTriggerTimeout = new Timeout()

  constructor(private getParams: () => MenuTriggerMouseUpParams) {}

  handleDocumentMouseUp = (mouseEvent: MouseEvent) => {
    const { store, floatingTreeRoot, getTriggerElement } = this.getParams()
    const trigger = getTriggerElement()
    if (!trigger) {
      return
    }

    this.allowMouseUpTriggerTimeout.clear()
    store.context.allowMouseUpTriggerRef.current = false

    const mouseUpTarget = getTarget(mouseEvent) as Element | null

    if (
      contains(trigger, mouseUpTarget) ||
      contains(store.select('positionerElement'), mouseUpTarget) ||
      mouseUpTarget === trigger
    ) {
      return
    }

    if (mouseUpTarget != null && findRootOwnerId(mouseUpTarget) === store.select('rootId')) {
      return
    }

    if (isMouseWithinBounds(mouseEvent, trigger as HTMLElement)) {
      return
    }

    floatingTreeRoot.events.emit('close', { domEvent: mouseEvent, reason: REASONS.cancelOpen })
  }

  /** The trigger's `mousedown` handler. */
  onMouseDown = (event: MouseEvent) => {
    const { store } = this.getParams()
    if (store.select('open')) {
      return
    }

    // mousedown -> mouseup on menu item should not trigger it within 200ms.
    this.allowMouseUpTriggerTimeout.start(200, () => {
      store.context.allowMouseUpTriggerRef.current = true
    })

    const doc = ownerDocument(event.currentTarget as Element)
    doc.addEventListener('mouseup', this.handleDocumentMouseUp, { once: true })
  }

  /** Resets the shared mouse-up flag once the trigger no longer owns the open menu. */
  resetAllowMouseUp(isOpenedByThisTrigger: boolean, parentType: string | undefined) {
    if (!isOpenedByThisTrigger && parentType === undefined) {
      this.getParams().store.context.allowMouseUpTriggerRef.current = false
    }
  }

  /**
   * Listens for the release that ends a hover-opened menu's press gesture.
   * @returns A function that removes the listener.
   */
  connectOpenedByHover(isOpenedByThisTrigger: boolean) {
    const { store, getTriggerElement } = this.getParams()

    // The document is looked up only here: a menu is never hover-opened while rendering on the
    // server, where there is no document to fall back to.
    if (isOpenedByThisTrigger && store.select('lastOpenChangeReason') === REASONS.triggerHover) {
      const doc = ownerDocument(getTriggerElement())
      doc.addEventListener('mouseup', this.handleDocumentMouseUp, { once: true })

      return () => {
        doc.removeEventListener('mouseup', this.handleDocumentMouseUp)
      }
    }

    return undefined
  }

  dispose() {
    this.allowMouseUpTriggerTimeout.clear()
  }
}

/**
 * Tracks whether clicks should be ignored after a hover-open: only "patient" clicks close the
 * menu, and a click within the threshold of the menu opening keeps it open.
 */
export class StickIfOpen {
  private timeout = new Timeout()

  constructor(private setStickIfOpen: (value: boolean) => void) {}

  /** Runs when `open` or the last open reason change. */
  sync(open: boolean, openReason: string | null) {
    if (open && openReason === REASONS.triggerHover) {
      this.setStickIfOpen(true)
      this.timeout.start(PATIENT_CLICK_THRESHOLD, () => {
        this.setStickIfOpen(false)
      })
    } else if (!open) {
      this.timeout.clear()
      this.setStickIfOpen(false)
    }
  }

  dispose() {
    this.timeout.clear()
  }
}

export interface MenuTriggerInteractionInput {
  disabled: boolean
  openOnHover: boolean | undefined
  delay: number
  closeDelay: number
  parentType: string | undefined
  parentMenubarHasSubmenuOpen: boolean
  isMountedByThisTrigger: boolean
  isOpenedByThisTrigger: boolean
  stickIfOpen: boolean
}

/** The hover and click interaction options of a menu trigger. */
export function getMenuTriggerInteractionOptions(input: MenuTriggerInteractionInput) {
  const {
    disabled,
    openOnHover: openOnHoverProp,
    delay,
    closeDelay,
    parentType,
    parentMenubarHasSubmenuOpen,
    isMountedByThisTrigger,
    isOpenedByThisTrigger,
    stickIfOpen,
  } = input
  const isInMenubar = parentType === 'menubar'
  const openOnHover = openOnHoverProp ?? parentMenubarHasSubmenuOpen

  return {
    hover: {
      enabled:
        openOnHover &&
        !disabled &&
        (!isInMenubar || (parentMenubarHasSubmenuOpen && !isMountedByThisTrigger)),
      handleClose: safePolygon({ blockPointerEvents: !isInMenubar }),
      mouseOnly: true,
      move: false,
      restMs: parentType === undefined ? delay : undefined,
      delay: { close: closeDelay },
    },
    click: {
      enabled: !disabled,
      event: isOpenedByThisTrigger && isInMenubar ? ('click' as const) : ('mousedown' as const),
      toggle: true,
      ignoreMouse: false,
      stickIfOpen: parentType === undefined ? stickIfOpen : false,
    },
    focus: { enabled: !disabled && parentMenubarHasSubmenuOpen },
  }
}
