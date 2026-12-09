import { computed, inject } from 'vue'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { comboboxPrimitive } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { injectInstance, useOption } from '../primitive'
import { WithinKey, popupPositionerContext, popupRootContext } from '../primitive-popup'
import type { PopupRootStore } from '../primitive-popup'
import { PortalKey } from '../portal-bubbling'
import { GroupLabelKey, ItemValueKey } from '../listbox/lives'

type Props = Record<string, any>

const rootStore = popupRootContext(comboboxPrimitive, 'Combobox')
const runtimeOf = (instance: AnyInstance) => instance.api as unknown as ComboboxRuntime
const isAutocomplete = (instance: AnyInstance) => instance.primitive.name === 'autocomplete'

/** The keys the combobox owns beside the popup's: the instance's. */
const own = (none: boolean, state: Props, options: Props) => ({
  open: Boolean(state.open),
  mounted: Boolean(state.mounted),
  inline: Boolean(options.inline),
  inputInsidePopup: Boolean(state.inputInsidePopup),
  inputOwnsFormValue: none && (Boolean(options.inline) || !state.inputInsidePopup),
  activeIndex: (state.activeIndex ?? null) as number | null,
  selectedIndex: (state.selectedIndex ?? null) as number | null,
})

const stateOf = (instance: AnyInstance, view: { state: unknown; options: unknown } = instance) => ({
  ...(runtimeOf(instance).store.state as Props),
  ...own(isAutocomplete(instance), view.state as Props, view.options as Props),
})

/** The items as the list holds them: a slot for each item of a data collection. */
function listOf(instance: AnyInstance) {
  const listbox = (instance.api as unknown as { listbox: Props }).listbox
  const list: (HTMLElement | null)[] = []
  for (const item of listbox.getOrderedItems() as Props[]) {
    const index = listbox.getItemPosition(item.getMeta().value, item.getMeta().index, undefined)
      .index as number
    if (index >= 0) list[index] = item.element
  }
  list.length = Math.max(list.length, runtimeOf(instance).derived().flatFilteredValues.length)
  return list
}

/** The keys of `own` are read by name: a key the kernel has not set yet is not among the keys, and is tracked only that way. */
const everything = (state: Record<string, unknown>) => [
  ...Object.keys(state).map((key) => state[key]),
  state.open,
  state.mounted,
  state.inputInsidePopup,
  state.activeIndex,
  state.selectedIndex,
]
const stores = new WeakMap<AnyInstance, PopupRootStore>()

/** The root as the components composing the parts keep it: the popup root view with the combobox's own keys. */
export function useComboboxRootContext(): PopupRootStore {
  const base = rootStore()
  const instance = injectInstance(comboboxPrimitive)!
  let store = stores.get(instance)
  if (!store) {
    const select = (key: string, ...args: unknown[]) =>
      key in stateOf(instance) && args.length === 0
        ? (stateOf(instance) as Props)[key]
        : runtimeOf(instance).store.select(key, ...args)
    store = Object.create(base, {
      state: { get: () => stateOf(instance), configurable: true },
      context: {
        configurable: true,
        get() {
          const runtime = runtimeOf(instance)
          return {
            ...runtime.store.context,
            setIndices: (indices: Props) => runtime.rootController.setIndices(indices as never),
            listRef: { current: listOf(instance) },
            labelsRef: { current: [] },
            valuesRef: { current: runtime.derived().flatFilteredValues.slice() },
          }
        },
      },
      select: { value: select, configurable: true, writable: true },
      read: {
        configurable: true,
        writable: true,
        value(key: string, ...args: unknown[]) {
          void base.read('open')
          void useOption(instance, everything).value
          return select(key, ...args)
        },
      },
      use: {
        configurable: true,
        writable: true,
        value: (key: string, ...args: (() => unknown)[]) =>
          computed(() => store!.read(key, ...args.map((arg) => arg())) as never),
      },
      subscribe: {
        configurable: true,
        writable: true,
        value(listener: (state: Props) => void) {
          let first = true
          const notify = () => listener(stateOf(instance))
          const stopInstance = instance.watch((tracker) => {
            stateOf(instance, instance.view(tracker))
            if (first) first = false
            else notify()
          })
          const stopStore = runtimeOf(instance).store.subscribe(notify)
          return () => {
            stopInstance()
            stopStore()
          }
        },
      },
    }) as PopupRootStore
    stores.set(instance, store)
  }
  return store
}

export type ComboboxStore = PopupRootStore

const filteredOf = (state: Props) => state.filteredItems as any[]
const flatOf = (state: Props) => state.flatFilteredValues as any[]
const hasItemsOf = (_: Props, options: Props) => options.items !== undefined

/** The filtered items of the root. */
export function useComboboxDerivedItemsContext() {
  const instance = injectInstance(comboboxPrimitive)
  if (!instance) {
    throw new Error(
      'Base UI: ComboboxItemsContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    )
  }
  const filteredItems = useOption(instance, filteredOf)
  const flatFilteredValues = useOption(instance, flatOf)
  const hasItems = useOption(instance, hasItemsOf)
  return computed(() => ({
    filteredItems: filteredItems.value,
    flatFilteredValues: flatFilteredValues.value,
    hasItems: hasItems.value,
  }))
}

/** The value of the item a part sits in. */
export function useComboboxItemContext() {
  const value = inject(ItemValueKey, undefined)
  if (!value) {
    throw new Error(
      'Base UI: ComboboxItemContext is missing. ComboboxItem parts must be placed within <Combobox.Item>.',
    )
  }
  return {
    get value() {
      return value()
    },
  }
}

/** The group a label sits in: the label registers its id with it. */
export function useComboboxGroupContext() {
  const setLabelId = inject(GroupLabelKey, undefined)
  if (!setLabelId) {
    throw new Error(
      'Base UI: ComboboxGroupContext is missing. ComboboxGroup parts must be placed within <Combobox.Group>.',
    )
  }
  return { setLabelId }
}

/** The portal around a part. */
export function useComboboxPortalContext() {
  const portal = inject(PortalKey, null)
  if (!portal) throw new Error('Base UI: <Combobox.Portal> is missing.')
  return portal
}

const positionerContext = popupPositionerContext(comboboxPrimitive, 'Combobox')

/** The positioner around a part. */
export function useComboboxPositionerContext(optional?: false): ReturnType<typeof positionerContext>
export function useComboboxPositionerContext(
  optional: true,
): ReturnType<typeof positionerContext> | undefined
export function useComboboxPositionerContext(optional?: boolean) {
  if (inject(WithinKey, null) !== 'positioner') {
    if (optional) return undefined
    throw new Error(
      'Base UI: <Combobox.Popup> and <Combobox.Arrow> must be used within the <Combobox.Positioner> component',
    )
  }
  return positionerContext()
}
