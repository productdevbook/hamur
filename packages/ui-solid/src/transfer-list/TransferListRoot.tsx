import {
  createComponent,
  createEffect,
  createMemo,
  createRenderEffect,
  For,
  merge,
  omit,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { NOOP } from '@hamur/ui-utils/empty'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { handleHiddenInputInvalid } from '@hamur/ui-core'
import type {
  FieldRootState,
  TransferListActionName,
  TransferListChangeEventDetails,
  TransferListChangeEventReason,
  TransferListLabels,
} from '@hamur/ui-core'
import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  TransferListFieldLink,
  transferListPrimitive,
  transferListTags,
} from '@hamur/ui-dom/transfer-list-primitive'
import type { TransferListApi, TransferListView } from '@hamur/ui-dom/transfer-list-primitive'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import { useDirection } from '../direction-provider'
import { FieldsetRootContext, useFieldsetContext } from '../fieldset/context'
import type { PartProps } from '../internals/Element'
import {
  FieldRootContext,
  LabelableRootContext,
  useFieldContext,
  useFormContext,
  useLabelableContext,
} from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { getHiddenInputType } from '../internals/popups/valuePopup'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { toSolidProps } from '../internals/props'
import { applyRefs } from '../internals/refs'
import type { RefInput } from '../internals/refs'

const selectValue = (state: TransferListView) => state.value
const defaultItemToString = (item: unknown) => String(item)

/**
 * The Root's Field side (`TransferListFieldLink`); its children, then one hidden input per chosen
 * item, the validation input and the status region as its last children; the controller syncs
 * after every commit of the Root.
 */
const transferListRoot: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const { validation } = field
  const id = useBaseUiId(() => props.id)
  const value = useSelect(instance, selectValue)
  const api = instance.api as unknown as TransferListApi
  const link = new TransferListFieldLink(instance)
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
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, id(), undefined),
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
      ] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        id(),
        value(),
        options.items,
        options.isItemEqualToValue,
        options.isItemDisabled,
        options.itemToStringLabel,
        options.filter,
        options.reorderable,
        options.allowDrag,
        options.moveOnDoubleClick,
        options.disabled,
        options.readOnly,
        options.form,
        options.labels,
        options.name,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
      ] as const,
    () =>
      untrack(() => {
        link.sync(input)
        api.sync()
      }),
  )

  const disabled = () => Boolean(field.disabled || options.disabled)
  const name = () => field.name ?? options.name
  const hidden = createMemo(() =>
    getListboxHiddenInputs({
      value: value(),
      multiple: true,
      name: name(),
      id: id(),
      required: Boolean(options.required),
      itemToStringValue: options.itemToStringValue ?? defaultItemToString,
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
      ...validation.getValidationProps(disabled(), { onFocus: () => api.focusSourceTabStop() }),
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
  return {
    props: merge(omit(props, 'children'), {
      get children() {
        return [
          createComponent(FieldRootContext, {
            value: null,
            get children() {
              return createComponent(LabelableRootContext, {
                value: null,
                get children() {
                  return createComponent(FieldsetRootContext, {
                    value: null,
                    get children() {
                      return props.children
                    },
                  })
                },
              })
            },
          }),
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
          </For>,
          <input {...hiddenInputProps()} ref={setHiddenInput} onChange={NOOP} />,
          createComponent(parts.Status, {}),
        ]
      },
    }),
  }
}

/** A ref array is the author's to pass: the primitive takes one callback or object. */
const transferListRefs = (props: { actionsRef?: RefInput<TransferListRootActions> }) => {
  const actionsRef = createMemo(() => {
    const source = props.actionsRef
    return source === undefined
      ? undefined
      : (value: TransferListRootActions | null) => applyRefs(source, value)
  })
  return () => ({ actionsRef: actionsRef() })
}

export const parts = createParts(
  transferListPrimitive,
  transferListTags,
  transferListRoot,
  (props) => {
    const direction = useDirection()
    const refs = transferListRefs(props)
    return () => ({
      ...refs(),
      direction: direction(),
      hasValueChangeHandler: props.onValueChange !== undefined,
    })
  },
)

/**
 * Groups the two lists of a transfer list and the actions that move items between them, and
 * owns the value: the chosen items, in their order.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListRoot<Item = any>(props: TransferListRootProps<Item>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface TransferListRootState extends FieldRootState {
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

export interface TransferListRootProps<Item = any>
  extends
    PartProps<TransferListRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'value' | 'form'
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
    | ((value: Item[], eventDetails: TransferListRootChangeEventDetails) => void)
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
  inputRef?: RefInput<HTMLInputElement>
  /**
   * The texts of the announcements and of the Actions' default names. `{list}` is the
   * destination List's Label text.
   */
  labels?: Partial<TransferListRootLabels> | undefined
  /**
   * A ref to imperative actions.
   */
  actionsRef?: RefInput<TransferListRootActions>
  id?: string | undefined
}

export type TransferListRootChangeEventReason = TransferListChangeEventReason
export type TransferListRootChangeEventDetails = TransferListChangeEventDetails

export namespace TransferListRoot {
  export type State = TransferListRootState
  export type Props<Item = any> = TransferListRootProps<Item>
  export type ChangeEventReason = TransferListRootChangeEventReason
  export type ChangeEventDetails = TransferListRootChangeEventDetails
  export type Actions = TransferListRootActions
  export type Labels = TransferListRootLabels
}
