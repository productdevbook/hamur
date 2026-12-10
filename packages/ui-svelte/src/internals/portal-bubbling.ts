import { getContext, setContext } from 'svelte'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { DISMISS_CAPTURE_EVENT_TYPES, DISMISS_CAPTURE_KEYS } from '@hamur/ui-dom/popups/dismiss'
import { useEffectOn } from './effects.svelte'
import type { Getter } from './effects.svelte'

interface PopupBubbling {
  call(key: (typeof DISMISS_CAPTURE_KEYS)[number], event: Event): void
}

const PopupBubblingKey = Symbol('PopupBubbling')

/**
 * React delivers an event from portaled content to the popups above it in the component tree, so
 * their dismiss logic sees that the press was inside. The DOM does not: a popup rendered in
 * another container, such as a closed shadow root, hides the real target from the document, and a
 * nested popup's backdrop is outside every popup. A popup provides its capture handlers here (call
 * it during the popup's setup), and a `FloatingPortal` below it forwards the presses in its node to
 * them (`usePortalBubbling`).
 */
export function usePopupBubbling(getOwnProps: Getter<Record<string, any>>) {
  const parent = getContext<PopupBubbling | undefined>(PopupBubblingKey)
  setContext<PopupBubbling>(PopupBubblingKey, {
    call(key, event) {
      getOwnProps()[key]?.(event)
      parent?.call(key, event)
    },
  })
}

/** Forwards the presses inside a portal node to the popups above the portal. */
export function usePortalBubbling(getNode: Getter<HTMLElement | null>) {
  const bubbling = getContext<PopupBubbling | undefined>(PopupBubblingKey)
  if (!bubbling) {
    return
  }
  useEffectOn(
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
