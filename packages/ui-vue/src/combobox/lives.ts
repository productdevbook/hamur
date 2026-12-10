import {
  Fragment,
  computed,
  createTextVNode,
  defineComponent,
  getCurrentInstance,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  useId,
} from 'vue'
import type { InjectionKey, PropType, VNode } from 'vue'
import { error } from '@hamur/ui-utils/error'
import {
  getDefaultLabelId,
  hasComboboxValue,
  hasNullItemLabel,
  resolveSelectedLabel,
  resolveSelectedLabels,
} from '@hamur/ui-core'
import {
  comboboxKind,
  comboboxPrimitive,
  isComboboxValueSelected,
} from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { markInitialLiveRegionText } from '@hamur/ui-dom/popups/filterDropdown'
import {
  FieldKey,
  defaultFieldContext,
  useFieldContext,
  useBaseUiId,
  useLabelableContext,
  useLabelableId,
  useRegisteredLabelId,
} from '../internals'
import { useMountTransition } from '../valuePopup'
import { injectInstance, useOption, useSelect as useState } from '../primitive'
import type { PartLife } from '../primitive'
import { WithinKey } from '../primitive-popup'
import { useSelect } from '../primitive-form'
import { isServerRendering } from '../server'
import {
  boundedSlot,
  listGroupLabelLife,
  listGroupLife,
  listIndicatorLife,
  listItemLife,
  withId,
  withProps,
  withState,
} from '../listbox/lives'

type Props = Record<string, any>
type Slot = (arg: any) => VNode[]

const RowKey: InjectionKey<true> = Symbol('ComboboxRow')
const ChipKey: InjectionKey<true> = Symbol('ComboboxChip')
const GroupItemsKey: InjectionKey<() => readonly any[] | undefined> = Symbol('ComboboxGroupItems')
const MISSING =
  'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.'

export const rootInstance = () => {
  const instance = injectInstance(comboboxPrimitive)
  if (!instance) throw new Error(MISSING)
  return instance
}

/** `life` with a key of its own for the part: parts that share a slot would share one instance. */
const keyed = (life?: PartLife): PartLife => {
  const wrapped: PartLife = (instance, props, attrs, element, expose) => {
    const key = useId()
    const made = life?.(instance, props, attrs, element, expose) ?? {}
    return Object.create(made, {
      props: { value: withProps(made.props ?? props, { partKey: () => key }) },
    })
  }
  wrapped.props = life?.props
  return wrapped
}

/** The default slot given the state, as members of its argument too. */
export const stateLife: PartLife = () => ({ children: (slot) => slot && withState(slot) })

export const itemLife = keyed((instance, props, attrs, element, expose) => {
  const base = listItemLife(true)(instance, props, attrs, element, expose)!
  const isRow = inject(RowKey, false)
  return Object.create(base, { props: { value: withProps(base.props!, { isRow: () => isRow }) } })
})

const selectedOf = (instance: Parameters<PartLife>[0]) => (value: () => unknown) => {
  const selected = useSelect(instance, (view) =>
    isComboboxValueSelected(view.state, view.options, value()),
  )
  return computed(() => selected.value)
}

export const indicatorLife: PartLife = (instance, props, attrs, element, expose) =>
  listIndicatorLife('Combobox', selectedOf(instance))(instance, props, attrs, element, expose)

export const groupLife: PartLife = keyed((instance, props, attrs, element, expose) => {
  provide(GroupItemsKey, () => props.items as readonly any[] | undefined)
  return listGroupLife(instance, props, attrs, element, expose)
})
export const groupLabelLife = keyed(listGroupLabelLife('Combobox'))

export const separatorLife = keyed()

export const rowLife = keyed(() => {
  provide(RowKey, true)
})

export const chipLife = keyed(() => {
  provide(ChipKey, true)
  return { children: (slot) => slot && withState(slot) }
})

export const chipRemoveLife = keyed(() => {
  if (!inject(ChipKey, undefined)) {
    throw new Error(
      'Base UI: ComboboxChipContext is missing. ComboboxChip parts must be placed within <Combobox.Chip>.',
    )
  }
  return { children: (slot) => slot && withState(slot) }
})

/** Clear stays mounted until its exit animation ends. */
export const clearLife: PartLife = (instance, props, _attrs, element) => {
  const visible = useState(instance, (state) => Boolean(state.clearVisible))
  const { mounted, transitionStatus } = useMountTransition(
    () => visible.value,
    () => (element() as HTMLElement | undefined) ?? null,
  )
  return {
    props: withProps(props, {
      keepMounted: () => Boolean(props.keepMounted) || mounted.value,
      transitionStatus: () => transitionStatus.value,
    }),
    children: (slot) => (slot ? withState(slot) : () => [createTextVNode('x')]),
  }
}

export const iconLife: PartLife = () => ({
  children: (slot) => slot ?? (() => [createTextVNode('▼')]),
})

/** A live region's first text is not announced as a change. */
export const liveLife: PartLife = (_instance, _props, _attrs, element) => {
  let restore: (() => void) | undefined
  onMounted(() => {
    restore = markInitialLiveRegionText((element() as HTMLElement | undefined) ?? null)
  })
  onBeforeUnmount(() => restore?.())
}

export const emptyLife: PartLife = (instance, props, attrs, element, expose) => {
  liveLife(instance, props, attrs, element, expose)
  const empty = useState(instance, (state) => Boolean(state.empty))
  return { children: (slot) => (slot ? (arg) => (empty.value ? slot(arg) : []) : slot) }
}

/** The input inside the popup is not its Field's control; the id, the Field's label and the popup are its. */
export const inputLife: PartLife = (instance, props, attrs, element, expose) => {
  const inside = inject(WithinKey, null) === 'positioner'
  const labelable = useLabelableContext()
  const rootId = useOption(instance, (_state, options) => options.id as string | undefined)
  const id = useBaseUiId(
    () => (props.id as string | undefined) ?? (inside ? undefined : rootId.value),
  )
  if (inside) provide(FieldKey, defaultFieldContext())
  expose?.({
    get $el() {
      return element() ?? null
    },
  })
  return {
    props: withProps(props, {
      insidePopup: () => inside,
      fieldLabelId: () => labelable.labelId.value,
    }),
    attrs: withId(attrs, () => id.value),
  }
}
/** The trigger names the root's id when the input is in the popup; the Field's label labels it. */
export const triggerLife: PartLife = (instance, props, attrs) => {
  const inside = useState(instance, (state) => Boolean(state.inputInsidePopup))
  const rootId = useOption(instance, (_state, options) => options.id as string | undefined)
  const labelable = useLabelableContext()
  const field = useFieldContext()
  useLabelableId({ id: () => (inside.value ? (props.id as string | undefined) : undefined) })
  return {
    get props() {
      return { ...props, fieldLabelId: labelable.labelId.value }
    },
    get attrs() {
      void field.state.value
      const disabled = Boolean(
        field.disabled.value || (instance.options as Props).disabled || props.disabled,
      )
      return {
        ...field.validation.getValidationProps(disabled, attrs),
        id: inside.value ? ((props.id as string | undefined) ?? rootId.value) : props.id,
      }
    },
  }
}

/** The label names the trigger (the input is labelled by a native label or `Field.Label`). */
export const labelLife: PartLife = (instance, props, attrs) => {
  const labelable = useLabelableContext()
  const rootId = useOption(instance, (_state, options) => options.id as string | undefined)
  const id = useRegisteredLabelId(
    () => getDefaultLabelId(rootId.value),
    (update) => {
      labelable.labelId.value = update(labelable.labelId.value)
      const runtime = instance.api as unknown as ComboboxRuntime
      runtime.setLabelId(update(runtime.store.state.labelId))
    },
  )
  if (process.env.NODE_ENV !== 'production') {
    onMounted(() =>
      queueMicrotask(() => {
        const store = (instance.api as unknown as ComboboxRuntime).store
        if (!store.state.inputElement || store.state.inputInsidePopup) return
        error(
          '<Combobox.Label> labels <Combobox.Trigger> only. ' +
            'When <Combobox.Input> is the form control, use a native <label> or <Field.Label> instead.',
        )
      }),
    )
  }
  return {
    get attrs() {
      const { id: _id, ...rest } = attrs
      return {
        ...rest,
        id: id.value,
        onPointerdown: [
          ...([] as unknown[]).concat((rest.onPointerdown ?? rest.onPointerDown ?? []) as never),
          (event: PointerEvent) => event.preventDefault(),
        ],
      }
    },
  }
}

/** The items of a group, or the filtered items. */
function useCollectionItems() {
  const group = inject(GroupItemsKey, undefined)
  const filtered = useState(rootInstance(), (state) => state.filteredItems as readonly any[])
  return () => group?.() ?? filtered.value
}

export const ComboboxCollection = /* @__PURE__ */ defineComponent({
  name: 'ComboboxCollection',
  setup(_, { slots }) {
    const items = useCollectionItems()
    return () =>
      h(Fragment, items().flatMap((item, index) => slots.default?.(item, index) ?? []) as VNode[])
  },
})

/** The function child of the list, which takes the template as a prop so a list render does not render every item. */
const ClosedTemplate = /* @__PURE__ */ defineComponent({
  name: 'ComboboxClosedTemplate',
  props: {
    template: { type: Function as PropType<(item: any, index: number) => any>, required: true },
  },
  setup(props) {
    const items = useCollectionItems()
    return () =>
      h(Fragment, items().flatMap((item, index) => props.template(item, index) ?? []) as VNode[])
  },
})

/**
 * The list: a function child (a default slot that declares a parameter, or the `item` slot) is
 * rendered for each filtered item; any other child runs in a boundary of its own. Vue wraps the
 * slot it hands to a part, so the arity is read from the function the consumer passed.
 */
export const listLife: PartLife = () => {
  const bounded = boundedSlot()
  const internal = getCurrentInstance()!
  return {
    children: (slot) => {
      const raw = internal.vnode.children as { default?: (...args: unknown[]) => unknown } | null
      const rawSlot = raw && typeof raw === 'object' ? raw.default : undefined
      const slots = internal.slots as { item?: Function }
      const template =
        slots.item ?? (typeof rawSlot === 'function' && rawSlot.length > 0 ? slot : null)
      if (template) {
        return () => [
          h(ClosedTemplate, { template: template as (item: any, index: number) => any }),
        ]
      }
      return bounded(slot as Slot) as never
    },
  }
}

const valueSlot = (slot: unknown, value: unknown) =>
  (slot as (value: unknown) => VNode[] | undefined)(value)

function multipleLabels(values: unknown[], items: unknown, itemToStringLabel: unknown) {
  return resolveSelectedLabels(values as never, items as never, itemToStringLabel as never).reduce<
    unknown[]
  >((all, label, index) => {
    if (index > 0) all.push(', ')
    all.push(h(Fragment, { key: index }, [label as never]))
    return all
  }, [])
}

const selectedValueOf = (state: any, options: any) => comboboxKind.selected(state, options)
const itemsOf = (_state: any, options: any) => options.items
const labelOf = (_state: any, options: any) => options.itemToStringLabel
const multipleOf = (_state: any, options: any) => Boolean(options.multiple)
const localeOf = (_state: any, options: any) => options.locale

/** The text of the selected items, a placeholder while there is none, or the slot given the value. */
export const ComboboxValue = /* @__PURE__ */ defineComponent({
  name: 'ComboboxValue',
  inheritAttrs: false,
  props: {
    placeholder: { type: null as unknown as PropType<string | number | VNode>, default: undefined },
  },
  setup(props, { slots }) {
    const instance = rootInstance()
    const selected = useOption(instance, selectedValueOf)
    const itemList = useOption(instance, itemsOf)
    const itemLabel = useOption(instance, labelOf)
    const isMultiple = useOption(instance, multipleOf)
    const locale = useOption(instance, localeOf)
    return () => {
      void locale.value
      const value = selected.value
      const items = itemList.value
      const itemToStringLabel = itemLabel.value
      const multiple = isMultiple.value
      if (slots.default) return h(Fragment, valueSlot(slots.default, value) ?? [])
      const derived = isServerRendering()
        ? undefined
        : (instance.api as unknown as ComboboxRuntime).derived().itemToStringLabel
      const label = derived ?? itemToStringLabel
      const filled = hasComboboxValue(value, multiple ? 'multiple' : 'single')
      if (!filled && props.placeholder != null && !hasNullItemLabel(items as never)) {
        return h(Fragment, [props.placeholder as never])
      }
      const content =
        multiple && Array.isArray(value)
          ? multipleLabels(value, items, label)
          : [resolveSelectedLabel(value, items as never, label as never)]
      return h(Fragment, content as never[])
    }
  },
})
