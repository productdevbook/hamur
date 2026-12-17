'use client'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import type {
  EditableActivationMode,
  EditableEditingChangeReason,
  EditableInputValueChangeReason,
  EditableLabels,
  EditableSubmitMode,
  EditableValueChangeReason,
} from '@hamur/ui-core'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { EditableFieldLink, editablePrimitive, editableTags } from '@hamur/ui-dom/editable'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import {
  createParts,
  holdWrites,
  memo,
  rootId,
  usePart,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { NOOP } from '../../internals/noop'
import type { FieldRootState } from '../../field/root/FieldRoot'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

const linkOf = memo((instance: AnyInstance) => new EditableFieldLink(instance))
const selectValue = (state: { value: string }) => state.value

/** The input the Field validates: its ref is the Field's `validation.inputRef`. */
function HiddenInput(props: { instance: AnyInstance }) {
  const { validation } = useFieldRootContext()
  return usePart(
    props.instance,
    'hiddenInput',
    { ref: validation.inputRef, onChange: NOOP, suppressHydrationWarning: true },
    'input',
  )
}

/** The Root's Field side, its hidden inputs as its last children and the status region after it. */
const editableField: RootCapability = (instance, _options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const link = linkOf(instance)
  const input = {
    id: labelable.controlId ?? `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable,
    scope: undefined,
  } as unknown as Parameters<EditableFieldLink['write']>[0]
  holdWrites(instance, () => link.write(input))
  return {
    props: {
      ...props,
      children: (
        <React.Fragment>
          {props.children as React.ReactNode}
          <HiddenInput instance={instance} />
          <editableParts.NameInput />
        </React.Fragment>
      ),
    },
    after: <editableParts.Status />,
    commit: () => link.sync(input),
    // The props are new on each render: the controller syncs after every commit of the Root.
    deps: [props, value, field, form, labelable],
  }
}

export const editableParts = createParts(editablePrimitive, editableTags, editableField)
const Root = editableParts.Root as unknown as React.FC<Record<string, unknown>>

/**
 * Groups all parts of the editable: a text shown as a button that turns into a text field to
 * edit it in place. Renders a `<div>` element with the hidden inputs, followed by the status
 * region.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export const EditableRoot = function EditableRoot(props: EditableRoot.Props) {
  return <Root {...(props as object)} flush={ReactDOM.flushSync} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<EditableRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface EditableRootState extends FieldRootState {
  /**
   * Whether the Input is shown.
   */
  editing: boolean
  /**
   * Whether the value is empty.
   */
  empty: boolean
  /**
   * Whether the user should be unable to change the value.
   */
  readOnly: boolean
  /**
   * Whether the value may not be empty.
   */
  required: boolean
  /**
   * Whether the Input is sized to its content.
   */
  autoResize: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface EditableRootActions {
  /**
   * Starts an edit and focuses the Input; returns whether it started.
   */
  edit(): boolean
  /**
   * Commits the draft; returns whether the edit ended.
   */
  submit(): boolean
  /**
   * Ends the edit without a commit; returns whether it ended.
   */
  cancel(): boolean
}

export type EditableRootChangeEventReason = EditableValueChangeReason
export type EditableRootChangeEventDetails =
  BaseUIChangeEventDetails<EditableRoot.ChangeEventReason>
export type EditableRootInputValueChangeEventReason = EditableInputValueChangeReason
export type EditableRootInputValueChangeEventDetails =
  BaseUIChangeEventDetails<EditableRoot.InputValueChangeEventReason>
export type EditableRootEditingChangeEventReason = EditableEditingChangeReason
export type EditableRootEditingChangeEventDetails =
  BaseUIChangeEventDetails<EditableRoot.EditingChangeEventReason>

export interface EditableRootProps extends Omit<
  BaseUIComponentProps<'div', EditableRootState>,
  'defaultValue' | 'onChange'
> {
  /**
   * The committed text. Use when controlled.
   */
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
    | ((value: string, eventDetails: EditableRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the Preview shows the new text and the parts have
   * `data-pending`; when it rejects, the Preview shows the last confirmed text again.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        value: string,
        eventDetails: ActionDetails<EditableRoot.ChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: EditableRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * The text in the Input while editing. Use when controlled.
   */
  inputValue?: string | undefined
  /**
   * Event handler called when the text in the Input changes, and with the value when an edit
   * starts. `eventDetails.cancel()` keeps the previous text.
   */
  onInputValueChange?:
    | ((inputValue: string, eventDetails: EditableRoot.InputValueChangeEventDetails) => void)
    | undefined
  /**
   * Whether the Input is shown. Use when controlled.
   */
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
    | ((editing: boolean, eventDetails: EditableRoot.EditingChangeEventDetails) => void)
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
    | React.RefObject<HTMLElement | null>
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
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   * Useful when the component is rendered outside the form.
   */
  form?: string | undefined
  /**
   * A ref to start, commit or cancel an edit from the app.
   */
  actionsRef?: React.RefObject<EditableRootActions | null> | undefined
  /**
   * The texts, in English by default: the triggers' names and the refusal announcement.
   */
  labels?: Partial<EditableLabels> | undefined
}

export namespace EditableRoot {
  export type State = EditableRootState
  export type Props = EditableRootProps
  export type Actions = EditableRootActions
  export type ChangeEventReason = EditableRootChangeEventReason
  export type ChangeEventDetails = EditableRootChangeEventDetails
  export type InputValueChangeEventReason = EditableRootInputValueChangeEventReason
  export type InputValueChangeEventDetails = EditableRootInputValueChangeEventDetails
  export type EditingChangeEventReason = EditableRootEditingChangeEventReason
  export type EditingChangeEventDetails = EditableRootEditingChangeEventDetails
  export type Labels = EditableLabels
}
