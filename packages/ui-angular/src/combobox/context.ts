import { DestroyRef, InjectionToken, computed, inject, signal } from '@angular/core'
import type { Provider, Signal, WritableSignal } from '@angular/core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { comboboxPrimitive } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { derived, instanceOf, tokenOf } from '../internals/primitive'
import { POPUP_PORTAL, POPUP_POSITIONER } from '../internals/primitive-popup'

type Props = Record<string, any>

/** What a reader outside the parts sees of the root: the runtime's store with the instance's own keys. */
export interface ComboboxRootStore {
  readonly state: Props
  read(key: string, ...args: unknown[]): any
  select(key: string, ...args: unknown[]): any
  subscribe(listener: (state: Props) => void): () => void
  set(key: string, value: unknown): void
  setOpen(open: boolean, details: object): void
  clearPositioning(): void
  readonly context: Props
}

/** What the root provides to the parts and to readers outside them. */
export interface ComboboxRootContext {
  store: ComboboxRootStore
  /** Whether the `items` prop is set. */
  hasItems: Signal<boolean>
  /** The filtered items: a flat list, or groups. */
  filteredItems: Signal<any[]>
  /** The filtered items flattened across groups and projected to their selection values. */
  flatFilteredValues: Signal<any[]>
  /** The text of the input. */
  inputValue: Signal<string>
  /** Raised once the root's inputs are bound; a read before it sees the empty state. */
  ready: WritableSignal<boolean>
}

export interface ComboboxItemContext {
  value: Signal<any>
  selected: Signal<boolean>
  highlighted: Signal<boolean>
  disabled: Signal<boolean>
}

export interface ComboboxGroupContext {
  labelId: Signal<string | undefined>
  setLabelId(
    update: string | undefined | ((current: string | undefined) => string | undefined),
  ): void
  /** The items of the group, for the `Combobox.Collection` inside it. */
  items: Signal<readonly any[] | undefined>
  /** Raised once the group's inputs are bound: a collection inside reads `undefined` before. */
  bound: WritableSignal<boolean>
}

export const COMBOBOX_ROOT = new InjectionToken<ComboboxRootContext>('BaseUiComboboxRoot')
export const COMBOBOX_PORTAL = POPUP_PORTAL
export const COMBOBOX_POSITIONER = POPUP_POSITIONER
export const COMBOBOX_ITEM = new InjectionToken<ComboboxItemContext>('BaseUiComboboxItem')
export const COMBOBOX_GROUP = new InjectionToken<ComboboxGroupContext>('BaseUiComboboxGroup')
export const COMBOBOX_CHIP = new InjectionToken<true>('BaseUiComboboxChip')
export const COMBOBOX_ROW = new InjectionToken<true>('BaseUiComboboxRow')
/** The items a group provides to the `Combobox.Collection` inside it: `null` for a group without `items`, `undefined` until its inputs are bound. */
export const COMBOBOX_GROUP_COLLECTION = new InjectionToken<
  Signal<readonly any[] | null | undefined>
>('BaseUiComboboxGroupCollection')

const runtimeOf = (instance: AnyInstance) => instance.api as unknown as ComboboxRuntime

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

const IDLE_OWN: Props = {
  open: false,
  mounted: false,
  inline: false,
  inputInsidePopup: false,
  inputOwnsFormValue: false,
  activeIndex: null,
  selectedIndex: null,
}

const IDLE_VIEW = {
  hasItems: false,
  filteredItems: [] as any[],
  flatFilteredValues: [] as any[],
  inputValue: '',
}

function createStore(
  instance: () => AnyInstance,
  none: () => boolean,
  ready: Signal<boolean>,
): ComboboxRootStore {
  const api = () => runtimeOf(instance())
  const own = (view: unknown = instance()) => {
    const { state, options } = view as { state: Props; options: Props }
    return {
      open: Boolean(state.open),
      mounted: Boolean(state.mounted),
      inline: Boolean(options.inline),
      inputInsidePopup: Boolean(state.inputInsidePopup),
      inputOwnsFormValue: none() && (Boolean(options.inline) || !state.inputInsidePopup),
      activeIndex: (state.activeIndex ?? null) as number | null,
      selectedIndex: (state.selectedIndex ?? null) as number | null,
    }
  }
  const state = () => ({ ...(api().store.state as Props), ...own() })
  const subscribe = (listener: (state: Props) => void) => {
    let first = true
    const stopInstance = instance().watch((tracker) => {
      own(instance().view(tracker))
      if (first) first = false
      else listener(state())
    })
    const stopStore = api().store.subscribe(() => listener(state()))
    return () => (stopInstance(), stopStore())
  }
  // A read inside a `computed` follows the store: the first one subscribes.
  const version = signal(0)
  let stop: (() => void) | undefined
  inject(DestroyRef).onDestroy(() => stop?.())
  const read = (key: string, ...args: unknown[]) => {
    if (!ready()) return IDLE_OWN[key]
    stop ??= subscribe(() => {
      // NG0600 while a computed reads the store: made from a microtask then.
      try {
        version.update((count) => count + 1)
      } catch {
        queueMicrotask(() => version.update((count) => count + 1))
      }
    })
    version()
    return key in own() && args.length === 0
      ? (own() as Props)[key]
      : (api().store as unknown as Props).select(key, ...args)
  }
  return {
    get state() {
      return state()
    },
    read,
    select: read,
    subscribe,
    set: (key, value) => api().store.set(key as never, value as never),
    setOpen: (open, details) => api().setOpen(open, details as never),
    clearPositioning: () => api().store.clearPositioning(),
    get context() {
      const runtime = api()
      return {
        ...runtime.store.context,
        setIndices: (indices: Props) => runtime.rootController.setIndices(indices as never),
        listRef: { current: listOf(instance()) },
        labelsRef: { current: [] },
        valuesRef: { current: runtime.derived().flatFilteredValues.slice() },
      }
    },
  }
}

/** The root's context: an adapter over the instance and its runtime. */
export const provideComboboxRootContext: Provider = {
  provide: COMBOBOX_ROOT,
  useFactory: (): ComboboxRootContext => {
    const root = inject(tokenOf(comboboxPrimitive))
    const instance = () => instanceOf(root)
    const ready = signal(false)
    const seen = derived(root, (current, tracker) => {
      const view = current.view(tracker) as unknown as { state: Props; options: Props }
      return {
        hasItems: view.options.items !== undefined,
        filteredItems: view.state.filteredItems as any[],
        flatFilteredValues: view.state.flatFilteredValues as any[],
        inputValue: String(view.state.inputText ?? ''),
      }
    })
    const view = computed(() => (ready() ? seen().value : IDLE_VIEW))
    return {
      store: createStore(instance, () => instance().primitive.name !== 'combobox', ready),
      hasItems: computed(() => view().hasItems),
      filteredItems: computed(() => view().filteredItems),
      flatFilteredValues: computed(() => view().flatFilteredValues),
      inputValue: computed(() => view().inputValue),
      ready,
    }
  },
}

export function injectComboboxRootContext() {
  const context = inject(COMBOBOX_ROOT, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    )
  }
  return context
}

export function injectComboboxStore() {
  return injectComboboxRootContext().store
}

export function injectComboboxItemContext() {
  const context = inject(COMBOBOX_ITEM, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: ComboboxItemContext is missing. ComboboxItem parts must be placed within <Combobox.Item>.',
    )
  }
  return context
}

export function injectComboboxGroupContext() {
  const context = inject(COMBOBOX_GROUP, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: ComboboxGroupContext is missing. ComboboxGroup parts must be placed within <Combobox.Group>.',
    )
  }
  return context
}

export function injectComboboxChipContext() {
  const context = inject(COMBOBOX_CHIP, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: ComboboxChipContext is missing. ComboboxChip parts must be placed within <Combobox.Chip>.',
    )
  }
  return context
}
