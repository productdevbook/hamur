import { compareItemEquality, defaultItemEquality } from './item-equality'
import type { ItemEqualityComparer } from './item-equality'
import { LISTBOX_PAGE_SIZE, getListboxTargetIndex } from './listbox'
import { formatPaginationLabel } from './pagination'
import type { Props } from './props'

/** Grid List's model: keys, the wrapped layout's columns, moves, texts, ARIA and state. */

export type GridListLayout = 'list' | 'grid'

export type GridListOrientation = 'horizontal' | 'vertical'

export type GridListDropPosition = 'before' | 'after'

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

/** Arrows land on disabled rows: no index is skipped. */
const NONE_DISABLED = () => false

/** Where a navigation key on a row goes. `up`, `down`, `lineStart` and `lineEnd` are the wrapped layout's. */
export type GridListMove =
  | 'next'
  | 'previous'
  | 'up'
  | 'down'
  | 'lineStart'
  | 'lineEnd'
  | 'first'
  | 'last'
  | 'pageUp'
  | 'pageDown'

export interface GridListKeyModifiers {
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
}

/**
 * The move a navigation key makes on a row, `null` for a key the list does not move on (Up in a
 * horizontal list, an extra modifier). Shift is allowed (ranges); Ctrl/Cmd only with Home and End.
 * Left and Right swap in right-to-left.
 */
export function getGridListKeyMove(options: {
  key: string
  modifiers: GridListKeyModifiers
  layout: GridListLayout
  orientation: GridListOrientation
  direction: 'ltr' | 'rtl'
}): GridListMove | null {
  const { key, modifiers, layout, orientation, direction } = options
  if (modifiers.altKey) {
    return null
  }
  const mod = modifiers.ctrlKey || modifiers.metaKey
  if (key === 'Home' || key === 'End') {
    if (layout === 'grid' && !mod) {
      return key === 'Home' ? 'lineStart' : 'lineEnd'
    }
    return key === 'Home' ? 'first' : 'last'
  }
  if (mod) {
    return null
  }
  if (key === 'PageDown') {
    return 'pageDown'
  }
  if (key === 'PageUp') {
    return 'pageUp'
  }
  const rtl = direction === 'rtl'
  const inline =
    key === 'ArrowRight'
      ? rtl
        ? 'previous'
        : 'next'
      : key === 'ArrowLeft'
        ? rtl
          ? 'next'
          : 'previous'
        : null
  if (layout === 'grid') {
    if (key === 'ArrowDown') {
      return 'down'
    }
    if (key === 'ArrowUp') {
      return 'up'
    }
    return inline
  }
  if (orientation === 'horizontal') {
    return inline
  }
  if (key === 'ArrowDown') {
    return 'next'
  }
  if (key === 'ArrowUp') {
    return 'previous'
  }
  return null
}

/**
 * The index a move lands on among `count` rows, `null` when it goes nowhere. Disabled rows are
 * landed on. The list layouts move along one line (`columns` is ignored); the wrapped layout adds
 * the column moves: Down into a short last line lands on the last row, and with `loop` Up and Down
 * wrap within the column (the last row when that column is short). Home, End and the Page keys clamp.
 */
export function getGridListTargetIndex(options: {
  move: GridListMove
  from: number
  count: number
  /** The column count of the wrapped layout; `1` for the list layouts. */
  columns: number
  loop: boolean
}): number | null {
  const { move, from, count, loop } = options
  if (count === 0) {
    return null
  }
  const columns = Math.max(1, Math.floor(options.columns))
  if (
    move === 'next' ||
    move === 'previous' ||
    move === 'first' ||
    move === 'last' ||
    (columns === 1 && (move === 'pageUp' || move === 'pageDown'))
  ) {
    return getListboxTargetIndex({ move, from, count, isDisabled: NONE_DISABLED, loop })
  }
  if (columns === 1 && (move === 'up' || move === 'down')) {
    return getListboxTargetIndex({
      move: move === 'down' ? 'next' : 'previous',
      from,
      count,
      isDisabled: NONE_DISABLED,
      loop,
    })
  }
  const start = from === -1 ? 0 : from
  if (move === 'lineStart' || move === 'lineEnd') {
    const lineStart = start - (start % columns)
    return move === 'lineStart' ? lineStart : Math.min(lineStart + columns - 1, count - 1)
  }
  const lastLine = Math.floor((count - 1) / columns)
  const down = (index: number, wrap: boolean): number | null => {
    if (index + columns < count) {
      return index + columns
    }
    if (Math.floor(index / columns) < lastLine) {
      return count - 1
    }
    return wrap ? index % columns : null
  }
  const up = (index: number, wrap: boolean): number | null => {
    if (index - columns >= 0) {
      return index - columns
    }
    if (!wrap) {
      return null
    }
    return Math.min(lastLine * columns + (index % columns), count - 1)
  }
  if (move === 'down' || move === 'up') {
    if (from === -1) {
      return move === 'down' ? 0 : count - 1
    }
    return move === 'down' ? down(from, loop) : up(from, loop)
  }
  let current = start
  for (let moved = 0; moved < LISTBOX_PAGE_SIZE; moved += 1) {
    const next = move === 'pageDown' ? down(current, false) : up(current, false)
    if (next == null) {
      break
    }
    current = next
  }
  return current
}

/**
 * The column count of the wrapped layout from the rendered rows' block offsets (their `top` in
 * document order): the rows on the first row's line.
 */
export function getGridListColumnCount(offsets: readonly number[]) {
  if (offsets.length === 0) {
    return 1
  }
  const first = offsets[0]
  let columns = 0
  for (const offset of offsets) {
    if (Math.abs(offset - first) >= 1) {
      break
    }
    columns += 1
  }
  return Math.max(1, columns)
}

// ---------------------------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------------------------

/** A move of rows: they land before or after `target`. */
export interface GridListMoveDetails<Value = any> {
  items: Value[]
  target: Value
  position: GridListDropPosition
}

/**
 * Whether a move may happen: never with a disabled moved row, onto a disabled target or onto one
 * of the moved rows, nor when `canMove` refuses it. `isDisabled` also answers `true` for a value
 * the list does not know.
 */
export function getGridListMoveValidity(options: {
  details: GridListMoveDetails
  isDisabled(value: unknown): boolean
  canMove?: ((details: GridListMoveDetails) => boolean) | undefined
  comparer?: ItemEqualityComparer | undefined
}): boolean {
  const { details, isDisabled } = options
  const comparer = options.comparer ?? defaultItemEquality
  if (details.items.length === 0) {
    return false
  }
  if (details.items.some((value) => isDisabled(value))) {
    return false
  }
  if (isDisabled(details.target)) {
    return false
  }
  if (details.items.some((value) => compareItemEquality(value, details.target, comparer))) {
    return false
  }
  return options.canMove ? options.canMove(details) : true
}

/**
 * Where a keyboard move lands: before the focused row when it is above the first moved row, else
 * after it, so the rows take its place in the direction the user went.
 */
export function getGridListKeyboardDrop(options: {
  targetIndex: number
  firstMovedIndex: number
}): GridListDropPosition {
  return options.targetIndex < options.firstMovedIndex ? 'before' : 'after'
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface GridListLabels {
  /** Announced when one row is selected; empty is not announced. */
  selected: string
  /** Announced when one row is deselected; empty is not announced. */
  deselected: string
  /** Announced after a range changed several rows: the total selected. */
  selectedCount: string
  /** Announced after a range when one row is selected in total. */
  selectedCountOne: string
  /** Announced after Ctrl/Cmd+A selected the rows. */
  selectedAll: string
  /** Announced after Ctrl/Cmd+A cleared them. */
  clearedAll: string
  /** Announced when a move of several rows starts. */
  cut: string
  /** Announced when a move of one row starts. */
  cutOne: string
  /** Announced after several rows moved before a target. */
  movedBefore: string
  /** Announced after one row moved before a target. */
  movedBeforeOne: string
  /** Announced after several rows moved after a target. */
  movedAfter: string
  /** Announced after one row moved after a target. */
  movedAfterOne: string
  /** Announced when a pending move is canceled. */
  moveCanceled: string
}

export const DEFAULT_GRID_LIST_LABELS: GridListLabels = {
  selected: '{name} selected',
  deselected: '{name} not selected',
  selectedCount: '{count} items selected',
  selectedCountOne: '1 item selected',
  selectedAll: '{count} items selected',
  clearedAll: 'Selection cleared',
  cut: '{count} items ready to move',
  cutOne: '{name} ready to move',
  movedBefore: '{count} items moved before {target}',
  movedBeforeOne: '{name} moved before {target}',
  movedAfter: '{count} items moved after {target}',
  movedAfterOne: '{name} moved after {target}',
  moveCanceled: 'Move canceled',
}

/** The texts with the given ones replacing the defaults. */
export function getGridListLabels(labels: Partial<GridListLabels> | undefined): GridListLabels {
  const result = { ...DEFAULT_GRID_LIST_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof GridListLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Replaces the `{placeholder}`s of `template`; an unknown one stays as written. */
export function formatGridListLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatPaginationLabel(template, values)
}

/** What the status region announces. */
export type GridListAnnouncement =
  | { type: 'selected' | 'deselected'; name: string }
  | { type: 'selectedCount' | 'selectedAll'; count: number }
  | { type: 'clearedAll' | 'moveCanceled' }
  | { type: 'cut'; names: string[] }
  | { type: 'moved'; names: string[]; target: string; position: GridListDropPosition }

function formatCount(count: number, locale: Intl.LocalesArgument | undefined) {
  return new Intl.NumberFormat(locale).format(count)
}

/** The text of an announcement; empty when its label is empty. */
export function getGridListAnnouncement(
  announcement: GridListAnnouncement,
  labels: GridListLabels,
  locale?: Intl.LocalesArgument | undefined,
): string {
  switch (announcement.type) {
    case 'selected':
    case 'deselected':
      return formatGridListLabel(labels[announcement.type], { name: announcement.name })
    case 'selectedCount':
      return announcement.count === 1
        ? formatGridListLabel(labels.selectedCountOne, { count: formatCount(1, locale) })
        : formatGridListLabel(labels.selectedCount, {
            count: formatCount(announcement.count, locale),
          })
    case 'selectedAll':
      return formatGridListLabel(labels.selectedAll, {
        count: formatCount(announcement.count, locale),
      })
    case 'clearedAll':
    case 'moveCanceled':
      return labels[announcement.type]
    case 'cut':
      return announcement.names.length === 1
        ? formatGridListLabel(labels.cutOne, { name: announcement.names[0] })
        : formatGridListLabel(labels.cut, {
            count: formatCount(announcement.names.length, locale),
          })
    default: {
      const key = announcement.position === 'before' ? 'movedBefore' : 'movedAfter'
      const one = announcement.names.length === 1
      return formatGridListLabel(labels[one ? (`${key}One` as const) : key], {
        name: announcement.names[0],
        count: formatCount(announcement.names.length, locale),
        target: announcement.target,
      })
    }
  }
}

// ---------------------------------------------------------------------------------------------
// ARIA and state
// ---------------------------------------------------------------------------------------------

/**
 * The ARIA attributes of the grid. Never `aria-orientation` (invalid on `grid`), nor
 * `aria-readonly`, `aria-required` or `aria-invalid`. Focus is roving, so there is no tabindex.
 */
export function getGridListAriaProps(options: {
  id: string | undefined
  selectable: boolean
  multiple: boolean
  disabled: boolean
  /** The number of rows of a virtualized list. */
  rowCount?: number | undefined
}): Props {
  return {
    id: options.id,
    role: 'grid',
    'aria-multiselectable': (options.selectable && options.multiple) || undefined,
    'aria-disabled': options.disabled || undefined,
    'aria-rowcount': options.rowCount,
  }
}

/**
 * The ARIA attributes of a row: `aria-selected` only on a selectable row (ARIA 1.3: no implicit
 * selection on a `row`), `aria-rowindex` from the virtualized index. Never `aria-posinset`,
 * `aria-setsize`, `aria-level` or `aria-expanded`.
 */
export function getGridListItemAriaProps(options: {
  id: string | undefined
  selectable: boolean
  selected: boolean
  disabled: boolean
  /** The zero-based position of a virtualized row. */
  index?: number | undefined
  labelledBy: string | undefined
  describedBy: string | undefined
}): Props {
  return {
    id: options.id,
    role: 'row',
    'aria-selected': options.selectable ? options.selected : undefined,
    'aria-disabled': options.disabled || undefined,
    'aria-rowindex': options.index != null ? options.index + 1 : undefined,
    'aria-labelledby': options.labelledBy,
    'aria-describedby': options.describedBy,
  }
}

/** The state of the root, as its data attributes show it. */
export interface GridListState {
  layout: GridListLayout
  orientation: GridListOrientation
  multiple: boolean
  selectable: boolean
  disabled: boolean
  empty: boolean
  moving: boolean
}

export function getGridListState(options: {
  layout: GridListLayout
  orientation: GridListOrientation
  multiple: boolean
  selectable: boolean
  disabled: boolean
  empty?: boolean | undefined
  moving?: boolean | undefined
}): GridListState {
  return {
    layout: options.layout,
    orientation: options.orientation,
    multiple: options.multiple,
    selectable: options.selectable,
    disabled: options.disabled,
    empty: options.empty ?? false,
    moving: options.moving ?? false,
  }
}

/** The root's attributes are the default mapping (`data-layout`, `data-orientation`, flags). */
export const gridListStateAttributes = {}

/** The state of a row, as the row, its content and its indicator read it. */
export interface GridListItemState {
  selected: boolean
  highlighted: boolean
  disabled: boolean
  moving: boolean
  dropTarget: GridListDropPosition | null
  dragging: boolean
}

export function getGridListItemState(options: {
  selected: boolean
  highlighted: boolean
  disabled: boolean
  moving: boolean
  dropTarget: GridListDropPosition | null
  dragging: boolean
}): GridListItemState {
  return {
    selected: options.selected,
    highlighted: options.highlighted,
    disabled: options.disabled,
    moving: options.moving,
    dropTarget: options.dropTarget,
    dragging: options.dragging,
  }
}

/** The row's and the content's attributes: `data-drop-target` with its position, the flags. */
export const gridListItemStateAttributes = {
  dropTarget: (value: GridListDropPosition | null) =>
    value ? { 'data-drop-target': value } : null,
}
