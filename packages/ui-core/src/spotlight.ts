export interface SpotlightStatusState {
  /** The number of items that match the query. */
  count: number
  /** Whether the query is not empty, has matches and has not changed for the Status's `delay`. */
  settled: boolean
}

export function getSpotlightNameWarning() {
  return (
    'Base UI: A Spotlight popup opened with no accessible name, so screen readers announce an ' +
    'unnamed dialog. Render a <Spotlight.Title> inside <Spotlight.Popup>, or give the popup an ' +
    'aria-label or aria-labelledby.'
  )
}

export function getSpotlightInputNameWarning() {
  return (
    'Base UI: A Spotlight input has no accessible name, so screen readers announce an unnamed ' +
    'combobox. Wrap <Spotlight.Input> in a <label>, or give it an aria-label or aria-labelledby.'
  )
}

export function getSpotlightCloseWarning() {
  return (
    'Base UI: A Spotlight popup opened without a <Spotlight.Close>, so touch screen reader users ' +
    'cannot close it. Render a <Spotlight.Close> inside <Spotlight.Popup>.'
  )
}

export function getSpotlightListStatusWarning() {
  return (
    'Base UI: A <Spotlight.Empty> or <Spotlight.Status> is inside <Spotlight.List>, so the ' +
    'listbox holds a child that is not an option or a group. Render it inside <Spotlight.Popup>, ' +
    'outside <Spotlight.List>.'
  )
}
