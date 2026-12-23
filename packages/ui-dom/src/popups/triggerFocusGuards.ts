import { createChangeEventDetails, REASONS, toNativeEvent } from '@hamur/ui-core'
import { getTabbableNearElement, isOutsideEvent } from './tabbable'
import type { RefLike, SyntheticFocusEventLike } from './types'

/** The members of a popup store the trigger focus guards use. */
export interface TriggerFocusGuardStore {
  setOpen(open: boolean, eventDetails: any): void
  select(key: 'positionerElement'): HTMLElement | null
  context: {
    /**
     * Shared with the focus manager through `getInsideElements` so that blurring the trigger
     * onto this guard does not close the popup before the guard's own focus handler runs.
     */
    readonly beforeTriggerFocusGuardRef: RefLike<HTMLElement | null>
    readonly beforeContentFocusGuardRef: RefLike<HTMLElement | null>
    readonly triggerFocusTargetRef: RefLike<HTMLElement | null>
  }
}

const isFocusGuard = (element: Element) => element.hasAttribute('data-base-ui-focus-guard')

type GuardFocusEvent = SyntheticFocusEventLike & { currentTarget: EventTarget | null }

/**
 * Focus guard handlers for popup triggers (Popover, Menu).
 *
 * When the popup is open, invisible focus guard elements are placed before and after
 * the trigger. These handlers close the popup and move focus to the appropriate
 * tabbable element when the guards receive focus (i.e. when the user tabs out).
 *
 * @param flushSync Applies the close before the tab order is resolved.
 * @param isEntered Whether tabbing forward from the trigger enters the popup; when not, it leaves it.
 */
export function createTriggerFocusGuards(
  store: TriggerFocusGuardStore,
  getTriggerElement: () => HTMLElement | null,
  flushSync: (fn: () => void) => void,
  isEntered: () => boolean = () => true,
) {
  function closeAndFocus(
    event: GuardFocusEvent,
    direction: 1 | -1,
    positionerElement: HTMLElement | null,
  ) {
    const guard = event.currentTarget as HTMLElement

    flushSync(() => {
      store.setOpen(false, createChangeEventDetails(REASONS.focusOut, toNativeEvent(event), guard))
    })

    // The close callback may change the tab order. Resolve it after the flush, using
    // the trigger as the anchor if the guard unmounted, even when its tabIndex is -1.
    getTabbableNearElement(
      guard.isConnected ? guard : getTriggerElement(),
      direction,
      positionerElement,
      // The focus guards unmount with the popup, so none is a destination. A framework that
      // renders the close asynchronously has not removed them yet.
      isFocusGuard,
    )?.focus()
  }

  function handlePreFocusGuardFocus(event: GuardFocusEvent) {
    closeAndFocus(event, -1, store.select('positionerElement'))
  }

  function handleFocusTargetFocus(event: GuardFocusEvent) {
    const positionerElement = store.select('positionerElement')
    if (positionerElement && isOutsideEvent(event as any, positionerElement) && isEntered()) {
      store.context.beforeContentFocusGuardRef.current?.focus()
    } else {
      closeAndFocus(event, 1, positionerElement)
    }
  }

  return { handlePreFocusGuardFocus, handleFocusTargetFocus }
}
