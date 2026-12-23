import { MESSAGE_THREAD_DEFAULTS } from '@hamur/ui-core'
import type { MessageThreadInitialPosition } from '@hamur/ui-core'
import { getLogSelectorPrehydrationScript } from './log-prehydration'

export interface MessageThreadPrehydrationOptions {
  initialPosition?: MessageThreadInitialPosition | undefined
}

/**
 * The inline script of `MessageThread.Viewport`'s `renderBeforeHydration`: rendered right after the
 * Viewport in server HTML, it scrolls the Viewport to its UnreadMarker at once, before the page is
 * hydrated, or to its end without one or with `initialPosition="end"`. `options` are the Root's.
 */
export function getMessageThreadPrehydrationScript({
  initialPosition = MESSAGE_THREAD_DEFAULTS.initialPosition,
}: MessageThreadPrehydrationOptions = {}) {
  return getLogSelectorPrehydrationScript(
    initialPosition === 'unread' ? '[data-slot="message-thread-unread-marker"]' : undefined,
  )
}
