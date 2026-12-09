import {
  createTextVNode,
  defineComponent,
  h,
  mergeProps,
  onMounted,
  onUpdated,
  provide,
  watch,
} from 'vue'
import type { PropType, VNode } from 'vue'
import type { ChangeEventDetails, TreeOrientation } from '@hamur/ui-core'
import { defaultItemEquality } from '@hamur/ui-core'
import { treePrimitive } from '@hamur/ui-dom/tree'
import type { TreeOptions } from '@hamur/ui-dom/tree'
import {
  TREE_SELECT_ICON,
  TreeSelectFieldLink,
  getTreeSelectPopupAttrs,
  getTreeSelectTriggerAttrs,
  isTreeSelectEmpty,
  treeSelectPrimitive,
  treeSelectTags,
  treeSelectTriggerView,
  treeSelectValueText,
} from '@hamur/ui-dom/tree-select'
import type { TreeSelectApi } from '@hamur/ui-dom/tree-select'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { useDirection } from '../direction'
import { useBaseUiId, useFieldContext, useFormContext, useLabelableContext } from '../internals'
import { withState } from '../listbox/lives'
import {
  PopoverArrow,
  PopoverBackdrop,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
} from '../popover'
import { createParts, injectInstance, instanceKey, usePart, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { toFieldLike, toLabelableLike, useSelect } from '../primitive-form'
import type { InputRef } from '../primitive-form'
import { provideVirtualizerHost } from '../virtualizer/host'
import { elementProps } from '../valuePopup'
import {
  TreeGroup,
  TreeInputs,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
} from '../tree/index'
import type { TreeInputsContext, TreeRootExpandedChangeEventDetails } from '../tree/index'
import { treeStateProps } from './props'
import {
  popoverRoot,
  treeHostOf,
  usePopoverOptions,
  useTreeRows,
  useTreeValue,
} from '../tree/shared'

export type {
  TreeGroupState as TreeSelectGroupState,
  TreeItemContentState as TreeSelectItemContentState,
  TreeItemIndicatorState as TreeSelectItemIndicatorState,
  TreeItemState as TreeSelectItemState,
  TreeItemTextState as TreeSelectItemTextState,
  TreeItemToggleState as TreeSelectItemToggleState,
} from '../tree/index'
export { TreeItemDataAttributes as TreeSelectItemDataAttributes } from '../tree/index'

export type TreeSelectRootChangeEventReason = 'item-press' | 'clear-press' | 'none'
export type TreeSelectRootChangeEventDetails =
  ChangeEventDetails<TreeSelectRootChangeEventReason> & {
    /** The pressed or focused item's value. */
    item: unknown
    /** With `cascade`, what the change checked and unchecked. */
    changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
  }
export type TreeSelectRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'focus-out'
  | 'item-press'
  | 'list-navigation'
  | 'close-press'
  | 'imperative-action'
  | 'none'
export type TreeSelectRootOpenChangeEventDetails =
  ChangeEventDetails<TreeSelectRootOpenChangeEventReason>
export type TreeSelectRootInputValueChangeEventReason = 'input-change' | 'input-clear'
export type TreeSelectRootInputValueChangeEventDetails =
  ChangeEventDetails<TreeSelectRootInputValueChangeEventReason>
export type TreeSelectRootExpandedChangeEventDetails = TreeRootExpandedChangeEventDetails

export interface TreeSelectTreeState {
  /** Whether the tree select is disabled. */
  disabled: boolean
  /** Whether the value cannot change. */
  readOnly: boolean
  /** Whether a value is required. */
  required: boolean
  /** Whether multiple items can be selected. */
  multiple: boolean
  /** Whether checking an item checks its descendants. */
  cascade: boolean
  /** The orientation of the tree. */
  orientation: TreeOrientation
  /** Whether the tree has no items. */
  empty: boolean
  /** Whether a keyboard move is pending (never in a tree select). */
  moving: boolean
}
export interface TreeSelectValueState {
  /** Whether no value is selected, so the placeholder shows. */
  placeholder: boolean
}
export interface TreeSelectIconState {
  /** Whether the popup is open. */
  open: boolean
}
export interface TreeSelectClearState {
  /** Whether the tree select is disabled or read-only. */
  disabled: boolean
}
export interface TreeSelectInputState {
  /** Whether the tree select is disabled. */
  disabled: boolean
  /** Whether the popup is open. */
  open: boolean
}
export interface TreeSelectEmptyState {}
export interface TreeSelectStatusState {}

const OUTSIDE =
  'Base UI: TreeSelectRootContext is missing. TreeSelect parts must be placed within <TreeSelect.Root>.'

function useTreeSelectInstance() {
  const instance = injectInstance(treeSelectPrimitive)
  if (!instance) throw new Error(OUTSIDE)
  return instance
}

const selectTriggerView = (state: unknown, options: unknown) =>
  treeSelectTriggerView(state, options)
const selectText = (state: unknown, options: unknown) => treeSelectValueText(state, options)
const selectEmpty = (state: unknown, options: unknown) => isTreeSelectEmpty(state, options)
const selectRevision = (view: { state: { revision: number } }) => view.state.revision

const nodes = (content: unknown): VNode[] =>
  content == null || content === false
    ? []
    : Array.isArray(content)
      ? (content as VNode[])
      : [typeof content === 'object' ? (content as VNode) : createTextVNode(String(content))]

/**
 * The Root is the Popover's Root around the primitive's, which is the Field's control (the Trigger
 * is its element) and renders the hidden inputs after its children. It provides its instance as
 * Tree's too: the Items and Groups are Tree's.
 */
const treeSelectCapability: RootCapability<{
  id?: string | undefined
  inputRef?: InputRef | undefined
}> = {
  props: {
    id: { type: String, default: undefined },
    inputRef: { type: [Object, Function] as PropType<InputRef>, default: undefined },
  },
  outside: OUTSIDE,
  before() {
    const popover = usePopoverOptions()
    const direction = useDirection()
    return () => ({ ...popover(), direction: direction.value })
  },
  setup(instance, props) {
    const field = useFieldContext()
    const form = useFormContext()
    const labelable = toLabelableLike(useLabelableContext())
    provide(instanceKey(treePrimitive), instance)
    const api = instance.api as unknown as TreeSelectApi
    const link = new TreeSelectFieldLink(instance)
    const id = useBaseUiId(() => props.id as string | undefined)
    const value = useTreeValue(instance)
    const revision = useSelect(instance, selectRevision)
    const input = () =>
      ({
        id: id.value,
        field: toFieldLike(field),
        form,
        labelable,
        scope: undefined,
        legendId: undefined,
      }) as unknown as GroupFieldInput
    let latest: GroupFieldInput | undefined
    const sync = () => latest && link.sync(latest)
    onMounted(sync)
    onUpdated(sync)
    watch(
      () => props.disabled || field.disabled.value,
      (disabled) => disabled && latest && link.sync(input()),
      { flush: 'pre' },
    )
    const context: TreeInputsContext = {
      props,
      id: () => id.value,
      name: () => field.name.value ?? (props.name as string | undefined),
      disabled: () => Boolean(field.disabled.value || props.disabled),
      field,
      api: api as never,
      focus: () =>
        (
          instance.state as unknown as { box: { trigger: HTMLElement | null } }
        ).box.trigger?.focus(),
    }
    return {
      attrs(rest) {
        void [value.value, revision.value]
        latest = input()
        link.write(latest)
        return rest
      },
      after: () => [h(TreeInputs, { instance, context })],
    }
  },
}

const Inner = createParts(treeSelectPrimitive, {} as never, treeSelectCapability).Root

/**
 * Groups all parts of the tree select: a trigger that opens a tree in a popup.
 * Doesn't render its own HTML element, only the form inputs.
 */
export const TreeSelectRoot = /* @__PURE__ */ defineComponent({
  name: 'TreeSelectRoot',
  inheritAttrs: false,
  props: {
    ...treeStateProps,
    /** Whether the popup is open. Use when controlled. */
    open: { type: Boolean, default: undefined },
    /** Whether the popup is initially open. @default false */
    defaultOpen: { type: Boolean, default: false },
    /** Called when the popup opens or closes. */
    onOpenChange: {
      type: Function as PropType<
        (open: boolean, details: TreeSelectRootOpenChangeEventDetails) => void
      >,
      default: undefined,
    },
    /** Called after any animations complete when the popup opens or closes. */
    onOpenChangeComplete: {
      type: Function as PropType<(open: boolean) => void>,
      default: undefined,
    },
    /** A ref to imperative actions. */
    actionsRef: { type: Object as PropType<{ current: unknown }>, default: undefined },
    /** Whether the rest of the page is inert while the popup is open. @default true */
    modal: {
      type: [Boolean, String] as PropType<boolean | 'trap-focus'>,
      default: true,
    },
    /** The text of `TreeSelect.Input`. Use when controlled. */
    inputValue: { type: String, default: undefined },
    /** The text of `TreeSelect.Input` when initially rendered. */
    defaultInputValue: { type: String, default: '' },
    /** Called when the text of `TreeSelect.Input` changes. */
    onInputValueChange: {
      type: Function as PropType<
        (value: string, details: TreeSelectRootInputValueChangeEventDetails) => void
      >,
      default: undefined,
    },
    /**
     * Whether an item matches the Input's text. By default, a locale-aware, case and diacritic
     * insensitive "contains" over the item's text. `null` leaves filtering to the app.
     */
    filter: {
      type: Function as PropType<
        ((item: any, query: string, itemToString?: (item: any) => string) => boolean) | null
      >,
      default: undefined,
    },
    /** Whether the component should ignore user interaction. @default false */
    disabled: { type: Boolean, default: false },
    /** Whether the user should be unable to change the value. The popup still opens. @default false */
    readOnly: { type: Boolean, default: false },
    /** Whether the user must choose a value before submitting a form. @default false */
    required: { type: Boolean, default: false },
    /** The id of the field control, for the hidden input. */
    id: String,
  },
  setup(props, { attrs, slots }) {
    return popoverRoot(treeSelectPrimitive, Inner, props, attrs, slots)
  },
})

/**
 * A button that opens the popup and shows the value. It is a `combobox` whose popup is a `tree`.
 * Renders a `<button>` element.
 */
export const TreeSelectTrigger = /* @__PURE__ */ defineComponent({
  name: 'TreeSelectTrigger',
  inheritAttrs: false,
  props: {
    ...elementProps,
    /** Whether the component should ignore user interaction. @default false */
    disabled: { type: Boolean, default: false },
    /** Whether the component renders a native `<button>` element. @default true */
    nativeButton: { type: Boolean, default: true },
    id: String,
  },
  setup(props, { attrs, slots, expose }) {
    const instance = useTreeSelectInstance()
    const api = instance.api as unknown as TreeSelectApi
    const view = useOption(instance, selectTriggerView)
    let element: { $el?: unknown } | null = null
    expose({
      get $el() {
        return element?.$el ?? null
      },
    })
    const setRef = (value: any) => {
      element = value
      const next = value?.$el
      api.setTrigger(next instanceof HTMLElement ? next : null)
    }
    return () => {
      void view.value
      const { disabled, ...own } = getTreeSelectTriggerAttrs(instance, { disabled: props.disabled })
      return h(
        PopoverTrigger as any,
        {
          // The author's listeners run after the opening keys, as before.
          ...mergeProps(
            {
              ...own,
              onKeydown: (event: KeyboardEvent) => api.triggerKeyDown(event, props.disabled),
            },
            attrs,
          ),
          id: props.id,
          render: props.render,
          nativeButton: props.nativeButton,
          disabled,
          ref: setRef,
        },
        slots,
      )
    }
  },
})

const valueLife: PartLife<{}, { default?: (value: any) => VNode[] }> = (instance, props) => {
  const value = useTreeValue(instance)
  const text = useOption(instance, selectText)
  const empty = useOption(instance, selectEmpty)
  return {
    children: (slot) =>
      slot
        ? () => (slot as unknown as (value: unknown) => VNode[])(value.value)
        : () => nodes(empty.value ? props.placeholder : text.value),
  }
}

const iconLife: PartLife = () => ({
  children: (slot) =>
    (slot ? withState(slot as never) : () => [createTextVNode(TREE_SELECT_ICON)]) as never,
})

const clearLife: PartLife = (_instance, props) => {
  let given = false
  return {
    props: new Proxy(props, {
      get: (target, name, receiver) =>
        name === 'hasChildren' ? given : Reflect.get(target, name, receiver),
    }),
    children: (slot) => {
      given = Boolean(slot)
      return slot && (withState(slot as never) as never)
    },
  }
}

const parts = createParts(
  treeSelectPrimitive,
  {
    value: treeSelectTags.value,
    icon: treeSelectTags.icon,
    clear: treeSelectTags.clear,
    input: treeSelectTags.input,
    empty: treeSelectTags.empty,
    status: treeSelectTags.status,
  },
  treeSelectCapability,
  { value: valueLife, icon: iconLife, clear: clearLife },
)

/**
 * The text of the selected value: the item's label, or the labels joined in `multiple`. The
 * default slot, when given, is called with the value instead. Renders a `<span>` element.
 */
export const TreeSelectValue = parts.Value

/**
 * An icon that shows the trigger opens a popup. Hidden from assistive technology.
 * Renders a `<span>` element.
 */
export const TreeSelectIcon = parts.Icon

/** Empties the value. Place it outside the trigger. Renders a `<button>` element. */
export const TreeSelectClear = parts.Clear

/**
 * A text input that filters the tree. It keeps focus while the keys move the highlight through
 * the tree, named by `aria-activedescendant`. Renders an `<input>` element.
 */
export const TreeSelectInput = parts.Input

/**
 * Content shown while the tree has no items, or the Input's text matches none. Renders nothing
 * otherwise. Renders a `<div>` element.
 */
export const TreeSelectEmpty = parts.Empty

/**
 * A polite status region for the filter's result, such as the number of matches.
 * Renders a `<div>` element.
 */
export const TreeSelectStatus = parts.Status

/** Positions the popup against the trigger. Renders a `<div>` element. */
export const TreeSelectPositioner = /* @__PURE__ */ defineComponent({
  name: 'TreeSelectPositioner',
  inheritAttrs: false,
  props: {
    /** How to align the popup relative to the specified side. @default 'start' */
    align: {
      type: String as PropType<'start' | 'center' | 'end'>,
      default: 'start',
    },
  },
  setup(props, { attrs, slots, expose }) {
    let element: { $el?: unknown } | null = null
    expose({
      get $el() {
        return element?.$el ?? null
      },
    })
    return () =>
      h(
        PopoverPositioner as any,
        {
          ...attrs,
          align: props.align,
          ref: (value: any) => {
            element = value
          },
        },
        slots,
      )
  },
})

/**
 * The container of the tree and the optional Input. Focus moves to the Input, else to the
 * selected item, when it opens, and returns to the trigger when it closes.
 * Renders a `<div>` element.
 */
export const TreeSelectPopup = /* @__PURE__ */ defineComponent({
  name: 'TreeSelectPopup',
  inheritAttrs: false,
  props: {
    initialFocus: { type: null as unknown as PropType<any>, default: undefined },
    finalFocus: { type: null as unknown as PropType<any>, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = useTreeSelectInstance()
    const api = instance.api as unknown as TreeSelectApi
    expose({
      get $el() {
        return (
          (instance.options as { popover?: { getPopup(): Element | null } }).popover?.getPopup() ??
          null
        )
      },
    })
    return () => {
      const { onKeydown, onKeyDown, ...rest } = attrs
      const popup = getTreeSelectPopupAttrs(instance, { initialFocus: props.initialFocus })
      return h(
        PopoverPopup as any,
        {
          ...rest,
          initialFocus: popup.initialFocus,
          finalFocus: props.finalFocus,
          onKeydown(event: KeyboardEvent) {
            for (const fn of ([] as unknown[]).concat(onKeydown ?? onKeyDown ?? [])) {
              ;(fn as (event: Event) => void)(event)
            }
            api.popupKeyDown(event)
          },
        },
        slots,
      )
    }
  },
})

const selectItems = (_: unknown, options: TreeOptions) => options.items
const selectEquality = (_: unknown, options: TreeOptions) =>
  options.isItemEqualToValue ?? defaultItemEquality
const selectHasInput = (view: { state: { hasInput: boolean } }) => view.state.hasInput

/**
 * The tree inside the popup, followed by its status region. It takes the value, the expansion
 * and the items from `TreeSelect.Root`. Renders a `<div>` element.
 */
export const TreeSelectTree = /* @__PURE__ */ defineComponent({
  name: 'TreeSelectTree',
  inheritAttrs: false,
  props: {
    ...elementProps,
    id: String,
    className: { type: null as unknown as PropType<unknown>, default: undefined },
    style: { type: null as unknown as PropType<unknown>, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = useTreeSelectInstance()
    const api = instance.api as unknown as TreeSelectApi
    const id = useBaseUiId(() => props.id)
    const hasInput = useSelect(instance, selectHasInput)
    const items = useOption(instance, selectItems)
    const isEqual = useOption(instance, selectEquality)
    const revision = useSelect(instance, selectRevision)
    const rows = useTreeRows(instance, () => items.value)
    provideVirtualizerHost(treeHostOf(instance, 'TreeSelect'), () => {
      void revision.value
      const current = rows.value
      const highlighted = api.controller.getHighlightedValue()
      const index =
        current.length && hasInput.value && highlighted !== undefined
          ? current.findIndex((row) => isEqual.value(row.value, highlighted))
          : -1
      return {
        collection: current as unknown[],
        groups: null,
        activeItem: index === -1 ? null : { index, scroll: false },
        columns: null,
      }
    })
    let element: Element | undefined
    expose({
      get $el() {
        return element ?? null
      },
    })
    const part = usePart(instance, 'tree', 'div', (next) => void (element = next), true)
    const status = usePart(instance, 'treeStatus', 'div')
    return () => [
      part(
        {
          className: props.className,
          style: props.style,
          render: props.render,
          id: id.value,
          ariaLabel: attrs['aria-label'],
          ariaLabelledby: attrs['aria-labelledby'],
        } as never,
        { ...attrs, id: id.value },
        slots.default as never,
      ),
      status({}, {}),
    ]
  },
})

export {
  PopoverArrow as TreeSelectArrow,
  PopoverBackdrop as TreeSelectBackdrop,
  PopoverPortal as TreeSelectPortal,
}

export const TreeSelect = {
  Root: TreeSelectRoot,
  Trigger: TreeSelectTrigger,
  Value: TreeSelectValue,
  Icon: TreeSelectIcon,
  Clear: TreeSelectClear,
  Portal: PopoverPortal,
  Backdrop: PopoverBackdrop,
  Positioner: TreeSelectPositioner,
  Popup: TreeSelectPopup,
  Arrow: PopoverArrow,
  Input: TreeSelectInput,
  Tree: TreeSelectTree,
  Item: TreeItem,
  ItemContent: TreeItemContent,
  ItemToggle: TreeItemToggle,
  ItemIndicator: TreeItemIndicator,
  ItemText: TreeItemText,
  Group: TreeGroup,
  Empty: TreeSelectEmpty,
  Status: TreeSelectStatus,
}
