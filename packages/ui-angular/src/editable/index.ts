import type {
  EditableActivationMode,
  EditableEditingChangeDetails,
  EditableEditingChangeReason,
  EditableInputValueChangeDetails,
  EditableInputValueChangeReason,
  EditableLabels,
  EditableSubmitMode,
  EditableValueChangeDetails,
  EditableValueChangeReason,
} from '@hamur/ui-core'
import type { EditableActions } from '@hamur/ui-dom/editable'

export {
  Editable,
  EditableCancelTrigger,
  EditableEditTrigger,
  EditableInput,
  EditablePreview,
  EditableRoot,
  EditableSubmitTrigger,
} from './parts'
export type {
  EditableCancelTriggerState,
  EditableEditTriggerState,
  EditableInputState,
  EditablePreviewState,
  EditableRootState,
  EditableSubmitTriggerState,
} from './parts'
export type { EditableFinalFocus } from '@hamur/ui-dom/editable'
export type { EditableActivationMode, EditableLabels, EditableSubmitMode }

export interface EditableTriggerState {
  /** Whether the trigger is disabled. */
  disabled: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export type EditableRootActions = EditableActions

export type EditableRootChangeEventReason = EditableValueChangeReason
export type EditableRootChangeEventDetails = EditableValueChangeDetails
export type EditableRootInputValueChangeEventReason = EditableInputValueChangeReason
export type EditableRootInputValueChangeEventDetails = EditableInputValueChangeDetails
export type EditableRootEditingChangeEventReason = EditableEditingChangeReason
export type EditableRootEditingChangeEventDetails = EditableEditingChangeDetails

/** `valueChange`: once per commit that changes the text; `details.cancel()` refuses it. */
export interface EditableValueChangeEvent {
  value: string
  details: EditableRootChangeEventDetails
}

/** `inputValueChange`: the text in the Input changes, or is set to the value as an edit starts. */
export interface EditableInputValueChangeEvent {
  value: string
  details: EditableRootInputValueChangeEventDetails
}

/** `editingChange`: an edit starts or ends; `details.cancel()` keeps the current state. */
export interface EditableEditingChangeEvent {
  editing: boolean
  details: EditableRootEditingChangeEventDetails
}
