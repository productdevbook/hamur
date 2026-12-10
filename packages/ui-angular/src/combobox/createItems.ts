import { createItemCollection } from '@hamur/ui-core'
import type { ItemCollection } from '@hamur/ui-core'

export type ComboboxPrimitiveValue = string | number | bigint | boolean

export interface CreateComboboxItemsOptions<Item, Value extends ComboboxPrimitiveValue> {
  getValue: (item: Item) => Value
  getLabel: (item: Item) => string
}

/**
 * Normalizes items (or groups of items) with a value and a label for each, to pass as the `items` of
 * the combobox when the items are objects.
 */
export function createComboboxItems<Item, Value extends ComboboxPrimitiveValue>(
  data: readonly Item[] | readonly { items: readonly Item[] }[] | undefined,
  options: CreateComboboxItemsOptions<Item, Value>,
): ItemCollection<Item, Value> {
  const { getValue, getLabel } = options

  return createItemCollection<Item, Value>(data as any, {
    getValue,
    getLabel,
    onDuplicateValue(derivedValue) {
      if (process.env.NODE_ENV !== 'production') {
        console.error(
          `Two items passed to createItems() derived the value ${String(derivedValue)}, so selection and label ` +
            'resolution cannot tell them apart: the first item wins the label and every item ' +
            'carrying the value renders as selected. Return a unique value from `getValue`.',
        )
      }
    },
  }) as unknown as ItemCollection<Item, Value>
}
