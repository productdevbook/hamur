import { Fragment, computed, createTextVNode, defineComponent, h, inject, provide } from 'vue'
import type { ComputedRef, InjectionKey, PropType, VNode } from 'vue'
import {
  getDefaultLabelId,
  hasNullItemLabel,
  hasSelectedValue,
  resolveSelectedLabel,
  resolveSelectedLabels,
} from '@hamur/ui-core'
import {
  isSelectItemSelected,
  selectIconGlyph,
  selectPrimitive,
  selectTags,
  selectValueOf,
} from '@hamur/ui-dom/select'
import { useLabelableContext, useLabelableId, useRegisteredLabelId } from '../internals'
import { listSeparator, useMountTransition } from '../valuePopup'
import { handlersOf, injectInstance, useOption } from '../primitive'
import type { PartLife } from '../primitive'
import { popupRootContext } from '../primitive-popup'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import type { PopupRootStore } from '../primitive-popup'
import { useSelect } from '../primitive-form'
import type { AnchorPositioning } from '../positionerProps'
import {
  boundedSlot,
  listGroupLabelLife,
  listGroupLife,
  listIndicatorLife,
  listItemLife,
  listItemTextLife,
  withProps,
  withState,
} from '../listbox/lives'
import { createStyleApplier } from '../style'
import { selectRoot, useSelectIds } from './root'
import { enableActions } from '@hamur/ui-core/action'

enableActions()

export { selectors } from './store'
export type { SelectState, SelectStoreContext } from './store'

export interface SelectChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface SelectOpenChangeEventDetails extends SelectChangeEventDetails {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose(): void
}

export interface SelectPositionerContext {
  positioning: AnchorPositioning
  side: ComputedRef<string>
  alignItemWithTriggerActive: ComputedRef<boolean>
  setControlledAlignItemWithTrigger(value: boolean): void
  scrollUpArrowRef: { current: HTMLElement | null }
  scrollDownArrowRef: { current: HTMLElement | null }
}

/** What a reader outside the parts sees of the root: its state, `setOpen` and the store's context. */
export type SelectStore = PopupRootStore<unknown> & {
  readonly state: { id: string | undefined; modal: boolean; disabled: boolean; open: boolean }
}

const rootStore = popupRootContext(selectPrimitive, 'Select')
const stateOf = (view: { state: unknown; options: unknown }) => {
  const options = view.options as Record<string, any>
  return {
    id: options.id as string | undefined,
    modal: (options.modal ?? true) as boolean,
    disabled: Boolean(options.disabled),
    open: Boolean((view.state as { open?: boolean }).open),
  }
}
const stores = new WeakMap<object, SelectStore>()

/** The root as the components composing the parts keep it. */
export function useSelectRootContext(): SelectStore {
  const base = rootStore()
  const instance = injectInstance(selectPrimitive)!
  let store = stores.get(instance)
  if (!store) {
    store = Object.create(base, {
      state: { get: () => ({ ...base.state, ...stateOf(instance) }) },
      subscribe: {
        value(listener: (state: ReturnType<typeof stateOf>) => void) {
          let first = true
          return instance.watch((tracker) => {
            const state = stateOf(instance.view(tracker))
            if (first) first = false
            else listener(state)
          })
        },
      },
    }) as SelectStore
    stores.set(instance, store)
  }
  return store
}

const hasOf = (instance: { state: unknown; options: unknown }) =>
  useOption(instance as never, (state: any, options: any) => ({
    value: selectValueOf(state, options),
    items: options.items,
    itemToStringLabel: options.itemToStringLabel,
    itemToStringValue: options.itemToStringValue,
    multiple: Boolean(options.multiple),
  }))

function multipleLabels(values: unknown[], items: unknown, itemToStringLabel: unknown) {
  return resolveSelectedLabels(values as never, items as never, itemToStringLabel as never).reduce<
    unknown[]
  >((all, label, index) => {
    if (index > 0) all.push(', ')
    all.push(h(Fragment, { key: index }, [label as never]))
    return all
  }, [])
}

/** The text of the selected item, a placeholder while there is none, or the slot given the value. */
const valueLife: PartLife<{}, { default?: (value: any) => VNode[] }> = (instance, props) => {
  const view = hasOf(instance)
  return {
    children: (slot) => () => {
      const { value, items, itemToStringLabel, itemToStringValue, multiple } = view.value
      if (slot) return (slot as unknown as (value: unknown) => VNode[])(value)
      const filled = hasSelectedValue(value, multiple ? 'multiple' : 'single', itemToStringValue)
      if (!filled && props.placeholder != null && !hasNullItemLabel(items as never)) {
        return props.placeholder as never
      }
      return (
        Array.isArray(value)
          ? multipleLabels(value, items, itemToStringLabel)
          : resolveSelectedLabel(value, items as never, itemToStringLabel as never)
      ) as never
    },
  }
}
valueLife.props = { placeholder: { type: null, default: undefined } }

const iconLife: PartLife = () => ({
  children: (slot) => (slot ? withState(slot) : () => [createTextVNode(selectIconGlyph)]),
})

/** The label names the trigger: it registers its id with the root and its Field, and focuses the control. */
const labelLife: PartLife = (_instance, _props, attrs) => {
  const ids = useSelectIds()!
  const labelable = useLabelableContext()
  const id = useRegisteredLabelId(
    () => getDefaultLabelId(ids.id.value),
    (update) => {
      labelable.labelId.value = update(labelable.labelId.value)
      ids.labelId.value = update(ids.labelId.value)
    },
  )
  const interact = (event: MouseEvent) => {
    const target = (event.composedPath()[0] ?? event.target) as HTMLElement | null
    if (target?.closest?.('button,input,select,textarea')) return
    // Prevent text selection when double clicking label.
    if (!event.defaultPrevented && event.detail > 1) event.preventDefault()
    const controlId = labelable.controlId.value ?? ids.id.value
    if (!controlId) return
    const root = (event.currentTarget as Element).getRootNode() as Document | ShadowRoot
    const control = root.getElementById?.(controlId) ?? document.getElementById(controlId)
    if (control instanceof HTMLElement) control.focus({ focusVisible: true } as FocusOptions)
  }
  return {
    get attrs() {
      const { id: _id, ...rest } = attrs
      return {
        ...rest,
        id: id.value,
        onClick: [...handlersOf(rest, 'click'), interact],
        onPointerdown: [
          ...handlersOf(rest, 'pointerdown'),
          (event: PointerEvent) => event.preventDefault(),
        ],
      }
    },
  }
}

const triggerLife: PartLife = (_instance, props, attrs) => {
  useLabelableId({ id: () => props.id as string | undefined })
  const ids = useSelectIds()!
  return {
    get attrs() {
      return { ...attrs, id: (props.id as string | undefined) ?? ids.id.value }
    },
  }
}

const selectedOf = (instance: { state: unknown; options: unknown }) => (value: () => unknown) => {
  const selected = useSelect(instance as never, (view) =>
    isSelectItemSelected(view.state, view.options, value()),
  )
  return computed(() => selected.value)
}

const ScrollDirectionKey: InjectionKey<'up' | 'down'> = Symbol('SelectScrollDirection')

/** A scroll arrow stays mounted until its exit animation ends; its direction is its wrapper's. */
const listLife: PartLife = () => {
  const bounded = boundedSlot()
  return { children: (slot) => bounded(slot as never) as never }
}

const scrollArrowLife: PartLife = (instance, props, _attrs, element) => {
  const direction = inject(ScrollDirectionKey, 'up')
  const visible = useSelect(instance, (view) =>
    direction === 'up' ? view.state.scrollUp : view.state.scrollDown,
  )
  const { mounted, transitionStatus } = useMountTransition(
    () => Boolean(visible.value),
    () => (element() as HTMLElement | undefined) ?? null,
  )
  return {
    props: withProps(props, {
      keepMounted: () => Boolean(props.keepMounted) || mounted.value,
      transitionStatus: () => transitionStatus.value,
    }),
    children: (slot) =>
      slot ? withState(slot) : () => [createTextVNode(direction === 'up' ? '▲' : '▼')],
  }
}

const parts = anchoredPopupParts(
  selectPrimitive,
  selectTags,
  'Select',
  {},
  {
    capability: selectRoot,
    bounded: true,
    lives: {
      label: labelLife,
      trigger: triggerLife,
      value: valueLife,
      icon: iconLife,
      item: listItemLife(true),
      itemText: listItemTextLife('Select'),
      itemIndicator: (instance, props, attrs, element, expose) =>
        listIndicatorLife('Select', selectedOf(instance))(instance, props, attrs, element, expose),
      list: listLife,
      group: listGroupLife,
      groupLabel: listGroupLabelLife('Select'),
      scrollUpArrow: scrollArrowLife,
      scrollDownArrow: scrollArrowLife,
      positioner: (_instance, _props, _attrs, element) => ({
        style: createStyleApplier(() => element() as HTMLElement | null),
      }),
    },
  },
)

type SelectRootProps<Value> = Omit<
  InstanceType<typeof parts.Root>['$props'],
  'value' | 'defaultValue' | 'onValueChange'
> & {
  value?: Value | null | undefined
  defaultValue?: Value | null | undefined
  onValueChange?: ((value: Value | null, eventDetails: SelectChangeEventDetails) => void) | undefined
}

/** Generic in the type of its value, taken from `value` or `defaultValue`. */
export const SelectRoot = parts.Root as unknown as new <Value = unknown>(
  props: SelectRootProps<Value>,
) => {
  $props: SelectRootProps<Value>
  $slots: InstanceType<typeof parts.Root>['$slots']
}
export const SelectLabel = parts.Label
export const SelectTrigger = parts.Trigger
export const SelectValue = parts.Value
export const SelectIcon = parts.Icon
export const SelectPortal = parts.Portal
export const SelectBackdrop = parts.Backdrop
export const SelectPositioner = parts.Positioner
export const SelectPopup = parts.Popup
export const SelectArrow = parts.Arrow
export const SelectList = parts.List
export const SelectGroup = parts.Group
export const SelectGroupLabel = parts.GroupLabel
/**
 * A separator between items: the `separator` slot of the Select it is in, a plain element outside
 * one. Renders a `<div>` element.
 */
export const SelectSeparator = listSeparator(
  'SelectSeparator',
  selectPrimitive,
  () => parts.Separator,
)
export const SelectItem = parts.Item
export const SelectItemText = parts.ItemText
export const SelectItemIndicator = parts.ItemIndicator

const scrollArrow = (direction: 'up' | 'down') =>
  defineComponent({
    name: direction === 'up' ? 'SelectScrollUpArrow' : 'SelectScrollDownArrow',
    inheritAttrs: false,
    props: {
      keepMounted: { type: Boolean, default: false },
      render: { type: null as unknown as PropType<unknown>, default: undefined },
    },
    setup(props, { attrs, slots }) {
      provide(ScrollDirectionKey, direction)
      return () =>
        h(
          direction === 'up' ? parts.ScrollUpArrow : parts.ScrollDownArrow,
          { ...attrs, keepMounted: props.keepMounted, render: props.render },
          slots,
        )
    },
  })

/** An element that scrolls the select popup up when hovered. Does not render with touch input. */
export const SelectScrollUpArrow = scrollArrow('up')

/** An element that scrolls the select popup down when hovered. Does not render with touch input. */
export const SelectScrollDownArrow = scrollArrow('down')

export const Select: {
  Root: typeof SelectRoot
  Label: typeof SelectLabel
  Trigger: typeof SelectTrigger
  Value: typeof SelectValue
  Icon: typeof SelectIcon
  Portal: typeof SelectPortal
  Backdrop: typeof SelectBackdrop
  Positioner: typeof SelectPositioner
  Popup: typeof SelectPopup
  Arrow: typeof SelectArrow
  List: typeof SelectList
  Item: typeof SelectItem
  ItemText: typeof SelectItemText
  ItemIndicator: typeof SelectItemIndicator
  ScrollUpArrow: typeof SelectScrollUpArrow
  ScrollDownArrow: typeof SelectScrollDownArrow
  Group: typeof SelectGroup
  GroupLabel: typeof SelectGroupLabel
  Separator: typeof SelectSeparator
} = {
  Root: SelectRoot,
  Label: SelectLabel,
  Trigger: SelectTrigger,
  Value: SelectValue,
  Icon: SelectIcon,
  Portal: SelectPortal,
  Backdrop: SelectBackdrop,
  Positioner: SelectPositioner,
  Popup: SelectPopup,
  Arrow: SelectArrow,
  List: SelectList,
  Item: SelectItem,
  ItemText: SelectItemText,
  ItemIndicator: SelectItemIndicator,
  ScrollUpArrow: SelectScrollUpArrow,
  ScrollDownArrow: SelectScrollDownArrow,
  Group: SelectGroup,
  GroupLabel: SelectGroupLabel,
  Separator: SelectSeparator,
}

export const SelectSeparatorDataAttributes = { orientation: 'data-orientation' } as const
