'use client'
import * as React from 'react'
import type {
  TransferListActionName,
  TransferListChangeEventReason,
  TransferListLabels,
  TransferListRootState as CoreTransferListRootState,
  TransferListSide,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  TransferListFieldLink,
  transferListPrimitive,
  transferListTags,
} from '@hamur/ui-dom/transfer-list-primitive'
import type { TransferListApi, TransferListOptions } from '@hamur/ui-dom/transfer-list-primitive'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import {
  DEFAULT_FIELD_ROOT_CONTEXT,
  FieldRootContext,
  useFieldRootContext,
} from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { getHiddenInputType } from '../../internals/getHiddenInputType'
import { handleHiddenInputInvalid } from '../../internals/handleHiddenInputInvalid'
import {
  DEFAULT_LABELABLE_CONTEXT,
  LabelableContext,
  useLabelableContext,
} from '../../internals/labelable-provider/LabelableContext'
import { NOOP } from '../../internals/noop'
import {
  createParts,
  holdWrites,
  instanceContext,
  memo,
  rootId,
  usePart,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import {
  FieldsetRootContext,
  useFieldsetRootContext,
} from '../../fieldset/root/FieldsetRootContext'
import type { FieldRootState } from '../../field/root/FieldRoot'

const linkOf = memo((instance: AnyInstance) => new TransferListFieldLink(instance))
const selectValue = (state: { value: readonly unknown[] }) => state.value

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

/**
 * The Root's Field side; the hidden inputs and the status region as its last children; the
 * controller syncs after every commit of the Root.
 */
const transferListRoot: RootCapability = (instance, options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetRootContext(true)
  const value = useSelect(instance, selectValue)
  const api = instance.api as unknown as TransferListApi
  const link = linkOf(instance)
  const id = (props.id as string | undefined) ?? `base-ui-${rootId(instance)}`
  const input = { id, field, form, labelable, scope: undefined, legendId: fieldset?.legendId }
  holdWrites(instance, () => link.write(input))
  const {
    form: formId,
    readOnly = false,
    required = false,
    inputRef,
    itemToStringValue = String,
  } = options as Partial<TransferListOptions>
  const disabled = Boolean(field.disabled || options.disabled)
  const name = field.name ?? (options.name as string | undefined)
  const { validation } = field
  const ref = useMergedRefs(inputRef as React.Ref<HTMLInputElement>, validation.inputRef)
  const hidden = getListboxHiddenInputs({
    value,
    multiple: true,
    name,
    id,
    required,
    itemToStringValue,
  })
  const children = (
    <React.Fragment>
      <FieldRootContext.Provider value={DEFAULT_FIELD_ROOT_CONTEXT}>
        <LabelableContext.Provider value={DEFAULT_LABELABLE_CONTEXT}>
          <FieldsetRootContext.Provider value={undefined}>
            {props.children as React.ReactNode}
          </FieldsetRootContext.Provider>
        </LabelableContext.Provider>
      </FieldRootContext.Provider>
      {hidden.entries.map((entry, index) => (
        <input
          // eslint-disable-next-line react/no-array-index-key
          key={`${index}:${entry.key}`}
          type="hidden"
          form={formId}
          name={entry.name}
          value={entry.value}
          disabled={disabled}
        />
      ))}
      <input
        {...validation.getValidationProps(disabled, {
          onFocus: () => api.focusSourceTabStop(),
          onChange: NOOP,
        })}
        id={hidden.input.id}
        form={formId}
        name={hidden.input.name}
        type={getHiddenInputType(
          field.setValidityData !== NOOP,
          name,
          undefined,
          required,
          inputRef as React.Ref<HTMLInputElement> | undefined,
        )}
        value={hidden.input.value}
        disabled={disabled}
        required={hidden.input.required}
        readOnly={readOnly}
        ref={ref}
        style={name ? visuallyHiddenInput : visuallyHiddenInputPinned}
        onInvalid={handleHiddenInputInvalid}
        tabIndex={-1}
        aria-hidden
        suppressHydrationWarning
      />
      <Status instance={instance} />
    </React.Fragment>
  )
  return {
    props: { ...props, children },
    commit: () => {
      link.sync(input)
      api.sync()
    },
    // The props are new on each render: the controller syncs after every commit of the Root.
    deps: [props, value, field, form, labelable, fieldset?.legendId],
  }
}

export const transferListParts = createParts(
  transferListPrimitive,
  transferListTags,
  transferListRoot,
)
const Root = transferListParts.Root as unknown as React.FC<Record<string, unknown>>
const InstanceContext = instanceContext(transferListPrimitive)

/** The instance of the enclosing TransferList.Root. */
export const useTransferListInstance = () => useRootInstance(InstanceContext, 'TransferList')

/**
 * Groups the two lists of a transfer list and the actions that move items between them, and
 * owns the value: the chosen items, in their order.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export const TransferListRoot = function TransferListRoot(props: TransferListRoot.Props) {
  return (
    <Root
      {...(props as object)}
      direction={useDirection()}
      hasValueChangeHandler={props.onValueChange !== undefined}
    />
  )
} as {
  <Item>(
    props: TransferListRoot.Props<Item> & { ref?: React.Ref<HTMLDivElement> | undefined },
  ): React.JSX.Element
}

export interface TransferListRootState extends CoreTransferListRootState, FieldRootState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to move items.
   */
  readOnly: boolean
  /**
   * Whether the user must choose at least one item before submitting a form.
   */
  required: boolean
  /**
   * Whether items of this transfer list are being dragged.
   */
  dragging: boolean
}

export interface TransferListRootActions {
  /**
   * Does what an Action with this `action` does on press, on the current selection. Returns
   * `false` when the action does not apply or the change was canceled.
   */
  move(action: TransferListActionName): boolean
}

export type TransferListRootLabels = TransferListLabels

export interface TransferListRootProps<Item = any> extends Omit<
  BaseUIComponentProps<'div', TransferListRootState>,
  'defaultValue'
> {
  /**
   * Every item of the transfer list, on either side. The available List shows the items that
   * are not in the value, in this order.
   */
  items: readonly Item[]
  /**
   * The chosen items, in their order. Use when controlled.
   */
  value?: readonly Item[] | undefined
  /**
   * The chosen items when the component is initially rendered, and what a form reset brings
   * back. Use when uncontrolled.
   */
  defaultValue?: readonly Item[] | undefined
  /**
   * Event handler called when items are moved or the chosen items are reordered.
   */
  onValueChange?:
    | ((value: Item[], eventDetails: TransferListRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Converts an item to the text it is announced, filtered and matched by typeahead with.
   */
  itemToStringLabel?: ((item: Item) => string) | undefined
  /**
   * Converts an item to the string submitted with a form.
   */
  itemToStringValue?: ((item: Item) => string) | undefined
  /**
   * Custom comparison logic used to determine if an item matches a value entry.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((item: Item, value: Item) => boolean) | undefined
  /**
   * Whether an item is disabled: it cannot be selected, moved or dragged.
   */
  isItemDisabled?: ((item: Item) => boolean) | undefined
  /**
   * Whether an item matches a Filter's query. By default, a locale-aware "contains" match of
   * `itemToStringLabel`.
   */
  filter?: ((item: Item, query: string) => boolean) | undefined
  /**
   * Whether the chosen items can be reordered: the `moveUp` and `moveDown` Actions, Alt+Up and
   * Alt+Down in the chosen List, and drops between chosen items.
   * @default false
   */
  reorderable?: boolean | undefined
  /**
   * Whether items can be dragged between the two Lists, and within the chosen List when
   * `reorderable`.
   * @default false
   */
  allowDrag?: boolean | undefined
  /**
   * Whether a double click on an item moves it to the other List.
   * @default true
   */
  moveOnDoubleClick?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to select or move items. Focus, navigation and the
   * Filters still work.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose at least one item before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted: one entry per chosen item, in order.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   * Useful when the transfer list is rendered outside the form.
   */
  form?: string | undefined
  /**
   * A ref to access the hidden input that carries `required`.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
  /**
   * The texts of the announcements and of the Actions' default names. `{list}` is the
   * destination List's Label text.
   */
  labels?: Partial<TransferListRoot.Labels> | undefined
  /**
   * A ref to imperative actions.
   */
  actionsRef?: React.Ref<TransferListRoot.Actions> | undefined
}

export type TransferListRootChangeEventReason = TransferListChangeEventReason

export interface TransferListRootChangeEventCustomProperties {
  /**
   * The action that moved the items.
   */
  action: TransferListActionName
  /**
   * The moved items, in order.
   */
  items: unknown[]
  /**
   * The side the items left.
   */
  from: TransferListSide
  /**
   * The side the items arrived on; `target` for both on a reorder.
   */
  to: TransferListSide
}

export type TransferListRootChangeEventDetails = BaseUIChangeEventDetails<
  TransferListRootChangeEventReason,
  TransferListRootChangeEventCustomProperties
>

export namespace TransferListRoot {
  export type State = TransferListRootState
  export type Props<Item = any> = TransferListRootProps<Item>
  export type ChangeEventReason = TransferListRootChangeEventReason
  export type ChangeEventDetails = TransferListRootChangeEventDetails
  export type Actions = TransferListRootActions
  export type Labels = TransferListRootLabels
}
