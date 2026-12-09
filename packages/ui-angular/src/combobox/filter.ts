import { createCollatorItemFilter, createSingleSelectionCollatorFilter } from '@hamur/ui-core'
import { getFilter } from '@hamur/ui-dom'
import type { Filter, GetFilterParameters } from '@hamur/ui-dom'

export type { Filter }

export interface ComboboxFilterOptions extends GetFilterParameters {
  multiple?: boolean | undefined
  value?: any
}

/**
 * Matches an item against a query with an `Intl.Collator` (upstream's `useFilter`). With `multiple`
 * false and a `value`, an item that is the selection matches every query.
 */
export function getComboboxFilter(options: ComboboxFilterOptions = {}): Filter {
  const { multiple = false, value, ...collatorOptions } = options
  const coreFilter = getFilter(collatorOptions)
  const contains: Filter['contains'] = (
    item: any,
    query: string,
    itemToString?: (item: any) => string,
  ) => {
    if (multiple) {
      return createCollatorItemFilter(coreFilter, itemToString)(item, query)
    }
    return createSingleSelectionCollatorFilter(coreFilter, itemToString, value)(item, query)
  }
  return { ...coreFilter, contains }
}
