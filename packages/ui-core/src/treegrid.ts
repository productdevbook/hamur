import {
  DEFAULT_DATA_TABLE_LABELS,
  getDataTableAnnouncement,
  getDataTableKeyMove,
  getDataTableTargetCell,
} from './data-table'
import type {
  DataTableAnnouncement,
  DataTableKeyModifiers,
  DataTableLabels,
  DataTableMove,
} from './data-table'
import type { Props } from './props'
import {
  DEFAULT_TREE_LABELS,
  formatTreeLabel,
  getTreeAnnouncement,
  getTreeKeyTarget,
  isTreeExpandSiblingsKey,
} from './tree'
import type { TreeAnnouncement, TreeCheckedState, TreeKeyMove, TreeLabels, TreeRow } from './tree'

/**
 * Treegrid's model: a table whose body rows are the visible rows of a tree (Tree's model and
 * rows), with row focus and cell focus in one grid. The keys, the ARIA of the grid and its rows,
 * the row state and the texts.
 */

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

/** What a key does: a Data Table move, or `*` (expand the siblings). */
export type TreegridKeyMove = DataTableMove | 'expandSiblings'

/**
 * The move a key makes, `null` for a key the grid does not move on: Data Table's moves (Alt with
 * anything ignored, Ctrl/Cmd only with Home and End, Left and Right swapped in right-to-left),
 * and `*` from the main keys or the numpad.
 */
export function getTreegridKeyMove(options: {
  key: string
  code?: string | undefined
  modifiers: DataTableKeyModifiers
  direction: 'ltr' | 'rtl'
}): TreegridKeyMove | null {
  const { modifiers } = options
  if (isTreeExpandSiblingsKey(options)) {
    return modifiers.ctrlKey || modifiers.metaKey || modifiers.altKey ? null : 'expandSiblings'
  }
  return getDataTableKeyMove(options)
}

/** Where focus is: a row (`column` `null`) or one of its cells. */
export interface TreegridFocus {
  /** The index in the grid's rows. */
  row: number
  column: number | null
}

/** What a key does from the focus. */
export type TreegridKeyAction<Item = any> =
  | { type: 'focus'; row: number; column: number | null }
  | { type: 'expand'; row: TreeRow<Item> }
  | { type: 'collapse'; row: TreeRow<Item> }
  | { type: 'expandSiblings'; row: TreeRow<Item> }

const ROW_MOVES: Partial<Record<DataTableMove, TreeKeyMove>> = {
  down: 'next',
  up: 'previous',
  rowStart: 'first',
  first: 'first',
  rowEnd: 'last',
  last: 'last',
  pageDown: 'pageDown',
  pageUp: 'pageUp',
}

/**
 * Where a key goes from the focus. `rows` are the grid's rows in order: the visible tree rows of
 * the body, and `null` for a header or footer row, which takes cell focus only.
 *
 * On a row: Right expands a closed parent and otherwise moves to the first cell; Left collapses an
 * open parent and otherwise moves to the parent row; Up, Down, Home, End and the Page keys move
 * over the body rows. A disabled row moves but does not expand or collapse.
 *
 * On a cell: Right and Left move along the row, Left from the first cell to the row; Up, Down and
 * the Page keys keep the column over every row; Home and End go to the row's first and last cell;
 * Ctrl+Home and Ctrl+End keep the column on the first and last row. Nothing wraps.
 */
export function getTreegridKeyTarget<Item>(options: {
  move: TreegridKeyMove
  focus: TreegridFocus
  rows: readonly (TreeRow<Item> | null)[]
  columnCount: number
}): TreegridKeyAction<Item> | null {
  const { move, focus, rows, columnCount } = options
  const current = rows[focus.row]
  if (current === undefined) {
    return null
  }
  if (move === 'expandSiblings') {
    return current ? { type: 'expandSiblings', row: current } : null
  }
  if (focus.column === null) {
    return current ? getRowTarget(move, focus.row, current, rows, columnCount) : null
  }
  const column = focus.column
  if (move === 'previous' && column === 0) {
    return current ? { type: 'focus', row: focus.row, column: null } : null
  }
  if (move === 'first' || move === 'last') {
    const row = move === 'first' ? 0 : rows.length - 1
    return row === focus.row ? null : { type: 'focus', row, column }
  }
  const target = getDataTableTargetCell({
    move,
    row: focus.row,
    column,
    rowCount: rows.length,
    columnCount,
  })
  if (!target || (target.row === focus.row && target.column === column)) {
    return null
  }
  return { type: 'focus', row: target.row, column: target.column }
}

function getRowTarget<Item>(
  move: DataTableMove,
  from: number,
  current: TreeRow<Item>,
  rows: readonly (TreeRow<Item> | null)[],
  columnCount: number,
): TreegridKeyAction<Item> | null {
  if (move === 'next') {
    if (current.expandable && !current.expanded && !current.disabled) {
      return { type: 'expand', row: current }
    }
    return columnCount > 0 ? { type: 'focus', row: from, column: 0 } : null
  }
  const body: TreeRow<Item>[] = []
  const gridIndex: number[] = []
  rows.forEach((row, index) => {
    if (row) {
      body.push(row)
      gridIndex.push(index)
    }
  })
  const treeMove: TreeKeyMove | undefined = move === 'previous' ? 'out' : ROW_MOVES[move]
  if (!treeMove) {
    return null
  }
  const action = getTreeKeyTarget({
    move: treeMove,
    rows: body,
    from: body.indexOf(current),
    loop: false,
  })
  if (!action) {
    return null
  }
  if (action.type === 'focus') {
    return { type: 'focus', row: gridIndex[action.index], column: null }
  }
  return action.type === 'collapse' ? { type: 'collapse', row: current } : null
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export type TreegridLabels = DataTableLabels &
  Pick<
    TreeLabels,
    | 'loading'
    | 'loaded'
    | 'loadedOne'
    | 'empty'
    | 'loadError'
    | 'expandedSiblings'
    | 'expanded'
    | 'collapsed'
  >

export const DEFAULT_TREEGRID_LABELS: TreegridLabels = {
  ...DEFAULT_DATA_TABLE_LABELS,
  loading: DEFAULT_TREE_LABELS.loading,
  loaded: DEFAULT_TREE_LABELS.loaded,
  loadedOne: DEFAULT_TREE_LABELS.loadedOne,
  empty: DEFAULT_TREE_LABELS.empty,
  loadError: DEFAULT_TREE_LABELS.loadError,
  expandedSiblings: DEFAULT_TREE_LABELS.expandedSiblings,
  expanded: DEFAULT_TREE_LABELS.expanded,
  collapsed: DEFAULT_TREE_LABELS.collapsed,
}

/** The texts with the given ones replacing the defaults. */
export function getTreegridLabels(labels: Partial<TreegridLabels> | undefined): TreegridLabels {
  const result = { ...DEFAULT_TREEGRID_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof TreegridLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Replaces the `{placeholder}`s of `template`; an unknown one stays as written. */
export function formatTreegridLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatTreeLabel(template, values)
}

/** What the status region announces: the sort and the selection, and the loads and expansions. */
export type TreegridAnnouncement =
  | DataTableAnnouncement
  | { type: 'loading' | 'empty' | 'loadError' | 'expanded' | 'collapsed'; name: string }
  | { type: 'loaded'; name: string; count: number }
  | { type: 'expandedSiblings'; count: number }

const TREE_TYPES = new Set([
  'loading',
  'loaded',
  'empty',
  'loadError',
  'expanded',
  'collapsed',
  'expandedSiblings',
])

/** The text of an announcement; empty when its label is empty. */
export function getTreegridAnnouncement(
  announcement: TreegridAnnouncement,
  labels: TreegridLabels,
  locale?: Intl.LocalesArgument | undefined,
): string {
  if (TREE_TYPES.has(announcement.type)) {
    return getTreeAnnouncement(
      announcement as TreeAnnouncement,
      { ...DEFAULT_TREE_LABELS, ...labels },
      locale,
    )
  }
  return getDataTableAnnouncement(announcement as DataTableAnnouncement, labels, locale)
}

// ---------------------------------------------------------------------------------------------
// ARIA and state
// ---------------------------------------------------------------------------------------------

/** The ARIA attributes of the table. Focus is roving, so there is no `aria-activedescendant`. */
export function getTreegridAriaProps(options: {
  multiple: boolean
  disabled: boolean
  /** Header rows, visible body rows and footer rows, when virtualized. */
  rowCount: number | undefined
  columnCount: number | undefined
}): Props {
  return {
    role: 'treegrid',
    'aria-multiselectable': options.multiple || undefined,
    'aria-disabled': options.disabled || undefined,
    'aria-rowcount': options.rowCount,
    'aria-colcount': options.columnCount,
  }
}

/**
 * The ARIA attributes of a row. A body row (`row` given) writes its level, position and size
 * always, `aria-expanded` when it is a parent (one whose children are not loaded included), and
 * `aria-selected` when the grid is selectable; a header or footer row writes none of them.
 */
export function getTreegridRowAriaProps(options: {
  row: TreeRow | null
  selectable: boolean
  selected: boolean
  disabled: boolean
  busy: boolean
  /** The 1-based `aria-rowindex` of a virtualized grid. */
  rowIndex: number | undefined
}): Props {
  const { row } = options
  return {
    role: 'row',
    'aria-level': row?.level,
    'aria-posinset': row?.posinset,
    'aria-setsize': row?.setsize,
    'aria-expanded': row?.expandable ? row.expanded : undefined,
    'aria-selected': row && options.selectable ? options.selected : undefined,
    'aria-disabled': options.disabled || undefined,
    'aria-busy': options.busy || undefined,
    'aria-rowindex': options.rowIndex,
  }
}

/**
 * Whether a body row is selected: its own value without `cascade`; with it, only when its check
 * state is `checked` (a mixed parent is not selected; its RowCheckbox shows `mixed`).
 */
export function isTreegridRowSelected(options: {
  cascade: boolean
  selected: boolean
  checked: TreeCheckedState
}) {
  return options.cascade ? options.checked === 'checked' : options.selected
}

/** The state of a row, as its parts and their data attributes read it. */
export interface TreegridRowState {
  expanded: boolean
  leaf: boolean
  level: number
  selected: boolean
  disabled: boolean
  /** Focus is on the row or in one of its cells. */
  highlighted: boolean
  loading: boolean
  loadError: boolean
}

/** The state of a row from its place and the grid's state; a header or footer row has level 0. */
export function getTreegridRowState(options: {
  row: TreeRow | null
  selected: boolean
  disabled: boolean
  highlighted: boolean
  loading: boolean
  loadError: boolean
}): TreegridRowState {
  const { row } = options
  return {
    expanded: Boolean(row?.expanded),
    leaf: row ? !row.expandable : false,
    level: row?.level ?? 0,
    selected: options.selected,
    disabled: options.disabled,
    highlighted: options.highlighted,
    loading: options.loading,
    loadError: options.loadError,
  }
}

/** The CSS variable of a row header's indentation. */
export function getTreegridRowHeaderStyle(level: number) {
  return { '--treegrid-row-level': String(level) }
}
