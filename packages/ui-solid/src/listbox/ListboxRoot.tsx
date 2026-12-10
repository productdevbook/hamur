import {
  createComponent,
  createEffect,
  createMemo,
  createRenderEffect,
  For,
  merge,
  omit,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { NOOP } from '@hamur/ui-utils/empty'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { handleHiddenInputInvalid } from '@hamur/ui-core'
import type { ChangeEventDetails as CoreChangeEventDetails, FieldRootState } from '@hamur/ui-core'
import { createVirtualizerHost } from '@hamur/ui-dom'
import type { ListboxHighlightDetails } from '@hamur/ui-dom'
import {
  ListboxFieldLink,
  ListboxNameCheck,
  getListboxHiddenInputs,
  listboxPrimitive,
  listboxTags,
  listboxValueOf,
} from '@hamur/ui-dom/listbox'
import type { ListboxApi } from '@hamur/ui-dom/listbox'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { toSolidProps } from '../internals/props'
import { applyRefs } from '../internals/refs'
import { getHiddenInputType } from '../internals/popups/valuePopup'
import { useFieldsetContext } from '../fieldset/context'
import { VirtualizerHostProvider } from '../virtualizer/context'

/**
 * The list is its Field's control (`ListboxFieldLink`); the root renders the hidden inputs a form
 * reads and shares its Virtualizer registry with a `Virtualizer` among its children.
 */
const listboxRoot: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const direction = useDirection()
  const { validation } = field
  const id = useBaseUiId(() => props.id)
  const value = useSelect(instance, listboxValueOf)
  const api = instance.api as unknown as ListboxApi
  const link = new ListboxFieldLink(instance)
  const input = {
    field,
    form,
    labelable,
    scope: undefined,
    get id() {
      return id()
    },
    get legendId() {
      return fieldset?.legendId
    },
  }
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () =>
    untrack(() => {
      link.write(input)
      api.setRtl(direction() === 'rtl')
    })
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, id(), undefined),
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
        direction(),
      ] as const,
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
        fieldset?.legendId,
      ] as const,
    () => untrack(() => link.sync(input)),
  )

  const nameCheck = new ListboxNameCheck()
  onCleanup(() => nameCheck.dispose())
  createEffect(
    () =>
      labelable.labelId ?? fieldset?.legendId ?? props['aria-labelledby'] ?? props['aria-label'],
    (accessibleName) => nameCheck.check(accessibleName),
  )

  const disabled = () => Boolean(field.disabled || options.disabled)
  const name = () => field.name ?? options.name
  const hidden = createMemo(() =>
    getListboxHiddenInputs({
      value: value(),
      multiple: Boolean(options.multiple),
      name: name(),
      id: id(),
      required: Boolean(options.required),
      itemToStringValue: options.itemToStringValue,
    }),
  )
  const setHiddenInput = (element: HTMLInputElement | null) => {
    if (element === validation.inputRef.current) return
    validation.inputRef.current = element
    applyRefs(
      untrack(() => options.inputRef),
      element,
    )
  }
  const hiddenInputProps = createMemo(() =>
    toSolidProps({
      ...validation.getValidationProps(disabled(), { onFocus: () => api.focusTabStop() }),
      ...hidden().input,
      form: options.form,
      type: getHiddenInputType(
        field.provided,
        name(),
        undefined,
        Boolean(options.required),
        options.inputRef,
      ),
      disabled: disabled(),
      readOnly: Boolean(options.readOnly),
      style: (name() ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }),
  )

  const host = createVirtualizerHost({
    componentName: 'Listbox',
    itemAria: 'set',
    registry: api.virtualizer,
  })
  const state = createMemo(() => ({
    collection: (options.items ?? []) as readonly unknown[],
    groups: null,
    activeItem: null,
    columns: null,
  }))
  return {
    props: merge(omit(props, 'children'), {
      get children() {
        return createComponent(VirtualizerHostProvider, {
          host,
          state,
          get children() {
            return props.children
          },
        })
      },
    }),
    after: () => (
      <>
        <input {...hiddenInputProps()} ref={setHiddenInput} onChange={NOOP} />
        <For each={hidden().entries}>
          {(entry) => (
            <input
              type="hidden"
              form={options.form}
              name={entry.name}
              value={entry.value}
              disabled={disabled()}
            />
          )}
        </For>
      </>
    ),
  }
}

export const parts = createParts(listboxPrimitive, listboxTags, listboxRoot)

/**
 * Groups all parts of an always visible list of options.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxRoot<Value = any>(props: ListboxRootProps<Value>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface ListboxRootState extends FieldRootState {
  /** Whether the user should be unable to change the selection. */
  readOnly: boolean
  /** Whether the user must choose a value before submitting a form. */
  required: boolean
  /** Whether multiple items can be selected. */
  multiple: boolean
  /** Whether the listbox has no items. */
  empty: boolean
  /** The orientation of the listbox. */
  orientation: 'horizontal' | 'vertical'
}

export type ListboxRootChangeEventReason = 'pointer' | 'keyboard'
export type ListboxRootChangeEventDetails = CoreChangeEventDetails<ListboxRootChangeEventReason>

export interface ListboxRootProps<Value = any>
  extends
    PartProps<ListboxRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value' | 'id'
    > {
  id?: string | undefined
  /** The value of the listbox. Use when controlled. An array when `multiple` is `true`. */
  value?: Value | readonly Value[] | null | undefined
  /** The uncontrolled value of the listbox when it's initially rendered. */
  defaultValue?: Value | readonly Value[] | null | undefined
  /** Event handler called when the value changes. */
  onValueChange?: ((value: any, eventDetails: ListboxRootChangeEventDetails) => void) | undefined
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the selection.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. */
  form?: string | undefined
  /**
   * The orientation of the listbox. Arrow keys follow it.
   * @default 'vertical'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  /**
   * Whether to loop keyboard focus back to the first item when the end of the list is reached.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the last selected item cannot be deselected. Only has an effect with `multiple`: a
   * single listbox never deselects on a repeated press, like a native `<select>`.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /** The value of the item that is highlighted (focused). Set it to move focus to that item. */
  highlightedValue?: unknown
  /** Called when the highlighted item changes; `null` when focus leaves the listbox. */
  onHighlightChange?: ((value: unknown) => void) | undefined
  /** Custom comparison logic used to determine if an item value matches the current value. */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /** Converts an object item value to a string for form submission. */
  itemToStringValue?: ((itemValue: Value) => string) | undefined
  /**
   * Every item of the list, mounted or not. Read when `virtualized`: Home, End, Page Up, Page
   * Down, `loopFocus`, typeahead, Shift ranges and Select All then work on `items` by index.
   */
  items?: readonly Value[] | undefined
  /**
   * Whether the items are rendered by an external virtualizer, so only some of `items` are
   * mounted. Needs `items`. Give each `ListboxItem` its `index`.
   * @default false
   */
  virtualized?: boolean | undefined
  /** Converts an object item to the text typeahead matches. Only used with `virtualized`. */
  itemToStringLabel?: ((itemValue: Value) => string) | undefined
  /** Whether an item that is not mounted is disabled. Only used with `virtualized`. */
  isItemDisabled?: ((itemValue: Value) => boolean) | undefined
  /**
   * Virtualized only: called when keyboard navigation is about to move focus to the item at
   * `details.index`, which may not be mounted. Scroll it into view; focus moves to it as soon as
   * its `ListboxItem` mounts. Works like `onItemHighlighted` of Combobox.
   */
  onItemHighlighted?: ((itemValue: Value, details: ListboxHighlightDetails) => void) | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | ((input: HTMLInputElement | null) => unknown)
    | { current: HTMLInputElement | null }
    | null
    | undefined
}

export namespace ListboxRoot {
  export type State = ListboxRootState
  export type Props<Value = any> = ListboxRootProps<Value>
  export type ChangeEventReason = ListboxRootChangeEventReason
  export type ChangeEventDetails = ListboxRootChangeEventDetails
}
