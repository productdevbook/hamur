/**
 * How the value popups (Select, Combobox, Autocomplete) turn an item value into the string a form
 * submits, the label a person reads and the label the filter matches. Labels may be framework
 * nodes, so the node type is `unknown` here.
 */

import { serializeValue } from './radio'

/** A value and the label shown for it. */
export interface LabeledItem {
  value: any
  label: unknown
}

export interface Group<Item = any> {
  [key: string]: unknown
  items: ReadonlyArray<Item>
}

/** The `items` shapes of a value popup: a record of labels, labeled items or groups of them. */
export type ValuePopupItems =
  | Record<string, unknown>
  | ReadonlyArray<LabeledItem>
  | ReadonlyArray<Group<any>>
  | undefined

function isGroup(item: any): item is Group<any> {
  return typeof item === 'object' && item != null && Array.isArray(item.items)
}

export function isGroupedItems(
  items: ReadonlyArray<any | Group<any>> | undefined,
): items is ReadonlyArray<Group<any>> {
  // A group must carry an actual `items` array: key presence alone would misclassify an item
  // with an unrelated or optional `items` field.
  return isGroup(items?.[0])
}

export function flattenLeafItems<Item>(
  items: readonly Item[] | readonly Group<Item>[],
): readonly Item[] {
  return isGroupedItems(items)
    ? (items as readonly Group<Item>[]).flatMap((group) => group.items)
    : (items as readonly Item[])
}

/**
 * Checks if the items array contains an item with a null value that has a non-null label.
 */
export function hasNullItemLabel(items: ValuePopupItems): boolean {
  if (!Array.isArray(items)) {
    return items != null && 'null' in items
  }

  const arrayItems = items as ReadonlyArray<LabeledItem> | ReadonlyArray<Group<any>>

  if (isGroupedItems(arrayItems)) {
    for (const group of arrayItems) {
      for (const item of group.items) {
        if (item && item.value == null && item.label != null) {
          return true
        }
      }
    }
    return false
  }

  for (const item of arrayItems) {
    if (item && item.value == null && item.label != null) {
      return true
    }
  }

  return false
}

export function stringifyAsLabel(item: any, itemToStringLabel?: (item: any) => string) {
  if (itemToStringLabel && item != null) {
    return itemToStringLabel(item) ?? ''
  }
  if (item && typeof item === 'object') {
    if ('label' in item && item.label != null) {
      return String(item.label)
    }
    if ('value' in item) {
      return String(item.value)
    }
  }
  return serializeValue(item)
}

export function stringifyAsValue(item: any, itemToStringValue?: (item: any) => string) {
  if (itemToStringValue && item != null) {
    return itemToStringValue(item) ?? ''
  }
  if (item && typeof item === 'object' && 'value' in item && 'label' in item) {
    return serializeValue(item.value)
  }
  return serializeValue(item)
}

export function resolveSelectedLabel(
  value: any,
  items: ValuePopupItems,
  itemToStringLabel?: (item: any) => string,
): unknown {
  function fallback() {
    return stringifyAsLabel(value, itemToStringLabel)
  }

  if (itemToStringLabel && value != null) {
    return itemToStringLabel(value)
  }

  // Custom object with explicit label takes precedence
  if (value && typeof value === 'object' && 'label' in value && value.label != null) {
    return value.label
  }

  // Items provided as plain record map
  if (items && !Array.isArray(items)) {
    const label = Object.hasOwn(items, value) ? (items as any)[value] : undefined
    return label ?? fallback()
  }

  // Items provided as array (flat or grouped)
  if (Array.isArray(items)) {
    const arrayItems = items as ReadonlyArray<LabeledItem> | ReadonlyArray<Group<any>>
    const flatItems = flattenLeafItems<LabeledItem>(arrayItems)

    if (value == null || typeof value !== 'object') {
      const match = flatItems.find((item) => item.value === value)
      if (match && match.label != null) {
        return match.label
      }
      return fallback()
    }

    // Object without explicit label: try matching by its `value` property
    if ('value' in value) {
      const match = flatItems.find((item) => item && item.value === value.value)
      if (match && match.label != null) {
        return match.label
      }
    }
  }

  return fallback()
}

/** The label of every value, in order. */
export function resolveSelectedLabels(
  values: readonly any[],
  items: ValuePopupItems,
  itemToStringLabel?: (item: any) => string,
): unknown[] {
  return values.map((value) => resolveSelectedLabel(value, items, itemToStringLabel))
}
