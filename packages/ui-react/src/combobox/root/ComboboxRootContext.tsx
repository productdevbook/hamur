'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { comboboxPrimitive } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { instanceContext, useSelect } from '../../internals/primitive'
import type { ComboboxStore, ComboboxStoreState } from '../store'

type Props = Record<string, any>

const adapters = new WeakMap<AnyInstance, ComboboxStore>()
const runtimeOf = (instance: AnyInstance) => instance.api as unknown as ComboboxRuntime

const own = (none: boolean, state: Props, options: Props) => ({
  open: Boolean(state.open),
  mounted: Boolean(state.mounted),
  inline: Boolean(options.inline),
  inputInsidePopup: Boolean(state.inputInsidePopup),
  inputOwnsFormValue: none && (Boolean(options.inline) || !state.inputInsidePopup),
  activeIndex: (state.activeIndex ?? null) as number | null,
  selectedIndex: (state.selectedIndex ?? null) as number | null,
})
type OwnKey = keyof ReturnType<typeof own>
const OWN_KEYS = new Set<string>(Object.keys(own(false, {}, {})))
const isAutocomplete = (instance: AnyInstance) => instance.primitive.name === 'autocomplete'

function stateOf(instance: AnyInstance, view = instance): ComboboxStoreState {
  return {
    ...(runtimeOf(instance).store.state as Props),
    ...own(isAutocomplete(instance), view.state as Props, view.options as Props),
  }
}

const ownSelectors = new Map<string, (state: Props, options: Props) => unknown>()
const ownSelector = (instance: AnyInstance, key: string) => {
  const id = `${isAutocomplete(instance)}:${key}`
  let select = ownSelectors.get(id)
  if (!select) {
    const none = isAutocomplete(instance)
    select = (state, options) => own(none, state, options)[key as OwnKey]
    ownSelectors.set(id, select)
  }
  return select
}

/** The mounted item elements at their positions in the list (the filtered values with `items`). */
function listOf(instance: AnyInstance) {
  const listbox = (instance.api as unknown as { listbox: Props }).listbox
  const list: (HTMLElement | null)[] = []
  for (const item of listbox.getOrderedItems() as Props[]) {
    const index = listbox.getItemPosition(item.getMeta().value, item.getMeta().index, undefined)
      .index as number
    if (index >= 0) list[index] = item.element
  }
  // A data collection's list holds a slot per item, mounted or not.
  list.length = Math.max(list.length, runtimeOf(instance).derived().flatFilteredValues.length)
  return list
}

function adapterOf(instance: AnyInstance): ComboboxStore {
  let adapter = adapters.get(instance)
  if (adapter) return adapter
  const api = () => runtimeOf(instance)
  const listen = (notify: () => void) => {
    let first = true
    const stopInstance = instance.watch((tracker) => {
      stateOf(instance, instance.view(tracker) as never)
      if (first) first = false
      else notify()
    })
    const stopStore = api().store.subscribe(notify)
    return () => {
      stopInstance()
      stopStore()
    }
  }
  adapter = {
    get state() {
      return stateOf(instance)
    },
    useState(key) {
      const fromInstance = useSelect(instance, ownSelector(instance, key as string))
      const store = api().store
      const read = () => (store.state as Props)[key as string]
      const fromStore = React.useSyncExternalStore(store.subscribe, read, read)
      return (OWN_KEYS.has(key as string) ? fromInstance : fromStore) as never
    },
    select: (key, ...args) =>
      key in stateOf(instance) && args.length === 0
        ? stateOf(instance)[key]
        : api().store.select(key, ...args),
    subscribe: (listener) => listen(() => listener(stateOf(instance))),
    set: (key, value) => api().store.set(key as never, value as never),
    setOpen: (open, details) => api().setOpen(open, details as never),
    clearPositioning: () => api().store.clearPositioning(),
    get context() {
      const runtime = api()
      return {
        ...runtime.store.context,
        setIndices: (indices: Props) => runtime.rootController.setIndices(indices as never),
        listRef: { current: listOf(instance) },
        labelsRef: { current: [] },
        valuesRef: { current: runtime.derived().flatFilteredValues.slice() },
      }
    },
  }
  adapters.set(instance, adapter)
  return adapter
}

/** The root as a reader outside the parts sees it: an adapter over the instance and its store. */
export function useComboboxRootContext(): ComboboxStore {
  const instance = React.useContext(instanceContext(comboboxPrimitive))
  if (!instance) {
    throw new Error(
      'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    )
  }
  return adapterOf(instance)
}

export interface ComboboxDerivedItemsContext {
  hasItems: boolean
  filteredItems: any[]
  flatFilteredValues: any[]
}

const filteredOf = (state: Props) => state.filteredItems as any[]
const flatOf = (state: Props) => state.flatFilteredValues as any[]
const hasItemsOf = (_: Props, options: Props) => options.items !== undefined

/** The filtered items of the enclosing root. */
export function useComboboxDerivedItemsContext(): ComboboxDerivedItemsContext {
  const instance = React.useContext(instanceContext(comboboxPrimitive))
  if (!instance) {
    throw new Error(
      'Base UI: ComboboxItemsContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    )
  }
  const filteredItems = useSelect(instance, filteredOf)
  const flatFilteredValues = useSelect(instance, flatOf)
  const hasItems = useSelect(instance, hasItemsOf)
  return React.useMemo(
    () => ({ filteredItems, flatFilteredValues, hasItems }),
    [filteredItems, flatFilteredValues, hasItems],
  )
}
