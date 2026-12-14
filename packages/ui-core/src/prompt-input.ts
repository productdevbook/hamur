import { isComposingKeyEvent } from './hotkeys'
import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'

/**
 * The pure decisions of Prompt Input, a component upstream does not have: the status and what it
 * blocks, whether a message can be sent or a reply stopped, what each key does, the recall of
 * earlier messages, the Submit's function and the texts. The listeners, the send, the clear and
 * the restore are dom's `PromptInputController`.
 */

export type PromptInputStatus = 'ready' | 'submitted' | 'streaming' | 'error'

/** When a key sends: `auto` is `enter` with a fine pointer, and Submit only on a touch device. */
export type PromptInputSubmitMode = 'auto' | 'enter' | 'mod-enter' | 'none'

/** The mode the keys follow once `auto` is resolved. */
export type PromptInputKeyMode = 'enter' | 'mod-enter' | 'none'

/** What the Submit does: send the message, or stop the reply. */
export type PromptInputSubmitFunction = 'send' | 'stop'

/** What a send carries: the text as typed and the files of the File Upload inside the Root. */
export interface PromptInputMessage {
  text: string
  files: File[]
}

export type PromptInputSubmitReason =
  | typeof REASONS.keyboard
  | typeof REASONS.submitPress
  | typeof REASONS.imperativeAction

export type PromptInputStopReason =
  | typeof REASONS.cancelPress
  | typeof REASONS.escapeKey
  | typeof REASONS.imperativeAction

export type PromptInputSubmitEventDetails = ChangeEventDetails<PromptInputSubmitReason>
export type PromptInputStopEventDetails = ChangeEventDetails<PromptInputStopReason>

/** What `submitAction` receives: the send's details, with the run's signal, aborted by a stop. */
export type PromptInputActionDetails = PromptInputSubmitEventDetails & {
  readonly signal: AbortSignal
}

export type PromptInputSubmitAction = (
  message: PromptInputMessage,
  details: PromptInputActionDetails,
) => unknown

export function createPromptInputSubmitDetails(
  reason: PromptInputSubmitReason,
  event?: Event | undefined,
  trigger?: Element | undefined,
): PromptInputSubmitEventDetails {
  return createChangeEventDetails(reason, event, trigger)
}

export function createPromptInputStopDetails(
  reason: PromptInputStopReason,
  event?: Event | undefined,
  trigger?: Element | undefined,
): PromptInputStopEventDetails {
  return createChangeEventDetails(reason, event, trigger)
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface PromptInputLabels {
  /** The Submit's name while it sends, when it has no text of its own. */
  send: string
  /** The Submit's name while it stops the reply, when it has no text of its own. */
  stop: string
  /**
   * The key description the Input is described by, per mode; `''` renders none. A function gets
   * the mode and the name of the platform's modifier (`Control`, or `Command` on Apple platforms).
   */
  keyHint: string | ((mode: 'enter' | 'mod-enter', modifier: string) => string)
  /** Announced when a message is sent; `''` when the message list announces it already. */
  sent: string
  /** Announced when the reply is stopped. */
  stopped: string
  /** Announced when `submitAction` fails. */
  failed: string
  /** Announced on a recall: `index` 1 is the newest earlier message. */
  historyEntry: (index: number, count: number) => string
  /** Announced when the recall goes past the newest message, back to the draft. */
  historyDraft: string
}

export const DEFAULT_PROMPT_INPUT_LABELS: PromptInputLabels = {
  send: 'Send message',
  stop: 'Stop response',
  keyHint: (mode, modifier) =>
    mode === 'enter'
      ? 'Press Enter to send, Shift+Enter for a new line'
      : `Press ${modifier}+Enter to send`,
  sent: 'Message sent',
  stopped: 'Stopped',
  failed: 'Message not sent',
  historyEntry: (index, count) => `Earlier message ${index} of ${count}`,
  historyDraft: 'Draft restored',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getPromptInputLabels(
  labels: Partial<PromptInputLabels> | undefined,
): PromptInputLabels {
  const result = { ...DEFAULT_PROMPT_INPUT_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof PromptInputLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        ;(result as Record<string, unknown>)[key] = value
      }
    }
  }
  return result
}

/**
 * The mode the key description is for: `auto` on a touch device has none, as Enter breaks the
 * line there and Submit sends.
 */
export function getPromptInputHintMode(
  submitMode: PromptInputSubmitMode,
  coarse: boolean,
): 'enter' | 'mod-enter' | null {
  if (submitMode === 'none' || (submitMode === 'auto' && coarse)) {
    return null
  }
  return submitMode === 'mod-enter' ? 'mod-enter' : 'enter'
}

/** The key description of the mode, `''` when there is none. */
export function getPromptInputKeyHint(
  labels: Partial<PromptInputLabels> | undefined,
  submitMode: PromptInputSubmitMode,
  coarse: boolean,
  apple: boolean,
): string {
  const mode = getPromptInputHintMode(submitMode, coarse)
  if (mode === null) {
    return ''
  }
  const { keyHint } = getPromptInputLabels(labels)
  return typeof keyHint === 'function' ? keyHint(mode, apple ? 'Command' : 'Control') : keyHint
}

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

/** The mode the keys follow: `auto` on a touch device sends with Control or Command+Enter only. */
export function resolvePromptInputKeyMode(
  submitMode: PromptInputSubmitMode,
  coarse: boolean,
): PromptInputKeyMode {
  if (submitMode === 'auto') {
    return coarse ? 'mod-enter' : 'enter'
  }
  return submitMode
}

/** The Input's `enterkeyhint`: `send` when Enter sends. */
export function getPromptInputEnterKeyHint(submitMode: PromptInputSubmitMode, coarse: boolean) {
  return resolvePromptInputKeyMode(submitMode, coarse) === 'enter' ? 'send' : 'enter'
}

export interface PromptInputStatusInput {
  /** The `status` option, which wins when given. */
  status: PromptInputStatus | undefined
  /** Whether a `submitAction` run is pending. */
  pending: boolean
  /** Whether the last `submitAction` run failed, until the next send. */
  failed: boolean
}

/** The status: the app's, else `submitted` while the action runs and `error` after it failed. */
export function getPromptInputStatus(input: PromptInputStatusInput): PromptInputStatus {
  if (input.status !== undefined) {
    return input.status
  }
  if (input.pending) {
    return 'submitted'
  }
  return input.failed ? 'error' : 'ready'
}

/** Whether a reply is pending or streaming. */
export function isPromptInputBusy(status: PromptInputStatus) {
  return status === 'submitted' || status === 'streaming'
}

/** Whether the message has nothing to send: blank text and no files. */
export function isPromptInputEmpty(text: string, files: number) {
  return text.trim() === '' && files === 0
}

export interface PromptInputSendInput {
  disabled: boolean
  /** The Submit's own `disabled`. */
  submitDisabled: boolean
  busy: boolean
  empty: boolean
  /** Whether the File Upload is still checking files. */
  filesPending: boolean
}

/** The one predicate Enter, a Submit press and `actionsRef.submit()` share. */
export function canPromptInputSend(input: PromptInputSendInput) {
  return (
    !input.disabled && !input.submitDisabled && !input.busy && !input.empty && !input.filesPending
  )
}

export interface PromptInputStopInput {
  disabled: boolean
  busy: boolean
  /** Whether the app handles a stop (`onStop`). */
  onStop: boolean
  /** Whether a `submitAction` run is pending, which a stop aborts. */
  pending: boolean
}

/** Whether the reply can be stopped: busy, with an `onStop` or a running action. */
export function canPromptInputStop(input: PromptInputStopInput) {
  return !input.disabled && input.busy && (input.onStop || input.pending)
}

export interface PromptInputSubmitAvailability {
  /** What a press does. */
  action: PromptInputSubmitFunction
  /** Whether it can do it. */
  available: boolean
}

export function getPromptInputSubmitState(
  busy: boolean,
  canSend: boolean,
  canStop: boolean,
): PromptInputSubmitAvailability {
  return busy ? { action: 'stop', available: canStop } : { action: 'send', available: canSend }
}

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

/**
 * `send` sends (with the default prevented), `block` only prevents the default (an Enter that
 * would send but cannot: no line break, no send), the history keys recall, `stop` stops.
 */
export type PromptInputKeyAction = 'send' | 'block' | 'previous' | 'next' | 'stop' | null

export interface PromptInputKeyInput {
  key: string
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  /** `isComposing`, key code 229 or the key `Process`. */
  composing: boolean
  /** Whether another handler on the element prevented the key's default. */
  prevented: boolean
  mode: PromptInputKeyMode
  selectionStart: number
  selectionEnd: number
  length: number
  /** Whether a popup bound to the field (Mention Input's) is open. */
  popupOpen: boolean
  /** Whether that popup has a highlighted item, which Enter picks. */
  popupHighlighted: boolean
  /** The count of entries to recall. */
  historyCount: number
  /** Whether an entry is recalled now. */
  recalling: boolean
  busy: boolean
  canSend: boolean
  canStop: boolean
  stopOnEscape: boolean
}

/** Reads a keyboard event's composing state (`hotkeys.ts`'s rule). */
export function isPromptInputComposing(event: {
  isComposing?: boolean | undefined
  keyCode?: number | undefined
  key: string
}) {
  return isComposingKeyEvent({
    isComposing: Boolean(event.isComposing),
    keyCode: event.keyCode ?? 0,
    key: event.key,
  } as never)
}

export function getPromptInputKeyAction(input: PromptInputKeyInput): PromptInputKeyAction {
  if (input.prevented || input.composing) {
    return null
  }
  const modified = input.shiftKey || input.ctrlKey || input.metaKey || input.altKey
  const collapsed = input.selectionStart === input.selectionEnd
  switch (input.key) {
    case 'Enter': {
      if (input.shiftKey || input.altKey) {
        return null
      }
      if (input.popupOpen && input.popupHighlighted) {
        return null
      }
      const mod = input.ctrlKey || input.metaKey
      const sends = mod ? input.mode !== 'none' : input.mode === 'enter'
      if (!sends) {
        return null
      }
      return input.canSend ? 'send' : 'block'
    }
    case 'ArrowUp':
      if (
        modified ||
        input.popupOpen ||
        input.historyCount === 0 ||
        !collapsed ||
        input.selectionStart !== 0
      ) {
        return null
      }
      return 'previous'
    case 'ArrowDown':
      if (
        modified ||
        input.popupOpen ||
        !input.recalling ||
        !collapsed ||
        input.selectionEnd !== input.length
      ) {
        return null
      }
      return 'next'
    case 'Escape':
      if (!input.stopOnEscape || input.popupOpen || !input.busy || !input.canStop) {
        return null
      }
      return 'stop'
    default:
      return null
  }
}

// ---------------------------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------------------------

/** Where the recall is: `index` into the history (oldest first), `null` while editing the draft. */
export interface PromptInputHistoryCursor {
  readonly index: number | null
  /** The draft saved by the first recall. */
  readonly draft: string
}

export const PROMPT_INPUT_HISTORY_START: PromptInputHistoryCursor = { index: null, draft: '' }

export interface PromptInputHistoryStep {
  cursor: PromptInputHistoryCursor
  /** The text the field shows now. */
  text: string
  /** `index` 1 is the newest entry; `null` is the draft. */
  position: { index: number; count: number } | null
}

/**
 * One recall step: `previous` from the draft saves it and shows the newest entry, then older ones;
 * `next` shows newer ones, then the draft. `null` when there is nothing further.
 */
export function stepPromptInputHistory(
  history: readonly string[],
  cursor: PromptInputHistoryCursor,
  direction: 'previous' | 'next',
  current: string,
): PromptInputHistoryStep | null {
  const count = history.length
  if (count === 0) {
    return null
  }
  if (direction === 'previous') {
    if (cursor.index === 0) {
      return null
    }
    const index = cursor.index === null ? count - 1 : Math.min(cursor.index, count) - 1
    const draft = cursor.index === null ? current : cursor.draft
    return {
      cursor: { index, draft },
      text: history[index]!,
      position: { index: count - index, count },
    }
  }
  if (cursor.index === null) {
    return null
  }
  if (cursor.index < count - 1) {
    const index = cursor.index + 1
    return {
      cursor: { index, draft: cursor.draft },
      text: history[index]!,
      position: { index: count - index, count },
    }
  }
  return { cursor: PROMPT_INPUT_HISTORY_START, text: cursor.draft, position: null }
}

/** The text announced for a recall step. */
export function getPromptInputHistoryAnnouncement(
  labels: Partial<PromptInputLabels> | undefined,
  position: PromptInputHistoryStep['position'],
) {
  const resolved = getPromptInputLabels(labels)
  return position === null
    ? resolved.historyDraft
    : resolved.historyEntry(position.index, position.count)
}

export const PROMPT_INPUT_SECOND_FILE_UPLOAD_WARNING =
  'PromptInput: a second `FileUpload.Root` is rendered inside `PromptInput.Root`. ' +
  'Only the first one is part of the message, so the files of the other are not sent or cleared. ' +
  'Render one `FileUpload.Root` inside the Root.'
