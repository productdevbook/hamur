import {
  computed,
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  onUpdated,
  provide,
  useId,
  watch,
} from 'vue'
import type { ComputedRef, InjectionKey, PropType } from 'vue'
import { handleHiddenInputInvalid, styleToString } from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  FieldRootState,
  TreeDropPosition,
  TreeOrientation,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { TreeNameCheck, getTreeHiddenInputs } from '@hamur/ui-dom'
import type { TreeHighlightDetails } from '@hamur/ui-dom'
import {
  TreeFieldLink,
  checkTreeGroup,
  getTreeGroupAnimationOverride,
  isTreeRowOn,
  treeGroupPrimitive,
  treeGroupTags,
  treePrimitive,
  treeTags,
} from '@hamur/ui-dom/tree'
import type { TreeApi, TreeItemRow, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { panelLifeOf } from '../collapsible/panelLife'
import { useDirection } from '../direction'
import { useBaseUiId, useFieldContext, useFieldsetContext, useLabelableContext } from '../internals'
import type { IdleTransitionStatus } from '../internals'
import { withProps, withState } from '../listbox/lives'
import { createParts, injectInstance, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { groupControl, useSelect } from '../primitive-form'
import { assignRef } from '../style'
import { toVueProps } from '../useRender'
import { getHiddenInputType, useMountTransition } from '../valuePopup'
import { provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/host'
import { treeHostOf, useTreeRows, useTreeValue } from './shared'

export interface TreeRootState extends FieldRootState {
  /** Whether the user should be unable to change the selection. */
  readOnly: boolean
  /** Whether the user must choose a value before submitting a form. */
  required: boolean
  /** Whether multiple items can be selected. */
  multiple: boolean
  /** Whether checking an item checks its descendants. */
  cascade: boolean
  /** The orientation of the tree. */
  orientation: TreeOrientation
  /** Whether the tree has no items. */
  empty: boolean
  /** Whether a keyboard move is pending. */
  moving: boolean
}

export interface TreeItemState {
  /** Whether the item is open. */
  expanded: boolean
  /** Whether the item is selected (without `cascade`). */
  selected: boolean
  /** Whether the item is checked (with `cascade`). */
  checked: boolean
  /** Whether some of the item's descendants are checked, not all (with `cascade`). */
  indeterminate: boolean
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is highlighted (it holds focus). */
  highlighted: boolean
  /** Whether the item is the current one. */
  active: boolean
  /** Whether the item's children are loading. */
  loading: boolean
  /** Whether the last load of the item's children failed. */
  loadError: boolean
  /** Whether the item has no children. */
  leaf: boolean
  /** The depth of the item, from 1 at the top level. */
  level: number
  /** Whether the item matches TreeSelect.Input's query. */
  match: boolean
  /** Whether the item is being moved. */
  moving: boolean
  /** Where a dragged item would land relative to this one. */
  dropTarget: TreeDropPosition | null
}
export interface TreeItemContentState extends TreeItemState {}
export interface TreeItemTextState {}
export interface TreeItemToggleState {
  /** Whether the item is open. */
  expanded: boolean
  /** Whether the item has no children. */
  leaf: boolean
  /** Whether the item's children are loading. */
  loading: boolean
}
export interface TreeItemIndicatorState {
  /** Whether the item is selected (without `cascade`). */
  selected: boolean
  /** Whether the item is checked (with `cascade`). */
  checked: boolean
  /** Whether some of the item's descendants are checked, not all (with `cascade`). */
  indeterminate: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}
export interface TreeGroupState {
  /** Whether the group's item is open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: IdleTransitionStatus
}
export interface TreeEmptyState {}

export interface TreeRootActions {
  /** Starts a move of the selected items, or of the focused one. */
  startMove(): void
  /** Drops the moving items at the target; `null` with `inside` is the top level. */
  completeMove(target: unknown, position: TreeDropPosition): boolean
  /** Cancels a pending move. */
  cancelMove(): void
}

export type TreeRootChangeEventReason = 'pointer' | 'keyboard' | 'none'
export type TreeRootChangeEventDetails = ChangeEventDetails<TreeRootChangeEventReason> & {
  /** The pressed or focused item's value. */
  item: unknown
  /** With `cascade`, what the change checked and unchecked. */
  changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
}
export type TreeRootExpandedChangeEventReason = 'pointer' | 'keyboard' | 'none'
export type TreeRootExpandedChangeEventDetails =
  ChangeEventDetails<TreeRootExpandedChangeEventReason> & {
    /** The item one toggle opened or closed. */
    item?: unknown
    /** Whether that item opens. */
    open?: boolean | undefined
    /** The items `*` or find-in-page opened together. */
    items?: unknown[] | undefined
  }
export type TreeRootItemMoveEventReason = 'drop' | 'keyboard' | 'none'
export type TreeRootItemMoveEventDetails = ChangeEventDetails<TreeRootItemMoveEventReason>
export type TreeRootHighlightEventDetails = TreeHighlightDetails

const FIELD_ATTRIBUTES = {
  valid: 'data-valid',
  invalid: 'data-invalid',
  dirty: 'data-dirty',
  touched: 'data-touched',
  filled: 'data-filled',
  focused: 'data-focused',
} as const

export const TreeRootDataAttributes = {
  disabled: 'data-disabled',
  readOnly: 'data-readonly',
  required: 'data-required',
  multiple: 'data-multiple',
  cascade: 'data-cascade',
  orientation: 'data-orientation',
  empty: 'data-empty',
  moving: 'data-moving',
  ...FIELD_ATTRIBUTES,
} as const

export const TreeItemDataAttributes = {
  expanded: 'data-expanded',
  selected: 'data-selected',
  checked: 'data-checked',
  indeterminate: 'data-indeterminate',
  disabled: 'data-disabled',
  highlighted: 'data-highlighted',
  active: 'data-active',
  loading: 'data-loading',
  loadError: 'data-load-error',
  leaf: 'data-leaf',
  level: 'data-level',
  match: 'data-match',
  moving: 'data-moving',
  dropTarget: 'data-drop-target',
} as const

/** The Item a part is placed in: its row, which the parts inside it read as their `row` prop. */
export const TreeItemRowKey: InjectionKey<ComputedRef<TreeItemRow>> = Symbol('TreeItemRow')

export function useTreeItemRow() {
  const row = inject(TreeItemRowKey, undefined)
  if (!row) {
    throw new Error(
      'Base UI: TreeItemContext is missing. Tree item parts must be placed within <Tree.Item>.',
    )
  }
  return row
}

export interface TreeInputsContext {
  readonly props: Record<string, any>
  readonly id: () => string
  readonly name: () => string | undefined
  readonly disabled: () => boolean
  readonly field: ReturnType<typeof useFieldContext>
  readonly api: TreeApi
  /** Where focus goes when the validation input is focused: the tree's tab stop by default. */
  readonly focus?: (() => void) | undefined
}

/** The input the Field validates and one hidden input per entry, which follow the value. */
export const TreeInputs = /* @__PURE__ */ defineComponent({
  name: 'TreeInputs',
  props: {
    instance: { type: Object as PropType<AnyInstance>, required: true },
    context: { type: Object as PropType<TreeInputsContext>, required: true },
  },
  setup({ instance, context }) {
    const value = useTreeValue(instance)
    const revision = useSelect(instance, (view) => (view.state as TreeView).revision)
    const { field, api } = context
    let input: HTMLInputElement | null = null
    const setInput = (element: any) => {
      input = element
      field.validation.inputRef.current = element
      assignRef(context.props.inputRef, element)
    }
    const sync = () => api.controller.syncForm(input)
    onMounted(sync)
    onUpdated(sync)
    return () => {
      const { props } = context
      const cascade = Boolean(props.cascade && props.multiple)
      void revision.value
      const disabled = context.disabled()
      const name = context.name()
      const hidden = getTreeHiddenInputs({
        value: cascade ? api.controller.getFormValue() : value.value,
        multiple: props.multiple,
        name,
        id: context.id(),
        required: props.required,
        itemToStringValue: props.itemToStringValue,
      })
      const { onChange: _onChange, ...validationProps } = toVueProps(
        field.validation.getValidationProps(disabled, {
          onFocus() {
            if (context.focus) context.focus()
            else api.controller.focusTabStop()
          },
        }),
      )
      return [
        h('input', {
          ...validationProps,
          id: hidden.input.id,
          form: props.form,
          name: hidden.input.name,
          type: getHiddenInputType(field.provided, name, undefined, props.required, props.inputRef),
          value: hidden.input.value,
          disabled,
          required: hidden.input.required,
          readonly: props.readOnly,
          ref: setInput,
          style: styleToString(
            (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
          ),
          onInvalid: handleHiddenInputInvalid,
          tabindex: -1,
          'aria-hidden': true,
        }),
        ...hidden.entries.map((entry) =>
          h('input', {
            key: entry.key,
            type: 'hidden',
            form: props.form,
            name: entry.name,
            value: entry.value,
            disabled,
          }),
        ),
      ]
    }
  },
})

const group = groupControl(TreeFieldLink, { legend: true, scoped: false })

/**
 * The Root is its Field's control (`groupControl`), takes the text direction from
 * `useDirection()`, shares its Virtualizer registry with a `Virtualizer` among its children, renders
 * the status region and the form inputs as its next siblings and exposes its element as `$el`. It
 * binds once mounted (`late`): its Items have registered.
 */
const treeRoot: RootCapability = {
  props: {},
  late: true,
  before() {
    const direction = useDirection()
    return () => ({ direction: direction.value })
  },
  setup(instance, props, attrs, expose, sync) {
    const field = useFieldContext()
    const labelable = useLabelableContext()
    const fieldset = useFieldsetContext()
    const generated = useBaseUiId().value
    const id = () => (attrs.id as string | undefined) ?? generated
    const idAttrs = new Proxy(attrs, {
      get: (target, name, receiver) => (name === 'id' ? id() : Reflect.get(target, name, receiver)),
    })
    const control = group.setup(instance, props, idAttrs, expose, sync)
    const api = instance.api as unknown as TreeApi
    const status = usePart(instance, 'status', 'div')
    const context: TreeInputsContext = {
      props,
      id,
      name: () => field.name.value ?? (props.name as string | undefined),
      disabled: () => Boolean(field.disabled.value || props.disabled),
      field,
      api,
    }
    const nameCheck = new TreeNameCheck()
    const check = () =>
      nameCheck.check(
        labelable.labelId.value ??
          fieldset?.legendId.value ??
          attrs['aria-labelledby'] ??
          attrs['aria-label'],
      )
    onMounted(check)
    onUpdated(check)
    onScopeDispose(() => nameCheck.dispose())
    const rows = useTreeRows(instance, () => props.items as readonly unknown[] | undefined)
    provideVirtualizerHost(treeHostOf(instance, 'Tree'), () => ({
      collection: rows.value as unknown[],
      groups: null,
      activeItem: null,
      columns: null,
    }))
    let element: Element | undefined
    expose({
      get $el() {
        return element ?? null
      },
    })
    return {
      ...control,
      element: (next) => void (element = next),
      after: () => [status({}, {}), h(TreeInputs, { instance, context })],
    }
  },
}

/**
 * An Item's life: its own key (the id is `base-ui-<key>` unless the author gives one), its depth
 * from the enclosing Items, its index inside a Virtualizer and the row its parts read. `valueOf`
 * is the value the Item stands for.
 */
export const treeItemLife =
  (valueOf: (props: Record<string, unknown>) => unknown): PartLife =>
  (_instance, props) => {
    const key = useId()
    const virtualRow = useVirtualizerItem()
    const parent = inject(TreeItemRowKey, undefined)
    const level = parent ? parent.value.level + 1 : 1
    const contentId = `base-ui-${key}-content`
    provide(
      TreeItemRowKey,
      computed<TreeItemRow>(() => ({
        key,
        value: valueOf(props),
        level,
        active: Boolean(props.active ?? false),
        contentId,
      })),
    )
    return {
      props: withProps(props, {
        partKey: () => key,
        index: () => props.index ?? virtualRow.channel?.index,
        parent: () => (parent ? parent.value.value : null),
        level: () => level,
        contentId: () => contentId,
        virtual: () => virtualRow.channel != null,
      }),
    }
  }

/** A part placed in an Item: its own key and the Item's row. */
export const treeItemPartLife: PartLife = (_instance, props) => {
  const row = useTreeItemRow()
  const key = useId()
  return { props: withProps(props, { partKey: () => key, row: () => row.value }) }
}

/** A part placed in an Item whose default slot is given its state. */
const statedItemPartLife: PartLife = (instance, props, attrs, element, expose) => ({
  ...treeItemPartLife(instance, props, attrs, element, expose)!,
  children: (slot) => slot && withState(slot),
})

/** The indicator: mounted while its Item is selected, checked or indeterminate, and until its exit ends. */
const indicatorLife: PartLife = (instance, props, _attrs, element) => {
  const row = useTreeItemRow()
  const key = useId()
  const on = useSelect(instance, (view) =>
    isTreeRowOn(view.state as TreeView, view.options as TreeOptions, row.value),
  )
  const { mounted, transitionStatus } = useMountTransition(
    () => on.value,
    () => (element() as HTMLElement | undefined) ?? null,
  )
  return {
    props: withProps(props, {
      partKey: () => key,
      row: () => row.value,
      keepMounted: () => Boolean(props.keepMounted) || mounted.value,
      transitionStatus: () => transitionStatus.value,
    }),
    children: (slot) => slot && withState(slot),
  }
}

const parts = createParts(treePrimitive, treeTags, treeRoot, {
  item: treeItemLife((props) => props.value ?? null),
  itemContent: treeItemPartLife,
  itemText: treeItemPartLife,
  itemToggle: statedItemPartLife,
  itemIndicator: indicatorLife,
})

/** A Group is an instance of its own (Collapsible's runtime), given its tree's instance and its Item's row. */
const groupCapability: RootCapability = {
  props: {},
  before() {
    const root = injectInstance(treePrimitive)
    if (!root) {
      throw new Error(
        'Base UI: TreeRootContext is missing. Tree parts must be placed within <Tree.Root>.',
      )
    }
    const row = inject(TreeItemRowKey, undefined)
    return () => ({ root, row: row?.value })
  },
  setup: () => ({ attrs: (rest) => rest, after: () => [] }),
}

const groupParts = createParts(treeGroupPrimitive, treeGroupTags, groupCapability, {
  panel: panelLifeOf(getTreeGroupAnimationOverride, (_, props) => props.hiddenUntilFound),
})

/**
 * Groups all parts of the tree: a hierarchical list whose parents expand and collapse.
 * Renders a `<div>` element, followed by the status region and the form inputs.
 */
export const TreeRoot = parts.Root

/**
 * An item of the tree, with its row (`Tree.ItemContent`) and its children (`Tree.Group`).
 * Renders a `<div>` element.
 */
export const TreeItem = parts.Item

/**
 * The row of an item: its toggle, indicator and text. Its text names the item.
 * Renders a `<div>` element.
 */
export const TreeItemContent = parts.ItemContent

/**
 * Opens and closes its item without selecting it. Hidden from assistive technology and not
 * focusable: the item's keys do the same. Renders a `<span>` element.
 */
export const TreeItemToggle = parts.ItemToggle

/**
 * Shows whether the item is selected or checked. A press toggles the item in a `multiple` tree.
 * Renders a `<span>` element.
 */
export const TreeItemIndicator = parts.ItemIndicator

/**
 * The text of an item: what typeahead matches and what TreeSelect.Value shows.
 * Renders a `<span>` element.
 */
export const TreeItemText = parts.ItemText

/**
 * Content shown while the tree has no items. Renders nothing otherwise. It has no ARIA role,
 * since only items may sit inside a tree. Renders a `<div>` element.
 */
export const TreeEmpty = parts.Empty

/**
 * The children of an item, shown while it is open: the group of its Item, registered with the
 * tree while it is rendered. Renders a `<div>` element.
 */
export const TreeGroup = /* @__PURE__ */ defineComponent({
  name: 'TreeGroup',
  inheritAttrs: false,
  props: {
    /**
     * Whether to keep the element in the DOM while the item is closed. This prop is ignored when
     * `hiddenUntilFound` is used. @default false
     */
    keepMounted: { type: Boolean, default: undefined },
    /**
     * Allows the browser's built-in page search to find and open the group's items. Overrides
     * `keepMounted` and uses `hidden="until-found"`. @default false
     */
    hiddenUntilFound: { type: Boolean, default: undefined },
    className: { type: null as unknown as PropType<unknown>, default: undefined },
    style: { type: null as unknown as PropType<unknown>, default: undefined },
    render: { type: null as unknown as PropType<unknown>, default: undefined },
  },
  setup(props, { attrs, slots }) {
    const tree = injectInstance(treePrimitive)
    const row = inject(TreeItemRowKey, undefined)
    onMounted(() => checkTreeGroup(row !== undefined))
    let stop: (() => void) | undefined
    onMounted(() => {
      if (!tree) return
      stop = watch(
        () => row?.value.key,
        (key, _, onCleanup) => {
          if (key !== undefined) onCleanup((tree.api as unknown as TreeApi).registerGroup(key))
        },
        { immediate: true, flush: 'sync' },
      )
    })
    onBeforeUnmount(() => stop?.())
    return () =>
      h(groupParts.Root, null, {
        default: () => h(groupParts.Panel as never, { ...props, ...attrs }, slots),
      })
  },
})

export const Tree: {
  Root: typeof TreeRoot
  Item: typeof TreeItem
  ItemContent: typeof TreeItemContent
  ItemToggle: typeof TreeItemToggle
  ItemIndicator: typeof TreeItemIndicator
  ItemText: typeof TreeItemText
  Group: typeof TreeGroup
  Empty: typeof TreeEmpty
} = {
  Root: TreeRoot,
  Item: TreeItem,
  ItemContent: TreeItemContent,
  ItemToggle: TreeItemToggle,
  ItemIndicator: TreeItemIndicator,
  ItemText: TreeItemText,
  Group: TreeGroup,
  Empty: TreeEmpty,
}
