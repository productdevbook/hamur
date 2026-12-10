import { computed, getCurrentInstance, h, inject, onMounted, onUpdated, provide, useId } from 'vue'
import type { InjectionKey, VNode } from 'vue'
import { handleHiddenInputInvalid, styleToString } from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  FieldRootState,
  TransferListActionName,
  TransferListChangeEventDetails,
  TransferListChangeEventReason,
  TransferListDropPosition,
  TransferListLabels,
  TransferListRootState as CoreTransferListRootState,
  TransferListSide,
  TransferListSideState,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { TransferListQueryChangeReason } from '@hamur/ui-dom'
import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  TransferListFieldLink,
  isTransferListItemSelected,
  isTransferListListDisabled,
  isTransferListListReadOnly,
  transferListListPrimitive,
  transferListListTags,
  transferListPrimitive,
  transferListShownOf,
  transferListTags,
} from '@hamur/ui-dom/transfer-list-primitive'
import type {
  TransferListApi,
  TransferListListApi,
  TransferListRootActions,
} from '@hamur/ui-dom/transfer-list-primitive'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useDirection } from '../direction'
import {
  FieldKey,
  FieldsetKey,
  LabelableKey,
  defaultFieldContext,
  defaultLabelableContext,
  useBaseUiId,
  useFieldContext,
} from '../internals'
import {
  listIndicatorLife,
  listItemLife,
  listItemTextLife,
  withId,
  withProps,
} from '../listbox/lives'
import type { ListboxItemState, ListboxRootState } from '../listbox'
import { createParts, injectInstance, modelChange, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { groupControl, useSelect, withoutAttrs } from '../primitive-form'
import { assignRef } from '../style'
import { toVueProps } from '../useRender'
import { getHiddenInputType } from '../valuePopup'
import { provideVirtualizerHost } from '../virtualizer/host'

export type TransferListRootChangeEventReason = TransferListChangeEventReason
export type TransferListRootChangeEventDetails = TransferListChangeEventDetails
export type TransferListRootLabels = TransferListLabels
export type TransferListListChangeEventDetails = ChangeEventDetails
export type TransferListFilterChangeEventReason = TransferListQueryChangeReason
export type TransferListFilterChangeEventDetails = ChangeEventDetails<TransferListQueryChangeReason>
export type { TransferListRootActions }

export interface TransferListRootState extends CoreTransferListRootState, FieldRootState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to move items. */
  readOnly: boolean
  /** Whether the user must choose at least one item before submitting a form. */
  required: boolean
  /** Whether items of this transfer list are being dragged. */
  dragging: boolean
}

export interface TransferListSourceState extends TransferListSideState {}
export interface TransferListTargetState extends TransferListSideState {}
export interface TransferListLabelState extends TransferListSideState {}
export interface TransferListEmptyState extends TransferListSideState {}

export interface TransferListListState extends ListboxRootState {
  /** The side of the List. */
  side: TransferListSide
  /** Whether the List shows no item. */
  empty: boolean
  /** Whether the side's Filter has a query. */
  filtered: boolean
  /** Whether a drag is over the List's free area. */
  dropTarget: boolean
}

export interface TransferListItemState extends ListboxItemState {
  /** The side of the Item. */
  side: TransferListSide
  /** Whether the Item is being dragged. */
  dragging: boolean
  /** Where a drop over the Item would land. */
  dropTarget: TransferListDropPosition | null
}

export interface TransferListFilterState extends FieldRootState {
  /** The side of the Filter. */
  side: TransferListSide
  /** Whether the Filter has a query. */
  filtered: boolean
}

export interface TransferListActionState {
  /** The action the button performs. */
  action: TransferListActionName
  /** Whether the action does not apply now. */
  disabled: boolean
}

export const TransferListRootDataAttributes = {
  /** Present when the transfer list is disabled. */
  disabled: 'data-disabled',
  /** Present when the transfer list is readonly. */
  readonly: 'data-readonly',
  /** Present when the transfer list is required. */
  required: 'data-required',
  /** Present while items of the transfer list are being dragged. */
  dragging: 'data-dragging',
  /** Present when the value is valid (when wrapped in Field.Root). */
  valid: 'data-valid',
  /** Present when the value is invalid (when wrapped in Field.Root). */
  invalid: 'data-invalid',
  /** Present when the transfer list has been touched (when wrapped in Field.Root). */
  touched: 'data-touched',
  /** Present when the value has changed (when wrapped in Field.Root). */
  dirty: 'data-dirty',
  /** Present when the value is not empty (when wrapped in Field.Root). */
  filled: 'data-filled',
  /** Present when the transfer list is focused (when wrapped in Field.Root). */
  focused: 'data-focused',
} as const

export const TransferListSideDataAttributes = {
  /** Indicates the side: `source` or `target`. */
  side: 'data-side',
  /** Present while the side's List shows no item. */
  empty: 'data-empty',
  /** Present while the side's Filter has a query. */
  filtered: 'data-filtered',
  /** Present when the transfer list is disabled. */
  disabled: 'data-disabled',
} as const

export const TransferListListDataAttributes = {
  ...TransferListSideDataAttributes,
  /** Present while a drag is over the List's free area. */
  dropTarget: 'data-drop-target',
} as const

export const TransferListItemDataAttributes = {
  /** Indicates the side: `source` or `target`. */
  side: 'data-side',
  /** Present when the item is selected. */
  selected: 'data-selected',
  /** Present when the item is highlighted. */
  highlighted: 'data-highlighted',
  /** Present when the item is disabled. */
  disabled: 'data-disabled',
  /** Present while the item is being dragged. */
  dragging: 'data-dragging',
  /** `before` or `after` while a drop over the item would land there. */
  dropTarget: 'data-drop-target',
} as const

export const TransferListActionDataAttributes = {
  /** The action the button performs. */
  action: 'data-action',
  /** Present while the action does not apply. */
  disabled: 'data-disabled',
} as const

interface SideContext {
  readonly side: TransferListSide
  readonly listId: string | undefined
  readonly emptyId: string | undefined
  readonly labelId: string | undefined
}

const SideKey: InjectionKey<SideContext> = Symbol('TransferListSide')
const OUTSIDE: SideContext = {
  side: 'source',
  listId: undefined,
  emptyId: undefined,
  labelId: undefined,
}

/** The side a part is placed in; outside one the part acts for the source side and warns. */
function useSide(part: string, root: AnyInstance) {
  const context = inject(SideKey, undefined)
  if (context) return context
  onMounted(() => (root.api as unknown as TransferListApi).controller.warnPartOutsideSide(part))
  return OUTSIDE
}

const group = groupControl(TransferListFieldLink, { legend: true, scoped: false })

/**
 * The Root is its Field's control (`groupControl`), takes the text direction from
 * `useDirection()`, gives its parts the default Field, Labelable and Fieldset contexts, renders the
 * form inputs and the status region as the last children of its element, calls `api.sync()` after
 * each commit and exposes its element as `$el`. It binds once mounted (`late`).
 */
const transferListRoot: RootCapability = {
  props: {},
  late: true,
  before(props, attrs) {
    const direction = useDirection()
    return () => ({
      direction: direction.value,
      hasValueChangeHandler: props.onValueChange != null || attrs['onUpdate:value'] != null,
    })
  },
  setup(instance, props, attrs, expose, sync) {
    const field = useFieldContext()
    const generated = useBaseUiId().value
    const id = () => (attrs.id as string | undefined) ?? generated
    const idAttrs = new Proxy(attrs, {
      get: (target, name, receiver) => (name === 'id' ? id() : Reflect.get(target, name, receiver)),
    })
    const control = group.setup(instance, props, idAttrs, expose, sync)
    provide(FieldKey, defaultFieldContext())
    provide(LabelableKey, defaultLabelableContext())
    provide(FieldsetKey, undefined as never)
    const api = instance.api as unknown as TransferListApi
    const value = useSelect(instance, (view) => view.state.value)
    const status = usePart(instance, 'status', 'div')
    onMounted(() => api.sync())
    onUpdated(() => api.sync())
    let root: Element | undefined
    expose({
      get $el() {
        return root ?? null
      },
    })
    const setInput = (element: any) => {
      field.validation.inputRef.current = element
      assignRef(props.inputRef as never, element)
    }
    return {
      ...control,
      element: (element) => void (root = element),
      end() {
        const disabled = Boolean(field.disabled.value || props.disabled)
        const name = field.name.value ?? (props.name as string | undefined)
        const form = props.form as string | undefined
        const required = Boolean(props.required)
        const hidden = getListboxHiddenInputs({
          value: value.value,
          multiple: true,
          name,
          id: id(),
          required,
          itemToStringValue: props.itemToStringValue as never,
        })
        const { onChange: _onChange, ...validation } = toVueProps(
          field.validation.getValidationProps(disabled, {
            onFocus() {
              api.focusSourceTabStop()
            },
          }),
        )
        return [
          ...hidden.entries.map((entry, index) =>
            h('input', {
              key: `${index}:${entry.key}`,
              type: 'hidden',
              form,
              name: entry.name,
              value: entry.value,
              disabled,
            }),
          ),
          h('input', {
            ...validation,
            id: hidden.input.id,
            form,
            name: hidden.input.name,
            type: getHiddenInputType(field.provided, name, undefined, required, props.inputRef),
            value: hidden.input.value,
            disabled,
            required: hidden.input.required,
            readonly: Boolean(props.readOnly),
            ref: setInput,
            style: styleToString(
              (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
            ),
            onInvalid: handleHiddenInputInvalid,
            tabindex: -1,
            'aria-hidden': true,
          }),
          status({}, {}),
        ].filter((node): node is VNode => node !== null)
      },
    }
  },
}

const sideLife =
  (side: TransferListSide): PartLife =>
  () => {
    provide(SideKey, {
      side,
      listId: useBaseUiId().value,
      emptyId: useBaseUiId().value,
      labelId: useBaseUiId().value,
    })
  }

/** A Label: its id (the author's, else the side's) names the side's List. */
const labelLife: PartLife = (instance, props, attrs) => {
  const side = useSide('Label', instance)
  const key = useId()
  return {
    props: withProps(props, { partKey: () => key, side: () => side.side }),
    attrs: withId(attrs, () => (props.id as string | undefined) ?? side.labelId),
  }
}
labelLife.props = { id: String }

/** A Filter: the query is `v-model:value`, the input is exposed as `inputRef`. */
const filterLife: PartLife = (instance, props, attrs, element, expose) => {
  const side = useSide('Filter', instance)
  const key = useId()
  const id = useBaseUiId(() => props.id as string | undefined)
  const change = modelChange(props, attrs, 'value')
  expose?.({
    get inputRef() {
      return {
        get current() {
          return (element() as HTMLInputElement | undefined) ?? null
        },
      }
    },
  })
  return {
    props: withProps(props, {
      partKey: () => key,
      side: () => side.side,
      listId: () => side.listId,
      onValueChange: () => change,
    }),
    attrs: withId(
      withoutAttrs(attrs, ['onUpdate:value', 'onUpdate:valueOnce', 'onValueChangeOnce']),
      () => id.value,
    ),
  }
}
filterLife.props = { id: String }

const emptyLife: PartLife = (instance, props) => {
  const side = useSide('Empty', instance)
  const key = useId()
  return {
    props: withProps(props, {
      partKey: () => key,
      side: () => side.side,
      emptyId: () => side.emptyId,
    }),
  }
}

/**
 * An Action: its own key and the name the author gave it, which the default name gives way to. A
 * wrapper's `aria-disabled` (a `Toolbar.Button`'s) gives way to whether the action applies.
 */
const actionLife: PartLife = (_instance, props, attrs) => {
  const key = useId()
  return {
    props: withProps(props, {
      partKey: () => key,
      ariaLabel: () => attrs['aria-label'],
      ariaLabelledby: () => attrs['aria-labelledby'],
      ariaDisabled: () => attrs['aria-disabled'],
    }),
    attrs: withoutAttrs(attrs, ['aria-disabled']),
  }
}

const parts = createParts(transferListPrimitive, transferListTags, transferListRoot, {
  source: sideLife('source'),
  target: sideLife('target'),
  label: labelLife,
  filter: filterLife,
  empty: emptyLife,
  action: actionLife,
})

interface ListSlots {
  /** The template of each shown item, when the default slot is not a function. */
  item?: (item: any, index: number) => VNode[]
  default?: (...args: any[]) => VNode[]
}

const outsideRoot =
  'Base UI: TransferListRootContext is missing. TransferList parts must be placed within <TransferList.Root>.'

/**
 * A List is an instance of its own (the listbox engine), given its Root's instance, side and ids.
 * It shares its Virtualizer registry with a `Virtualizer` among its children, renders its template
 * once per shown item and its hidden input after its element, and exposes the element as `$el`.
 */
const listRoot: RootCapability<{}, ListSlots> = {
  props: {},
  late: true,
  outside: outsideRoot,
  before(props, attrs) {
    const root = injectInstance(transferListPrimitive)
    if (!root) throw new Error(outsideRoot)
    const side = useSide('List', root)
    return () => ({
      root,
      side: side.side,
      listId: side.listId,
      emptyId: side.emptyId,
      hasSelectionChangeHandler:
        props.onSelectionChange != null || attrs['onUpdate:selection'] != null,
    })
  },
  setup(instance, _props, attrs, expose) {
    const vm = getCurrentInstance()!
    const generated = useBaseUiId().value
    const shown = useSelect(instance, (view) => transferListShownOf(view.state, view.options))
    const disabled = useSelect(instance, (view) => isTransferListListDisabled(view.state))
    const readOnly = useSelect(instance, (view) => isTransferListListReadOnly(view.state))
    provideVirtualizerHost(
      createVirtualizerHost({
        componentName: 'TransferList',
        itemAria: 'set',
        registry: (instance.api as unknown as TransferListListApi).virtualizer,
      }),
      () => ({ collection: shown.value, groups: null, activeItem: null, columns: null }),
    )
    let list: Element | undefined
    expose({
      get $el() {
        return list ?? null
      },
    })
    return {
      attrs: (rest) => rest,
      element: (element) => void (list = element),
      wrap(children) {
        const raw = vm.vnode.children as { default?: (...args: unknown[]) => unknown } | null
        const slot = raw && typeof raw === 'object' ? raw.default : undefined
        const template =
          vm.slots.item ?? (typeof slot === 'function' && slot.length > 0 ? vm.slots.default : null)
        return template
          ? () => shown.value.flatMap((item, index) => template(item, index) ?? [])
          : (children ?? (() => []))
      },
      after() {
        const { input } = getListboxHiddenInputs({
          value: [],
          multiple: true,
          name: undefined,
          id: (attrs.id as string | undefined) ?? generated,
          required: false,
          itemToStringValue: undefined,
        })
        return [
          h('input', {
            id: input.id,
            type: 'hidden',
            value: input.value,
            disabled: disabled.value,
            readonly: readOnly.value,
            style: styleToString(visuallyHiddenInputPinned as Record<string, unknown>),
            tabindex: -1,
            'aria-hidden': true,
          }),
        ]
      },
    }
  },
}

const selectedOf = (instance: AnyInstance) => (value: () => unknown) => {
  const selection = useSelect(instance, (view) => ({
    state: view.state,
    items: view.state.selection,
  }))
  return computed(() => isTransferListItemSelected(selection.value.state, value()))
}

const listParts = createParts(transferListListPrimitive, transferListListTags, listRoot, {
  item: listItemLife(),
  itemText: listItemTextLife('Listbox'),
  itemIndicator: (instance, props, attrs, element, expose) =>
    listIndicatorLife('Listbox', selectedOf(instance))(instance, props, attrs, element, expose),
})

/**
 * Groups the two lists of a transfer list and the actions that move items between them, and
 * owns the value: the chosen items, in their order.
 * Renders a `<div>` element.
 */
export const TransferListRoot = parts.Root

/**
 * The available side: holds the Label, the Filter and the List of the items that are not chosen.
 * Renders a `<div>` element.
 */
export const TransferListSource = parts.Source

/**
 * The chosen side: holds the Label, the Filter and the List of the items in the value.
 * Renders a `<div>` element.
 */
export const TransferListTarget = parts.Target

/**
 * The visible name of a List. Its text also names the List in the announcements and in the
 * Actions' default names.
 * Renders a `<div>` element.
 */
export const TransferListLabel = parts.Label

/**
 * A search field that filters its List as the user types. Down moves focus to the first shown
 * item; Escape clears the query.
 * Renders an `<input>` element.
 */
export const TransferListFilter = parts.Filter

/**
 * The listbox of one side: a multi-select Listbox of the side's items that the Filter keeps.
 * The `item` slot, or a default slot passed as a function that declares a parameter, is called
 * with `(item, index)` for each shown item.
 * Renders a `<div>` element.
 */
export const TransferListList = listParts.Root

/**
 * An option of a List: a Listbox item whose value is one of the Root's `items`.
 * Renders a `<div>` element.
 */
export const TransferListItem = listParts.Item

/**
 * The text of an item.
 * Renders a `<div>` element.
 */
export const TransferListItemText = listParts.ItemText

/**
 * Indicates whether the item is selected.
 * Renders a `<span>` element.
 */
export const TransferListItemIndicator = listParts.ItemIndicator

/**
 * Content shown while its List shows no item, on the server too. It describes the empty List
 * and has no ARIA role.
 * Renders a `<div>` element.
 */
export const TransferListEmpty = parts.Empty

/**
 * A button that moves items: the selection to the other List, every shown item, or the chosen
 * selection one place up or down. While its action does not apply it is `aria-disabled` and
 * keeps focus.
 * Renders a `<button>` element.
 */
export const TransferListAction = parts.Action

export const TransferList = {
  Root: TransferListRoot,
  Source: TransferListSource,
  Target: TransferListTarget,
  Label: TransferListLabel,
  Filter: TransferListFilter,
  List: TransferListList,
  Item: TransferListItem,
  ItemText: TransferListItemText,
  ItemIndicator: TransferListItemIndicator,
  Empty: TransferListEmpty,
  Action: TransferListAction,
}
