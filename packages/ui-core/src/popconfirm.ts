/** What `onConfirm` receives when Confirm is pressed. */
export interface PopconfirmConfirmDetails<Payload = unknown> {
  reason: 'confirm-press'
  event: Event
  /** The trigger that opened the popup. */
  trigger: Element | undefined
  /** The payload of the trigger that opened the popup. */
  payload: Payload | undefined
  /** Aborted when the popup closes before the returned promise settles. */
  signal: AbortSignal
  /** Keeps the popup open after `onConfirm` returns or its promise fulfils. */
  cancel(): void
  readonly isCanceled: boolean
}

export interface PopconfirmButtonState {
  /** Whether the button ignores presses. */
  disabled: boolean
  /** Whether the promise `onConfirm` returned has not settled. */
  pending: boolean
}

export function getPopconfirmCancelWarning() {
  return (
    'Base UI: A Popconfirm popup opened without a <Popconfirm.Cancel>, so focus is not trapped ' +
    'and touch screen reader users cannot close it. Render a <Popconfirm.Cancel> inside ' +
    '<Popconfirm.Popup>.'
  )
}

export function getPopconfirmNameWarning() {
  return (
    'Base UI: A Popconfirm popup opened with no accessible name, so screen readers announce ' +
    'an unnamed alert dialog. Render a <Popconfirm.Title> inside <Popconfirm.Popup>, or give ' +
    'the popup an aria-label or aria-labelledby.'
  )
}
