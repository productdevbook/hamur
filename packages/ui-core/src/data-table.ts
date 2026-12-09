import { compareItemEquality, defaultItemEquality } from './item-equality'
import type { ItemEqualityComparer } from './item-equality'
import { LISTBOX_PAGE_SIZE } from './listbox'
import { formatPaginationLabel } from './pagination'

/** Data Table's model: sort, keys, the grid's cell moves, select-all, texts and state. */

// ---------------------------------------------------------------------------------------------
// Sort
// ---------------------------------------------------------------------------------------------

export type DataTableSortDirection = 'ascending' | 'descending'

/** The current sort: one column and its direction, or none. */
export type DataTableSort = { column: string; direction: DataTableSortDirection } | null

/**
 * The sort after a press on a column's sort trigger: another column (or none) sorted gives this
 * column at `firstDirection`; this column at `firstDirection` gives the other direction; this
 * column at the other direction gives `null` with `allowUnsorted`, else `firstDirection` again.
 */
export function getDataTableNextSort(options: {
  sort: DataTableSort
  column: string
  firstDirection: DataTableSortDirection
  allowUnsorted: boolean
}): DataTableSort {
  const { sort, column, firstDirection, allowUnsorted } = options
  const other: DataTableSortDirection = firstDirection === 'ascending' ? 'descending' : 'ascending'
  if (!sort || sort.column !== column) {
    return { column, direction: firstDirection }
  }
  if (sort.direction === firstDirection) {
    return { column, direction: other }
  }
  return allowUnsorted ? null : { column, direction: firstDirection }
}

/** The direction of `column` in `sort`, `null` when another column or none is sorted. */
export function getDataTableSortDirection(
  sort: DataTableSort | undefined,
  column: string | undefined,
): DataTableSortDirection | null {
  return sort && column !== undefined && sort.column === column ? sort.direction : null
}

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

/** Where a navigation key on a cell goes. */
export type DataTableMove =
  | 'next'
  | 'previous'
  | 'up'
  | 'down'
  | 'rowStart'
  | 'rowEnd'
  | 'first'
  | 'last'
  | 'pageUp'
  | 'pageDown'

export interface DataTableKeyModifiers {
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
}

/**
 * The move a navigation key makes on a cell, `null` for a key the grid does not move on (Alt with
 * anything, Ctrl/Cmd with anything but Home and End). Shift is left to the caller, which takes it
 * only for selection ranges. Left and Right swap in right-to-left.
 */
export function getDataTableKeyMove(options: {
  key: string
  modifiers: DataTableKeyModifiers
  direction: 'ltr' | 'rtl'
}): DataTableMove | null {
  const { key, modifiers, direction } = options
  if (modifiers.altKey) {
    return null
  }
  const mod = modifiers.ctrlKey || modifiers.metaKey
  if (key === 'Home' || key === 'End') {
    if (mod) {
      return key === 'Home' ? 'first' : 'last'
    }
    return key === 'Home' ? 'rowStart' : 'rowEnd'
  }
  if (mod) {
    return null
  }
  switch (key) {
    case 'PageDown':
      return 'pageDown'
    case 'PageUp':
      return 'pageUp'
    case 'ArrowDown':
      return 'down'
    case 'ArrowUp':
      return 'up'
    case 'ArrowRight':
      return direction === 'rtl' ? 'previous' : 'next'
    case 'ArrowLeft':
      return direction === 'rtl' ? 'next' : 'previous'
    default:
      return null
  }
}

/**
 * The cell a move lands on, as a row index among `rowCount` rows and a column index among
 * `columnCount` columns, or `null` when it goes nowhere. The arrows stop at the edges (no wrap);
 * Home, End and the Page keys clamp; Page keys move `LISTBOX_PAGE_SIZE` rows.
 */
export function getDataTableTargetCell(options: {
  move: DataTableMove
  row: number
  column: number
  rowCount: number
  columnCount: number
}): { row: number; column: number } | null {
  const { move, row, column, rowCount, columnCount } = options
  if (rowCount === 0 || columnCount === 0) {
    return null
  }
  const lastRow = rowCount - 1
  const lastColumn = columnCount - 1
  const clampedColumn = Math.min(Math.max(column, 0), lastColumn)
  switch (move) {
    case 'next':
      return column < lastColumn ? { row, column: column + 1 } : null
    case 'previous':
      return column > 0 ? { row, column: Math.min(column - 1, lastColumn) } : null
    case 'down':
      return row < lastRow ? { row: row + 1, column: clampedColumn } : null
    case 'up':
      return row > 0 ? { row: row - 1, column: clampedColumn } : null
    case 'rowStart':
      return { row, column: 0 }
    case 'rowEnd':
      return { row, column: lastColumn }
    case 'first':
      return { row: 0, column: 0 }
    case 'last':
      return { row: lastRow, column: lastColumn }
    case 'pageDown':
      return { row: Math.min(row + LISTBOX_PAGE_SIZE, lastRow), column: clampedColumn }
    default:
      return { row: Math.max(row - LISTBOX_PAGE_SIZE, 0), column: clampedColumn }
  }
}

// ---------------------------------------------------------------------------------------------
// Selection
// ---------------------------------------------------------------------------------------------

/**
 * The state of the select-all checkbox over the enabled rows: `true` when every one is selected,
 * `'mixed'` when some are, `false` when none is (or no row can be selected).
 */
export function getDataTableSelectAllState(options: {
  value: readonly unknown[]
  itemValues: readonly unknown[]
  /** Which of `itemValues` cannot be selected. */
  disabled: readonly boolean[]
  comparer?: ItemEqualityComparer | undefined
}): boolean | 'mixed' {
  const comparer = options.comparer ?? defaultItemEquality
  let enabled = 0
  let selected = 0
  options.itemValues.forEach((itemValue, index) => {
    if (options.disabled[index]) {
      return
    }
    enabled += 1
    if (options.value.some((entry) => compareItemEquality(itemValue, entry, comparer))) {
      selected += 1
    }
  })
  if (selected === 0) {
    return false
  }
  return selected === enabled ? true : 'mixed'
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface DataTableLabels {
  /** Announced when the sort changes to a column, ascending. */
  sortedAscending: string
  /** Announced when the sort changes to a column, descending. */
  sortedDescending: string
  /** Announced when the sort is cleared. */
  unsorted: string
  /** The `aria-label` of a row checkbox; its name adds the row header. */
  selectRow: string
  /** The `aria-label` of the select-all checkbox. */
  selectAll: string
  /** Announced when a row is selected in grid mode. */
  selected: string
  /** Announced when a row is deselected in grid mode. */
  deselected: string
  /** Announced after a range: the total selected. */
  selectedCount: string
  /** Announced after a range when one row is selected in total. */
  selectedCountOne: string
  /** Announced after every row was selected. */
  selectedAll: string
  /** Announced after the rows were cleared. */
  clearedAll: string
}

export const DEFAULT_DATA_TABLE_LABELS: DataTableLabels = {
  sortedAscending: 'Sorted by {column}, ascending',
  sortedDescending: 'Sorted by {column}, descending',
  unsorted: 'Not sorted',
  selectRow: 'Select',
  selectAll: 'Select all',
  selected: '{name} selected',
  deselected: '{name} not selected',
  selectedCount: '{count} rows selected',
  selectedCountOne: '1 row selected',
  selectedAll: '{count} rows selected',
  clearedAll: 'Selection cleared',
}

/** The texts with the given ones replacing the defaults. */
export function getDataTableLabels(labels: Partial<DataTableLabels> | undefined): DataTableLabels {
  const result = { ...DEFAULT_DATA_TABLE_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof DataTableLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Replaces the `{placeholder}`s of `template`; an unknown one stays as written. */
export function formatDataTableLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatPaginationLabel(template, values)
}

/** What the status region announces. */
export type DataTableAnnouncement =
  | { type: 'sorted'; column: string; direction: DataTableSortDirection }
  | { type: 'unsorted' | 'clearedAll' }
  | { type: 'selected' | 'deselected'; name: string }
  | { type: 'selectedCount' | 'selectedAll'; count: number }

function formatCount(count: number, locale: Intl.LocalesArgument | undefined) {
  return new Intl.NumberFormat(locale).format(count)
}

/** The text of an announcement; empty when its label is empty. */
export function getDataTableAnnouncement(
  announcement: DataTableAnnouncement,
  labels: DataTableLabels,
  locale?: Intl.LocalesArgument | undefined,
): string {
  switch (announcement.type) {
    case 'sorted':
      return formatDataTableLabel(
        announcement.direction === 'ascending' ? labels.sortedAscending : labels.sortedDescending,
        { column: announcement.column },
      )
    case 'unsorted':
    case 'clearedAll':
      return labels[announcement.type]
    case 'selected':
    case 'deselected':
      return formatDataTableLabel(labels[announcement.type], { name: announcement.name })
    case 'selectedCount':
      return announcement.count === 1
        ? formatDataTableLabel(labels.selectedCountOne, { count: formatCount(1, locale) })
        : formatDataTableLabel(labels.selectedCount, {
            count: formatCount(announcement.count, locale),
          })
    default:
      return formatDataTableLabel(labels.selectedAll, {
        count: formatCount(announcement.count, locale),
      })
  }
}

export type DataTableSection = 'header' | 'body' | 'footer'

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

export interface DataTableRowState {
  selected: boolean
  disabled: boolean
  highlighted: boolean
}

export interface DataTableColumnHeaderState {
  sortable: boolean
  sortDirection: DataTableSortDirection | null
  highlighted: boolean
}

export interface DataTableCellState {
  selected: boolean
  disabled: boolean
  highlighted: boolean
}
