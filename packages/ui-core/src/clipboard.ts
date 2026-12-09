import type { StateAttributesMapping } from './props'
import { mergeTagListLabels } from './tag-list'
import { TIMER_MAX_DELAY } from './timer'

/**
 * The pure decisions of Clipboard (decision 57, `docs/design/log/clipboard.md`): the status, the
 * failure codes, the `timeout` delay, the announcements, the texts and the Trigger's name. The
 * write, the timer and the status region are dom's `ClipboardController`.
 */

export type ClipboardStatus = 'idle' | 'copying' | 'copied' | 'failed'

export type ClipboardFailure = 'unsupported' | 'not-allowed' | 'value-error' | 'write-error'

export type ClipboardStatusChangeReason = 'trigger-press' | 'input-copy' | 'none'

/** The text written on a press, or a function called once per press that returns it. */
export type ClipboardValue = string | (() => string | PromiseLike<string>)

export interface ClipboardStatusChangeEventDetails {
  reason: ClipboardStatusChangeReason
  event: Event
  /** On `failed` only. */
  failure?: ClipboardFailure
  /** On `failed` only: the rejection or thrown value; `undefined` for `unsupported`. */
  error?: unknown
}

export interface ClipboardLabels {
  /** The Trigger's `aria-label` when its content has no text. */
  copy: string
  /** Announced when the copy succeeded; `''` announces nothing. */
  copied: string
  /** Announced when it failed; `''` announces nothing. */
  failed: string
}

export interface ClipboardState {
  status: ClipboardStatus
  disabled: boolean
}

export const DEFAULT_CLIPBOARD_LABELS: ClipboardLabels = {
  copy: 'Copy',
  copied: 'Copied',
  failed: 'Copy failed',
}

/** `labels` over the English defaults; an `undefined` override is ignored, `''` is kept. */
export function getClipboardLabels(labels: Partial<ClipboardLabels> | undefined): ClipboardLabels {
  return mergeTagListLabels(DEFAULT_CLIPBOARD_LABELS, labels)
}

/** The failure of a rejected write: `not-allowed` for a `NotAllowedError`, else `write-error`. */
export function getClipboardFailure(error: unknown): ClipboardFailure {
  return (error as { name?: unknown } | null)?.name === 'NotAllowedError'
    ? 'not-allowed'
    : 'write-error'
}

/**
 * The delay before `copied` and `failed` return to `idle`: `0` for `0` or less, `null` (no timer)
 * for `Infinity` or a delay `setTimeout` cannot hold.
 */
export function getClipboardTimeoutDelay(timeout: number): number | null {
  if (timeout > TIMER_MAX_DELAY) {
    return null
  }
  return timeout > 0 ? timeout : 0
}

/** The text the status region says for `status`, `''` for none. */
export function getClipboardAnnouncement(status: ClipboardStatus, labels: ClipboardLabels) {
  if (status === 'copied') {
    return labels.copied
  }
  if (status === 'failed') {
    return labels.failed
  }
  return ''
}

/** The text the Input and the Value show: the string value, `''` while it is a function. */
export function getClipboardInputValue(value: ClipboardValue) {
  return typeof value === 'string' ? value : ''
}

/** Whether the Trigger has a name of its own: `aria-label`, `aria-labelledby`, or text. */
export function isClipboardTriggerNamed(options: {
  label: string | undefined
  labelledBy: string | undefined
  text: string
}) {
  return options.label != null || options.labelledBy != null || options.text.trim() !== ''
}

/**
 * The Trigger's `aria-label` and `aria-labelledby`, the same in every status: `labels.copy`
 * unless `named`, an `aria-label` prop instead; the Trigger and the Label while a Label is
 * mounted, an `aria-labelledby` prop instead.
 */
export function getClipboardTriggerLabelling(options: {
  named: boolean
  ariaLabel: string | undefined
  ariaLabelledBy: string | undefined
  triggerId: string | undefined
  labelId: string | undefined
  labels: ClipboardLabels
}) {
  const { named, ariaLabel, ariaLabelledBy, triggerId, labelId, labels } = options
  let labelledBy = ariaLabelledBy
  if (labelledBy === undefined && labelId) {
    labelledBy = triggerId ? `${triggerId} ${labelId}` : labelId
  }
  return {
    'aria-label': ariaLabel ?? (named ? undefined : labels.copy),
    'aria-labelledby': labelledBy,
  }
}

const STATUS_ATTRIBUTES: Record<ClipboardStatus, Record<string, string> | null> = {
  idle: null,
  copying: { 'data-copying': '' },
  copied: { 'data-copied': '' },
  failed: { 'data-failed': '' },
}

/** `status` as `data-copying`, `data-copied` or `data-failed`; `disabled` the default way. */
export const clipboardStateAttributesMapping: StateAttributesMapping<ClipboardState> = {
  status: (status) => STATUS_ATTRIBUTES[status],
}
