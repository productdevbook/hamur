'use client'
import * as React from 'react'
import type {
  SortableListActions,
  SortableListCanMoveDetails,
  SortableListChangeEventReason,
  SortableListDragActivator,
  SortableListLabels,
  SortableListOrientation,
  SortableListRootState as CoreSortableListRootState,
} from '@hamur/ui-core'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  SortableListFieldLink,
  getSortableListInstructions,
  sortableListPrimitive,
  sortableListTags,
} from '@hamur/ui-dom/sortable-list'
import type { SortableListApi, SortableListOptions } from '@hamur/ui-dom/sortable-list'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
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
import { FieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import type { FieldRootState } from '../../field/root/FieldRoot'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

const linkOf = memo((instance: AnyInstance) => new SortableListFieldLink(instance))
const selectValue = (state: { value: readonly unknown[] }) => state.value
const selectInstructions = (_: unknown, options: SortableListOptions) =>
  getSortableListInstructions(options)

function Instructions(props: { instance: AnyInstance }) {
  const text = useSelect(props.instance, selectInstructions)
  return usePart(props.instance, 'instructions', { children: text }, 'span')
}

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

/**
 * The Root's Field side; the instructions, the status region and the hidden inputs as its last
 * children; the controller runs after every commit of the Root.
 */
const sortableListRoot: RootCapability = (instance, options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const api = instance.api as unknown as SortableListApi
  const link = linkOf(instance)
  const id = (props.id as string | undefined) ?? `base-ui-${rootId(instance)}`
  const input = { id, field, form, labelable, scope: undefined }
  holdWrites(instance, () => link.write(input))
  const {
    form: formId,
    readOnly = false,
    itemToStringValue = String,
  } = options as Partial<SortableListOptions>
  const disabled = Boolean(field.disabled || options.disabled)
  const name = field.name ?? (options.name as string | undefined)
  const { validation } = field
  const hidden = getListboxHiddenInputs({
    value,
    multiple: true,
    name,
    id,
    required: false,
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
      <Instructions instance={instance} />
      <Status instance={instance} />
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
          onFocus: () => api.focusFirstHandle(),
          onChange: NOOP,
        })}
        id={hidden.input.id}
        form={formId}
        name={hidden.input.name}
        type={getHiddenInputType(field.setValidityData !== NOOP, name, undefined, false, undefined)}
        value={hidden.input.value}
        disabled={disabled}
        readOnly={readOnly}
        ref={validation.inputRef as React.Ref<HTMLInputElement>}
        style={name ? visuallyHiddenInput : visuallyHiddenInputPinned}
        onInvalid={handleHiddenInputInvalid}
        tabIndex={-1}
        aria-hidden
        suppressHydrationWarning
      />
    </React.Fragment>
  )
  return {
    props: { ...props, children },
    commit: () => {
      link.sync(input)
      api.afterRender()
    },
    // The props are new on each render: the controller runs after every commit of the Root.
    deps: [props, value, field, form, labelable],
  }
}

export const sortableListParts = createParts(
  sortableListPrimitive,
  sortableListTags,
  sortableListRoot,
)
const Root = sortableListParts.Root as unknown as React.FC<Record<string, unknown>>
const InstanceContext = instanceContext(sortableListPrimitive)

/** The instance of the enclosing SortableList.Root. */
export const useSortableListInstance = () => useRootInstance(InstanceContext, 'SortableList')

/** What an Item gives the Handle and the MoveButtons inside it. */
export interface SortableListItemContext {
  value: unknown
  /** The Item's own `disabled`. */
  itemDisabled: boolean
}

export const SortableListItemContext = React.createContext<SortableListItemContext | undefined>(
  undefined,
)

/** A part of an Item (Handle, MoveButton): the Item's value, or none outside one. */
export function useSortableListItemPart(slot: string, props: object, tag: string) {
  const instance = useSortableListInstance()
  const item = React.useContext(SortableListItemContext)
  const partKey = React.useId()
  return usePart(
    instance,
    slot,
    {
      ...(props as Record<string, unknown>),
      partKey,
      item: item?.value,
      inItem: item !== undefined,
      itemDisabled: item?.itemDisabled,
    },
    tag,
  )
}

/**
 * Groups a sortable list and owns its value: every item, in order.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Sortable List](https://base-ui.com/react/components/sortable-list)
 */
export const SortableListRoot = function SortableListRoot(props: SortableListRoot.Props) {
  return <Root {...(props as object)} direction={useDirection()} />
} as {
  <Item>(
    props: SortableListRoot.Props<Item> & { ref?: React.Ref<HTMLDivElement> | undefined },
  ): React.JSX.Element
}

export interface SortableListRootState extends CoreSortableListRootState, FieldRootState {
  /**
   * The layout the keys and the drag follow.
   */
  orientation: SortableListOrientation
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to move items.
   */
  readOnly: boolean
  /**
   * Whether the value has no items.
   */
  empty: boolean
  /**
   * Whether a keyboard grab or a pointer drag is in progress.
   */
  sorting: boolean
}

export type SortableListRootActions<Item = any> = SortableListActions<Item>

export type SortableListRootLabels = SortableListLabels

export interface SortableListRootProps<Item = any> extends Omit<
  BaseUIComponentProps<'div', SortableListRootState>,
  'defaultValue'
> {
  /**
   * Every item, in order. Use when controlled.
   */
  value?: readonly Item[] | undefined
  /**
   * Every item, in order, when the component is initially rendered, and what a form reset
   * brings back. Use when uncontrolled.
   * @default []
   */
  defaultValue?: readonly Item[] | undefined
  /**
   * Event handler called once per committed move.
   */
  onValueChange?:
    | ((value: Item[], eventDetails: SortableListRoot.ChangeEventDetails<Item>) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the list shows the new order and has `data-pending`;
   * when it rejects, the list shows the last confirmed order again, once the drag in progress, if
   * any, has ended.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        value: Item[],
        eventDetails: ActionDetails<SortableListRoot.ChangeEventDetails<Item>>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: SortableListRoot.ChangeEventDetails<Item>) => void)
    | undefined
  /**
   * Custom comparison logic used to tell two items apart.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((item: Item, other: Item) => boolean) | undefined
  /**
   * Converts an item to the text its Handle and MoveButtons are named and announced with.
   */
  itemToStringLabel?: ((item: Item) => string) | undefined
  /**
   * Converts an item to the string submitted with a form.
   */
  itemToStringValue?: ((item: Item) => string) | undefined
  /**
   * Whether an item may be moved to a place. A refused place is never a target: keys and
   * MoveButtons pass over it, and a drag keeps the last allowed place.
   */
  canMove?: ((details: SortableListCanMoveDetails<Item>) => boolean) | undefined
  /**
   * The layout the keys and the drag follow: a column, a row, or a wrapping grid.
   * @default 'vertical'
   */
  orientation?: SortableListOrientation | undefined
  /**
   * What a pointer drag starts from: the Handle only, or anywhere on an Item but its controls.
   * @default 'handle'
   */
  dragActivator?: SortableListDragActivator | undefined
  /**
   * How long, in milliseconds, a touch on an Item's body is held before it drags.
   * @default 250
   */
  longPressDelay?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to move items. The hidden inputs still submit.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Identifies the field when a form is submitted: one entry per item, in order.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   * Useful when the sortable list is rendered outside the form.
   */
  form?: string | undefined
  /**
   * The texts of the names, the instructions and the announcements. `{name}`, `{position}` and
   * `{count}` are filled in; an empty string turns a text off.
   */
  labels?: Partial<SortableListRoot.Labels> | undefined
  /**
   * A ref to imperative actions.
   */
  actionsRef?: React.Ref<SortableListRoot.Actions<Item>> | undefined
}

export type SortableListRootChangeEventReason = SortableListChangeEventReason

export interface SortableListRootChangeEventCustomProperties<Item = any> {
  /**
   * The moved item.
   */
  item: Item
  /**
   * Its index in the old value.
   */
  from: number
  /**
   * Its index in the new value.
   */
  to: number
}

export type SortableListRootChangeEventDetails<Item = any> = BaseUIChangeEventDetails<
  SortableListRootChangeEventReason,
  SortableListRootChangeEventCustomProperties<Item>
>

export namespace SortableListRoot {
  export type State = SortableListRootState
  export type Props<Item = any> = SortableListRootProps<Item>
  export type ChangeEventReason = SortableListRootChangeEventReason
  export type ChangeEventDetails<Item = any> = SortableListRootChangeEventDetails<Item>
  export type Actions<Item = any> = SortableListRootActions<Item>
  export type Labels = SortableListRootLabels
}
