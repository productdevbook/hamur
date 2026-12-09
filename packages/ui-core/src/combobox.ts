import {
  compareItemEquality,
  defaultItemEquality,
  findItemIndex,
  findSelectionIndex,
  resolveSelectedIndex,
} from './item-equality'
import type { ItemEqualityComparer } from './item-equality'
import { flattenLeafItems, stringifyAsLabel } from './value-label'
import type { Group } from './value-label'

/** The Combobox's filtering, highlight bookkeeping, item collections and chip navigation. */

/** What the query is matched against: the collator filter of `getFilter`. */
export interface CollatorContains {
  contains: (item: any, query: string, itemToString?: (item: any) => string) => boolean
}

export type FilterItemToString = ((item: any) => string) & {
  selected?: ((value: any) => string) | undefined
}

export type ComboboxItemFilter = (
  item: any,
  query: string,
  itemToString?: FilterItemToString,
) => boolean

/**
 * Derives the default id assigned to `Combobox.Popup` when the input is rendered inside it.
 * Shared by the popup (which applies it) and the trigger (which references it via `aria-controls`)
 * so the convention only lives in one place.
 */
export function getComboboxPopupId(rootId: string | null | undefined) {
  return rootId == null ? undefined : `${rootId}-popup`
}

/**
 * Enhanced filter using Intl.Collator for more robust string matching.
 * Uses the provided `itemToStringLabel` function if available, otherwise falls back to:
 * - When `item` is an object with a `value` property, that property is used.
 * - When `item` is a primitive (e.g. `string`), it is used directly.
 */
export function createCollatorItemFilter(
  collatorFilter: CollatorContains,
  itemToStringLabel?: FilterItemToString,
) {
  return (item: any, query: string) => {
    if (item == null) {
      return false
    }

    return collatorFilter.contains(item, query, itemToStringLabel)
  }
}

/**
 * Enhanced filter for single selection mode using Intl.Collator that shows all items
 * when query is empty or matches the current selection, making it easier to browse options.
 */
export function createSingleSelectionCollatorFilter(
  collatorFilter: CollatorContains,
  itemToStringLabel?: FilterItemToString,
  selectedValue?: any,
) {
  return (item: any, query: string) => {
    if (item == null) {
      return false
    }
    if (!query) {
      return true
    }

    const selectedValueToString = itemToStringLabel?.selected ?? itemToStringLabel
    const selectedString =
      selectedValue != null ? stringifyAsLabel(selectedValue, selectedValueToString) : ''

    // Handle case-insensitive matching consistently
    if (
      selectedString &&
      collatorFilter.contains(selectedString, query) &&
      selectedString.length === query.length
    ) {
      return true
    }

    return collatorFilter.contains(item, query, itemToStringLabel)
  }
}

/**
 * The query the list is filtered by. A single selection whose label is exactly the query shows the
 * whole list, so the person can browse the other options.
 */
export function resolveFilterQuery(params: {
  single: boolean
  queryChangedAfterOpen: boolean
  query: string
  selectedLabelString: string
  collatorFilter: CollatorContains
  filterQueryProp: string | undefined
}) {
  const { single, queryChangedAfterOpen, query, selectedLabelString, collatorFilter } = params
  const shouldBypassFiltering =
    single &&
    !queryChangedAfterOpen &&
    query !== '' &&
    selectedLabelString.length === query.length &&
    collatorFilter.contains(selectedLabelString, query)

  return {
    shouldBypassFiltering,
    filterQuery: shouldBypassFiltering ? '' : (params.filterQueryProp ?? query),
  }
}

/**
 * Filters the items by the query and limits the result, keeping the groups of a grouped list and
 * dropping the groups left empty. An empty query keeps every item.
 */
export function filterComboboxItems<Item>(params: {
  items: readonly Item[] | readonly Group<Item>[] | undefined
  flatItems: readonly Item[]
  isGrouped: boolean
  filterQuery: string
  limit: number
  filter: ComboboxItemFilter
  filterItemToString: FilterItemToString | undefined
  /** The result for no items; a shared constant keeps its identity stable. */
  empty: Item[]
}): Item[] | Group<Item>[] {
  const { items, flatItems, isGrouped, filterQuery, limit, filter, filterItemToString } = params

  if (!items) {
    return params.empty
  }

  if (isGrouped) {
    const groupedItems = items as readonly Group<Item>[]
    const resultingGroups: Group<Item>[] = []
    let currentCount = 0

    for (const group of groupedItems) {
      if (limit > -1 && currentCount >= limit) {
        break
      }

      const remainingLimit = limit > -1 ? limit - currentCount : Infinity
      const itemsToTake = filterQuery === '' ? group.items.slice(0, remainingLimit) : []

      if (filterQuery !== '') {
        for (const item of group.items) {
          if (itemsToTake.length >= remainingLimit) {
            break
          }
          if (filter(item, filterQuery, filterItemToString)) {
            itemsToTake.push(item)
          }
        }
      }

      if (itemsToTake.length > 0) {
        const newGroup = { ...group, items: itemsToTake }
        resultingGroups.push(newGroup)
        currentCount += itemsToTake.length
      }
    }

    return resultingGroups
  }

  if (filterQuery === '') {
    return limit > -1
      ? flatItems.slice(0, limit)
      : // `flatItems` is readonly. `valuesRef.current`, a mutable ref, can be set to the flat
        // filtered values, which may reference this exact value, creating a mutation risk. An
        // item can never mutate it: the mutating effect bails early when `items` is provided,
        // and this is only ever returned when `items` is provided.
        (flatItems as Item[])
  }

  const limitedItems: Item[] = []
  for (const item of flatItems) {
    if (limit > -1 && limitedItems.length >= limit) {
      break
    }
    if (filter(item, filterQuery, filterItemToString)) {
      limitedItems.push(item)
    }
  }
  return limitedItems
}

/** The input value on the first render: the one given, else the selected label of a single list. */
export function getInitialInputValue(params: {
  hasInputValue: boolean
  defaultInputValue: string | number | readonly string[] | undefined
  single: boolean
  selectedLabel: string
}) {
  if (params.hasInputValue) {
    return params.defaultInputValue ?? ''
  }
  if (params.single) {
    return params.selectedLabel
  }
  return ''
}

/**
 * Whether an input event is the person typing. Composition commits count as typed input; autofill
 * may omit `inputType` or report `insertReplacementText`.
 */
export function isTypedInput(eventType: string, inputType: string | null | undefined) {
  return (
    eventType === 'compositionend' ||
    (inputType != null && inputType !== '' && inputType !== 'insertReplacementText')
  )
}

/** Whether a selection fills the input with the selected label. */
export function shouldFillInputOnSelection(params: {
  selectionMode: 'single' | 'multiple' | 'none'
  hasPopup: boolean
  fillInputOnItemPress: boolean
  inputInsidePopup: boolean
}) {
  return (
    (params.selectionMode === 'none' && params.hasPopup && params.fillInputOnItemPress) ||
    (params.selectionMode === 'single' && !params.inputInsidePopup)
  )
}

/** The value a Field validates and submits: the input for a list without selection. */
export function getComboboxFieldStringValue(
  selectionMode: 'single' | 'multiple' | 'none',
  inputValue: unknown,
  selectedValue: unknown,
  stringify: (value: any) => string,
) {
  if (selectionMode === 'none') {
    return inputValue
  }
  if (Array.isArray(selectedValue)) {
    return selectedValue.map(stringify)
  }
  return stringify(selectedValue)
}

/** Whether the value a Field tracks counts as filled. */
export function isComboboxFilled(
  selectionMode: 'single' | 'multiple' | 'none',
  inputValue: unknown,
  selectedValue: unknown,
) {
  if (selectionMode === 'none') {
    return String(inputValue) !== ''
  }
  return selectionMode === 'multiple'
    ? Array.isArray(selectedValue) && selectedValue.length > 0
    : selectedValue != null
}

/** Whether `Combobox.Clear` shows. */
export function isClearVisible(
  selectionMode: 'single' | 'multiple' | 'none',
  inputValue: unknown,
  selectedValue: unknown,
  hasSelectionChips: boolean,
) {
  if (selectionMode === 'none') {
    return inputValue !== ''
  }
  if (selectionMode === 'single') {
    return selectedValue != null
  }
  return hasSelectionChips
}

/** The value `Combobox.Clear` sets: an empty list for a list value, else `null`. */
export function getClearedSelection(selectedValue: unknown) {
  return Array.isArray(selectedValue) ? [] : null
}

export const NO_ACTIVE_VALUE: unique symbol = Symbol('none')

export interface LastHighlight {
  value: any
  index: number
}

export const INITIAL_LAST_HIGHLIGHT: LastHighlight = {
  value: NO_ACTIVE_VALUE,
  index: -1,
} as const

export type HighlightSyncAction =
  | { kind: 'none' }
  /** Highlight the first item (`autoHighlight: 'always'`). */
  | { kind: 'highlight-first' }
  /** Report that no item is highlighted. */
  | { kind: 'report-none'; clearActive: boolean }
  | { kind: 'report-item'; value: any; index: number }

/**
 * What the list does once the filtered items or the highlight changed: keep the highlight within the
 * list and report it to `onItemHighlighted` once per change.
 */
export function resolveHighlightSync(params: {
  activeIndex: number | null
  candidateItems: readonly any[]
  autoHighlightMode: false | 'always' | 'input-change'
  lastHighlight: LastHighlight
  comparer: ItemEqualityComparer
}): HighlightSyncAction {
  const { activeIndex, candidateItems, lastHighlight } = params

  if (activeIndex == null) {
    if (params.autoHighlightMode === 'always' && candidateItems.length > 0) {
      return { kind: 'highlight-first' }
    }
    return { kind: 'report-none', clearActive: false }
  }

  if (activeIndex >= candidateItems.length) {
    return { kind: 'report-none', clearActive: true }
  }

  const itemValue = candidateItems[activeIndex]
  const previous = lastHighlight.value
  const isSameItem =
    previous !== NO_ACTIVE_VALUE && compareItemEquality(itemValue, previous, params.comparer)

  if (lastHighlight.index !== activeIndex || !isSameItem) {
    return { kind: 'report-item', value: itemValue, index: activeIndex }
  }
  return { kind: 'none' }
}

/** What a request to report the highlight does to the last reported one. */
export function nextLastHighlight(
  last: LastHighlight,
  index: number,
  value: any,
): { last: LastHighlight; report: boolean } {
  if (index === -1) {
    if (last === INITIAL_LAST_HIGHLIGHT) {
      return { last, report: false }
    }
    return { last: INITIAL_LAST_HIGHLIGHT, report: true }
  }
  return { last: { value, index }, report: true }
}

/**
 * What a query typed into the list asks of the highlight, once the filtered list is known:
 * apply it (highlight the first item), drop it, or wait for the results.
 */
export function resolveTypedQueryHighlight(params: {
  autoHighlightMode: false | 'always' | 'input-change'
  inputValue: unknown
  inline: boolean
  /** Whether the input has focus; an inline list does not restore a highlight otherwise. */
  inputFocused: boolean
  listIsNavigable: boolean
  firstItemRegistered: boolean
  itemsAreDerived: boolean
}): 'apply' | 'discard' | 'wait' {
  if (
    !params.autoHighlightMode ||
    String(params.inputValue).trim() === '' ||
    (params.inline && params.autoHighlightMode !== 'always' && !params.inputFocused)
  ) {
    return 'discard'
  }
  // Individually rendered items register without re-running the effect, and their registry has
  // holes mid-reindex, so their request resolves immediately.
  if (params.listIsNavigable && (params.firstItemRegistered || !params.itemsAreDerived)) {
    return 'apply'
  }
  return 'wait'
}

/**
 * Where the highlight goes once the query is cleared: the item a selection just toggled, else the
 * selected item (the anchor the popup uses when it first opens). `undefined` leaves it as it is.
 */
export function resolveClearedQueryHighlight(params: {
  selectedValue: unknown
  selectionMode: 'single' | 'multiple' | 'none'
  registry: readonly any[]
  toggledValue: unknown
  comparer: ItemEqualityComparer
  clearedBySelection: boolean
  autoHighlightMode: false | 'always' | 'input-change'
}): number | null | undefined {
  const { selectedValue, selectionMode, registry, comparer } = params
  const isMultiple = selectionMode === 'multiple'
  const hasSelection =
    isMultiple && Array.isArray(selectedValue)
      ? selectedValue.length > 0
      : selectionMode !== 'none' && selectedValue != null

  if (hasSelection) {
    // A selection-driven clear keeps the just-selected item highlighted; otherwise the highlight
    // returns to the open anchor. A selection that is no longer in the list drops the highlight
    // rather than leaving it on whichever item now occupies that index. `findItemIndex` resolves to
    // -1 when no value was toggled.
    const toggledIndex = findItemIndex(registry, params.toggledValue, comparer)
    return toggledIndex !== -1
      ? toggledIndex
      : findSelectionIndex(registry, selectedValue, comparer, isMultiple)
  }
  if (params.clearedBySelection) {
    return null
  }
  if (params.autoHighlightMode === 'always') {
    return 0
  }
  return undefined
}

/** The input's `inputValue` Escape and Clear leave behind, and what the input does on close. */
export type InputCloseAction =
  | { clear: false }
  | { clear: true; value: string; reason: 'input-clear' | 'none' }

/**
 * What the input value becomes once the popup unmounts: a typed filter that nothing selected is
 * cleared in multiple mode, and a single list takes the selected label (or blank when the input is
 * inside the popup).
 */
export function resolveInputAfterUnmount(params: {
  multiple: boolean
  single: boolean
  inputInsidePopup: boolean
  /** The DOM value of the input, or `null` without an input. */
  domInputValue: string | null
  hadInputClear: boolean
  selectedLabel: string
}): InputCloseAction[] {
  const { multiple, single, inputInsidePopup, domInputValue, selectedLabel } = params
  const actions: InputCloseAction[] = []

  // Multiple selection mode: a typed filter that selected nothing is cleared once the close
  // completes, to avoid a flicker mid-exit and start fresh on the next open.
  if (multiple && domInputValue != null && domInputValue !== '' && !params.hadInputClear) {
    actions.push({ clear: true, value: '', reason: 'input-clear' })
  }

  if (single) {
    if (inputInsidePopup) {
      // The input is rendered inside the popup: clear it so the next open is blank.
      if (domInputValue != null && domInputValue !== '') {
        actions.push({ clear: true, value: '', reason: 'input-clear' })
      }
    } else if (domInputValue != null && domInputValue !== selectedLabel) {
      // The input is outside the popup: sync it to the selected value. With no selection this is
      // treated as clearing the typed filter.
      actions.push({
        clear: true,
        value: selectedLabel,
        reason: selectedLabel === '' ? 'input-clear' : 'none',
      })
    }
  }

  return actions
}

/** Whether Escape on a closed input clears a value, and which value it sets. */
export function getEscapeClear(
  selectionMode: 'single' | 'multiple' | 'none',
  selectedValue: unknown,
) {
  const isClear =
    selectionMode === 'multiple' && Array.isArray(selectedValue)
      ? selectedValue.length === 0
      : selectedValue === null
  return { isClear, value: selectionMode === 'multiple' ? [] : null }
}

/** The arrow keys that move the chip highlight backwards and forwards, in that order. */
export function getChipNavigationKeys(direction: 'ltr' | 'rtl') {
  return direction === 'rtl'
    ? (['ArrowRight', 'ArrowLeft'] as const)
    : (['ArrowLeft', 'ArrowRight'] as const)
}

/** Where the highlight lands once the chip at `index` is removed, or `undefined` for no highlight. */
export function getIndexAfterChipRemoval(index: number, chipCount: number) {
  const nextIndex = index >= chipCount - 1 ? chipCount - 2 : index
  return nextIndex >= 0 ? nextIndex : undefined
}

export type ChipKeyAction =
  /** Focus the chip at `nextIndex`, or the input when it is `undefined`. */
  | { kind: 'focus'; nextIndex: number | undefined; preventDefault: boolean }
  | { kind: 'remove'; nextIndex: number | undefined }
  | { kind: 'open'; nextIndex: undefined }

/** What a key press on the chip at `index` does. */
export function getChipKeyAction(params: {
  key: string
  index: number
  chipCount: number
  selectedCount: number
  direction: 'ltr' | 'rtl'
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
}): ChipKeyAction {
  const { key, index } = params
  const [previousChipKey, nextChipKey] = getChipNavigationKeys(params.direction)

  if (key === previousChipKey) {
    return { kind: 'focus', nextIndex: index > 0 ? index - 1 : undefined, preventDefault: true }
  }
  if (key === nextChipKey) {
    return {
      kind: 'focus',
      nextIndex: index < params.chipCount - 1 ? index + 1 : undefined,
      preventDefault: true,
    }
  }
  if (key === 'Backspace' || key === 'Delete') {
    return { kind: 'remove', nextIndex: getIndexAfterChipRemoval(index, params.selectedCount) }
  }
  if (key === 'Enter' || key === ' ') {
    return { kind: 'focus', nextIndex: undefined, preventDefault: false }
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    return { kind: 'open', nextIndex: undefined }
  }
  // Printable characters (letters, numbers, symbols) go back to the input.
  if (key.length === 1 && !params.ctrlKey && !params.metaKey && !params.altKey) {
    return { kind: 'focus', nextIndex: undefined, preventDefault: false }
  }
  return { kind: 'focus', nextIndex: index, preventDefault: false }
}

/** The chip the input hands focus to on the previous-chip key at the start of an empty caret. */
export function getInputChipFocusIndex(params: {
  key: string
  direction: 'ltr' | 'rtl'
  selectionStart: number | null
  selectedCount: number
  renderedChipsCount: number
}): { handled: boolean; nextIndex: number | undefined } {
  const [previousChipKey] = getChipNavigationKeys(params.direction)
  if (
    params.key === previousChipKey &&
    (params.selectionStart ?? 0) === 0 &&
    params.selectedCount > 0
  ) {
    return {
      handled: true,
      nextIndex: params.renderedChipsCount > 0 ? params.renderedChipsCount - 1 : undefined,
    }
  }
  return { handled: false, nextIndex: undefined }
}

/** The chip Backspace on an empty input removes: the last rendered one. */
export function getBackspaceRemovalIndex(renderedChipsCount: number, selectedCount: number) {
  return renderedChipsCount > 0 ? renderedChipsCount - 1 : selectedCount - 1
}

/** Whether a mouseup on an item commits it (a drag-select that started elsewhere). */
export function shouldCommitItemMouseUp(params: {
  disabled: boolean
  readOnly: boolean
  button: number
  pointerStartedOnItem: boolean
  highlighted: boolean
}) {
  return !(
    params.disabled ||
    params.readOnly ||
    params.button !== 0 ||
    params.pointerStartedOnItem ||
    !params.highlighted
  )
}

/** The ARIA attributes the combobox element (the input, or the trigger) carries. */
export function getComboboxReferenceProps(params: {
  /** The tag name of the input element, or `undefined` before it is known. */
  inputTagName: string | undefined
  expanded: boolean
  grid: boolean
  listId: string | undefined
  readOnly: boolean
  autoComplete: string
}) {
  const isPlainInput = params.inputTagName === 'INPUT'
  // During SSR and initial hydration, the input ref is not available yet. Assume an input-like
  // control so combobox ARIA attributes are present.
  const shouldTreatAsInput = params.inputTagName == null || isPlainInput
  // A non-input control only takes on combobox semantics while the list is exposed, which for an
  // inline list is the whole time.
  const shouldApplyAria = shouldTreatAsInput || params.expanded

  const reference: Record<string, string | undefined> = shouldTreatAsInput
    ? {
        autoComplete: 'off',
        spellCheck: 'false',
        autoCorrect: 'off',
        autoCapitalize: 'none',
      }
    : {}

  if (shouldApplyAria) {
    reference.role = 'combobox'
    reference['aria-expanded'] = params.expanded ? 'true' : 'false'
    reference['aria-haspopup'] = params.grid ? 'grid' : 'listbox'
    reference['aria-controls'] = params.expanded ? params.listId : undefined
    // `readOnly` accepts no input, so no completion of any kind is offered.
    reference['aria-autocomplete'] = params.readOnly ? 'none' : params.autoComplete
  }

  return reference
}

export function findCollectionItem<Item, Value>(
  valueToItem: Map<Value, Item>,
  itemValue: Value,
  isEqual: ItemEqualityComparer<Value>,
): Item | undefined {
  const exactItem = valueToItem.get(itemValue)
  if (exactItem !== undefined || isEqual === defaultItemEquality) {
    return exactItem
  }

  for (const [derivedValue, item] of valueToItem) {
    if (compareItemEquality(derivedValue, itemValue, isEqual)) {
      return item
    }
  }

  return undefined
}

/**
 * Internal shape of a collection made by `createItems()`. The extra members let the root project
 * items to their values and resolve a selected value back to its label while items are unmounted.
 */
export interface ItemCollection<Item = any, Value = any> {
  /**
   * Source items, preserving their flat or grouped structure for collection rendering.
   * `undefined` when the data has not loaded, which the root reads as no items prop at all.
   */
  data: readonly Item[] | readonly Group<Item>[] | undefined
  /** Projects a source item to the value used by selection APIs. */
  value: (item: Item) => Value
  /** Whether a projected value belongs to the collection's own data. */
  hasValue: (value: Value, isEqual: ItemEqualityComparer<Value>) => boolean
  /** Resolves a source item's label while filtering in the source-item domain. */
  itemLabel: (item: Item) => string
  /**
   * Resolves a selected value's label, including values outside the mounted items.
   * `fallback` labels the values the collection cannot resolve at all.
   */
  label(
    valueOrItem: Value,
    isEqual: ItemEqualityComparer<Value>,
    fallback?: ((valueOrItem: Value) => string) | undefined,
  ): string
}

/**
 * Creates a collection for the root's `items` prop. Values and labels are derived on first use.
 * `onDuplicateValue` is called for each item whose derived value an earlier item already has.
 */
export function createItemCollection<Item, Value>(
  data: readonly Item[] | readonly Group<Item>[] | undefined,
  options: {
    getValue: (item: Item) => Value
    getLabel: (item: Item) => string
    onDuplicateValue?: ((derivedValue: Value) => void) | undefined
  },
): ItemCollection<Item, Value> {
  const { getValue, getLabel } = options

  let valueToItem: Map<Value, Item> | null = null

  // Lazily indexes the collection's own `data`, so the accessors never run at creation.
  function ensureDerived() {
    if (valueToItem === null) {
      const derived = new Map<Value, Item>()

      const leafItems = data ? flattenLeafItems<Item>(data) : []

      for (const item of leafItems) {
        // Skipped defensively: the data is documented as free of nullish entries.
        if (item == null) {
          continue
        }

        const derivedValue = getValue(item)
        // First occurrence wins, so a duplicated derived value resolves to one stable label.
        if (!derived.has(derivedValue)) {
          derived.set(derivedValue, item)
        } else {
          options.onDuplicateValue?.(derivedValue)
        }
      }

      valueToItem = derived
    }

    return valueToItem
  }

  // A pure projection with stable identity: the root feeds it to memos and effects, and the
  // collection never stores items it does not own.
  function value(item: Item): Value {
    if (item == null) {
      return item as unknown as Value
    }
    return getValue(item)
  }

  return {
    // Passed through rather than defaulted: data that has not loaded must stay the absence of
    // items rather than an empty list that filters everything away.
    data,
    value,
    hasValue(itemValue, isEqual) {
      return findCollectionItem(ensureDerived(), itemValue, isEqual) !== undefined
    },
    itemLabel: getLabel,
    label(itemValue, isEqual, fallback) {
      const item = findCollectionItem(ensureDerived(), itemValue, isEqual)
      if (item !== undefined) {
        return getLabel(item)
      }

      return stringifyAsLabel(itemValue, fallback as ((item: any) => string) | undefined)
    },
  }
}

/**
 * The externally filtered items projected to their selection values, with a lookup back to the
 * source items.
 */
export function createExternalWindow<Item, Value>(
  filteredItems: readonly Item[] | readonly Group<Item>[],
  itemToValue: (item: Item) => Value,
) {
  const flat = flattenLeafItems<Item>(filteredItems)
  const values = flat.map(itemToValue)
  let valueToItem: Map<Value, Item> | undefined

  return {
    values,
    findItem(itemValue: Value, isEqual: ItemEqualityComparer<Value>): Item | undefined {
      if (!valueToItem) {
        valueToItem = new Map()
        for (let i = 0; i < values.length; i += 1) {
          if (!valueToItem.has(values[i])) {
            valueToItem.set(values[i], flat[i])
          }
        }
      }

      return findCollectionItem(valueToItem, itemValue, isEqual)
    },
  }
}

/** Whether the combobox has a value: a non-empty list in multiple mode, else any non-null value. */
export function hasComboboxValue(
  selectedValue: unknown,
  selectionMode: 'single' | 'multiple' | 'none',
) {
  if (selectedValue == null) {
    return false
  }
  if (selectionMode === 'multiple' && Array.isArray(selectedValue)) {
    return selectedValue.length > 0
  }
  return true
}

/** Whether `itemValue` is selected, by the list when the value is one. */
export function isComboboxItemSelected(
  selectedValue: unknown,
  itemValue: unknown,
  comparer: ItemEqualityComparer,
) {
  if (Array.isArray(selectedValue)) {
    return selectedValue.some((selectedItem) =>
      compareItemEquality(itemValue, selectedItem, comparer),
    )
  }
  return compareItemEquality(itemValue, selectedValue, comparer)
}

/** The selected index after an individually rendered item registered at `index`. */
export function claimComboboxSelectedIndex(params: {
  index: number
  itemValue: unknown
  values: readonly unknown[]
  selectedValue: unknown
  selectionMode: 'single' | 'multiple' | 'none'
  comparer: ItemEqualityComparer
  currentIndex: number | null
}): number | null {
  const { index, itemValue, selectedValue, comparer } = params
  if (params.selectionMode === 'multiple' && Array.isArray(selectedValue)) {
    return resolveSelectedIndex(
      index,
      itemValue,
      params.values,
      selectedValue,
      comparer,
      params.currentIndex,
    )
  }
  return compareItemEquality(itemValue, selectedValue, comparer) ? index : params.currentIndex
}

/** The chip to clear the highlight for when the chip with `removedItem` is removed. */
export function shouldClearHighlightForRemovedChip(params: {
  activeIndex: number | null
  values: readonly unknown[]
  removedItem: unknown
  comparer: ItemEqualityComparer
}) {
  if (params.activeIndex == null) {
    return false
  }
  // Try the current visible list first; if it is not found, it is filtered out and can't be the
  // highlighted item.
  const removedIndex = findItemIndex(params.values, params.removedItem, params.comparer)
  return removedIndex !== -1 && params.activeIndex === removedIndex
}

/** The id of the item at `index`, once the item has registered its place in the list. */
export function getComboboxItemId(
  rootId: string | undefined,
  index: number,
  hasRegistered: boolean,
) {
  return rootId != null && hasRegistered ? `${rootId}-${index}` : undefined
}

/** The role and selection state of an item; a cell of a row in a grid. */
export function getComboboxItemAria(params: {
  isRow: boolean
  selectionMode: 'single' | 'multiple' | 'none'
  selected: boolean
}) {
  return {
    role: params.isRow ? 'gridcell' : 'option',
    'aria-selected': params.selectionMode !== 'none' ? params.selected : undefined,
  }
}

/** The role and state attributes of the list. */
export function getComboboxListAria(params: {
  grid: boolean
  multiple: boolean
  readOnly: boolean
}) {
  return {
    role: params.grid ? 'grid' : 'listbox',
    'aria-multiselectable': params.multiple ? ('true' as const) : undefined,
    // On a grid the attribute describes cell editability, not selection, so it's left to the
    // combobox element in that mode.
    'aria-readonly': !params.grid && params.readOnly ? true : undefined,
  }
}

/**
 * `group` is not a valid owned element of `grid`, and `row` must be owned by `grid`, `rowgroup`, or
 * `treegrid`.
 */
export function getComboboxGroupRole(grid: boolean) {
  return grid ? 'rowgroup' : 'group'
}

/**
 * NVDA enters browse mode instead of staying in focus mode when navigating with arrow keys inside a
 * container unless it has a toolbar role.
 */
export function getComboboxChipsRole(hasSelectionChips: boolean) {
  return hasSelectionChips ? 'toolbar' : undefined
}
