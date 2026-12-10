'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import { getSerializedSelectValue, hasSelectedValue, isGroupedItems } from '@hamur/ui-core'
import {
  SelectFieldLink,
  getSelectCollection,
  selectPrimitive,
  selectTags,
  selectValueOf,
} from '@hamur/ui-dom/select'
import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { holdWrites, memo, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import type { Group } from '../../internals/resolveValueLabel'
import { stringifyAsValue } from '../../internals/resolveValueLabel'
import { getHiddenInputType } from '../../internals/getHiddenInputType'
import { handleHiddenInputInvalid } from '../../internals/handleHiddenInputInvalid'
import { NOOP } from '../../internals/noop'
import { VirtualizerHostProvider } from '../../virtualizer/VirtualizerHostContext'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

const linkOf = memo((instance: AnyInstance) => new SelectFieldLink(instance))
const valueOf = (state: any, options: any) => selectValueOf(state, options)
const hostOf = memo((instance: AnyInstance) =>
  createVirtualizerHost({
    componentName: 'Select',
    itemAria: 'set',
    registry: (instance.api as unknown as SelectRuntime).virtualizer,
    getItemKey: (item: { value: unknown }, index: number) =>
      getVirtualizerValueKey(item.value, index),
  }),
)

/** The root's id and its label's: the trigger's id, and the id a `Select.Label` registered. */
export const SelectRootIdsContext = React.createContext<{
  id: string | undefined
  setLabelId: React.Dispatch<React.SetStateAction<string | undefined>>
} | null>(null)

/**
 * The trigger is its Field's control (`SelectFieldLink`); the root renders the hidden inputs a
 * form reads and autofills.
 */
const selectRoot: RootCapability = (instance, given, props) => {
  const options = given as Record<string, any>
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, valueOf)
  const [labelId, setLabelId] = React.useState<string | undefined>()
  const id = useLabelableId({ id: options.id })
  const { multiple = false, required = false, readOnly = false, inputRef } = options
  const { form: formId, autoComplete, itemToStringValue } = options
  const link = linkOf(instance)
  const input = {
    id,
    field,
    form,
    labelable: { ...labelable, labelId: labelable.labelId ?? labelId },
    scope: undefined,
    disabled: options.disabled,
  }
  holdWrites(instance, () => link.write(input as never))
  const disabled = Boolean(field.disabled || options.disabled)
  const name = field.name ?? options.name
  const { validation } = field
  const ref = useMergedRefs(inputRef, validation.inputRef)
  const api = () => instance.api as unknown as SelectRuntime
  // After the items' ref callbacks of the same commit: a selected item that left resets the value.
  useIsoLayoutEffect(() => api().flushItems())
  const ids = React.useMemo(() => ({ id, setLabelId }), [id])
  const { items } = options
  const virtualizerState = React.useMemo(
    () => ({
      collection: getSelectCollection(items),
      groups: Array.isArray(items) && isGroupedItems(items) ? items : null,
      activeItem: null,
      columns: null,
    }),
    [items],
  )
  const filled = hasSelectedValue(value, multiple ? 'multiple' : 'single', itemToStringValue)
  const children = (
    <SelectRootIdsContext.Provider value={ids}>
      <VirtualizerHostProvider host={hostOf(instance)} state={virtualizerState}>
        {props.children as React.ReactNode}
      </VirtualizerHostProvider>
    </SelectRootIdsContext.Provider>
  )
  const after = (
    <React.Fragment>
      <input
        {...validation.getValidationProps(disabled, {
          onFocus: () => api().focusTrigger(),
          onChange(event: React.ChangeEvent<HTMLInputElement>) {
            // Workaround for https://github.com/react/react/issues/9023
            if (event.nativeEvent.defaultPrevented || disabled || readOnly) return
            api().autofill(event.currentTarget.value, event.nativeEvent)
          },
        })}
        id={multiple || name == null ? `${id}-hidden-input` : undefined}
        form={formId}
        name={multiple ? undefined : name}
        type={getHiddenInputType(
          field.setValidityData !== NOOP,
          name,
          autoComplete,
          required,
          inputRef,
        )}
        autoComplete={autoComplete}
        value={getSerializedSelectValue(value, multiple, itemToStringValue)}
        disabled={disabled}
        required={required && !(multiple && filled)}
        readOnly={readOnly}
        ref={ref}
        style={name ? visuallyHiddenInput : visuallyHiddenInputPinned}
        onInvalid={handleHiddenInputInvalid}
        tabIndex={-1}
        aria-hidden
        suppressHydrationWarning
      />
      {multiple &&
        name &&
        Array.isArray(value) &&
        value.map((entry) => {
          const serialized = stringifyAsValue(entry, itemToStringValue)
          return (
            <input
              key={serialized}
              type="hidden"
              form={formId}
              name={name}
              value={serialized}
              disabled={disabled}
            />
          )
        })}
    </React.Fragment>
  )
  return {
    props: { children },
    after,
    commit: () => link.sync(input as never),
    deps: [id, value, field, form, labelable, labelId],
  }
}

selectRoot.deferred = ['id', 'modal', 'disabled']

export const selectParts = anchoredPopupParts(selectPrimitive, selectTags, 'Select', selectRoot)

/**
 * Groups all parts of the select.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export const SelectRoot = selectParts.Root as <Value, Multiple extends boolean | undefined = false>(
  props: SelectRoot.Props<Value, Multiple>,
) => React.JSX.Element

type SelectInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Value[]
  : Value

type SelectOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Value[]
  : Value

export interface SelectRootProps<Value, Multiple extends boolean | undefined = false> {
  children?: React.ReactNode
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the select is rendered outside the form.
   */
  form?: string | undefined
  /**
   * Provides a hint to the browser for autofill.
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete
   */
  autoComplete?: string | undefined
  /**
   * The id of the Select.
   */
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
  multiple?: Multiple | undefined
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
  /**
   * Event handler called when the select popup is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: SelectRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the select popup is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Whether the select popup is currently open.
   */
  open?: boolean | undefined
  /**
   * Determines if the select enters a modal state when open.
   * - `true`: user interaction is limited to the select: document page scroll is locked and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   *
   * On touch devices, a `true` modal blocks outside taps but leaves the page scrollable unless the popup spans nearly the full viewport width, matching native iOS behavior.
   * @default true
   */
  modal?: boolean | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the select after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the select completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the select imperatively when called.
   */
  actionsRef?: React.RefObject<SelectRootActions | null> | undefined
  /**
   * Whether the item at `index` is disabled, for items that are not mounted (a virtualized list).
   * Keyboard navigation and typeahead check it before the mounted item's own `disabled`.
   */
  isItemDisabled?: ((itemValue: Value, index: number) => boolean) | undefined
  /**
   * Data structure of the items rendered in the select popup.
   * When specified, `<Select.Value>` renders the label of the selected item instead of the raw value.
   * @example
   * ```tsx
   * const items = {
   *   sans: 'Sans-serif',
   *   serif: 'Serif',
   *   mono: 'Monospace',
   *   cursive: 'Cursive',
   * }
   * <Select.Root items={items} />
   * ```
   */
  items?:
    | Record<string, React.ReactNode>
    | ReadonlyArray<{ label: React.ReactNode; value: any }>
    | ReadonlyArray<Group<any>>
    | undefined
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
   * Custom comparison logic used to determine if a select item value matches the current selected value. Useful when item values are objects without matching referentially.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * The uncontrolled value of the select when it's initially rendered.
   *
   * To render a controlled select, use the `value` prop instead.
   */
  defaultValue?: SelectInputValue<Value, Multiple> | null | undefined
  /**
   * The value of the select. Use when controlled.
   */
  value?: SelectInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the value of the select changes.
   */
  onValueChange?:
    | ((
        value: SelectOutputValue<Value, Multiple> | (Multiple extends true ? never : null),
        eventDetails: SelectRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the select shows the new value and its parts have
   * `data-pending`; when it rejects, the select shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        value: SelectOutputValue<Value, Multiple> | (Multiple extends true ? never : null),
        eventDetails: ActionDetails<SelectRootChangeEventDetails>,
      ) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: SelectRootChangeEventDetails) => void) | undefined
}

export interface SelectRootState {}

export interface SelectRootActions {
  unmount: () => void
  close: () => void
}

export type SelectRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.windowResize
  | typeof REASONS.itemPress
  | typeof REASONS.focusOut
  | typeof REASONS.listNavigation
  | typeof REASONS.cancelOpen
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type SelectRootOpenChangeEventDetails = SelectRootChangeEventDetails & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}

export type SelectRootChangeEventDetails = BaseUIChangeEventDetails<SelectRootChangeEventReason>

export namespace SelectRoot {
  export type Props<Value, Multiple extends boolean | undefined = false> = SelectRootProps<
    Value,
    Multiple
  >
  export type State = SelectRootState
  export type Actions = SelectRootActions
  export type ChangeEventReason = SelectRootChangeEventReason
  export type ChangeEventDetails = SelectRootChangeEventDetails
  export type OpenChangeEventDetails = SelectRootOpenChangeEventDetails
}
