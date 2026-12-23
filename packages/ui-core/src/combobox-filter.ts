import { createCollatorItemFilter, createSingleSelectionCollatorFilter } from './combobox'
import type { CollatorContains, FilterItemToString } from './combobox'

/** Only a single selection keeps all items visible when its label matches the query. */
export function comboboxItemFilter(
  filter: CollatorContains,
  multiple: boolean,
  value: unknown,
  itemToString?: FilterItemToString,
) {
  return multiple
    ? createCollatorItemFilter(filter, itemToString)
    : createSingleSelectionCollatorFilter(filter, itemToString, value)
}
