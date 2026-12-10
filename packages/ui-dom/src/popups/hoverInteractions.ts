import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { contains } from '@hamur/ui-utils/shadowDom'
import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import type { HoverIntent, HoverIntentTriggerOptions } from './hoverIntent'
import { getNodeChildren } from './nodes'
import { Timeout } from './timeout'

/** Cancels a pending hover when the popup closes, and records whether hover closed it. */
export function connectHoverOpenChange(
  events: { on(name: string, fn: (details: any) => void): void; off(name: string, fn: any): void },
  intent: HoverIntent,
  isHoverCloseActiveRef: { current: boolean },
) {
  function onOpenChangeLocal(details: { open: boolean; reason: string }) {
    if (!details.open) {
      isHoverCloseActiveRef.current = details.reason === REASONS.triggerHover
      intent.cancel()
    } else {
      isHoverCloseActiveRef.current = false
    }
  }

  events.on('openchange', onOpenChangeLocal)
  return () => {
    events.off('openchange', onOpenChangeLocal)
  }
}

export function connectHoverTrigger(
  intent: HoverIntent,
  trigger: HTMLElement,
  options: HoverIntentTriggerOptions,
  move: boolean,
  guardStaleOpen: boolean,
) {
  function onMouseEnter(event: MouseEvent) {
    intent.onTriggerMouseEnter(event, options)
  }

  function onMouseLeave(event: MouseEvent) {
    intent.onTriggerMouseLeave(event, options)
  }

  // Backup cancellation for Chrome's dropped `mouseleave` — see `guardStaleOpen`.
  function onMouseOut(event: MouseEvent) {
    if (contains(trigger, event.relatedTarget as Element | null)) {
      return // moved within the trigger's own subtree
    }
    intent.cancelPendingOpen()
  }

  const staleOpenGuard = guardStaleOpen
    ? addEventListener(trigger, 'mouseout', onMouseOut)
    : undefined

  return mergeCleanups(
    move && addEventListener(trigger, 'mousemove', onMouseEnter, { once: true }),
    addEventListener(trigger, 'mouseenter', onMouseEnter),
    addEventListener(trigger, 'mouseleave', onMouseLeave),
    staleOpenGuard,
  )
}

export interface HoverPopupParams {
  intent: HoverIntent
  store: { setOpen(open: boolean, eventDetails: any): void }
  tree: any
  parentId: string | null
  floating: HTMLElement | null
  closeDelay: number | (() => number)
  nodeId: string | undefined
  childClosedTimeout: Timeout
}

export function connectHoverPopup(params: HoverPopupParams) {
  const { intent, store, tree, parentId, floating, closeDelay, nodeId, childClosedTimeout } = params

  function hasParentChildren() {
    return !!(tree && parentId && getNodeChildren(tree.nodesRef.current, parentId).length > 0)
  }

  function onFloatingMouseEnter() {
    intent.onPopupMouseEnter()
    childClosedTimeout.clear()
    tree?.events.off('floating.closed', onNodeClosed)
  }

  function onFloatingMouseLeave(event: MouseEvent) {
    if (hasParentChildren() && tree) {
      tree.events.on('floating.closed', onNodeClosed)
      return
    }

    intent.onPopupMouseLeave(event, { closeDelay, tree, nodeId })
  }

  function onPopupPointerDown(event: PointerEvent) {
    intent.onPopupPointerDown(event)
  }

  function onNodeClosed(event: MouseEvent) {
    if (!tree || !parentId || hasParentChildren()) {
      return
    }
    // Allow the mouseenter event to fire in case child was closed because mouse moved into parent.
    childClosedTimeout.start(0, () => {
      tree.events.off('floating.closed', onNodeClosed)
      store.setOpen(false, createChangeEventDetails(REASONS.triggerHover, event))
      tree.events.emit('floating.closed', event)
    })
  }

  return mergeCleanups(
    floating && addEventListener(floating, 'mouseenter', onFloatingMouseEnter),
    floating && addEventListener(floating, 'mouseleave', onFloatingMouseLeave),
    floating && addEventListener(floating, 'pointerdown', onPopupPointerDown, true),
    () => {
      tree?.events.off('floating.closed', onNodeClosed)
    },
  )
}
