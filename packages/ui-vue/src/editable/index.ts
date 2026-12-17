import { createTextVNode, getCurrentInstance, isVNode, onMounted, onUpdated } from 'vue'
import type { Ref, VNode } from 'vue'
import type {
  ChangeEventDetails,
  EditableActionState,
  EditableEditingChangeReason,
  EditableInputValueChangeReason,
  EditableLabels,
  EditableValueChangeReason,
  FieldRootState,
} from '@hamur/ui-core'
import {
  EditableFieldLink,
  editablePrimitive,
  editableTags,
  warnEditableInputProps,
} from '@hamur/ui-dom/editable'
import { useFieldContext, useLabelableId } from '../internals'
import { createParts, renderNow, usePart, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { groupControl, heldValue, useHiddenInput, withoutAttrs } from '../primitive-form'
import { resolveElementTarget } from '../useRender'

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
export interface EditablePreviewState extends EditableRootState {}
export interface EditableInputState extends EditableRootState {
  /** Whether the last commit was refused, until the text changes. */
  rejected: boolean
}
export interface EditableTriggerState extends EditableActionState {
  /** Whether the trigger is disabled. */
  disabled: boolean
}
export interface EditableEditTriggerState extends EditableTriggerState {}
export interface EditableSubmitTriggerState extends EditableTriggerState {}
export interface EditableCancelTriggerState extends EditableTriggerState {}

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

type FinalFocus =
  | boolean
  | { current: HTMLElement | null }
  | Ref<HTMLElement | null | undefined>
  | (() => HTMLElement | null | undefined)

const stateDataAttributes = {
  editing: 'data-editing',
  empty: 'data-empty',
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  autoresize: 'data-autoresize',
  valid: 'data-valid',
  invalid: 'data-invalid',
  dirty: 'data-dirty',
  touched: 'data-touched',
  filled: 'data-filled',
  focused: 'data-focused',
  pending: 'data-pending',
} as const

export const EditableRootDataAttributes = stateDataAttributes
export const EditablePreviewDataAttributes = stateDataAttributes
export const EditableInputDataAttributes = {
  ...stateDataAttributes,
  rejected: 'data-rejected',
} as const
const triggerDataAttributes = {
  disabled: 'data-disabled',
  pending: 'data-pending',
} as const
export const EditableEditTriggerDataAttributes = triggerDataAttributes
export const EditableSubmitTriggerDataAttributes = triggerDataAttributes
export const EditableCancelTriggerDataAttributes = triggerDataAttributes

const group = groupControl(EditableFieldLink, { scoped: false, labelableId: true })

/** Where focus goes after an edit: a Vue ref, a component instance or a function resolve to an element. */
const resolveFinalFocus = (finalFocus: unknown) =>
  finalFocus === undefined
    ? true
    : typeof finalFocus === 'boolean'
      ? finalFocus
      : resolveElementTarget<HTMLElement | null | undefined>(
          typeof finalFocus === 'function' ? finalFocus() : finalFocus,
        )

const heldDraft = heldValue('inputValue')
const roots = new WeakMap<object, { render?: () => void }>()

/**
 * The Root is its Field's control (the part holding the tab stop), with the hidden inputs as its
 * last children and the status region after it. Its `flush` renders a change in the event that
 * made it, so the Input is there to focus.
 */
const editableRoot: RootCapability<{ finalFocus?: FinalFocus | undefined }> = {
  props: {},
  detached: { outside: true },
  late: true,
  before(props, attrs, changes) {
    const root: { render?: () => void } = {}
    roots.set(props, root)
    const draft = heldDraft.before(props, attrs, changes)
    return () => ({
      ...draft(),
      finalFocus: () => resolveFinalFocus(props.finalFocus),
      flush: (fn: () => void) => {
        fn()
        root.render?.()
      },
    })
  },
  setup(instance, props, attrs, expose, sync) {
    const vm = getCurrentInstance()!
    roots.get(props)!.render = () => renderNow(instance, vm)
    heldDraft.sync(props, sync)
    const control = group.setup(instance, props, attrs, expose, sync)
    const { validation } = useFieldContext()
    const hidden = useHiddenInput(instance, validation, () => undefined, 'hiddenInput')
    const named = usePart(instance, 'nameInput', 'input')
    const status = usePart(instance, 'status', 'div')
    let root: Element | undefined
    // The Root renders a Fragment with the status region, so `$el` is the Root's own element.
    expose({
      get $el() {
        return root ?? null
      },
    })
    return {
      ...control,
      element: (element) => void (root = element),
      end: () => [hidden({}, {}), named({}, {})].filter(Boolean) as VNode[],
      after: () => [status({}, {})],
    }
  },
}

const previewLife: PartLife = (instance, props, attrs) => {
  const editing = useOption(instance, (state) => state.editing as boolean)
  const text = useOption(instance, (state, options) =>
    state.value === '' ? (options.placeholder as string | undefined) : (state.value as string),
  )
  const nativeButton = () => Boolean(props.nativeButton ?? false)
  // A native button is labelable: the label's `for` would name it and press it.
  const labelableId = useLabelableId({
    id: () => (nativeButton() ? null : (props.id as string | undefined)),
    enabled: () => !editing.value,
  })
  return {
    props: new Proxy(props, {
      get: (target, key) => (key === 'ariaLabel' ? attrs['aria-label'] : target[key as string]),
    }),
    attrs: withoutAttrs(attrs, [], {
      get id() {
        return nativeButton()
          ? ((props.id as string | undefined) ?? labelableId.value)
          : labelableId.value
      },
    }),
    children: (slot) => slot ?? (() => (text.value ? [createTextVNode(text.value)] : [])),
  }
}

const inputLife: PartLife = (instance, props, attrs) => {
  const editing = useOption(instance, (state) => state.editing as boolean)
  const id = useLabelableId({
    id: () => props.id as string | undefined,
    enabled: () => editing.value,
  })
  // The value and the name are the Root's: the Input warns about them and drops them.
  const check = () =>
    warnEditableInputProps({
      value: attrs.value,
      defaultValue: attrs.defaultValue ?? attrs['default-value'],
      name: attrs.name,
    })
  onMounted(check)
  onUpdated(check)
  return {
    props: new Proxy(props, {
      get: (target, key) =>
        key === 'placeholder'
          ? attrs.placeholder
          : key === 'multiline'
            ? isVNode(props.render) && props.render.type === 'textarea'
            : target[key as string],
    }),
    attrs: withoutAttrs(attrs, ['value', 'defaultValue', 'default-value', 'name', 'placeholder'], {
      get id() {
        return id.value
      },
    }),
  }
}

previewLife.props = { id: String }
inputLife.props = { id: String }
const triggerLife: PartLife = (_instance, props, attrs) => ({
  attrs: withoutAttrs(attrs, [], {
    get id() {
      return props.id
    },
  }),
})
triggerLife.props = { id: String }

const parts = createParts(
  editablePrimitive,
  editableTags,
  editableRoot,
  {
    preview: previewLife,
    input: inputLife,
    editTrigger: triggerLife,
    submitTrigger: triggerLife,
    cancelTrigger: triggerLife,
  },
  ['editTrigger', 'submitTrigger', 'cancelTrigger'],
)

/**
 * Groups all parts of the editable: a text shown as a button that turns into a text field to
 * edit it in place. Renders a `<div>` element with the hidden inputs, followed by the status
 * region.
 */
export const EditableRoot = parts.Root

/**
 * The value shown as a button that starts an edit, or the placeholder while the value is empty.
 * Rendered while not editing. With `activationMode="none"` it is plain text.
 * Renders a `<span>` element.
 */
export const EditablePreview = parts.Preview

/**
 * The text field that edits the value, rendered while editing in place of the Preview. Enter
 * commits and Escape cancels; `render` with a `textarea` makes it multiline, where Ctrl+Enter or
 * Cmd+Enter commits. Renders an `<input>` element.
 */
export const EditableInput = parts.Input

/**
 * A button that starts an edit, rendered while not editing. While it is mounted it is the
 * component's tab stop, and the Preview leaves the tab order. Named "Edit" and the Field label.
 * Renders a `<button>` element.
 */
export const EditableEditTrigger = parts.EditTrigger

/**
 * A button that commits the draft, rendered while editing. Named "Save" and the Field label.
 * Renders a `<button>` element.
 */
export const EditableSubmitTrigger = parts.SubmitTrigger

/**
 * A button that ends the edit without a commit, rendered while editing. Named "Cancel" and the
 * Field label. Renders a `<button>` element.
 */
export const EditableCancelTrigger = parts.CancelTrigger

export const Editable = {
  Root: EditableRoot,
  Preview: EditablePreview,
  Input: EditableInput,
  EditTrigger: EditableEditTrigger,
  SubmitTrigger: EditableSubmitTrigger,
  CancelTrigger: EditableCancelTrigger,
}
