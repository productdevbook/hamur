import {
  createTextVNode,
  defineComponent,
  getCurrentInstance,
  h,
  inject,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  computed,
  useId,
  watch,
} from 'vue'
import type { ComputedRef, InjectionKey, PropType, VNode } from 'vue'
import { defaultItemEquality } from '@hamur/ui-core'
import type {
  CascaderColumn as CascaderColumnData,
  CascaderLabels,
  ChangeEventDetails,
  FieldRootState,
  TreeCascadeValue,
} from '@hamur/ui-core'
import {
  CASCADER_ICON,
  CASCADER_ITEM_ICON,
  CascaderFieldLink,
  cascaderColumnsOf,
  cascaderPathsOf,
  cascaderPrimitive,
  cascaderTags,
  cascaderTriggerView,
  cascaderValueOf,
  cascaderValueText,
  getCascaderPopupAttrs,
  getCascaderTriggerAttrs,
  isCascaderEmpty,
  warnCascaderPartOutsideRoot,
} from '@hamur/ui-dom/cascader'
import type {
  CascaderApi,
  CascaderHighlightDetails,
  CascaderItemRow,
  CascaderOptions,
  CascaderView,
} from '@hamur/ui-dom/cascader'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { useDirection } from '../direction'
import {
  useBaseUiId,
  useFieldContext,
  useFormContext,
  useLabelableContext,
  useRegisteredLabelId,
} from '../internals'
import { withProps, withState } from '../listbox/lives'
import {
  PopoverArrow,
  PopoverBackdrop,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
} from '../popover'
import { createParts, injectInstance, useOption, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { toFieldLike, toLabelableLike, useSelect } from '../primitive-form'
import type { InputRef } from '../primitive-form'
import { TreeInputs } from '../tree/index'
import type { TreeInputsContext } from '../tree/index'
import { popoverRoot, usePopoverOptions, useTreeValue } from '../tree/shared'
import { elementProps } from '../valuePopup'
import { provideVirtualizerHost, useVirtualizerHost, useVirtualizerItem } from '../virtualizer/host'

export type CascaderRootChangeEventReason = 'item-press' | 'clear-press' | 'form-reset'
export type CascaderRootChangeEventDetails = ChangeEventDetails<CascaderRootChangeEventReason> & {
  /** The pressed item. */
  item: unknown
  /** With `cascade`, what the change checked and unchecked. */
  changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
}
export type CascaderRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'focus-out'
  | 'item-press'
  | 'list-navigation'
  | 'imperative-action'
  | 'none'
export type CascaderRootOpenChangeEventDetails =
  ChangeEventDetails<CascaderRootOpenChangeEventReason>
export type CascaderRootInputValueChangeEventReason = 'input-change' | 'input-clear'
export type CascaderRootInputValueChangeEventDetails =
  ChangeEventDetails<CascaderRootInputValueChangeEventReason>
export type CascaderRootHighlightEventDetails = CascaderHighlightDetails
export type { CascaderColumnData }

export interface CascaderValueState extends FieldRootState {
  /** Whether the cascader is read-only. */
  readOnly: boolean
  /** Whether a value is required. */
  required: boolean
  /** Whether nothing is selected, so the placeholder shows. */
  placeholder: boolean
}
export type CascaderLabelState = FieldRootState
export interface CascaderIconState {
  /** Whether the popup is open. */
  open: boolean
  /** Whether the cascader is disabled. */
  disabled: boolean
}
export interface CascaderClearState {
  /** Whether the cascader is disabled or read-only. */
  disabled: boolean
}
export interface CascaderInputState {
  /** Whether the cascader is disabled. */
  disabled: boolean
  /** Whether the popup is open. */
  open: boolean
}
export interface CascaderColumnsState {
  /** Whether the cascader is disabled. */
  disabled: boolean
  /** Whether several items can be selected. */
  multiple: boolean
  /** Whether the search results are shown in place of the columns. */
  filtering: boolean
  /** Whether there is nothing to show. */
  empty: boolean
}
export interface CascaderColumnState {
  /** The level of the column's items; the results are level 1. */
  level: number
  /** Whether the column holds the search results. */
  results: boolean
  /** Whether the parent's children are loading. */
  loading: boolean
  /** Whether the column has no items. */
  empty: boolean
}
export interface CascaderItemState {
  /** Whether the item is on the open path with its column shown. */
  expanded: boolean
  /** Whether the item is selected (without `cascade`). */
  selected: boolean
  /** Whether the item is checked (with `cascade`). */
  checked: boolean
  /** Whether some of the item's descendants are checked, not all (with `cascade`). */
  indeterminate: boolean
  /** Whether the item is disabled. */
  disabled: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
  /** Whether the item's children are loading. */
  loading: boolean
  /** Whether loading the item's children failed. */
  loadError: boolean
  /** Whether the item has no children. */
  leaf: boolean
  /** The item's level. */
  level: number
  /** Whether the item can be chosen. */
  selectable: boolean
}
export interface CascaderItemTextState {}
export interface CascaderItemIndicatorState {
  /** Whether the item is selected (without `cascade`). */
  selected: boolean
  /** Whether the item is checked (with `cascade`). */
  checked: boolean
  /** Whether some of the item's descendants are checked, not all (with `cascade`). */
  indeterminate: boolean
}
export interface CascaderItemIconState {
  /** Whether the item's column is shown. */
  expanded: boolean
  /** Whether the item's children are loading. */
  loading: boolean
  /** Whether loading the item's children failed. */
  loadError: boolean
}
export interface CascaderEmptyState {}
export interface CascaderStatusState {}

type InputRefProp =
  | ((input: HTMLInputElement | null) => void)
  | { current: HTMLInputElement | null }

const anyProp = <T = any>() =>
  ({ type: null, default: undefined }) as unknown as { type: PropType<T>; default: undefined }

const fnProp = <T>() =>
  ({ type: Function, default: undefined }) as unknown as { type: PropType<T>; default: undefined }

const cascaderApi = (instance: { api: unknown }) => instance.api as CascaderApi

const CascaderPopupKey: InjectionKey<boolean> = Symbol('CascaderPopup')
/** The id of the Columns, which its Columns and Items name their own ids after. */
const CascaderColumnsKey: InjectionKey<ComputedRef<string>> = Symbol('CascaderColumns')
const CascaderColumnKey: InjectionKey<ComputedRef<CascaderColumnData>> = Symbol('CascaderColumn')
const CascaderItemRowKey: InjectionKey<ComputedRef<CascaderItemRow>> = Symbol('CascaderItemRow')

function useCascaderInstance(part: string) {
  const instance = injectInstance(cascaderPrimitive)
  if (!instance) warnCascaderPartOutsideRoot(part)
  return instance
}

const selectRevision = (view: { state: { revision: number } }) => view.state.revision
const selectTriggerView = (state: unknown, options: unknown) => cascaderTriggerView(state, options)
const selectValue = (state: unknown, options: unknown) =>
  cascaderValueOf(state as CascaderView, options as CascaderOptions)
const selectText = (state: unknown, options: unknown) => cascaderValueText(state, options)
const selectPaths = (state: unknown, options: unknown) => cascaderPathsOf(state, options)
const selectEmpty = (state: unknown, options: unknown) => isCascaderEmpty(state, options)
const selectColumns = (state: unknown, options: unknown) => cascaderColumnsOf(state, options)
const selectEquality = (_: unknown, options: CascaderOptions) =>
  options.isItemEqualToValue ?? defaultItemEquality

const nodes = (content: unknown): VNode[] =>
  content == null || content === false
    ? []
    : Array.isArray(content)
      ? (content as VNode[])
      : [typeof content === 'object' ? (content as VNode) : createTextVNode(String(content))]

/**
 * The function child of a part: the named slot, or a default slot passed as a function that
 * declares a parameter. A template compiles every slot through `withCtx`, whose wrapper declares
 * none, so there only the named slot is one; Vue wraps the slot it hands to a part, so the arity
 * is read from the function the consumer passed.
 */
function getTemplate(
  vm: { vnode: { children: unknown } },
  slots: Record<string, ((...args: any[]) => VNode[]) | undefined>,
  name: string,
) {
  const rawSlots = vm.vnode.children as { default?: (...args: unknown[]) => unknown } | null
  const rawSlot = rawSlots && typeof rawSlots === 'object' ? rawSlots.default : undefined
  return slots[name] ?? (typeof rawSlot === 'function' && rawSlot.length > 0 ? slots.default : null)
}

/**
 * The Root is the Popover's Root around the primitive's, which is the Field's control (the Trigger,
 * inline the highlighted item, is its element) and renders the hidden inputs after its children.
 * After each commit the controller loads, enters and focuses what the highlight asks for.
 */
const cascaderCapability: RootCapability<{
  id?: string | undefined
  inputRef?: InputRef | undefined
}> = {
  props: {
    id: { type: String, default: undefined },
    inputRef: { type: [Object, Function] as PropType<InputRef>, default: undefined },
  },
  warnOutside: warnCascaderPartOutsideRoot,
  before() {
    const popover = usePopoverOptions()
    const direction = useDirection()
    return () => ({ ...popover(), direction: direction.value })
  },
  setup(instance, props) {
    const field = useFieldContext()
    const form = useFormContext()
    const labelable = toLabelableLike(useLabelableContext())
    const api = cascaderApi(instance)
    const link = new CascaderFieldLink(instance)
    const id = useBaseUiId(() => props.id as string | undefined)
    const value = useTreeValue(instance)
    const revision = useSelect(instance, selectRevision)
    const inputValue = useSelect(instance, (view) => view.state.inputValue)
    const hasInput = useSelect(instance, (view) => view.state.hasInput)
    const open = useOption(instance, (_state, options) => options.open)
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
    const sync = () => {
      if (latest) link.sync(latest)
      api.sync()
    }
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
      focus() {
        const { trigger } = (instance.state as unknown as CascaderView).box
        if (trigger) trigger.focus()
        else api.controller.focusHighlighted()
      },
    }
    return {
      attrs(rest) {
        void [value.value, revision.value, inputValue.value, hasInput.value, open.value]
        latest = input()
        link.write(latest)
        return rest
      },
      after: () => [h(TreeInputs, { instance, context })],
    }
  },
}

const Inner = createParts(cascaderPrimitive, {} as never, cascaderCapability).Root

/**
 * Groups all parts of the cascader: a trigger that opens columns of a hierarchy in a popup, or the
 * columns alone. Doesn't render its own HTML element, only the form inputs.
 */
export const CascaderRoot = /* @__PURE__ */ defineComponent({
  name: 'CascaderRoot',
  inheritAttrs: false,
  props: {
    /** The id of the field control, for the hidden input. */
    id: String,
    /** The items of the first column. */
    items: { type: Array as PropType<readonly any[]>, default: undefined },
    /**
     * The children of an item: an array (a parent), `null` (a parent not loaded) or `undefined`
     * (a leaf).
     */
    getItemChildren: fnProp<(item: any) => readonly any[] | null | undefined>(),
    /** The selected item, or items with `multiple`. Use when controlled. */
    value: anyProp(),
    /** The selected item, or items with `multiple`, when initially rendered. */
    defaultValue: anyProp(),
    /** Whether several items can be selected. The popup stays open after a choice. @default false */
    multiple: { type: Boolean, default: false },
    /** With `multiple`: checking an item checks its enabled descendants. @default false */
    cascade: { type: Boolean, default: false },
    /** What the value holds under `cascade`: `'all'`, `'parents'` or `'leaves'`. @default 'all' */
    cascadeValue: {
      type: String as PropType<TreeCascadeValue>,
      default: 'all',
    },
    /** Whether the last selected item of a `multiple` cascader cannot be deselected. @default false */
    disallowEmptySelection: {
      type: Boolean,
      default: false,
    },
    /** Whether parents can be chosen as well as leaves. @default false */
    allowParentSelection: {
      type: Boolean,
      default: false,
    },
    /** Whether an item can be chosen. When given, it decides alone. */
    isItemSelectable: fnProp<(item: any) => boolean>(),
    /** Whether an item is disabled; its descendants are too. */
    isItemDisabled: fnProp<(item: any) => boolean>(),
    /** Converts an item to its text: ItemText, typeahead, the path text and values not in the data. */
    itemToStringLabel: fnProp<(item: any) => string>(),
    /** Converts an item to a string for form submission. */
    itemToStringValue: fnProp<(item: any) => string>(),
    /** Custom comparison logic used to determine if an item matches the value. */
    isItemEqualToValue: {
      type: Function as PropType<(itemValue: any, value: any) => boolean>,
      default: defaultItemEquality,
    },
    /** Called when the highlight lands on a parent whose children are `null`. */
    loadChildren:
      fnProp<(item: any, options: { signal: AbortSignal }) => Promise<readonly any[] | void>>(),
    /** The highlighted item, which decides the open path. Use when controlled. */
    highlightedValue: anyProp(),
    /** Whether resting the pointer on an item moves the highlight there. @default false */
    expandOnHover: { type: Boolean, default: false },
    /** How long the pointer rests on an item before it is highlighted, in milliseconds. @default 100 */
    expandDelay: { type: Number, default: 100 },
    /**
     * Whether Down on the last item of a column moves to the first, and Up on the first to the last.
     * @default false
     */
    loopFocus: { type: Boolean, default: false },
    /** The text between the items of a path. @default ' / ' */
    separator: { type: String, default: ' / ' },
    /** The text of `Cascader.Input`. Use when controlled. */
    inputValue: { type: String, default: undefined },
    /** The text of `Cascader.Input` when initially rendered. */
    defaultInputValue: { type: String, default: '' },
    /**
     * Whether an item matches the query: it receives the item, the query and a function that gives
     * an item's path text. By default, a locale-aware, case and diacritic insensitive "contains".
     * `null` leaves filtering to the app.
     */
    filter: {
      type: Function as PropType<
        ((item: any, query: string, itemToString: (item: any) => string) => boolean) | null
      >,
      default: undefined,
    },
    /** The results to show while there is a query, in place of filtering. */
    filteredItems: { type: Array as PropType<readonly any[]>, default: undefined },
    /** Whether the app renders only the visible items of each column. @default false */
    virtualized: { type: Boolean, default: false },
    /** Whether the popup is open. Use when controlled. */
    open: { type: Boolean, default: undefined },
    /** Whether the popup is initially open. @default false */
    defaultOpen: { type: Boolean, default: false },
    /** A ref to imperative actions. */
    actionsRef: { type: Object as PropType<{ current: unknown }>, default: undefined },
    /** Whether the rest of the page is inert while the popup is open. @default true */
    modal: {
      type: [Boolean, String] as PropType<boolean | 'trap-focus'>,
      default: true,
    },
    /** Whether the component should ignore user interaction. @default false */
    disabled: { type: Boolean, default: false },
    /** Whether the user should be unable to change the value. The popup still opens. @default false */
    readOnly: { type: Boolean, default: false },
    /** Whether the user must choose a value before submitting a form. @default false */
    required: { type: Boolean, default: false },
    /** Identifies the field when a form is submitted. */
    name: String,
    /** Identifies the form that owns the hidden inputs. */
    form: String,
    /** A ref to access the hidden input element. */
    inputRef: { type: [Object, Function] as PropType<InputRefProp>, default: undefined },
    /** The texts of the status region. */
    labels: { type: Object as PropType<Partial<CascaderLabels>>, default: undefined },
    /** Called when the value changes. */
    onValueChange: fnProp<(value: any, details: CascaderRootChangeEventDetails) => void>(),
    /** Called when the popup opens or closes. */
    onOpenChange: fnProp<(open: boolean, details: CascaderRootOpenChangeEventDetails) => void>(),
    /** Called after any animations complete when the popup opens or closes. */
    onOpenChangeComplete: fnProp<(open: boolean) => void>(),
    /** Called when the text of `Cascader.Input` changes. */
    onInputValueChange:
      fnProp<(value: string, details: CascaderRootInputValueChangeEventDetails) => void>(),
    /** Called when `loadChildren` rejects. */
    onLoadChildrenError: fnProp<(item: any, error: unknown) => void>(),
    /** Called when the highlight moves. */
    onHighlightChange: fnProp<(value: any) => void>(),
    /**
     * Virtualized only: called when the highlight moves, with the item's index and level, so the
     * app can scroll a row that is not mounted into its column.
     */
    onItemHighlighted: fnProp<(item: any, details: CascaderRootHighlightEventDetails) => void>(),
  },
  setup(props, { attrs, slots }) {
    return popoverRoot(cascaderPrimitive, Inner, props, attrs, slots)
  },
})

/** The Label names the Trigger with its id (the slot's press focuses the Trigger). */
const labelLife: PartLife = (instance, props, attrs) => {
  const labelable = useLabelableContext()
  const api = cascaderApi(instance)
  const id = useRegisteredLabelId(
    () => props.id as string | undefined,
    (update) => {
      labelable.labelId.value = update(labelable.labelId.value)
      api.setLabelId(update((instance.state as unknown as CascaderView).labelId))
    },
  )
  return {
    get attrs() {
      return { ...attrs, id: id.value }
    },
  }
}

/** The Value shows the path of each value; its slot is called with the value and its paths. */
const valueLife: PartLife<{}, { default?: (value: any, paths: any[][]) => VNode[] }> = (
  instance,
  props,
  attrs,
) => {
  const generated = useBaseUiId(() => undefined)
  const value = useOption(instance, selectValue)
  const paths = useOption(instance, selectPaths)
  const text = useOption(instance, selectText)
  const empty = useOption(instance, selectEmpty)
  const revision = useSelect(instance, selectRevision)
  return {
    props: withProps(props, { id: () => (attrs.id as string | undefined) ?? generated.value }),
    children: (slot) =>
      slot
        ? () =>
            (slot as unknown as (value: unknown, paths: unknown) => VNode[])(
              value.value,
              paths.value,
            )
        : () => {
            void revision.value
            return nodes(empty.value ? props.placeholder : text.value)
          },
  }
}

const iconLife: PartLife = () => ({
  children: (slot) =>
    (slot ? withState(slot as never) : () => [createTextVNode(CASCADER_ICON)]) as never,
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

/** The Input knows whether it is in the Popup, where it points into the columns only while open. */
const inputLife: PartLife = (_instance, props) => {
  const inPopup = inject(CascaderPopupKey, false)
  return { props: withProps(props, { inPopup: () => inPopup }) }
}

const rowOf = () => inject(CascaderItemRowKey, undefined)

/** An Item: its own key and id, the Column it is in and the row its parts read. */
const itemLife: PartLife = (_instance, props, attrs) => {
  const key = useId()
  const generated = `base-ui-${useId()}`
  const column = inject(CascaderColumnKey, undefined)
  const treeId = inject(CascaderColumnsKey, undefined)
  useVirtualizerItem()
  provide(
    CascaderItemRowKey,
    computed<CascaderItemRow>(() => ({ value: props.value, column: column?.value })),
  )
  return {
    props: withProps(props, {
      partKey: () => key,
      id: () => (attrs.id as string | undefined) ?? generated,
      column: () => column?.value,
      treeId: () => treeId?.value,
    }),
    children: (slot) => slot && (withState(slot as never) as never),
  }
}

/** A part placed in an Item: its own key and the Item's row. */
const itemPartLife =
  (children?: PartLife): PartLife =>
  (instance, props, attrs, element, expose) => {
    const row = rowOf()
    const key = useId()
    const life = children?.(instance, props, attrs, element, expose)
    return {
      ...life,
      props: withProps(props, { partKey: () => key, row: () => row?.value }),
    }
  }

const itemTextLife: PartLife = (instance, props, attrs, element, expose) => {
  const revision = useSelect(instance, selectRevision)
  const row = rowOf()
  const life = itemPartLife()(instance, props, attrs, element, expose)!
  return {
    ...life,
    children: (slot) =>
      slot ??
      (() => {
        void revision.value
        return nodes(
          row
            ? cascaderApi(instance).controller.getItemText(
                row.value.value,
                Boolean(row.value.column?.results),
              )
            : null,
        )
      }),
  }
}

const itemIconLife: PartLife = (instance, props, attrs, element, expose) => ({
  ...itemPartLife()(instance, props, attrs, element, expose),
  children: (slot) =>
    (slot ? withState(slot as never) : () => [createTextVNode(CASCADER_ITEM_ICON)]) as never,
})

const itemIndicatorLife: PartLife = (instance, props, attrs, element, expose) => ({
  ...itemPartLife()(instance, props, attrs, element, expose),
  children: (slot) => slot && (withState(slot as never) as never),
})

const parts = createParts(
  cascaderPrimitive,
  {
    label: cascaderTags.label,
    value: cascaderTags.value,
    icon: cascaderTags.icon,
    clear: cascaderTags.clear,
    input: cascaderTags.input,
    item: cascaderTags.item,
    itemText: cascaderTags.itemText,
    itemIndicator: cascaderTags.itemIndicator,
    itemIcon: cascaderTags.itemIcon,
    empty: cascaderTags.empty,
    status: cascaderTags.status,
  },
  cascaderCapability,
  {
    label: labelLife,
    value: valueLife,
    icon: iconLife,
    clear: clearLife,
    input: inputLife,
    item: itemLife,
    itemText: itemTextLife,
    itemIndicator: itemIndicatorLife,
    itemIcon: itemIconLife,
  },
  // Outside a Root the Status is a plain region, as before; the other parts warn and render nothing.
  ['status'],
)

/** Names the trigger; a press on it focuses the trigger. Renders a `<div>` element. */
export const CascaderLabel = parts.Label

/**
 * A button that opens the popup and shows the value. It is a `combobox` whose popup is a `tree`.
 * Renders a `<button>` element.
 */
export const CascaderTrigger = /* @__PURE__ */ defineComponent({
  name: 'CascaderTrigger',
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
    const instance = useCascaderInstance('Trigger')
    if (!instance) return () => null
    const api = cascaderApi(instance)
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
      const { disabled, ...own } = getCascaderTriggerAttrs(instance, { disabled: props.disabled })
      return h(
        PopoverTrigger as any,
        {
          // The author's listeners run after the cascader's, as before.
          ...mergeProps(
            {
              ...own,
              onKeydown: (event: KeyboardEvent) => api.triggerKeyDown(event, props.disabled),
              onFocus: () => api.triggerFocus(),
              onBlur: (event: FocusEvent) => api.triggerBlur(event),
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

/**
 * The text of the value: each value's path, joined by the `separator`. The default slot, when
 * given, is called with the value and its paths (one array per selected value, root first).
 * Renders a `<span>` element.
 */
export const CascaderValue = parts.Value

/**
 * An icon that shows the trigger opens a popup. Hidden from assistive technology.
 * Renders a `<span>` element.
 */
export const CascaderIcon = parts.Icon

/**
 * Empties the value. Place it outside the trigger. Renders nothing while the value is empty.
 * Renders a `<button>` element.
 */
export const CascaderClear = parts.Clear

/** Positions the popup against the trigger; it moves as columns are added. Renders a `<div>` element. */
export const CascaderPositioner = /* @__PURE__ */ defineComponent({
  name: 'CascaderPositioner',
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
 * The container of the columns and the optional Input. Focus moves to the Input, else to the
 * highlighted item, when it opens, and returns to the trigger when it closes.
 * Renders a `<div>` element.
 */
export const CascaderPopup = /* @__PURE__ */ defineComponent({
  name: 'CascaderPopup',
  inheritAttrs: false,
  props: {
    initialFocus: { type: null as unknown as PropType<any>, default: undefined },
    finalFocus: { type: null as unknown as PropType<any>, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = useCascaderInstance('Popup')
    if (!instance) return () => null
    const api = cascaderApi(instance)
    provide(CascaderPopupKey, true)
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
      const popup = getCascaderPopupAttrs(instance, { initialFocus: props.initialFocus })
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

/**
 * A text input that searches the cascader's paths. It keeps focus while the keys move the
 * highlight through the columns, named by `aria-activedescendant`. Renders an `<input>` element.
 */
export const CascaderInput = parts.Input

/**
 * The tree: the columns of the open path side by side, or the search results, followed by its
 * status region. Without `Cascader.Popup` around it, it is the control itself. The `column` slot
 * (or a default slot function) renders each column. Renders a `<div>` element.
 */
export const CascaderColumns = /* @__PURE__ */ defineComponent({
  name: 'CascaderColumns',
  inheritAttrs: false,
  props: {
    ...elementProps,
    id: String,
  },
  setup(props, { attrs, slots, expose }) {
    const vm = getCurrentInstance()!
    const instance = useCascaderInstance('Columns')
    if (!instance) return () => null
    const inPopup = inject(CascaderPopupKey, false)
    const id = useBaseUiId(() => props.id)
    const columns = useOption(instance, selectColumns)
    provide(CascaderColumnsKey, id)
    let element: Element | undefined
    expose({
      get $el() {
        return element ?? null
      },
    })
    const part = usePart(instance, 'columns', 'div', (next) => void (element = next), true)
    const status = usePart(instance, 'columnsStatus', 'div')
    return () => {
      const template = getTemplate(vm, slots as never, 'column')
      return [
        part(
          {
            render: props.render,
            style: attrs.style,
            id: id.value,
            ariaLabel: attrs['aria-label'],
            ariaLabelledby: attrs['aria-labelledby'],
            inPopup,
          } as never,
          { ...attrs, id: id.value },
          (template
            ? () => columns.value.flatMap((column) => template(column))
            : slots.default) as never,
        ),
        status({}, {}),
      ]
    }
  },
})

/**
 * One column: the first level, the children of an item on the open path, or the search results.
 * The `item` slot (or a default slot function) renders each item. Renders a `<div>` element.
 */
export const CascaderColumn = /* @__PURE__ */ defineComponent({
  name: 'CascaderColumn',
  inheritAttrs: false,
  props: {
    ...elementProps,
    /** The column to render, as `Cascader.Columns` hands it over. */
    column: { type: Object as PropType<CascaderColumnData>, required: true },
  },
  setup(props, { attrs, slots }) {
    const vm = getCurrentInstance()!
    const instance = useCascaderInstance('Column')
    if (!instance) return () => null
    const api = cascaderApi(instance)
    const treeId = inject(CascaderColumnsKey, undefined)
    const key = useId()
    const column = computed(() => props.column)
    provide(CascaderColumnKey, column)
    const revision = useSelect(instance, selectRevision)
    const isEqual = useOption(instance, selectEquality)
    const virtualizer = useVirtualizerHost({ componentName: 'Cascader', itemAria: 'set' })
    const level = computed(() => (column.value.results ? 1 : column.value.level))
    let removeColumn: (() => void) | undefined
    let addedLevel: number | null = null
    const addColumn = () => {
      if (addedLevel === level.value) return
      removeColumn?.()
      addedLevel = level.value
      removeColumn = api.columns.add(level.value, virtualizer.registry)
    }
    onMounted(addColumn)
    onUpdated(addColumn)
    onBeforeUnmount(() => removeColumn?.())
    provideVirtualizerHost(virtualizer.host, () => {
      void revision.value
      const { items } = column.value
      const highlighted = api.controller.getHighlightedValue()
      const index =
        virtualizer.active.value && highlighted !== undefined
          ? items.findIndex((item) => isEqual.value(item, highlighted))
          : -1
      return {
        collection: items,
        groups: null,
        activeItem: index === -1 ? null : { index, scroll: false },
        columns: null,
      }
    })
    const part = usePart(instance, 'column', 'div')
    return () => {
      const template = getTemplate(vm, slots as never, 'item')
      return part(
        {
          render: props.render,
          style: attrs.style,
          partKey: key,
          column: props.column,
          treeId: treeId?.value,
        } as never,
        attrs,
        (template
          ? () => props.column.items.flatMap((item, index) => template(item, index))
          : slots.default) as never,
      )
    }
  },
})

/**
 * An item of a column. A parent's press opens its column; a selectable item's press chooses it.
 * Renders a `<div>` element.
 */
export const CascaderItem = parts.Item

/** The item's text: its label, or its path in the search results. Renders a `<span>` element. */
export const CascaderItemText = parts.ItemText

/**
 * Shows whether the item is selected or checked. A press toggles the item with `multiple`.
 * Renders a `<span>` element.
 */
export const CascaderItemIndicator = parts.ItemIndicator

/**
 * A parent's chevron, rendered for parents only. Hidden from assistive technology.
 * Renders a `<span>` element.
 */
export const CascaderItemIcon = parts.ItemIcon

/**
 * Content shown while the search has no results, or the first column has no items. Renders
 * nothing otherwise. Renders a `<div>` element.
 */
export const CascaderEmpty = parts.Empty

/**
 * A polite status region for the app's text, such as the number of results.
 * Renders a `<div>` element.
 */
export const CascaderStatus = parts.Status

export {
  PopoverArrow as CascaderArrow,
  PopoverBackdrop as CascaderBackdrop,
  PopoverPortal as CascaderPortal,
}

export const Cascader = {
  Root: CascaderRoot,
  Label: CascaderLabel,
  Trigger: CascaderTrigger,
  Value: CascaderValue,
  Icon: CascaderIcon,
  Clear: CascaderClear,
  Portal: PopoverPortal,
  Backdrop: PopoverBackdrop,
  Positioner: CascaderPositioner,
  Popup: CascaderPopup,
  Arrow: PopoverArrow,
  Input: CascaderInput,
  Columns: CascaderColumns,
  Column: CascaderColumn,
  Item: CascaderItem,
  ItemText: CascaderItemText,
  ItemIndicator: CascaderItemIndicator,
  ItemIcon: CascaderItemIcon,
  Empty: CascaderEmpty,
  Status: CascaderStatus,
}
