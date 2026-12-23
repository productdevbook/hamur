import type { MessageThreadInitialPosition } from '@hamur/ui-core'
import { getLogSelectorPrehydrationScript } from './log-prehydration'

/**
 * The inline script of `MessageThread.Viewport`'s `renderBeforeHydration`: rendered right after the
 * Viewport in server HTML, it scrolls the Viewport to its UnreadMarker at once, before the page is
 * hydrated, or to its end without one or with `initialPosition="end"`.
 */
export function getMessageThreadPrehydrationScript(
  initialPosition: MessageThreadInitialPosition = 'unread',
) {
  return getLogSelectorPrehydrationScript(
    initialPosition === 'unread' ? '[data-slot="message-thread-unread-marker"]' : undefined,
  )
}
