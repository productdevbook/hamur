import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import type { Align, Side } from './anchorPositioning'
import { DROPDOWN_COLLISION_AVOIDANCE, POPUP_COLLISION_AVOIDANCE } from './constants'
import { Timeout } from './timeout'

export interface MenuOpenEventDetails {
  open: boolean
  reason: string | null
  nodeId: string | undefined
  parentNodeId: string | null
}

export interface MenuPositioningInput {
  parent: { type: string | undefined; context?: any }
  side: Side | undefined
  align: Align | undefined
  anchor: any
  sideOffset: any
  alignOffset: any
  arrowPadding: number | undefined
  positionMethod: 'absolute' | 'fixed' | undefined
  collisionAvoidance: any
  /** Whether a context menu root encloses the menu. */
  insideContextMenu: boolean
}

/**
 * The anchor positioning parameters of a menu Positioner. A submenu, a context menu and a menu in
 * a menubar each replace some of the props.
 */
export function resolveMenuPositioning(input: MenuPositioningInput) {
  const { parent, side, insideContextMenu } = input
  let { anchor, sideOffset, alignOffset, align } = input
  if (parent.type === 'context-menu') {
    anchor = anchor ?? parent.context?.anchor
    align = align ?? 'start'
    if (!side && align !== 'center') {
      alignOffset = input.alignOffset ?? 2
      sideOffset = input.sideOffset ?? -5
    }
  }

  let computedSide = side
  let computedAlign = align
  if (parent.type === 'menu') {
    computedSide = computedSide ?? 'inline-end'
    computedAlign = computedAlign ?? 'start'
  } else if (parent.type === 'menubar') {
    computedSide =
      computedSide ?? (parent.context.orientation === 'vertical' ? 'inline-end' : 'bottom')
    computedAlign = computedAlign ?? 'start'
  }

  const defaultCollisionAvoidance =
    parent.type === 'menu' ? POPUP_COLLISION_AVOIDANCE : DROPDOWN_COLLISION_AVOIDANCE
  const collisionAvoidance = input.collisionAvoidance ?? defaultCollisionAvoidance

  const contextMenu = parent.type === 'context-menu'

  return {
    anchor,
    collisionAvoidance,
    positionMethod: insideContextMenu ? ('fixed' as const) : input.positionMethod,
    side: computedSide,
    sideOffset,
    align: computedAlign,
    alignOffset,
    arrowPadding: contextMenu ? 0 : input.arrowPadding,
    shift: contextMenu
      ? {
          crossAxis: !('side' in collisionAvoidance && collisionAvoidance.side === 'flip'),
          rootBoundary: 'layoutViewport' as const,
        }
      : undefined,
  }
}

/** Whether the Positioner renders the internal backdrop, and the element it cuts out. */
export function getMenuBackdropState(input: {
  mounted: boolean
  parent: { type: string | undefined; context?: any }
  modal: boolean
  lastOpenChangeReason: string | null
  triggerElement: Element | null
}) {
  const { mounted, parent, modal, lastOpenChangeReason, triggerElement } = input

  const shouldRenderBackdrop =
    mounted &&
    parent.type !== 'menu' &&
    ((parent.type !== 'menubar' && modal && lastOpenChangeReason !== REASONS.triggerHover) ||
      (parent.type === 'menubar' && parent.context.modal))

  // Cuts a hole in the backdrop to allow pointer interaction with the menubar or dropdown menu
  // trigger element.
  let backdropCutout: HTMLElement | null = null
  if (parent.type === 'menubar') {
    backdropCutout = parent.context.contentElement
  } else if (parent.type === undefined) {
    backdropCutout = triggerElement as HTMLElement | null
  }

  return { shouldRenderBackdrop, backdropCutout }
}

/** Whether an open menu locks page scroll. */
export function shouldMenuLockScroll(input: {
  open: boolean
  parent: { type: string | undefined; context?: any }
  modal: boolean
  lastOpenChangeReason: string | null
}) {
  const { open, parent, modal, lastOpenChangeReason } = input
  const menubarModal = parent.type === 'menubar' && parent.context.modal
  const popupModal = modal && lastOpenChangeReason !== REASONS.triggerHover
  return open && (menubarModal || popupModal)
}

export interface MenuPositionerEventsParams {
  store: any
  floatingTreeRoot: {
    events: {
      on(n: string, h: any): void
      off(n: string, h: any): void
      emit(n: string, d?: any): void
    }
  }
  floatingNodeId: string | undefined
  floatingParentNodeId: string | null
  open: boolean
  triggerElement: Element | null
}

/**
 * What a menu Positioner does with the floating tree's events: it closes sibling submenus when
 * another opens, closes with its parent, and closes when a different item of its parent is hovered.
 * Each `connect` method is one effect.
 */
export class MenuPositionerEvents {
  private closeTimeout = new Timeout()

  constructor(private getParams: () => MenuPositionerEventsParams) {}

  connectOpenChange() {
    const { store, floatingTreeRoot, floatingNodeId } = this.getParams()
    const onMenuOpenChange = (details: MenuOpenEventDetails) => {
      if (details.open) {
        if (details.parentNodeId === floatingNodeId) {
          store.set('hoverEnabled', false)
        }
        // A submenu that is already closed has nothing to close, and a dropped close would cancel
        // a hover open it has pending. This mirrors the drop rule in `setOpen`.
        if (
          details.nodeId !== floatingNodeId &&
          details.parentNodeId === store.select('floatingParentNodeId') &&
          (store.state.open || store.state.openProp)
        ) {
          store.setOpen(false, createChangeEventDetails(REASONS.siblingOpen))
        }
      }
    }

    floatingTreeRoot.events.on('menuopenchange', onMenuOpenChange)

    return () => {
      floatingTreeRoot.events.off('menuopenchange', onMenuOpenChange)
    }
  }

  connectParentClose() {
    const { store, floatingTreeRoot } = this.getParams()
    if (store.select('floatingParentNodeId') == null) {
      return undefined
    }

    const onParentClose = (details: MenuOpenEventDetails) => {
      if (details.open || details.nodeId !== store.select('floatingParentNodeId')) {
        return
      }

      const reason = details.reason ?? REASONS.siblingOpen
      store.setOpen(false, createChangeEventDetails(reason))
    }

    floatingTreeRoot.events.on('menuopenchange', onParentClose)

    return () => {
      floatingTreeRoot.events.off('menuopenchange', onParentClose)
    }
  }

  /** Clears the pending close timeout when the menu closes. */
  syncOpen(open: boolean) {
    if (!open) {
      this.closeTimeout.clear()
    }
  }

  /** Closes unrelated child submenus when hovering a different item in the parent menu. */
  connectItemHover() {
    const { store, floatingTreeRoot } = this.getParams()
    const closeTimeout = this.closeTimeout

    const onItemHover = (event: { nodeId: string | undefined; target: Element | null }) => {
      const { open, triggerElement } = this.getParams()
      // If an item within our parent menu is hovered, and this menu's trigger is not that item,
      // close this submenu. This ensures hovering a different item in the parent closes other
      // branches.
      if (!open || event.nodeId !== store.select('floatingParentNodeId')) {
        return
      }

      if (event.target && triggerElement && triggerElement !== event.target) {
        const delay = store.select('closeDelay')
        if (delay > 0) {
          if (!closeTimeout.isStarted()) {
            closeTimeout.start(delay, () => {
              store.setOpen(false, createChangeEventDetails(REASONS.siblingOpen))
            })
          }
        } else {
          store.setOpen(false, createChangeEventDetails(REASONS.siblingOpen))
        }
      } else {
        // User re-hovered the submenu trigger, cancel pending close.
        closeTimeout.clear()
      }
    }

    floatingTreeRoot.events.on('itemhover', onItemHover)
    return () => {
      floatingTreeRoot.events.off('itemhover', onItemHover)
    }
  }

  private emittedOpen = false

  /** Announces this menu's open state to the rest of the tree. */
  emitOpenChange(open = this.getParams().open) {
    // A menu that never announced its open has no close to announce: a kept-mounted positioner
    // bound again while a sibling is open would turn the Menubar's open flag off.
    if (!open && !this.emittedOpen) return
    const { store, floatingTreeRoot, floatingNodeId, floatingParentNodeId } = this.getParams()
    const eventDetails: MenuOpenEventDetails = {
      open,
      nodeId: floatingNodeId,
      parentNodeId: floatingParentNodeId,
      reason: store.select('lastOpenChangeReason'),
    }

    this.emittedOpen = open
    floatingTreeRoot.events.emit('menuopenchange', eventDetails)
  }

  /**
   * Announces the close when the positioner unmounts before its effect saw the menu close, as an
   * adapter that destroys the positioner in the same flush as the close does.
   */
  emitCloseOnUnmount() {
    const { store } = this.getParams()
    // A submenu destroyed with its closed parent missed the parent's announcement; close it the
    // way that announcement would have.
    const parent = store.select('parent')
    if (store.select('open') && parent.type === 'menu' && !parent.store.select('open')) {
      const reason = parent.store.select('lastOpenChangeReason') ?? REASONS.siblingOpen
      store.setOpen(false, createChangeEventDetails(reason))
    }
    if (this.emittedOpen && !store.select('open')) {
      this.emitOpenChange(false)
    }
  }

  dispose() {
    this.closeTimeout.clear()
  }
}
