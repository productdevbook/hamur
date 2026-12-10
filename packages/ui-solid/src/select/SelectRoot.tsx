import {
  createComponent,
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  For,
  merge,
  omit,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ActionDetails } from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import {
  getSerializedSelectValue,
  handleHiddenInputInvalid,
  hasSelectedValue,
  isGroupedItems,
  stringifyAsValue,
} from '@hamur/ui-core'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom'
import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import {
  SelectFieldLink,
  getSelectCollection,
  selectPrimitive,
  selectTags,
  selectValueOf,
} from '@hamur/ui-dom/select'
import {
  useFieldContext,
  useFormContext,
  useLabelableContext,
  useLabelableId,
} from '../internals/field'
import { useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import { toSolidProps } from '../internals/props'
import { applyRefs } from '../internals/refs'
import type { RefInput } from '../internals/refs'
import { getHiddenInputType } from '../internals/popups/valuePopup'
import { VirtualizerHostProvider } from '../virtualizer/context'
import { SelectRootIdsContext } from './store'
import type { SelectChangeEventDetails, SelectOpenChangeEventDetails } from './store'

/**
 * The trigger is its Field's control (`SelectFieldLink`); the root renders the hidden inputs a
 * form reads and autofills, shares its Virtualizer registry with a `Virtualizer` in the list, and
 * gives the Label the id it names the trigger by.
 */
const selectRoot: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const { validation } = field
  const api = instance.api as unknown as SelectRuntime
  const value = useSelect(instance, selectValueOf)
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true })
  const id = useLabelableId({ id: () => options.id })
  const link = new SelectFieldLink(instance)
  const named = Object.create(labelable, {
    labelId: { get: () => labelable.labelId ?? labelId() },
  })
  const input = {
    field,
    form,
    labelable: named,
    scope: undefined,
    get id() {
      return id() as string
    },
    get disabled() {
      return options.disabled
    },
  }
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, id() as string, id() as string),
        labelable.labelId,
        labelId(),
        describedBy(),
        options.disabled,
        field.disabled,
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
        labelId(),
        describedBy(),
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  // After the items' effects of the same update: a selected item that left resets the value.
  createEffect(
    () => [value(), options.items] as const,
    () => untrack(() => api.flushItems()),
  )

  const multiple = () => Boolean(options.multiple)
  const disabled = () => Boolean(field.disabled || options.disabled)
  const name = () => field.name ?? options.name
  const filled = () =>
    hasSelectedValue(value(), multiple() ? 'multiple' : 'single', options.itemToStringValue)
  const serialized = () => getSerializedSelectValue(value(), multiple(), options.itemToStringValue)

  // Bound natively: Solid's delegated handlers skip a disabled element, and the hidden input of a
  // disabled select must still show the select's value again after an autofill.
  const handleInput = (event: Event) => {
    const element = event.currentTarget as HTMLInputElement
    queueMicrotask(() => {
      const expected = untrack(serialized)
      if (element.value !== expected) element.value = expected
    })
    if (event.defaultPrevented || untrack(disabled) || untrack(() => options.readOnly)) return
    api.autofill(element.value, event)
  }
  let removeListener: (() => void) | undefined
  onCleanup(() => removeListener?.())
  const setHiddenInput = (element: HTMLInputElement | null) => {
    if (element === validation.inputRef.current) return
    removeListener?.()
    removeListener = element ? addEventListener(element, 'input', handleInput) : undefined
    validation.inputRef.current = element
    applyRefs(
      untrack(() => options.inputRef),
      element,
    )
  }
  const hiddenInputProps = createMemo(() =>
    toSolidProps({
      ...validation.getValidationProps(disabled(), { onFocus: () => api.focusTrigger() }),
      id: multiple() || name() == null ? `${id()}-hidden-input` : undefined,
      form: options.form,
      name: multiple() ? undefined : name(),
      type: getHiddenInputType(
        field.provided,
        name(),
        options.autoComplete,
        Boolean(options.required),
        options.inputRef,
      ),
      autoComplete: options.autoComplete,
      value: serialized(),
      disabled: disabled(),
      required: Boolean(options.required) && !(multiple() && filled()),
      readOnly: Boolean(options.readOnly),
      style: (name() ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }),
  )
  const entries = createMemo(() => {
    const current = value()
    return multiple() && Array.isArray(current) && name()
      ? current.map((entry: unknown) => stringifyAsValue(entry, options.itemToStringValue))
      : []
  })

  const host = createVirtualizerHost({
    componentName: 'Select',
    itemAria: 'set',
    registry: api.virtualizer,
    getItemKey: (item: { value: unknown }, index: number) =>
      getVirtualizerValueKey(item.value, index),
  })
  const state = createMemo(() => {
    const items = options.items
    return {
      collection: getSelectCollection(items),
      groups: Array.isArray(items) && isGroupedItems(items) ? items : null,
      activeItem: null,
      columns: null,
    }
  })
  const ids = {
    get id() {
      return id()
    },
    setLabelId: (update: (current: string | undefined) => string | undefined) => setLabelId(update),
  }
  return {
    props: merge(omit(props, 'children'), {
      get children() {
        return createComponent(VirtualizerHostProvider, {
          host,
          state,
          get children() {
            return createComponent(SelectRootIdsContext, {
              value: ids,
              get children() {
                return props.children
              },
            })
          },
        })
      },
    }),
    after: () => (
      <>
        <input {...hiddenInputProps()} ref={setHiddenInput} />
        <For each={entries()}>
          {(entry) => (
            <input
              type="hidden"
              form={options.form}
              name={name()}
              value={entry}
              disabled={disabled()}
            />
          )}
        </For>
      </>
    ),
  }
}

export const parts = anchoredPopupParts(
  selectPrimitive,
  selectTags,
  'Select',
  undefined,
  selectRoot,
)

/**
 * Groups all parts of the select.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectRoot<Value = any>(props: SelectRootProps<Value>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface SelectRootActions {
  unmount: () => void
  close: () => void
}

export interface SelectRootProps<Value = any> {
  children?: JSX.Element
  /** A ref to access the hidden input element. */
  inputRef?: RefInput<HTMLInputElement>
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. Useful when the select is rendered outside the form. */
  form?: string | undefined
  /** Provides a hint to the browser for autofill. */
  autoComplete?: string | undefined
  /** The id of the Select. */
  id?: string | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the user should be unable to choose a different option from the select popup.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * Disabling this prop allows CSS `:hover` to be differentiated from the `:focus` (`data-highlighted`) state.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * Whether the select popup is initially open.
   *
   * To render a controlled select popup, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /** Event handler called when the select popup is opened or closed. */
  onOpenChange?: ((open: boolean, eventDetails: SelectOpenChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the select popup is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** Whether the select popup is currently open. */
  open?: boolean | undefined
  /**
   * Determines if the select enters a modal state when open.
   * - `true`: user interaction is limited to the select: document page scroll is locked and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * @default true
   */
  modal?: boolean | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: When specified, the select will not be unmounted when closed.
   * Instead, the `unmount` function must be called to unmount the select manually.
   * Useful when the select's animation is controlled by an external library.
   * - `close`: Closes the select popup.
   */
  actionsRef?: { current: SelectRootActions | null } | undefined
  /**
   * Whether the item at `index` is disabled, for items that are not mounted (a virtualized list).
   * Keyboard navigation and typeahead check it before the mounted item's own `disabled`.
   */
  isItemDisabled?: ((itemValue: Value, index: number) => boolean) | undefined
  /**
   * Data structure of the items rendered in the select popup.
   * When specified, `<Select.Value>` renders the label of the selected item instead of the raw value.
   */
  items?: Record<string, any> | ReadonlyArray<{ label: any; value: any }> | undefined
  /**
   * When the item values are objects (`<Select.Item value={object}>`), this function converts the object value to a string representation for display in the trigger.
   * If the shape of the object is `{ value, label }`, the label will be used automatically without needing to specify this prop.
   */
  itemToStringLabel?: ((itemValue: Value) => string) | undefined
  /**
   * When the item values are objects (`<Select.Item value={object}>`), this function converts the object value to a string representation for form submission.
   * If the shape of the object is `{ value, label }`, the value will be used automatically without needing to specify this prop.
   */
  itemToStringValue?: ((itemValue: Value) => string) | undefined
  /**
   * Custom comparison logic used to determine if a select item value is equal to the currently selected value.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * The uncontrolled value of the select when it's initially rendered.
   *
   * To render a controlled select, use the `value` prop instead.
   */
  defaultValue?: any
  /** The value of the select. Use when controlled. */
  value?: any
  /** Event handler called when the value of the select changes. */
  onValueChange?: ((value: any, eventDetails: SelectChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the select shows the new value and its parts have
   * `data-pending`; when it rejects, the select shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: any, eventDetails: ActionDetails<SelectChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: SelectChangeEventDetails) => void) | undefined
}
