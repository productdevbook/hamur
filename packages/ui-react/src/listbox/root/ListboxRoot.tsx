'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  ListboxFieldLink,
  ListboxNameCheck,
  getListboxHiddenInputs,
  listboxPrimitive,
  listboxTags,
  listboxValueOf,
} from '@hamur/ui-dom/listbox'
import type { ListboxApi, ListboxFlags, ListboxView } from '@hamur/ui-dom/listbox'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import {
  createParts,
  holdWrites,
  instanceContext,
  memo,
  rootId,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import type { FieldRootState } from '../../field/root/FieldRoot'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { getHiddenInputType } from '../../internals/getHiddenInputType'
import { handleHiddenInputInvalid } from '../../internals/handleHiddenInputInvalid'
import { NOOP } from '../../internals/noop'
import { VirtualizerHostProvider } from '../../virtualizer/VirtualizerHostContext'

const linkOf = memo((instance: AnyInstance) => new ListboxFieldLink(instance))
const nameCheckOf = memo((instance: AnyInstance) => {
  const check = new ListboxNameCheck()
  instance.own(() => check.dispose())
  return check
})
const hostOf = memo((instance: AnyInstance) =>
  createVirtualizerHost({
    componentName: 'Listbox',
    itemAria: 'set',
    registry: (instance.api as ListboxApi).virtualizer,
  }),
)
const selectValue = (state: ListboxView, options: ListboxFlags) => listboxValueOf(state, options)

/**
 * The list is its Field's control; it renders the hidden inputs a form reads and shares its
 * Virtualizer registry with a `Virtualizer` among its children.
 */
const listboxRoot: RootCapability = (instance, options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetRootContext(true)
  const value = useSelect(instance, selectValue)
  const rtl = useDirection() === 'rtl'
  const { multiple = false, required = false, readOnly = false, disabled: own = false } = options
  const { form: formId, inputRef, items, itemToStringValue } = options as ListboxFlags
  const api = instance.api as ListboxApi
  const link = linkOf(instance)
  const id = (props.id as string | undefined) ?? `base-ui-${rootId(instance)}`
  const input = { id, field, form, labelable, scope: undefined, legendId: fieldset?.legendId }
  holdWrites(instance, () => {
    link.write(input)
    api.setRtl(rtl)
  })
  const disabled = Boolean(field.disabled || own)
  const name = field.name ?? (options.name as string | undefined)
  const { validation } = field
  const ref = useMergedRefs(inputRef as React.Ref<HTMLInputElement>, validation.inputRef)
  const hiddenRef = inputRef as React.Ref<HTMLInputElement> | undefined
  const hidden = getListboxHiddenInputs({
    value,
    multiple: multiple as boolean,
    name,
    id,
    required: required as boolean,
    itemToStringValue,
  })
  const accessibleName =
    labelable.labelId ?? fieldset?.legendId ?? props['aria-labelledby'] ?? props['aria-label']
  const state = React.useMemo(
    () => ({ collection: items ?? [], groups: null, activeItem: null, columns: null }),
    [items],
  )
  const children = (
    <VirtualizerHostProvider host={hostOf(instance)} state={state}>
      {props.children as React.ReactNode}
    </VirtualizerHostProvider>
  )
  const after = (
    <React.Fragment>
      <input
        {...validation.getValidationProps(disabled, {
          // Moves focus to the item that holds the tab stop when the hidden input is focused.
          onFocus: () => api.focusTabStop(),
          // The input only mirrors the value; the controlled `value` needs a handler.
          onChange: NOOP,
        })}
        id={hidden.input.id}
        form={formId}
        name={hidden.input.name}
        type={getHiddenInputType(
          field.setValidityData !== NOOP,
          name,
          undefined,
          required as boolean,
          hiddenRef,
        )}
        value={hidden.input.value}
        disabled={disabled}
        required={hidden.input.required}
        readOnly={readOnly as boolean}
        ref={ref}
        style={name ? visuallyHiddenInput : visuallyHiddenInputPinned}
        onInvalid={handleHiddenInputInvalid}
        tabIndex={-1}
        aria-hidden
        suppressHydrationWarning
      />
      {hidden.entries.map((entry) => (
        <input
          key={entry.key}
          type="hidden"
          form={formId}
          name={entry.name}
          value={entry.value}
          disabled={disabled}
        />
      ))}
    </React.Fragment>
  )
  return {
    props: { ...props, children },
    after,
    commit: () => {
      link.sync(input)
      nameCheckOf(instance).check(accessibleName)
    },
    deps: [id, value, field, form, labelable, fieldset?.legendId, accessibleName],
  }
}

export const listboxParts = createParts(listboxPrimitive, listboxTags, listboxRoot)
const InstanceContext = instanceContext(listboxPrimitive)

/** The instance of the enclosing Listbox.Root. */
export const useListboxInstance = () => useRootInstance(InstanceContext, 'Listbox')

/**
 * Groups all parts of an always visible list of options.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export const ListboxRoot = listboxParts.Root as unknown as {
  <Value, Multiple extends boolean | undefined = false>(
    props: ListboxRoot.Props<Value, Multiple> & React.RefAttributes<HTMLDivElement>,
  ): React.JSX.Element
}

type ListboxInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Value[]
  : Value

type ListboxOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Value[]
  : Value

export interface ListboxRootState extends FieldRootState {
  /**
   * Whether the user should be unable to change the selection.
   */
  readOnly: boolean
  /**
   * Whether the user must choose a value before submitting a form.
   */
  required: boolean
  /**
   * Whether multiple items can be selected.
   */
  multiple: boolean
  /**
   * The orientation of the listbox.
   */
  orientation: Orientation
  /**
   * Whether the listbox has no items.
   */
  empty: boolean
}

export interface ListboxRootProps<Value, Multiple extends boolean | undefined = false> extends Omit<
  BaseUIComponentProps<'div', ListboxRootState>,
  'value' | 'defaultValue'
> {
  /**
   * The value of the listbox. Use when controlled.
   * An array when `multiple` is `true`.
   */
  value?: ListboxInputValue<Value, Multiple> | null | undefined
  /**
   * The uncontrolled value of the listbox when it's initially rendered.
   */
  defaultValue?: ListboxInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the value changes.
   */
  onValueChange?:
    | ((
        value: ListboxOutputValue<Value, Multiple>,
        eventDetails: ListboxRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: Multiple | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the selection.
   * Items can still be focused and navigated.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the last selected item of a `multiple` listbox cannot be deselected, so the listbox
   * is never empty once an item is selected. Select All then does not clear the selection either.
   * Only has an effect with `multiple`: a single listbox never deselects on a repeated press, like
   * a native `<select>`.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * The value of the highlighted item (the one that holds focus). When it changes while focus is
   * inside the listbox, focus moves to that item. It never moves focus into the listbox.
   */
  highlightedValue?: Value | null | undefined
  /**
   * Event handler called when the highlighted item changes. `null` when focus leaves the listbox.
   */
  onHighlightChange?: ((value: Value | null) => void) | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the listbox is rendered outside the form.
   */
  form?: string | undefined
  /**
   * The orientation of the listbox. Arrow keys follow it.
   * @default 'vertical'
   */
  orientation?: Orientation | undefined
  /**
   * Whether to loop keyboard focus back to the first item when the end of the list is reached
   * while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Custom comparison logic used to determine if an item value matches the current value.
   * Useful when item values are objects without matching referentially.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * When the item values are objects, this function converts the object value to a string
   * representation for form submission.
   */
  itemToStringValue?: ((itemValue: Value) => string) | undefined
  /**
   * Every item of the list, mounted or not. Read when `virtualized`: Home, End, Page Up, Page
   * Down, `loopFocus`, typeahead, Shift ranges and Select All then work on `items` by index.
   * Items are the item `value`s (strings, numbers or objects).
   */
  items?: readonly Value[] | undefined
  /**
   * Whether the items are rendered by an external virtualizer, so only some of `items` are
   * mounted. Needs `items`. Give each `Listbox.Item` its `index`; `aria-posinset` and
   * `aria-setsize` follow from it.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * When the items are objects, converts an item to the text typeahead matches. Strings and
   * numbers are matched as they are. Only used with `virtualized`.
   */
  itemToStringLabel?: ((itemValue: Value) => string) | undefined
  /**
   * Whether an item of `items` is disabled, for items that are not mounted. A mounted
   * `Listbox.Item` uses its own `disabled`. Only used with `virtualized`.
   */
  isItemDisabled?: ((itemValue: Value) => boolean) | undefined
  /**
   * Virtualized only: called when keyboard navigation (or `highlightedValue`) is about to move
   * focus to the item at `details.index`, which may not be mounted. Scroll it into view; focus
   * moves to it as soon as its `Listbox.Item` mounts. Works like `onItemHighlighted` of Combobox.
   */
  onItemHighlighted?:
    | ((itemValue: Value, eventDetails: ListboxRootHighlightEventDetails) => void)
    | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export interface ListboxRootHighlightEventDetails {
  /** `keyboard` for a key press, `none` for `highlightedValue`. */
  reason: 'keyboard' | 'none'
  /** The position of the item in `items`. */
  index: number
  event: Event | undefined
}

export type ListboxRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type ListboxRootChangeEventDetails = BaseUIChangeEventDetails<ListboxRootChangeEventReason>

export namespace ListboxRoot {
  export type State = ListboxRootState
  export type Props<Value, Multiple extends boolean | undefined = false> = ListboxRootProps<
    Value,
    Multiple
  >
  export type ChangeEventReason = ListboxRootChangeEventReason
  export type ChangeEventDetails = ListboxRootChangeEventDetails
}
