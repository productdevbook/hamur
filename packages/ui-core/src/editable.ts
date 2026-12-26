import { isComposingKeyEvent } from './hotkeys'
import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import type { Props } from './props'

/**
 * The pure decisions of Editable, a component upstream does not have
 * (`docs/design/log/editable.md`): the keys of a text field that edits in place (shared with Tags
 * Input's tag edit), the Preview's and the triggers' ARIA, when a blur commits, when a commit is
 * refused, the one-commit session, the texts and the state. The listeners, the focus moves and
 * the sizing are dom's `EditableController`.
 */

export type EditableActivationMode = 'click' | 'dblclick' | 'focus' | 'none'

export type EditableSubmitMode = 'enter' | 'blur' | 'both' | 'none'

export type EditKeyAction = 'commit' | 'cancel' | 'none'

export interface EditKeyEvent {
  key: string
  ctrlKey?: boolean | undefined
  metaKey?: boolean | undefined
  isComposing?: boolean | undefined
  keyCode?: number | undefined
}

/**
 * What a key does in a text field that edits in place. Escape cancels; Enter commits when
 * `submitMode` has `enter`, in a multiline field only with Ctrl or Cmd. Nothing acts while an
 * input method composes (`isComposing`, or `keyCode` 229 in Safari's order).
 */
export function getEditKeyAction(
  event: EditKeyEvent,
  options: { multiline: boolean; submitMode: EditableSubmitMode },
): EditKeyAction {
  if (isComposingKeyEvent(event as KeyboardEvent)) {
    return 'none'
  }
  if (event.key === 'Escape') {
    return 'cancel'
  }
  if (event.key !== 'Enter' || !submitsOnEnter(options.submitMode)) {
    return 'none'
  }
  if (options.multiline && !event.ctrlKey && !event.metaKey) {
    return 'none'
  }
  return 'commit'
}

export function submitsOnEnter(submitMode: EditableSubmitMode) {
  return submitMode === 'enter' || submitMode === 'both'
}

/** Whether focus leaving the Root commits; otherwise the edit stays open with its draft. */
export function shouldCommitOnBlur(submitMode: EditableSubmitMode) {
  return submitMode === 'blur' || submitMode === 'both'
}

// ---------------------------------------------------------------------------------------------
// Commits
// ---------------------------------------------------------------------------------------------

/**
 * Whether a commit is refused before `onValueChange`: an empty draft while `required`, or the
 * Input's constraint validity. `minLength` is checked here too, as a browser checks a user's edit
 * (a non-empty text shorter than it), since a test DOM reports no `tooShort`.
 */
export function isRefusedCommit(options: {
  draft: string
  required: boolean
  validity?: Pick<ValidityState, 'valid'> | null | undefined
  minLength?: number | undefined
}) {
  const { draft, required, validity, minLength = -1 } = options
  if (required && draft === '') {
    return true
  }
  if (validity && !validity.valid) {
    return true
  }
  return minLength > 0 && draft !== '' && draft.length < minLength
}

/**
 * One edit, from its start to its first commit or cancel. After it ends, a blur, a second Enter
 * or the blur an unmount causes finds no session and does nothing.
 */
export class EditSession {
  private active = false

  get isActive() {
    return this.active
  }

  start() {
    if (this.active) {
      return false
    }
    this.active = true
    return true
  }

  end() {
    if (!this.active) {
      return false
    }
    this.active = false
    return true
  }
}

// ---------------------------------------------------------------------------------------------
// Event details
// ---------------------------------------------------------------------------------------------

export type EditableEditingChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.triggerFocus
  | typeof REASONS.imperativeAction
  | typeof REASONS.keyboard
  | typeof REASONS.escapeKey
  | typeof REASONS.inputBlur
  | typeof REASONS.submitPress
  | typeof REASONS.cancelPress
  | typeof REASONS.formReset
  | typeof REASONS.disabled

export type EditableValueChangeReason =
  | typeof REASONS.keyboard
  | typeof REASONS.inputBlur
  | typeof REASONS.submitPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.formReset

export type EditableInputValueChangeReason = typeof REASONS.inputChange | typeof REASONS.none

export type EditableEditingChangeDetails = ChangeEventDetails<EditableEditingChangeReason>
export type EditableValueChangeDetails = ChangeEventDetails<EditableValueChangeReason>
export type EditableInputValueChangeDetails = ChangeEventDetails<EditableInputValueChangeReason>

export function createEditableChangeDetails<Reason extends string>(
  reason: Reason,
  event?: Event | undefined,
  trigger?: Element | undefined,
): ChangeEventDetails<Reason> {
  return createChangeEventDetails(reason, event, trigger)
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface EditableLabels {
  /** EditTrigger's `aria-label`. */
  edit: string
  /** SubmitTrigger's `aria-label`. */
  submit: string
  /** CancelTrigger's `aria-label`. */
  cancel: string
  /** Announced for a refused commit when the Input has no `validationMessage`. */
  rejected: string
}

export const DEFAULT_EDITABLE_LABELS: EditableLabels = {
  edit: 'Edit',
  submit: 'Save',
  cancel: 'Cancel',
  rejected: 'Not saved',
}

/** `labels` over the defaults; an `undefined` entry is ignored. */
export function getEditableLabels(labels: Partial<EditableLabels> | undefined): EditableLabels {
  const result = { ...DEFAULT_EDITABLE_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof EditableLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** The text announced for a refused commit: the Input's `validationMessage`, else `rejected`. */
export function getEditableAnnouncement(options: {
  validationMessage?: string | undefined
  labels: EditableLabels
}) {
  return options.validationMessage || options.labels.rejected
}

// ---------------------------------------------------------------------------------------------
// ARIA
// ---------------------------------------------------------------------------------------------

/**
 * The Preview's own ARIA: named by the Field label then its own text ("Display name Jane Doe").
 * With `activationMode="none"` it is text and takes no name. An `aria-label` or
 * `aria-labelledby` the app passes wins.
 */
export function getEditablePreviewProps(options: {
  activationMode: EditableActivationMode
  id: string | undefined
  labelId: string | undefined
  readOnly: boolean
  ariaLabel?: string | undefined
  ariaLabelledBy?: string | undefined
}): Props {
  const { activationMode, id, labelId, readOnly, ariaLabel, ariaLabelledBy } = options
  const interactive = activationMode !== 'none'
  const named = ariaLabel !== undefined || ariaLabelledBy !== undefined
  const props: Props = {
    id,
    'aria-labelledby': interactive && !named && labelId && id ? `${labelId} ${id}` : ariaLabelledBy,
  }
  // Unset, never `undefined`, so a disabled button's own `aria-disabled` stays.
  if (interactive && readOnly) {
    props['aria-disabled'] = true
  }
  return props
}

/**
 * The button options of the Preview: the tab stop moves to a mounted `EditTrigger`; a disabled
 * Preview has no stop. A read-only one stays an enabled button for focus (a press focuses it)
 * with `aria-disabled` (`getEditablePreviewProps`); nothing it receives starts an edit.
 */
export function getEditablePreviewButtonOptions(options: {
  disabled: boolean
  hasEditTrigger: boolean
}) {
  return {
    disabled: options.disabled,
    tabIndex: options.hasEditTrigger ? -1 : 0,
  }
}

/**
 * A trigger's name: `aria-label` from `labels` (or the app's), and in a Field `aria-labelledby`
 * its own id then the label's ("Edit Display name").
 */
export function getEditableTriggerAriaProps(options: {
  id: string | undefined
  labelId: string | undefined
  label: string
}): Props {
  const { id, labelId, label } = options
  return {
    id,
    'aria-label': label,
    'aria-labelledby': labelId && id ? `${id} ${labelId}` : undefined,
  }
}

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

/** The state of the Root, the Preview and the Input, without the Field's. */
/** The state `valueChangeAction` adds (decision 210). */
export interface EditableActionState {
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface EditableOwnState {
  editing: boolean
  empty: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
  autoResize: boolean
}

export function getEditableState(options: {
  value: string
  editing: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
  autoResize: boolean
}): EditableOwnState {
  return {
    editing: options.editing,
    empty: options.value === '',
    disabled: options.disabled,
    readOnly: options.readOnly,
    required: options.required,
    autoResize: options.autoResize,
  }
}

/** The attributes of the Root, the Preview and the Input: the default mapping of the flags. */
export const editableStateAttributes = {}

/** Whether the committed value differs from the initial one. */
export function isEditableDirty(value: string, initialValue: unknown) {
  return value !== (typeof initialValue === 'string' ? initialValue : '')
}
