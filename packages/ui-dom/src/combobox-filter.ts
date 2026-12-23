import { comboboxItemFilter } from '@hamur/ui-core/combobox-filter'
import { getFilter } from './filter'
import type { Filter, GetFilterParameters } from './filter'

/** Adapters with reactive getters read both the selection and locale at match time. */
export function liveComboboxFilter(
  read: () => GetFilterParameters & { multiple?: boolean | undefined; value?: unknown },
): Filter {
  const collator = () => {
    const { multiple: _multiple, value: _value, ...collatorOptions } = read()
    return getFilter(collatorOptions)
  }
  return {
    contains(item, query, itemToString) {
      const { multiple = false, value } = read()
      return comboboxItemFilter(collator(), multiple, value, itemToString)(item, query)
    },
    startsWith: (...args) => collator().startsWith(...args),
    endsWith: (...args) => collator().endsWith(...args),
  }
}
