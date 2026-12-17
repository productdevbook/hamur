import {
  createComponent,
  createEffect,
  createRenderEffect,
  flush,
  merge,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ActionDetails,
  ChangeEventDetails as CoreChangeEventDetails,
  EditableActionState,
  EditableActivationMode,
  EditableEditingChangeReason,
  EditableInputValueChangeReason,
  EditableLabels,
  EditableSubmitMode,
  EditableValueChangeReason,
  FieldRootState,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { EditableFieldLink, editablePrimitive, editableTags } from '@hamur/ui-dom/editable'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { SlotPart } from '../internals/slotPart'

type Children = ((state: unknown) => unknown) | unknown

/**
 * The Field the link reads from effect callbacks and event handlers: its getters follow signals,
 * which a read outside a tracking scope warns about.
 */
const untracked = <T extends object>(object: T): T =>
  new Proxy(object, { get: (target, key) => untrack(() => Reflect.get(target, key)) })

/** The Root is its Field's control; its hidden inputs are its last children, the status region follows it. */
const editableField: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  instances.get(options)!.instance = instance
  const id = useBaseUiId(() => labelable.controlId ?? undefined)
  const value = useSelect(instance, (state) => state.value)
  const link = new EditableFieldLink(instance)
  const input = {
    field: untracked(field),
    form,
    labelable,
    scope: undefined,
    get id() {
      return id()
    },
  }
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () => [fieldStateOf(field, id(), undefined), labelable.labelId, describedBy()] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        id(),
        value(),
        options.disabled,
        options.name,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  const hiddenInputs = () => [
    createComponent(SlotPart, {
      instance,
      slot: 'hiddenInput',
      tag: editableTags.hiddenInput,
      ref: (element: HTMLInputElement | null) => {
        field.validation.inputRef.current = element
      },
    }),
    createComponent(SlotPart, { instance, slot: 'nameInput', tag: editableTags.nameInput }),
  ]
  onCleanup(() => {
    field.validation.inputRef.current = null
  })
  return {
    props: merge(props, {
      get children() {
        const children = props.children as Children
        // Made once: the children stay reactive inside, as the hidden inputs are.
        return (state: unknown) =>
          untrack(() => [
            typeof children === 'function' && children.length ? children(state) : children,
            hiddenInputs(),
          ])
      },
    }),
    after: () => createComponent(SlotPart, { instance, slot: 'status', tag: editableTags.status }),
  }
}

const instances = new WeakMap<object, { instance?: AnyInstance }>()

/**
 * A change renders in the event that made it: the controlled values come back through the
 * options, which reach the instance in Solid's flush and its watchers at `settle()`.
 */
const parts = createParts(editablePrimitive, editableTags, editableField, (props) => {
  const cell: { instance?: AnyInstance } = {}
  instances.set(props, cell)
  return () => ({
    flush(change: () => void) {
      change()
      flush()
      cell.instance?.settle()
      flush()
    },
  })
})

/**
 * Groups all parts of the editable: a text shown as a button that turns into a text field to
 * edit it in place. Renders a `<div>` element with the hidden inputs, followed by the status
 * region.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export function EditableRoot(props: EditableRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface EditableRootState extends FieldRootState, EditableActionState {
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
export type EditableRootChangeEventDetails = CoreChangeEventDetails<EditableRootChangeEventReason>
export type EditableRootInputValueChangeEventReason = EditableInputValueChangeReason
export type EditableRootInputValueChangeEventDetails =
  CoreChangeEventDetails<EditableRootInputValueChangeEventReason>
export type EditableRootEditingChangeEventReason = EditableEditingChangeReason
export type EditableRootEditingChangeEventDetails =
  CoreChangeEventDetails<EditableRootEditingChangeEventReason>

export interface EditableRootProps
  extends
    PartProps<EditableRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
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
    | ((value: string, eventDetails: EditableRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the Preview shows the new text and the parts have
   * `data-pending`; when it rejects, the Preview shows the last confirmed text again.
   */
  valueChangeAction?:
    | ((value: string, eventDetails: ActionDetails<EditableRootChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: EditableRootChangeEventDetails) => void)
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
    | ((inputValue: string, eventDetails: EditableRootInputValueChangeEventDetails) => void)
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
  actionsRef?: { current: EditableRootActions | null } | undefined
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
