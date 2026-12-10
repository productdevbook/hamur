import type { ItemEqualityComparer } from './item-equality'
import { compareItemEquality, defaultItemEquality } from './item-equality'
import type { ListboxMove } from './listbox'
import {
  DEFAULT_TREE_LABELS,
  getTreeAncestors,
  getTreeAnnouncement,
  normalizeTreeCascadeValue,
  projectTreeCascadeValue,
} from './tree'
import type { TreeModel, TreeNode } from './tree'
import { stringifyAsLabel } from './value-label'

/**
 * Cascader's model on top of the Tree's (decision 52, `docs/design/log/cascader.md`): the open
 * path follows the highlight, one column per open level, the keys of a column, which items can be
 * chosen, the path texts, the search results and the item and column ARIA.
 */

/** One rendered column: the first level, the children of an item on the open path, or the results. */
export interface CascaderColumn<Item = any> {
  /** 1-based; the results are level 1. */
  level: number
  /** The item whose children this column shows; `null` for the first column and the results. */
  parent: Item | null
  items: Item[]
  /** Whether this is the column of the search results. */
  results: boolean
  /** Whether the parent's children are loading. */
  loading: boolean
}

/** Whether an item is a parent: it has children, or children that are not loaded yet. */
export function isCascaderParent(node: TreeNode): boolean {
  return node.children === null || (Array.isArray(node.children) && node.children.length > 0)
}

/** Whether an item's column opens when it is on the open path: an enabled parent with children. */
export function canCascaderItemOpen(node: TreeNode): boolean {
  return !node.disabled && Array.isArray(node.children) && node.children.length > 0
}

/** The highlighted item and its ancestors, root first; empty when it is not in the model. */
export function getCascaderOpenPath<Item>(
  model: TreeModel<Item>,
  highlighted: unknown,
): TreeNode<Item>[] {
  const node = highlighted == null ? undefined : model.find(highlighted)
  if (!node) {
    return []
  }
  return [...getTreeAncestors(node).reverse(), node]
}

/**
 * The columns to render: the results alone while they are given, else the first column and the
 * children of each item of the open path that can open.
 */
export function getCascaderColumns<Item>(
  model: TreeModel<Item>,
  highlighted: unknown,
  options: {
    results?: readonly Item[] | null | undefined
    isLoading?: ((item: Item) => boolean) | undefined
  } = {},
): CascaderColumn<Item>[] {
  if (options.results) {
    return [
      { level: 1, parent: null, items: options.results.slice(), results: true, loading: false },
    ]
  }
  const columns: CascaderColumn<Item>[] = [
    {
      level: 1,
      parent: null,
      items: model.roots.map((node) => node.value),
      results: false,
      loading: false,
    },
  ]
  for (const node of getCascaderOpenPath(model, highlighted)) {
    if (!canCascaderItemOpen(node)) {
      break
    }
    columns.push({
      level: node.level + 1,
      parent: node.value,
      items: node.children!.map((child) => child.value),
      results: false,
      loading: Boolean(options.isLoading?.(node.value)),
    })
  }
  return columns
}

/** What a key does in a column: a move, entering the children, going to the parent, or choosing. */
export type CascaderKeyAction = ListboxMove | 'in' | 'out' | 'select'

const MOVES: Record<string, ListboxMove> = {
  ArrowDown: 'next',
  ArrowUp: 'previous',
  Home: 'first',
  End: 'last',
  PageDown: 'pageDown',
  PageUp: 'pageUp',
}

/**
 * The action of a key on the highlighted item (decisions 8, 9, 15, 18, 27 and 28): Up, Down,
 * Home, End and the page keys move in the column; Right enters a parent and Left goes to the
 * parent item (swapped in RTL, inert in the Input while it has a query); Enter and Space choose a
 * selectable item, else enter a parent. With `multiple`, Enter enters any parent. Space in the
 * Input types.
 */
export function getCascaderKeyAction(
  key: string,
  options: {
    direction: 'ltr' | 'rtl'
    level: number
    isParent: boolean
    selectable: boolean
    multiple: boolean
    inInput: boolean
    hasQuery: boolean
  },
): CascaderKeyAction | null {
  const move = MOVES[key]
  if (move) {
    return move
  }
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    if (options.inInput && options.hasQuery) {
      return null
    }
    const forward = (key === 'ArrowRight') === (options.direction === 'ltr')
    if (forward) {
      return options.isParent ? 'in' : null
    }
    return options.level > 1 ? 'out' : null
  }
  if (key === ' ' && options.inInput) {
    return null
  }
  if (key === 'Enter' || key === ' ') {
    const enterSelects = !options.multiple || key === ' ' || !options.isParent
    if (options.selectable && enterSelects) {
      return 'select'
    }
    return options.isParent ? 'in' : null
  }
  return null
}

/**
 * Whether an item can be chosen (decisions 14 and 17): `isItemSelectable` decides alone when
 * given; under `cascade` every item is; else leaves are, and parents with `allowParentSelection`.
 */
export function isCascaderItemSelectable<Item>(
  node: TreeNode<Item>,
  options: {
    allowParentSelection: boolean
    isItemSelectable?: ((item: Item) => boolean) | undefined
    multiple: boolean
    cascade: boolean
  },
): boolean {
  if (options.isItemSelectable) {
    return options.isItemSelectable(node.value)
  }
  if (options.multiple && options.cascade) {
    return true
  }
  return !isCascaderParent(node) || options.allowParentSelection
}

/** The items of the path to `value`, root first; the value alone when the model lacks it. */
export function getCascaderPath<Item>(model: TreeModel<Item>, value: Item): Item[] {
  const path = getCascaderOpenPath(model, value)
  return path.length > 0 ? path.map((node) => node.value) : [value]
}

/** The text of the path to `value`: its items' labels joined by `separator`. */
export function getCascaderPathText<Item>(
  model: TreeModel<Item>,
  value: Item,
  options: { separator: string; itemToStringLabel?: ((item: Item) => string) | undefined },
): string {
  const path = getCascaderOpenPath(model, value)
  if (path.length === 0) {
    return stringifyAsLabel(value, options.itemToStringLabel)
  }
  return path.map((node) => node.label).join(options.separator)
}

/** The values whose paths a Value shows: under `cascade`, the topmost checked items (decision 20). */
export function getCascaderDisplayValues<Item>(
  model: TreeModel<Item>,
  values: readonly Item[],
  cascade: boolean,
): Item[] {
  if (!cascade) {
    return values.slice()
  }
  const set = normalizeTreeCascadeValue(model, values)
  return projectTreeCascadeValue(model, set, 'parents', { countDisabled: true }) as Item[]
}

/** The Value's text: each value's path, values joined by ", " (decisions 20, 36 and 37). */
export function getCascaderValueText<Item>(
  model: TreeModel<Item>,
  values: readonly Item[],
  options: {
    separator: string
    cascade: boolean
    itemToStringLabel?: ((item: Item) => string) | undefined
  },
): string {
  return getCascaderDisplayValues(model, values, options.cascade)
    .map((value) => getCascaderPathText(model, value, options))
    .join(', ')
}

/** Whether the Input's query replaces the columns with the results (decisions 25 and 26). */
export function isCascaderFiltering(options: {
  hasInput: boolean
  query: string
  filter: unknown
  filteredItems: readonly unknown[] | undefined
}): boolean {
  if (!options.hasInput || options.query === '') {
    return false
  }
  return options.filter !== null || options.filteredItems !== undefined
}

/**
 * The search results: `filteredItems` when given, else every selectable item of the model whose
 * path text `filter` accepts, in the model's order.
 */
export function getCascaderResults<Item>(
  model: TreeModel<Item>,
  query: string,
  options: {
    filter: ((item: Item, query: string, itemToString: (item: Item) => string) => boolean) | null
    filteredItems?: readonly Item[] | undefined
    isSelectable(node: TreeNode<Item>): boolean
    separator: string
    itemToStringLabel?: ((item: Item) => string) | undefined
  },
): Item[] {
  if (options.filteredItems) {
    return options.filteredItems.slice()
  }
  const { filter } = options
  if (!filter) {
    return []
  }
  const toText = (item: Item) => getCascaderPathText(model, item, options)
  return model.nodes
    .filter((node) => options.isSelectable(node) && filter(node.value, query, toText))
    .map((node) => node.value)
}

/**
 * The item highlighted when the popup opens, or the inline view first renders (decision 30): the
 * selected item first in the model's order, else the first (or with `last` the last) enabled item
 * of the first column.
 */
export function getCascaderInitialHighlight<Item>(
  model: TreeModel<Item>,
  selected: readonly unknown[],
  fallback: 'first' | 'last' = 'first',
): Item | null {
  let best: TreeNode<Item> | undefined
  for (const value of selected) {
    const node = model.find(value)
    if (node && (!best || node.order < best.order)) {
      best = node
    }
  }
  if (best) {
    return best.value
  }
  const roots = fallback === 'first' ? model.roots : model.roots.slice().reverse()
  const target = roots.find((node) => !node.disabled) ?? roots[0]
  return target ? target.value : null
}

/** The first enabled child of a parent, the target of Right. */
export function getCascaderFirstChild<Item>(node: TreeNode<Item>): TreeNode<Item> | undefined {
  if (!Array.isArray(node.children)) {
    return undefined
  }
  return node.children.find((child) => !child.disabled)
}

/** Whether a value is among `values`. */
export function isCascaderValueIn(
  values: readonly unknown[],
  value: unknown,
  comparer: ItemEqualityComparer = defaultItemEquality,
) {
  return values.some((entry) => compareItemEquality(value, entry, comparer))
}

/** The texts of the status region (decision 43). */
export interface CascaderLabels {
  /** Announced while `loadChildren` runs. */
  loading: string
  /** Announced after a load with several items. */
  loaded: string
  /** Announced after a load with one item. */
  loadedOne: string
  /** Announced after a load with no items. */
  empty: string
  /** Announced after a load failed. */
  loadError: string
}

export const DEFAULT_CASCADER_LABELS: CascaderLabels = {
  loading: DEFAULT_TREE_LABELS.loading,
  loaded: DEFAULT_TREE_LABELS.loaded,
  loadedOne: DEFAULT_TREE_LABELS.loadedOne,
  empty: DEFAULT_TREE_LABELS.empty,
  loadError: DEFAULT_TREE_LABELS.loadError,
}

/** The texts with the given ones replacing the defaults; an `undefined` override is ignored. */
export function getCascaderLabels(labels: Partial<CascaderLabels> | undefined): CascaderLabels {
  const result = { ...DEFAULT_CASCADER_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof CascaderLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** The text of a loading announcement, with Tree's formatting. */
export function getCascaderAnnouncement(
  announcement:
    | { type: 'loading' | 'empty' | 'loadError'; name: string }
    | { type: 'loaded'; name: string; count: number },
  labels: CascaderLabels,
  locale?: Intl.LocalesArgument | undefined,
): string {
  return getTreeAnnouncement(announcement, { ...DEFAULT_TREE_LABELS, ...labels }, locale)
}

/**
 * Whether a pointer at `point` is heading from `exit` (its last point over the open item) into the
 * next column's `rect`: inside the triangle of `exit` and the column's near edge (decision 23).
 */
export function isCascaderPointerHeadingTo(
  point: { x: number; y: number },
  exit: { x: number; y: number },
  rect: { left: number; right: number; top: number; bottom: number },
): boolean {
  const edge =
    Math.abs(rect.left - exit.x) <= Math.abs(rect.right - exit.x) ? rect.left : rect.right
  const span = edge - exit.x
  const travelled = point.x - exit.x
  if (span === 0 || travelled * span < 0 || Math.abs(travelled) > Math.abs(span) + 1) {
    return Math.abs(travelled) <= 1 && point.y >= rect.top && point.y <= rect.bottom
  }
  const progress = Math.min(Math.abs(travelled) / Math.abs(span), 1)
  const top = exit.y + (rect.top - exit.y) * progress - 1
  const bottom = exit.y + (rect.bottom - exit.y) * progress + 1
  return point.y >= top && point.y <= bottom
}
