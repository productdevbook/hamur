import { error } from '@hamur/ui-utils/error'
import {
  createCollatorItemFilter,
  createItemCollection,
  createSingleSelectionCollatorFilter,
} from '@hamur/ui-core'
import { getFilter } from '@hamur/ui-dom'
import type { Filter, GetFilterParameters } from '@hamur/ui-dom'
import { isDevelopment } from '../internals/dev'
import { useComboboxDerivedItemsContext } from './comboboxParts.svelte'

export interface UseComboboxFilterOptions extends GetFilterParameters {
  multiple?: boolean | undefined
  value?: any
}

/**
 * Matches items against a query with the locale-aware matchers, keeping a single selection's label
 * from filtering the list down to the selected item. The options can be a value or a getter; they
 * are read each time a matcher runs.
 */
export function useComboboxFilter(
  options: UseComboboxFilterOptions | (() => UseComboboxFilterOptions) = {},
): Filter {
  const read = () => (typeof options === 'function' ? options() : options) ?? {}
  const collator = () => {
    const { multiple: _multiple, value: _value, ...collatorOptions } = read()
    return getFilter(collatorOptions)
  }
  return {
    contains(item: any, query: string, itemToString?: (item: any) => string) {
      const { multiple = false, value } = read()
      const coreFilter = collator()
      if (multiple) {
        return createCollatorItemFilter(coreFilter, itemToString)(item, query)
      }
      return createSingleSelectionCollatorFilter(coreFilter, itemToString, value)(item, query)
    },
    startsWith: (...args: Parameters<Filter['startsWith']>) => collator().startsWith(...args),
    endsWith: (...args: Parameters<Filter['endsWith']>) => collator().endsWith(...args),
  } as Filter
}

/**
 * The items after filtering. Call it during the setup of a component below `Combobox.Root`: it
 * returns a live view of the list, which a template (or a `$derived`) reading it follows.
 */
export function useFilteredItems<T = any>(): T[] {
  const context = useComboboxDerivedItemsContext()
  const live = () => context.value.filteredItems as T[]
  return new Proxy([] as T[], {
    get: (_, property) => Reflect.get(live(), property),
    has: (_, property) => Reflect.has(live(), property),
    ownKeys: () => Reflect.ownKeys(live()),
    // An array's `length` is writable, so reporting the live length keeps the proxy invariants.
    getOwnPropertyDescriptor: (_, property) => Reflect.getOwnPropertyDescriptor(live(), property),
  })
}

/**
 * Creates a collection for the root's `items` prop: values and labels are derived from the items
 * by `getValue` and `getLabel`.
 */
export function createComboboxItems<Item, Value>(
  data: readonly Item[] | readonly { items: readonly Item[] }[] | undefined,
  options: { getValue: (item: Item) => Value; getLabel: (item: Item) => string },
) {
  const { getValue, getLabel } = options
  return createItemCollection<Item, Value>(data as any, {
    getValue,
    getLabel,
    onDuplicateValue(derivedValue) {
      if (isDevelopment()) {
        error(
          `Two items passed to createItems() derived the value ${String(derivedValue)}, so selection and label ` +
            'resolution cannot tell them apart: the first item wins the label and every item ' +
            'carrying the value renders as selected. Return a unique value from `getValue`.',
        )
      }
    },
  })
}
