import type { Props } from './props'
import { visuallyHiddenStyle } from './visually-hidden'

export interface LiveAnnouncerState {}

export type LiveAnnouncerPoliteness = 'polite' | 'assertive'

export interface AnnounceOptions {
  /** How the message interrupts: `polite` waits for the reader to finish, `assertive` does not. */
  politeness?: LiveAnnouncerPoliteness | undefined
}

/** How long a new region holds its first messages, in milliseconds. */
export const LIVE_ANNOUNCER_MOUNT_DELAY = 200

/** How long after its last write a region is emptied, in milliseconds. */
export const LIVE_ANNOUNCER_CLEAR_DELAY = 7000

/** The attributes of a live region: `status` when polite, `alert` when assertive, both atomic. */
export function getLiveRegionProps(politeness: LiveAnnouncerPoliteness): Props {
  return {
    role: politeness === 'assertive' ? 'alert' : 'status',
    'aria-live': politeness,
    'aria-atomic': true,
  }
}

/** The props of the element that holds the two regions: visually hidden. */
export function getLiveAnnouncerProps(): Props {
  return { style: visuallyHiddenStyle }
}

export function getLiveAnnouncerMissingWarning() {
  return (
    'Base UI: announce() was called with no LiveAnnouncer mounted, so the message was not ' +
    'announced. Screen readers read a live region only when it exists before its message. ' +
    'Render one LiveAnnouncer near the root of the app.'
  )
}
