import { createSubscriber } from 'svelte/reactivity'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string, any>

/** The root's state as `useComboboxRootContext` reads it: the runtime's store and the instance's. */
export type ComboboxStoreState = Props & {
  open: boolean
  mounted: boolean
  inline: boolean
  inputInsidePopup: boolean
  inputOwnsFormValue: boolean
  activeIndex: number | null
  selectedIndex: number | null
}

/** The root as `useComboboxRootContext` gives it: an adapter over the instance and its runtime. */
export interface ComboboxStore {
  readonly state: ComboboxStoreState
  /** A value of the state, read where it is used (a template or a `$derived`): it follows changes. */
  read<K extends keyof ComboboxStoreState>(key: K): ComboboxStoreState[K]
  useState<K extends keyof ComboboxStoreState>(key: K): ComboboxStoreState[K]
  select(key: string, ...args: unknown[]): any
  subscribe(listener: (state: ComboboxStoreState) => void): () => void
  set(key: string, value: unknown): void
  setOpen(open: boolean, details: object): void
  clearPositioning(): void
  readonly context: Props
}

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
const isAutocomplete = (instance: AnyInstance) => instance.primitive.name === 'autocomplete'

function stateOf(instance: AnyInstance, view = instance): ComboboxStoreState {
  return {
    ...(runtimeOf(instance).store.state as Props),
    ...own(isAutocomplete(instance), view.state as Props, view.options as Props),
  }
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
  const readers = new Map<string, () => unknown>()
  const readerOf = (key: string) => {
    let reader = readers.get(key)
    if (!reader) {
      const subscribe = createSubscriber((update) => listen(update))
      reader = () => {
        subscribe()
        return stateOf(instance)[key]
      }
      readers.set(key, reader)
    }
    return reader
  }
  const read = (key: string) => readerOf(key)()
  adapter = {
    get state() {
      return stateOf(instance)
    },
    read: read as ComboboxStore['read'],
    useState: read as ComboboxStore['useState'],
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
  const instance = useInstance('combobox')
  if (!instance) {
    throw new Error(
      'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    )
  }
  return adapterOf(instance)
}
