import {
  createTextVNode,
  defineComponent,
  getCurrentInstance,
  h,
  inject,
  onMounted,
  onUpdated,
  provide,
  useId,
  watch,
} from 'vue'
import type { InjectionKey, PropType, VNode } from 'vue'
import { handleHiddenInputInvalid, styleToString } from '@hamur/ui-core'
import type {
  FieldRootState,
  SortableListActions,
  SortableListChangeEventDetails,
  SortableListChangeEventReason,
  SortableListHandleState as CoreSortableListHandleState,
  SortableListItemState as CoreSortableListItemState,
  SortableListLabels,
  SortableListListState as CoreSortableListListState,
  SortableListMoveButtonState as CoreSortableListMoveButtonState,
  SortableListRootState as CoreSortableListRootState,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  SortableListFieldLink,
  getSortableListInstructions,
  sortableListPrimitive,
  sortableListTags,
} from '@hamur/ui-dom/sortable-list'
import type { SortableListApi } from '@hamur/ui-dom/sortable-list'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useDirection } from '../direction'
import { hideLabelling, readLabelling } from '../labelledLife'
import {
  FieldKey,
  FieldsetKey,
  LabelableKey,
  defaultFieldContext,
  defaultLabelableContext,
  useBaseUiId,
  useFieldContext,
} from '../internals'
import { createParts, useOption, usePart, useSelect } from '../primitive'
import type { PartComponent, PartLife, RootCapability } from '../primitive'
import { groupControl } from '../primitive-form'
import { toVueProps } from '../useRender'
import { getHiddenInputType } from '../valuePopup'
import { withProps } from '../listbox/lives'

export type SortableListRootChangeEventReason = SortableListChangeEventReason
export type SortableListRootChangeEventDetails<Item = any> = SortableListChangeEventDetails<Item>
export type SortableListRootLabels = SortableListLabels
export type SortableListRootActions<Item = any> = SortableListActions<Item>

export interface SortableListRootState extends CoreSortableListRootState, FieldRootState {}
export interface SortableListListState extends CoreSortableListListState {}
export interface SortableListItemState extends CoreSortableListItemState {}
export interface SortableListHandleState extends CoreSortableListHandleState {}
export interface SortableListMoveButtonState extends CoreSortableListMoveButtonState {}

export const SortableListRootDataAttributes = {
  /** Present when the sortable list is disabled. */
  disabled: 'data-disabled',
  /** Present when the sortable list is read-only. */
  readonly: 'data-readonly',
  /** Present when the value has no items. */
  empty: 'data-empty',
  /** Present while a keyboard grab or a pointer drag is in progress. */
  sorting: 'data-sorting',
  /** The layout the keys and the drag follow. */
  orientation: 'data-orientation',
  /** Present while a `valueChangeAction` run is pending or waiting. */
  pending: 'data-pending',
} as const

export const SortableListItemDataAttributes = {
  /** Present when the item cannot be moved. */
  disabled: 'data-disabled',
  /** Present while the item is being moved. */
  dragging: 'data-dragging',
  /** Present while the item is picked up by a key or a click. */
  grabbed: 'data-grabbed',
  /** Present while a `valueChangeAction` run is pending or waiting. */
  pending: 'data-pending',
} as const

interface SortableListItemContext {
  readonly value: () => unknown
  readonly disabled: () => boolean
}

const ItemKey: InjectionKey<SortableListItemContext> = Symbol('SortableListItem')

const selectValue = (state: { value: readonly unknown[] }) => state.value
const selectSnapshot = (state: { value: unknown; snapshot: unknown }) =>
  [state.value, state.snapshot] as const
const selectInstructions = (_: unknown, options: object) =>
  getSortableListInstructions(options as never)

/** The instructions the Handles are described by, in a component of their own: the text follows the labels. */
const Instructions = /* @__PURE__ */ defineComponent({
  name: 'SortableListInstructions',
  props: { instance: { type: Object as PropType<AnyInstance>, required: true } },
  setup(props) {
    const text = useOption(props.instance, selectInstructions)
    const part = usePart(props.instance, 'instructions', 'span')
    return () => part({}, {}, () => [createTextVNode(text.value)])
  },
})

const Status = /* @__PURE__ */ defineComponent({
  name: 'SortableListStatus',
  props: { instance: { type: Object as PropType<AnyInstance>, required: true } },
  setup(props) {
    const part = usePart(props.instance, 'status', 'div')
    return () => part({}, {})
  },
})

interface InputsContext {
  readonly props: Record<string, any>
  readonly id: () => string
  readonly name: () => string | undefined
  readonly disabled: () => boolean
  readonly field: ReturnType<typeof useFieldContext>
  readonly api: SortableListApi
}

/** One hidden input per item and the one the Field validates, which follow the value and the options. */
const Inputs = /* @__PURE__ */ defineComponent({
  name: 'SortableListInputs',
  props: {
    instance: { type: Object as PropType<AnyInstance>, required: true },
    context: { type: Object as PropType<InputsContext>, required: true },
  },
  setup({ instance, context }) {
    const value = useSelect(instance, selectValue)
    const { field, api } = context
    const setInput = (element: any) => {
      field.validation.inputRef.current = element
    }
    return () => {
      const { props } = context
      const disabled = context.disabled()
      const name = context.name()
      const hidden = getListboxHiddenInputs({
        value: value.value,
        multiple: true,
        name,
        id: context.id(),
        required: false,
        itemToStringValue: props.itemToStringValue,
      })
      const { onChange: _onChange, ...validationProps } = toVueProps(
        field.validation.getValidationProps(disabled, {
          onFocus() {
            api.focusFirstHandle()
          },
        }),
      )
      return [
        ...hidden.entries.map((entry, index) =>
          h('input', {
            key: `${index}:${entry.key}`,
            type: 'hidden',
            form: props.form,
            name: entry.name,
            value: entry.value,
            disabled,
          }),
        ),
        h('input', {
          ...validationProps,
          id: hidden.input.id,
          form: props.form,
          name: hidden.input.name,
          type: getHiddenInputType(field.provided, name, undefined, false, undefined),
          value: hidden.input.value,
          disabled,
          readonly: props.readOnly,
          ref: setInput,
          style: styleToString(
            (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
          ),
          onInvalid: handleHiddenInputInvalid,
          tabindex: -1,
          'aria-hidden': true,
        }),
      ]
    }
  },
})

const group = groupControl(SortableListFieldLink, { scoped: false })

/**
 * The Root is its Field's control (`groupControl`), takes the text direction from
 * `useDirection()`, renders the instructions, the status region, the hidden inputs and the one the
 * Field validates as its last children, and runs `afterRender` after each commit of the list.
 * It binds once mounted (`late`): its Items, Handles and MoveButtons have registered.
 */
const root: RootCapability = {
  props: {},
  late: true,
  before() {
    const direction = useDirection()
    return () => ({ direction: direction.value })
  },
  setup(instance, props, attrs, expose, sync) {
    const field = useFieldContext()
    const generated = useBaseUiId().value
    const id = () => (attrs.id as string | undefined) ?? generated
    const idAttrs = new Proxy(attrs, {
      get: (target, name, receiver) => (name === 'id' ? id() : Reflect.get(target, name, receiver)),
    })
    const control = group.setup(instance, props, idAttrs, expose, sync)
    const api = instance.api as unknown as SortableListApi
    provide(FieldKey, defaultFieldContext())
    provide(LabelableKey, defaultLabelableContext())
    provide(FieldsetKey, undefined as never)
    const context: InputsContext = {
      props,
      id,
      name: () => field.name.value ?? (props.name as string | undefined),
      disabled: () => Boolean(field.disabled.value || props.disabled),
      field,
      api,
    }
    const snapshot = useSelect(instance, selectSnapshot)
    const afterRender = () => api.afterRender()
    onMounted(afterRender)
    onUpdated(afterRender)
    watch(snapshot, afterRender, { flush: 'post' })
    return {
      ...control,
      end: () => [
        h(Instructions, { instance }),
        h(Status, { instance }),
        h(Inputs, { instance, context }),
      ],
    }
  },
}

interface ListSlots {
  /** One entry for each item of the value, in order. */
  item?: (item: any, index: number) => VNode[]
  default?: (...args: any[]) => VNode[]
}

const listLife: PartLife = (instance) => {
  const vm = getCurrentInstance()!
  const value = useSelect(instance, selectValue)
  return {
    children: (slot) => {
      const raw = (vm.vnode.children as { default?: (...args: unknown[]) => unknown } | null)
        ?.default
      const template =
        vm.slots.item ?? (typeof raw === 'function' && raw.length > 0 ? vm.slots.default : null)
      if (!template) return slot
      return () => value.value.flatMap((item, index) => (template(item, index) ?? []) as never)
    },
  }
}

const itemLife: PartLife = (_instance, props) => {
  const key = useId()
  provide(ItemKey, { value: () => props.value, disabled: () => Boolean(props.disabled) })
  return { props: withProps(props, { partKey: () => key }) }
}

/** A Handle or a MoveButton: its Item's value, whether it is in one, and the name the author gives. */
const itemPartLife: PartLife = (_instance, props, attrs) => {
  const item = inject(ItemKey, undefined)
  const key = useId()
  return {
    attrs: hideLabelling(attrs),
    props: readLabelling(props, attrs, (name) =>
      name === 'partKey'
        ? key
        : name === 'item'
          ? item?.value()
          : name === 'inItem'
            ? item !== undefined
            : name === 'itemDisabled'
              ? item?.disabled()
              : undefined,
    ),
  }
}

const parts = createParts(sortableListPrimitive, sortableListTags, root, {
  list: listLife,
  item: itemLife,
  handle: itemPartLife,
  moveButton: itemPartLife,
})

/**
 * Groups a sortable list and owns its value: every item, in order.
 * Renders a `<div>` element.
 */
export const SortableListRoot = parts.Root

/**
 * The list of items, in the value's order.
 * Renders an `<ol>` element.
 */
export const SortableListList: PartComponent<typeof sortableListPrimitive, 'list', {}, ListSlots> =
  parts.List

/**
 * One entry of the list, for one item of the value.
 * Renders an `<li>` element.
 */
export const SortableListItem = parts.Item

/**
 * The button that picks its Item up: Space or Enter, a click, or a pointer drag.
 * Renders a `<button>` element.
 */
export const SortableListHandle = parts.Handle

/**
 * A button that moves its Item one place, or to the start or the end. While the move does not
 * apply it is `aria-disabled` and keeps focus.
 * Renders a `<button>` element.
 */
export const SortableListMoveButton = parts.MoveButton

export const SortableList = {
  Root: SortableListRoot,
  List: SortableListList,
  Item: SortableListItem,
  Handle: SortableListHandle,
  MoveButton: SortableListMoveButton,
}
