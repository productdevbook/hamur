import { createSignal, onCleanup, untrack, useContext } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { comboboxPrimitive } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { createPartContext } from '../internals/context'
import { instanceContext, useRootInstance, useSelect } from '../internals/primitive'

export interface ComboboxChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
  [key: string]: any
}

export interface ComboboxOpenChangeEventDetails extends ComboboxChangeEventDetails {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose(): void
}

export interface ComboboxHighlightEventDetails {
  reason: string
  event: Event | undefined
  index: number
}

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
  /** A value of the state, followed by the computation that reads it. */
  read<K extends keyof ComboboxStoreState>(key: K): ComboboxStoreState[K]
  use<T = unknown>(key: keyof ComboboxStoreState): Accessor<T>
  select(key: string, ...args: unknown[]): any
  subscribe(listener: (state: ComboboxStoreState) => void): () => void
  set(key: string, value: unknown): void
  setOpen(open: boolean, details: object): void
  clearPositioning(): void
  readonly context: Props
}

const instances = instanceContext(comboboxPrimitive)

/** The instance of the nearest `Combobox.Root` or `Autocomplete.Root`. */
export const useComboboxInstance = () => useRootInstance(comboboxPrimitive, 'Combobox')

const runtimeOf = (instance: AnyInstance) => instance.api as unknown as ComboboxRuntime
const isAutocomplete = (instance: AnyInstance) =>
  instance.primitive.name === 'autocomplete' || instance.primitive.name === 'mention-input'

const own = (none: boolean, state: Props, options: Props) => ({
  open: Boolean(state.open),
  mounted: Boolean(state.mounted),
  inline: Boolean(options.inline),
  inputInsidePopup: Boolean(state.inputInsidePopup),
  inputOwnsFormValue: none && (Boolean(options.inline) || !state.inputInsidePopup),
  activeIndex: (state.activeIndex ?? null) as number | null,
  selectedIndex: (state.selectedIndex ?? null) as number | null,
})
const OWN_KEYS = new Set<string>(Object.keys(own(false, {}, {})))

function stateOf(instance: AnyInstance, view = instance): ComboboxStoreState {
  return {
    ...(runtimeOf(instance).store.state as Props),
    ...own(isAutocomplete(instance), view.state as Props, view.options as Props),
  } as ComboboxStoreState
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
  list.length = Math.max(list.length, runtimeOf(instance).derived().flatFilteredValues.length)
  return list
}

const adapters = new WeakMap<AnyInstance, ComboboxStore>()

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
  // One version signal for every reader, alive while one of them is.
  let version: Accessor<number> | undefined
  let readers = 0
  let release: (() => void) | undefined
  const follow = () => {
    if (!version) {
      const [read, write] = createSignal(0, { ownedWrite: true })
      version = read
      release = listen(() => write((current) => current + 1))
    }
    readers += 1
    onCleanup(() => {
      readers -= 1
      if (readers === 0) {
        release?.()
        release = version = undefined
      }
    })
    return version
  }
  const read = (key: string, ...args: unknown[]) => {
    follow()()
    return untrack(() =>
      key in stateOf(instance) && args.length === 0
        ? stateOf(instance)[key]
        : api().store.select(key, ...args),
    )
  }
  adapter = {
    get state() {
      return stateOf(instance)
    },
    read: read as ComboboxStore['read'],
    use: ((key: string) => {
      if (OWN_KEYS.has(key)) {
        return useSelect(
          instance,
          (state, options) => own(isAutocomplete(instance), state, options)[key as never],
        )
      }
      return () => read(key)
    }) as ComboboxStore['use'],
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
  const instance = useContext(instances)
  if (!instance) {
    throw new Error(
      'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    )
  }
  return adapterOf(instance)
}

export interface ComboboxDerivedItems {
  readonly hasItems: boolean
  readonly filteredItems: any[]
  readonly flatFilteredValues: any[]
}

const filteredOf = (state: Props) => state.filteredItems as any[]
const flatOf = (state: Props) => state.flatFilteredValues as any[]
const hasItemsOf = (_: Props, options: Props) => options.items !== undefined

/** The filtered items of the nearest root, a getter object (`.value`). */
export function useComboboxDerivedItemsContext(): { readonly value: ComboboxDerivedItems } {
  const instance = useContext(instances)
  if (!instance) {
    throw new Error(
      'Base UI: ComboboxItemsContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    )
  }
  const filteredItems = useSelect(instance, filteredOf)
  const flatFilteredValues = useSelect(instance, flatOf)
  const hasItems = useSelect(instance, hasItemsOf)
  const value: ComboboxDerivedItems = {
    get filteredItems() {
      return filteredItems()
    },
    get flatFilteredValues() {
      return flatFilteredValues()
    },
    get hasItems() {
      return hasItems()
    },
  }
  return { value }
}

const positioner = createPartContext<{ readonly inside: true }>(
  'Base UI: <Combobox.Popup> and <Combobox.Arrow> must be used within the <Combobox.Positioner> component',
)
export const ComboboxPositionerContext = positioner.Context
const INSIDE = { inside: true } as const
export const POSITIONER_CONTEXT = INSIDE
/** Whether the part is inside a `Combobox.Positioner`. */
export const useComboboxPositionerInside = () => positioner.useOptional() != null
/** `true` inside a `Combobox.Positioner`; throws outside one. */
export const useComboboxPositionerContext = () => {
  positioner.use()
  return true as const
}

const portal = createPartContext<{ readonly keepMounted: boolean }>(
  'Base UI: <Combobox.Portal> is missing.',
)
export const ComboboxPortalContext = portal.Context
/** Whether the portal around the part keeps its content mounted while closed (read now). */
export function useComboboxPortalContext() {
  const context = portal.use()
  return untrack(() => context.keepMounted)
}

const chip = createPartContext<{ readonly inside: true }>(
  'Base UI: ComboboxChipContext is missing. ComboboxChip parts must be placed within <Combobox.Chip>.',
)
export const ComboboxChipContext = chip.Context
export const CHIP_CONTEXT = INSIDE
export const useComboboxChipContext = () => {
  chip.use()
  return true as const
}

const row = createPartContext<{ readonly row: true }>('')
export const ComboboxRowContext = row.Context
export const ROW_CONTEXT = { row: true } as const
export const useComboboxRowContext = () => row.useOptional() != null

export type ComboboxGroupRegister = (
  id: string | undefined | ((id: string | undefined) => string | undefined),
) => void

export interface ComboboxGroupContextValue {
  setLabelId: ComboboxGroupRegister
}

const group = createPartContext<ComboboxGroupContextValue>(
  'Base UI: ComboboxGroupContext is missing. ComboboxGroup parts must be placed within <Combobox.Group>.',
)
export const ComboboxGroupContext = group.Context
export const useComboboxGroupContext = group.use

const groupCollection = createPartContext<{ readonly items: readonly any[] | undefined }>('')
export const GroupCollectionContext = groupCollection.Context
export const useGroupCollectionContext = groupCollection.useOptional

/**
 * The index `Combobox.Collection` handed a template for an item (`initial`) and the item's current
 * index. The template is called once per item, so an item whose `index` prop is the one it was
 * handed follows the current index instead.
 */
export interface CollectionIndexContextValue {
  readonly initial: number
  readonly index: Accessor<number>
}
const collectionIndex = createPartContext<CollectionIndexContextValue>('')
export const CollectionIndexContext = collectionIndex.Context
export const useCollectionIndexContext = collectionIndex.useOptional

const item = createPartContext<() => unknown>(
  'Base UI: ComboboxItemContext is missing. ComboboxItem parts must be placed within <Combobox.Item>.',
)
export const ComboboxItemContext = item.Context
export const useComboboxItemValue = item.use
/** The value of the enclosing `Combobox.Item`, a getter object (`.value`). */
export function useComboboxItemContext(): { readonly value: unknown } {
  const read = item.use()
  return {
    get value() {
      return read()
    },
  }
}
