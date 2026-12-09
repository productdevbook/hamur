import { listboxPrimitive } from '@hamur/ui-dom/listbox'
import { createPartContext } from '../internals/context'
import { useRootInstance } from '../internals/primitive'

/** The instance of the enclosing Listbox.Root. */
export const useListboxInstance = () => useRootInstance(listboxPrimitive, 'Listbox')

/** The value of the enclosing Listbox.Item, as an accessor. */
const item = createPartContext<() => unknown>(
  'Base UI: ListboxItemContext is missing. ListboxItem parts must be placed within <Listbox.Item>.',
)

export const ListboxItemContextProvider = item.Context
export const useListboxItemValue = item.use

export interface ListboxGroupContext {
  register(next: string | undefined | ((current: string | undefined) => string | undefined)): void
}

const group = createPartContext<ListboxGroupContext>(
  'Base UI: ListboxGroupContext is missing. ListboxGroup parts must be placed within <Listbox.Group>.',
)

export const ListboxGroupContextProvider = group.Context
export const useListboxGroupContext = group.use
