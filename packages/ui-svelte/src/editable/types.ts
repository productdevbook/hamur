import type {
  ActionDetails,
  ChangeEventDetails,
  EditableActionState,
  EditableActivationMode,
  EditableEditingChangeReason,
  EditableInputValueChangeReason,
  EditableLabels,
  EditableSubmitMode,
  EditableValueChangeReason,
  FieldRootState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface EditableRootState extends FieldRootState, EditableActionState {
  /** Whether the Input is shown. */
  editing: boolean
  /** Whether the value is empty. */
  empty: boolean
  /** Whether the user should be unable to change the value. */
  readOnly: boolean
  /** Whether the value may not be empty. */
  required: boolean
  /** Whether the Input is sized to its content. */
  autoResize: boolean
}

export interface EditableRootActions {
  /** Starts an edit and focuses the Input; returns whether it started. */
  edit(): boolean
  /** Commits the draft; returns whether the edit ended. */
  submit(): boolean
  /** Ends the edit without a commit; returns whether it ended. */
  cancel(): boolean
}

export type EditableRootChangeEventReason = EditableValueChangeReason
export type EditableRootChangeEventDetails = ChangeEventDetails<EditableRootChangeEventReason>
export type EditableRootInputValueChangeEventReason = EditableInputValueChangeReason
export type EditableRootInputValueChangeEventDetails =
  ChangeEventDetails<EditableRootInputValueChangeEventReason>
export type EditableRootEditingChangeEventReason = EditableEditingChangeReason
export type EditableRootEditingChangeEventDetails =
  ChangeEventDetails<EditableRootEditingChangeEventReason>
export type EditableRootLabels = EditableLabels

export interface EditableRootProps extends PartProps<EditableRootState> {
  /** The committed text. Use when controlled. */
  value?: string | undefined
  /**
   * The committed text when the component is initially rendered. Use when uncontrolled.
   * Defaults to `''`.
   */
  defaultValue?: string | undefined
  /**
   * Event handler called once per commit that changes the text. `eventDetails.cancel()` refuses
   * the commit and keeps the edit open.
   */
  onValueChange?:
    | ((value: string, eventDetails: EditableRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the Preview shows the new text and the parts have
   * `data-pending`; when it rejects, the Preview shows the last confirmed text again.
   */
  valueChangeAction?:
    | ((value: string, details: ActionDetails<EditableRootChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: EditableRootChangeEventDetails) => void) | undefined
  /** The text in the Input while editing. Use when controlled. */
  inputValue?: string | undefined
  /** The primitive's uncontrolled draft; an edit starts from the value either way. */
  defaultInputValue?: string | undefined
  /**
   * Event handler called when the text in the Input changes, and with the value when an edit
   * starts. `eventDetails.cancel()` keeps the previous text.
   */
  onInputValueChange?:
    | ((inputValue: string, eventDetails: EditableRootInputValueChangeEventDetails) => void)
    | undefined
  /** Whether the Input is shown. Use when controlled. */
  editing?: boolean | undefined
  /**
   * Whether the Input is shown when the component is initially rendered. Use when uncontrolled.
   * @default false
   */
  defaultEditing?: boolean | undefined
  /**
   * Event handler called when an edit starts or ends. `eventDetails.cancel()` keeps the current
   * state.
   */
  onEditingChange?:
    | ((editing: boolean, eventDetails: EditableRootEditingChangeEventDetails) => void)
    | undefined
  /**
   * What starts an edit from the Preview: a click, a double-click, focus, or nothing (only the
   * EditTrigger). Enter and Space start one in every mode but `'none'`.
   * @default 'click'
   */
  activationMode?: EditableActivationMode | undefined
  /**
   * What commits the draft: Enter, focus leaving the component, both, or neither (only the
   * SubmitTrigger).
   * @default 'both'
   */
  submitMode?: EditableSubmitMode | undefined
  /**
   * Whether the text is selected when an edit starts; otherwise the caret goes to the end.
   * @default true
   */
  selectOnFocus?: boolean | undefined
  /**
   * The Preview's text while the value is empty, and the Input's `placeholder` unless it sets
   * its own.
   */
  placeholder?: string | undefined
  /**
   * Whether the Input is sized to its content.
   * @default false
   */
  autoResize?: boolean | undefined
  /**
   * Where focus goes after an edit ends by a key, a trigger or `actionsRef`: `true` the Preview
   * or the EditTrigger, `false` nowhere, or an element. Defaults to `true`.
   */
  finalFocus?:
    | boolean
    | { current: HTMLElement | null }
    | (() => HTMLElement | null | undefined)
    | undefined
  /**
   * Whether the component should ignore user interaction.
   * Merged with the `disabled` of `Field.Root`.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to start an edit. The Preview stays focusable and the
   * value is submitted.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the value may not be empty.
   * @default false
   */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   * Useful when the component is rendered outside the form.
   */
  form?: string | undefined
  /** A ref to start, commit or cancel an edit from the app. */
  actionsRef?: { current: EditableRootActions | null } | undefined
  /** The texts, in English by default: the triggers' names and the refusal announcement. */
  labels?: Partial<EditableLabels> | undefined
}

export interface EditablePreviewState extends EditableRootState {}

export interface EditablePreviewProps extends PartProps<EditablePreviewState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `true` when `render` is one.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export interface EditableInputState extends EditableRootState {
  /** Whether the last commit was refused, until the text changes. */
  rejected: boolean
}

export interface EditableInputProps extends Omit<PartProps<EditableInputState>, 'ref'> {
  ref?: HTMLInputElement | HTMLTextAreaElement | null | undefined
}

export interface EditableTriggerState extends EditableActionState {
  /** Whether the trigger is disabled. */
  disabled: boolean
}

export interface EditableTriggerProps extends PartProps<EditableTriggerState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface EditableEditTriggerState extends EditableTriggerState {}
export interface EditableEditTriggerProps extends EditableTriggerProps {}
export interface EditableSubmitTriggerState extends EditableTriggerState {}
export interface EditableSubmitTriggerProps extends EditableTriggerProps {}
export interface EditableCancelTriggerState extends EditableTriggerState {}
export interface EditableCancelTriggerProps extends EditableTriggerProps {}
