import { useContext } from 'solid-js'
import { selectPrimitive, selectValueOf } from '@hamur/ui-dom/select'
import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createPartContext } from '../internals/context'
import { instanceContext, useRootInstance, useSelect } from '../internals/primitive'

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

export interface SelectStoreState {
  id: string | undefined
  modal: boolean
  disabled: boolean
  open: boolean
  multiple: boolean
  readOnly: boolean
  required: boolean
  selectedValue: unknown
}

/** The root as `useSelectRootContext` gives it. */
export interface SelectStore {
  readonly state: SelectStoreState
  subscribe(listener: (state: SelectStoreState) => void): () => void
  /** An accessor of one key of `state`, made in a computation. */
  use<T>(key: keyof SelectStoreState): () => T
  select(key: keyof SelectStoreState): any
  setOpen: SelectRuntime['store']['setOpen']
  readonly context: SelectRuntime['store']['context']
}

const instances = instanceContext(selectPrimitive)

/** The instance of the enclosing Select.Root. */
export const useSelectInstance = () => useRootInstance(selectPrimitive, 'Select')

function stateOf(instance: AnyInstance, view = instance): SelectStoreState {
  const options = view.options as Record<string, any>
  const state = view.state as never
  return {
    id: options.id,
    modal: options.modal ?? true,
    disabled: Boolean(options.disabled),
    open: Boolean((view.state as { open?: boolean }).open),
    multiple: Boolean(options.multiple),
    readOnly: Boolean(options.readOnly),
    required: Boolean(options.required),
    selectedValue: selectValueOf(state, options as never),
  }
}

const adapters = new WeakMap<AnyInstance, SelectStore>()

/** The root as a reader outside the parts sees it: its state, `setOpen` and the store's context. */
export function useSelectRootContext(): SelectStore {
  const instance = useContext(instances)
  if (!instance) {
    throw new Error(
      'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
    )
  }
  let adapter = adapters.get(instance)
  if (!adapter) {
    const api = () => instance.api as unknown as SelectRuntime
    adapter = {
      get state() {
        return stateOf(instance)
      },
      subscribe(listener) {
        let first = true
        return instance.watch((tracker) => {
          const state = stateOf(instance, instance.view(tracker) as never)
          if (first) first = false
          else listener(state)
        })
      },
      use: ((key: keyof SelectStoreState) =>
        useSelect(
          instance,
          (state, options) => stateOf({ state, options } as unknown as AnyInstance)[key],
        )) as never,
      select: (key) => stateOf(instance)[key],
      setOpen: (open, details) => api().store.setOpen(open, details),
      get context() {
        return api().store.context
      },
    }
    adapters.set(instance, adapter)
  }
  return adapter
}

/** The Root's id and its label's: the trigger's id, and the id a `Select.Label` registered. */
export interface SelectRootIds {
  readonly id: string | null | undefined
  setLabelId(update: (current: string | undefined) => string | undefined): void
}

const ids = createPartContext<SelectRootIds>(
  'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
)
export const SelectRootIdsContext = ids.Context
export const useSelectRootIds = ids.use

/** The value of the enclosing Select.Item, as an accessor. */
const item = createPartContext<() => unknown>(
  'Base UI: SelectItemContext is missing. SelectItem parts must be placed within <Select.Item>.',
)
export const SelectItemContext = item.Context
export const useSelectItemValue = item.use

export type SelectGroupRegister = (
  id: string | undefined | ((id: string | undefined) => string | undefined),
) => void

const group = createPartContext<{ register: SelectGroupRegister }>(
  'Base UI: SelectGroupContext is missing. SelectGroup parts must be placed within <Select.Group>.',
)
export const SelectGroupContext = group.Context
export const useSelectGroupContext = group.use
