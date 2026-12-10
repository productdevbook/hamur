/** `'starting'` for one frame after the element is shown, `'ending'` while it exits. */
export type PresenceTransitionStatus = 'starting' | 'ending' | undefined

export interface PresenceState {
  /** The `present` prop. */
  present: boolean
  /** `'starting'` for one frame after the element is shown, `'ending'` while it exits. */
  transitionStatus: PresenceTransitionStatus
}

export function getPresenceFocusWarning() {
  return (
    'Base UI: Presence started its exit while focus was inside it, so focus moves to the ' +
    'document body when the element becomes inert. Keyboard and screen reader users lose ' +
    'their place. Move focus to another element before setting `present` to false.'
  )
}
