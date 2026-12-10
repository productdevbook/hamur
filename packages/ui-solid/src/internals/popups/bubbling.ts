import { createContext, untrack, useContext } from 'solid-js'
import type { Context } from 'solid-js'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { DISMISS_CAPTURE_EVENT_TYPES, DISMISS_CAPTURE_KEYS } from '@hamur/ui-dom/popups/dismiss'
import { createEffectOn } from './effects'
import type { Getter } from './effects'

export interface PopupBubbling {
  call(key: (typeof DISMISS_CAPTURE_KEYS)[number], event: Event): void
}

export const PopupBubblingContext: Context<PopupBubbling | null> =
  createContext<PopupBubbling | null>(null)

/**
 * React delivers an event from portaled content to the popups above it in the component tree, so
 * their dismiss logic sees that the press was inside. The DOM does not: a popup rendered in
 * another container, such as a closed shadow root, hides the real target from the document, and a
 * nested popup's backdrop is outside every popup. A popup makes its capture handlers here (call
 * it while the popup is created) and provides the result with `<PopupBubblingContext value>`
 * around its children; a `FloatingPortal` below forwards the presses in its node to them
 * (`usePortalBubbling`).
 */
export function createPopupBubbling(getOwnProps: Getter<Record<string, any>>): PopupBubbling {
  const parent = useContext(PopupBubblingContext)
  return {
    call(key, event) {
      untrack(getOwnProps)[key]?.(event)
      parent?.call(key, event)
    },
  }
}

/** Forwards the presses inside a portal node to the popups above the portal. */
export function usePortalBubbling(getNode: Getter<HTMLElement | null>) {
  const bubbling = useContext(PopupBubblingContext)
  if (!bubbling) {
    return
  }
  createEffectOn(
    () => [getNode()],
    () => {
      const node = getNode()
      if (!node) {
        return undefined
      }
      return mergeCleanups(
        ...DISMISS_CAPTURE_KEYS.map((key) =>
          addEventListener(
            node,
            DISMISS_CAPTURE_EVENT_TYPES[key],
            (event) => bubbling.call(key, event),
            true,
          ),
        ),
      )
    },
  )
}
