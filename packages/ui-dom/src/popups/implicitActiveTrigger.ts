import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import type { RefLike } from './types'
import { passiveTriggers } from './triggerRegistration'

/**
 * Keeps trigger registration state synchronized while the popup is open. See
 * `useImplicitActiveTrigger` in a popup Root.
 */
export function syncImplicitActiveTrigger(
  store: any,
  open: boolean,
  resolvedActiveTriggerIdRef: RefLike<string | null>,
  closeOnActiveTriggerUnmount: boolean,
) {
  if (!open) {
    resolvedActiveTriggerIdRef.current = null
    if (store.state.triggerCount !== 0) {
      store.set('triggerCount', 0)
    }
    // The flag is cleared only here, once the popup is effectively closed: a controlled root may
    // decline a close request and stay open, and a controlled close never reaches
    // `createPopupOpenState` at all.
    if (store.state.openedWithoutTrigger) {
      store.set('openedWithoutTrigger', false)
    }
    return
  }

  const triggerCount = store.context.triggerElements.size
  const stateUpdates: Record<string, any> = {}

  if (store.state.triggerCount !== triggerCount) {
    stateUpdates.triggerCount = triggerCount
  }

  const currentActiveTriggerId = store.select('activeTriggerId')
  let lostActiveTriggerId: string | null = null

  if (currentActiveTriggerId) {
    const activeTriggerElement = store.context.triggerElements.getById(currentActiveTriggerId)
    if (!activeTriggerElement) {
      for (const [triggerId, triggerElement] of store.context.triggerElements.entries()) {
        if (triggerElement === store.state.activeTriggerElement) {
          stateUpdates.activeTriggerId = triggerId
          stateUpdates.activeTriggerElement = triggerElement
          resolvedActiveTriggerIdRef.current = triggerId
          break
        }
      }

      if (stateUpdates.activeTriggerId === undefined) {
        if (resolvedActiveTriggerIdRef.current === currentActiveTriggerId) {
          lostActiveTriggerId = currentActiveTriggerId
        } else {
          resolvedActiveTriggerIdRef.current = null
        }
      }
    } else {
      resolvedActiveTriggerIdRef.current = currentActiveTriggerId
      if (activeTriggerElement !== store.state.activeTriggerElement) {
        stateUpdates.activeTriggerElement = activeTriggerElement
      }
    }
  } else {
    resolvedActiveTriggerIdRef.current = null
  }

  const implicit = Array.from(
    store.context.triggerElements.entries() as Iterable<[string, Element]>,
  ).filter(([, element]) => !passiveTriggers.has(element))

  if (
    !lostActiveTriggerId &&
    !currentActiveTriggerId &&
    !store.state.openedWithoutTrigger &&
    implicit.length === 1
  ) {
    const [implicitTriggerId, implicitTriggerElement] = implicit[0]
    stateUpdates.activeTriggerId = implicitTriggerId
    stateUpdates.activeTriggerElement = implicitTriggerElement
    resolvedActiveTriggerIdRef.current = implicitTriggerId
  }

  if (
    stateUpdates.triggerCount !== undefined ||
    stateUpdates.activeTriggerId !== undefined ||
    stateUpdates.activeTriggerElement !== undefined
  ) {
    store.update(stateUpdates)
  }

  if (lostActiveTriggerId) {
    if (closeOnActiveTriggerUnmount) {
      // Defer so a same-tick replacement trigger with the same id can register first.
      queueMicrotask(() => {
        if (
          store.select('open') &&
          store.select('activeTriggerId') === lostActiveTriggerId &&
          !store.context.triggerElements.getById(lostActiveTriggerId)
        ) {
          const eventDetails = createChangeEventDetails(REASONS.none)
          store.setOpen(false, eventDetails)
          // If closing is canceled, keep the previous active trigger ownership for the
          // still-open popup instead of claiming another trigger implicitly.
          if (!eventDetails.isCanceled) {
            store.update({
              activeTriggerId: null,
              activeTriggerElement: null,
            })
          }
        }
      })
    }
  }
}
