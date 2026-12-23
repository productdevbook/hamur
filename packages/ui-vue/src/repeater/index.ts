import {
  Fragment,
  computed,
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
import { getRepeaterLabels, getRepeaterLimitText } from '@hamur/ui-core'
import type {
  RepeaterActions,
  RepeaterButtonState as CoreRepeaterButtonState,
  RepeaterChangeEventDetails,
  RepeaterChangeEventReason,
  RepeaterHandleState as CoreRepeaterHandleState,
  RepeaterItemState as CoreRepeaterItemState,
  RepeaterLabels,
  RepeaterListState as CoreRepeaterListState,
  RepeaterMoveButtonState as CoreRepeaterMoveButtonState,
  RepeaterRootState as CoreRepeaterRootState,
  RepeaterRow,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  getRepeaterInstructions,
  isRepeaterItemRemoved,
  repeaterPrimitive,
  repeaterTags,
  selectRepeaterRows,
} from '@hamur/ui-dom/repeater'
import type { RepeaterApi, RepeaterOptions, RepeaterView } from '@hamur/ui-dom/repeater'
import { useDirection } from '../direction'
import { hideLabelling, readLabelling } from '../labelledLife'
import { FieldsetKey, useFieldsetContext } from '../internals'
import { createParts, useOption, usePart, useSelect } from '../primitive'
import type { PartComponent, PartLife, RootCapability } from '../primitive'
import { withProps } from '../listbox/lives'

export type RepeaterRootChangeEventReason = RepeaterChangeEventReason
export type RepeaterRootChangeEventDetails<Item = any> = RepeaterChangeEventDetails<Item>
export type RepeaterRootLabels = RepeaterLabels
export type RepeaterRootActions<Item = any> = RepeaterActions<Item>

export interface RepeaterRootState extends CoreRepeaterRootState {}
export interface RepeaterListState extends CoreRepeaterListState {}
export interface RepeaterItemState extends CoreRepeaterItemState {}
export interface RepeaterButtonState extends CoreRepeaterButtonState {}
export interface RepeaterHandleState extends CoreRepeaterHandleState {}
export interface RepeaterMoveButtonState extends CoreRepeaterMoveButtonState {}

export const RepeaterRootDataAttributes = {
  /** The layout of the rows. */
  orientation: 'data-orientation',
  /** Present when the repeater is disabled. */
  disabled: 'data-disabled',
  /** Present when the repeater is read-only. */
  readonly: 'data-readonly',
  /** Present when there are no rows. */
  empty: 'data-empty',
  /** Present while a row is picked up or dragged. */
  sorting: 'data-sorting',
  /** Present when no row can be removed because of `min`. */
  atMin: 'data-at-min',
  /** Present when no row can be added because of `max`. */
  atMax: 'data-at-max',
} as const

export const RepeaterItemDataAttributes = {
  /** The place of the row, from 0. */
  index: 'data-index',
  /** Present when the repeater is disabled. */
  disabled: 'data-disabled',
  /** Present while the row is removed and can be brought back. */
  removed: 'data-removed',
  /** Present while the row is picked up or dragged. */
  dragging: 'data-dragging',
  /** Present while the row is picked up with the keyboard or a click. */
  grabbed: 'data-grabbed',
  /** Present when a row that was added begins animating in. */
  startingStyle: 'data-starting-style',
} as const

const ItemKey: InjectionKey<{ readonly value: () => unknown }> = Symbol('RepeaterItem')

const selectValue = (state: { value: readonly unknown[] }) => state.value
const selectRemoval = (state: { removal: unknown }) => state.removal
const selectName = (_: unknown, options: object) => (options as RepeaterOptions).name
const selectGetItemKey = (_: unknown, options: object) => (options as RepeaterOptions).getItemKey

const textPart = (slot: string, select: (state: unknown, options: any) => string) =>
  /* @__PURE__ */ defineComponent({
    name: `Repeater-${slot}`,
    props: { instance: { type: Object as PropType<AnyInstance>, required: true } },
    setup(props) {
      const text = useOption(props.instance, select as never)
      const part = usePart(props.instance, slot as never, 'span')
      return () => part({}, {}, () => [createTextVNode(text.value as string)])
    },
  })

const Instructions = /* @__PURE__ */ textPart('instructions', (_, options) =>
  getRepeaterInstructions(options),
)
const AtMin = /* @__PURE__ */ textPart('atMin', (_, options) =>
  getRepeaterLimitText('atMin', getRepeaterLabels(options.labels), options),
)
const AtMax = /* @__PURE__ */ textPart('atMax', (_, options) =>
  getRepeaterLimitText('atMax', getRepeaterLabels(options.labels), options),
)

const Status = /* @__PURE__ */ defineComponent({
  name: 'RepeaterStatus',
  props: { instance: { type: Object as PropType<AnyInstance>, required: true } },
  setup(props) {
    const part = usePart(props.instance, 'status' as never, 'div')
    return () => part({}, {})
  },
})

const root: RootCapability = {
  props: {},
  late: true,
  before() {
    const direction = useDirection()
    const fieldset = useFieldsetContext()
    return () => ({
      direction: direction.value,
      parentDisabled: Boolean(fieldset?.disabled.value),
    })
  },
  setup(instance) {
    const api = instance.api as unknown as RepeaterApi
    const value = useSelect(instance, selectValue)
    const removal = useSelect(instance, selectRemoval)
    const afterRender = () => api.afterRender()
    onMounted(afterRender)
    onUpdated(afterRender)
    watch([value, removal], afterRender, { flush: 'post' })
    return {
      attrs: (rest) => rest,
      after: () => [],
      end: () => [
        h(Instructions, { instance }),
        h(AtMin, { instance }),
        h(AtMax, { instance }),
        h(Status, { instance }),
      ],
    }
  },
}

interface ListSlots {
  /** One entry for each row, the removed one included while its removal can be undone. */
  item?: (item: any, row: RepeaterRow) => VNode[]
  default?: (...args: any[]) => VNode[]
}

const listLife: PartLife = (instance) => {
  const vm = getCurrentInstance()!
  const value = useSelect(instance, selectValue)
  const removal = useSelect(instance, selectRemoval)
  const name = useOption(instance, selectName)
  const getItemKey = useOption(instance, selectGetItemKey)
  const rows = computed(() => {
    void [value.value, removal.value, name.value, getItemKey.value]
    return selectRepeaterRows(
      instance.state as unknown as RepeaterView,
      instance.options as unknown as RepeaterOptions,
    )
  })
  return {
    children: (slot) => {
      const raw = (vm.vnode.children as { default?: (...args: unknown[]) => unknown } | null)
        ?.default
      const template =
        vm.slots.item ?? (typeof raw === 'function' && raw.length > 0 ? vm.slots.default : null)
      if (!template) return slot
      return () =>
        rows.value.map((row) =>
          h(Fragment, { key: row.key }, (template(row.item, row) ?? []) as never),
        )
    },
  }
}

const itemLife: PartLife = (instance, props) => {
  const key = useId()
  const parent = useFieldsetContext()
  const value = useSelect(instance, selectValue)
  const removal = useSelect(instance, selectRemoval)
  const removed = computed(() =>
    isRepeaterItemRemoved(
      { value: value.value, removal: removal.value } as unknown as RepeaterView,
      instance.options as unknown as RepeaterOptions,
      props.value,
    ),
  )
  provide(ItemKey, { value: () => props.value })
  provide(FieldsetKey, {
    disabled: computed(() => removed.value || Boolean(parent?.disabled.value)),
    legendId: computed(() => parent?.legendId.value),
  })
  return { props: withProps(props, { partKey: () => key }) }
}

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
            : undefined,
    ),
  }
}

const parts = createParts(repeaterPrimitive, repeaterTags, root, {
  list: listLife,
  item: itemLife,
  remove: itemPartLife,
  handle: itemPartLife,
  moveButton: itemPartLife,
})

/**
 * Groups the rows of a form that the user adds, removes and moves, and owns their list.
 * Renders a `<div>` element.
 */
export const RepeaterRoot = parts.Root

/**
 * The list of the rows, rendered by its `item` slot.
 * Renders a `<ul>` element.
 */
export const RepeaterList: PartComponent<typeof repeaterPrimitive, 'list', {}, ListSlots> =
  parts.List

/**
 * One row, with its fields and its buttons.
 * Renders an `<li>` element.
 */
export const RepeaterItem = parts.Item

/**
 * Adds a row at the end and moves focus to its first field.
 * Renders a `<button>` element.
 */
export const RepeaterAdd = parts.Add

/**
 * Removes its row.
 * Renders a `<button>` element.
 */
export const RepeaterRemove = parts.Remove

/**
 * The button that picks its row up: Space or Enter, a click, or a pointer drag.
 * Renders a `<button>` element.
 */
export const RepeaterHandle = parts.Handle

/**
 * A button that moves its row one place, or to the start or the end.
 * Renders a `<button>` element.
 */
export const RepeaterMoveButton = parts.MoveButton

/**
 * Brings the last removed row back with what was typed in it.
 * Renders a `<button>` element.
 */
export const RepeaterUndo = parts.Undo

export const Repeater = {
  Root: RepeaterRoot,
  List: RepeaterList,
  Item: RepeaterItem,
  Add: RepeaterAdd,
  Remove: RepeaterRemove,
  Handle: RepeaterHandle,
  MoveButton: RepeaterMoveButton,
  Undo: RepeaterUndo,
}
