import { getLiveRegionProps } from '@hamur/ui-core'
import type { Props } from '@hamur/ui-core'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'

/** Appended to a text announced twice in a row, so the region sees a new mutation. */
export const LIVE_REGION_MARKER = '⁠'

/**
 * The text to write into a live region: `text`, with the marker appended when it repeats the last
 * text and the region does not already end with the marker.
 */
export function getLiveRegionText(text: string, lastText: string, regionText: string) {
  return text === lastText && !regionText.endsWith(LIVE_REGION_MARKER)
    ? `${text}${LIVE_REGION_MARKER}`
    : text
}

/** The status region of a widget: a polite, atomic, visually hidden element it writes into. */
export class LiveStatus {
  private element: HTMLElement | null = null
  private lastAnnouncement = ''

  /** Registers the status region, which announcements are written into. */
  setStatusElement(element: HTMLElement | null) {
    this.element = element
  }

  /** Writes `text` into the status region; the same text again is made a new mutation. */
  announce(text: string) {
    const status = this.element
    if (!status || text === '') {
      return
    }
    status.textContent = getLiveRegionText(text, this.lastAnnouncement, status.textContent ?? '')
    this.lastAnnouncement = text
  }

  /** Empties the status region; the next announcement, the same text included, is a new mutation. */
  clear() {
    if (this.element) {
      this.element.textContent = ''
    }
    this.lastAnnouncement = ''
  }

  /** The props of the status region: polite, atomic and visually hidden, always mounted. */
  getStatusProps(): Props {
    return { ...getLiveRegionProps('polite'), style: visuallyHidden }
  }
}
