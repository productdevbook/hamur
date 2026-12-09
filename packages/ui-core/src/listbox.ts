import { fieldValidityMapping } from './field'
import { compareItemEquality, defaultItemEquality } from './item-equality'
import type { ItemEqualityComparer } from './item-equality'
import { isItemValueSelected, toggleSelectedItem } from './select'
import type { Props } from './props'
import { LIST_PAGE_SIZE } from './virtualizer'

export type ListboxOrientation = 'horizontal' | 'vertical'

/** The Field's validity attributes (`data-valid`, `data-invalid`, ...) on the root. */
export const listboxStateAttributes = fieldValidityMapping

/** The state object of the root, filling the `undefined` flags with `false`. */
export function getListboxState<FieldState extends { disabled: boolean }>(
  fieldState: FieldState,
  options: {
    disabled: boolean | undefined
    readOnly: boolean | undefined
    required: boolean | undefined
    multiple: boolean
    orientation: ListboxOrientation
    /** Whether the listbox has no items (`undefined` while that is not known yet). */
    empty?: boolean | undefined
  },
) {
  return {
    ...fieldState,
    disabled: options.disabled ?? false,
    readOnly: options.readOnly ?? false,
    required: options.required ?? false,
    multiple: options.multiple,
    orientation: options.orientation,
    empty: options.empty ?? false,
  }
}

/** The ARIA attributes of the root. Focus is roving, so there is no `aria-activedescendant`. */
export function getListboxAriaProps(options: {
  id: string | undefined
  labelledBy: string | undefined
  multiple: boolean
  orientation: ListboxOrientation
  disabled: boolean | undefined
  readOnly: boolean | undefined
  required: boolean | undefined
}): Props {
  return {
    id: options.id,
    role: 'listbox',
    'aria-multiselectable': options.multiple || undefined,
    'aria-orientation': options.orientation,
    'aria-disabled': options.disabled || undefined,
    'aria-readonly': options.readOnly || undefined,
    'aria-required': options.required || undefined,
    'aria-labelledby': options.labelledBy,
  }
}

/** The ARIA attributes of an item. */
export function getListboxItemAriaProps(options: {
  id: string | undefined
  selected: boolean
  disabled: boolean
  /** The zero-based position in the full list, for a list that renders only some of its items. */
  index?: number | undefined
  /** The size of the full list, for a list that renders only some of its items. */
  count?: number | undefined
}): Props {
  return {
    id: options.id,
    role: 'option',
    'aria-selected': options.selected,
    'aria-disabled': options.disabled || undefined,
    'aria-posinset': options.index != null ? options.index + 1 : undefined,
    'aria-setsize': options.count,
  }
}

/** The default value: `null` for a single listbox, an empty list for a multiple one. */
export function getListboxDefaultValue(multiple: boolean, defaultValue: unknown) {
  return multiple ? (defaultValue ?? []) : (defaultValue ?? null)
}

/** Whether `itemValue` is part of the listbox value. */
export function isListboxItemSelected(
  value: unknown,
  itemValue: unknown,
  multiple: boolean,
  comparer: ItemEqualityComparer = defaultItemEquality,
) {
  return isItemValueSelected(value, itemValue, multiple, comparer)
}

/** Whether the Field counts the listbox as filled. */
export function isListboxFilled(value: unknown, multiple: boolean) {
  return multiple ? Array.isArray(value) && value.length > 0 : value != null
}

/**
 * The value after an item is pressed (click, Enter or Space), or `undefined` when nothing changes:
 * a single listbox keeps its selection when the selected item is pressed again, a multiple one
 * toggles the item.
 */
export function getListboxValueAfterPress(options: {
  multiple: boolean
  value: unknown
  itemValue: unknown
  comparer?: ItemEqualityComparer
}): { value: unknown } | undefined {
  const { multiple, value, itemValue, comparer = defaultItemEquality } = options
  const selected = isListboxItemSelected(value, itemValue, multiple, comparer)
  if (!multiple) {
    return selected ? undefined : { value: itemValue }
  }
  return { value: toggleSelectedItem(value, itemValue, selected, comparer) }
}

/**
 * The value of a Shift+Arrow/Home/End range: the selection that was there when the range started
 * (`baseValue`) plus every enabled item from the anchor to the target. Moving the target back
 * shrinks the range, because it is always computed from `baseValue`.
 */
export function getListboxRangeValue(options: {
  baseValue: readonly unknown[]
  /** The values of all items in document order. */
  itemValues: readonly unknown[]
  /** Which of `itemValues` are disabled. */
  disabled: readonly boolean[]
  anchorIndex: number
  targetIndex: number
  comparer?: ItemEqualityComparer
}): unknown[] {
  const { baseValue, itemValues, disabled, anchorIndex, targetIndex } = options
  const comparer = options.comparer ?? defaultItemEquality
  const from = Math.min(anchorIndex, targetIndex)
  const to = Math.max(anchorIndex, targetIndex)
  const next = baseValue.slice()
  for (let index = from; index <= to; index += 1) {
    if (disabled[index]) {
      continue
    }
    const itemValue = itemValues[index]
    if (!next.some((selected) => compareItemEquality(itemValue, selected, comparer))) {
      next.push(itemValue)
    }
  }
  return next
}

/** Ctrl/Cmd+A: every enabled item, keeping what is already selected (a disabled item too). */
export function getListboxSelectAllValue(options: {
  value: readonly unknown[]
  itemValues: readonly unknown[]
  disabled: readonly boolean[]
  comparer?: ItemEqualityComparer
}): unknown[] {
  const { value, itemValues, disabled } = options
  return getListboxRangeValue({
    baseValue: value,
    itemValues,
    disabled,
    anchorIndex: 0,
    targetIndex: itemValues.length - 1,
    comparer: options.comparer,
  })
}

/** Whether every enabled item is selected already. */
export function areAllListboxItemsSelected(options: {
  value: readonly unknown[]
  itemValues: readonly unknown[]
  disabled: readonly boolean[]
  comparer?: ItemEqualityComparer
}) {
  const { value, itemValues, disabled } = options
  const comparer = options.comparer ?? defaultItemEquality
  return itemValues.every(
    (itemValue, index) =>
      disabled[index] ||
      value.some((selected) => compareItemEquality(itemValue, selected, comparer)),
  )
}

/**
 * Ctrl/Cmd+A: selects every enabled item, or clears them when they are all selected already.
 * A selected disabled item keeps its state either way.
 */
export function getListboxToggleAllValue(options: {
  value: readonly unknown[]
  itemValues: readonly unknown[]
  disabled: readonly boolean[]
  comparer?: ItemEqualityComparer
}): unknown[] {
  const comparer = options.comparer ?? defaultItemEquality
  if (!areAllListboxItemsSelected(options)) {
    return getListboxSelectAllValue(options)
  }
  const enabledValues = options.itemValues.filter((_, index) => !options.disabled[index])
  return options.value.filter(
    (selected) =>
      !enabledValues.some((itemValue) => compareItemEquality(itemValue, selected, comparer)),
  )
}

export type ListboxMove = 'next' | 'previous' | 'first' | 'last' | 'pageUp' | 'pageDown'

/** How many enabled items Page Up and Page Down move. */
export const LISTBOX_PAGE_SIZE = LIST_PAGE_SIZE

/**
 * Where a navigation key lands, as an index into a list of `count` items, skipping disabled ones.
 * `from` is the focused index (`-1` when none). Arrow moves wrap when `loop` is set and give `null`
 * at an end otherwise; Home, End, Page Up and Page Down clamp and give `null` only when no item is
 * enabled. It works on indices, so it serves a list that is not in the DOM (a virtualized one).
 */
export function getListboxTargetIndex(options: {
  move: ListboxMove
  from: number
  count: number
  isDisabled(index: number): boolean
  loop: boolean
}): number | null {
  const { move, from, count, isDisabled, loop } = options
  const step = move === 'next' || move === 'pageDown' || move === 'last' ? 1 : -1
  // The nearest enabled index from `start` (included) going `direction`, `null` past an end.
  const seek = (start: number, direction: number) => {
    for (let index = start; index >= 0 && index < count; index += direction) {
      if (!isDisabled(index)) {
        return index
      }
    }
    return null
  }
  if (move === 'first' || move === 'last') {
    return move === 'first' ? seek(0, 1) : seek(count - 1, -1)
  }
  if (move === 'pageUp' || move === 'pageDown') {
    let current = from === -1 ? seek(0, 1) : from
    for (let moved = 0; current != null && moved < LISTBOX_PAGE_SIZE; moved += 1) {
      const next = seek(current + step, step)
      if (next == null) {
        break
      }
      current = next
    }
    return current
  }
  if (from === -1) {
    return seek(step === 1 ? 0 : count - 1, step)
  }
  const next = seek(from + step, step)
  if (next != null || !loop) {
    return next
  }
  return seek(step === 1 ? 0 : count - 1, step)
}

/** Whether the listbox has no items: the `items` of a virtualized list, else the mounted count. */
export function isListboxEmpty(options: {
  virtualized: boolean | undefined
  items: readonly unknown[] | undefined
  /** The number of mounted items, `null` while that is not known yet. */
  itemCount: number | null
}) {
  return options.virtualized && options.items ? options.items.length === 0 : options.itemCount === 0
}
