interface TriggerStore {
  readonly context: {
    triggerElements: {
      size: number
      add(id: string, element: Element): void
      delete(id: string): void
      getById(id: string): Element | undefined
    }
  }
  readonly state: any
  select(key: any, ...args: any[]): any
  set(key: any, value: any): void
  update(changes: any): void
}

/** Registered elements that never become the implicit active trigger (a drawer's swipe areas). */
export const passiveTriggers = new WeakSet<Element>()

function syncTriggerCount(store: TriggerStore) {
  const triggerCount = store.context.triggerElements.size
  if (store.select('open') && store.state.triggerCount !== triggerCount) {
    store.set('triggerCount', triggerCount)
  }
}

/**
 * Tracks a trigger's registration as a `(store, id, element)` triple, so unregistering targets the
 * store the element was actually registered in.
 */
export class TriggerRegistration {
  private registration: { store: TriggerStore; id: string; element: Element } | null = null

  register(store: TriggerStore, id: string | undefined, element: Element | null) {
    const { registration } = this

    if (registration !== null) {
      if (
        registration.element === element &&
        registration.store === store &&
        registration.id === id
      ) {
        // Already registered where it belongs, so the caller's migration effect is free on mount.
        return
      }

      this.registration = null
      const registeredStore = registration.store
      if (
        registeredStore.context.triggerElements.getById(registration.id) === registration.element
      ) {
        registeredStore.context.triggerElements.delete(registration.id)
        syncTriggerCount(registeredStore)
      }
    }

    if (element !== null && id !== undefined) {
      this.registration = { store, id, element }
      store.context.triggerElements.add(id, element)
      syncTriggerCount(store)
    }
  }
}

/** Applies trigger-owned state (active-trigger ownership and payload) when a trigger registers. */
export function applyTriggerData(
  store: TriggerStore,
  triggerId: string | undefined,
  element: Element,
  stateUpdates: object,
) {
  const open = store.select('open')
  const activeTriggerId = store.select('activeTriggerId')

  if (activeTriggerId === triggerId) {
    store.update({ activeTriggerElement: element, ...(open ? stateUpdates : null) })
    return
  }

  if (activeTriggerId == null && open && !store.state.openedWithoutTrigger) {
    // If a popup is already open, a detached trigger can mount before any active trigger has been
    // established. Claim the first registered trigger so trigger-owned focus management and ARIA
    // relationships work. A popup opened deliberately without a trigger stays unassociated so the
    // trigger's `payload` does not replace the programmatic one.
    store.update({
      activeTriggerId: triggerId ?? null,
      activeTriggerElement: element,
      ...stateUpdates,
    })
  }
}
