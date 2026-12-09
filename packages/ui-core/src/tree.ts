import { fieldValidityMapping } from './field'
import { compareItemEquality, defaultItemEquality, isSelectedValueDirty } from './item-equality'
import type { ItemEqualityComparer } from './item-equality'
import { getListboxTargetIndex, isListboxFilled } from './listbox'
import type { ListboxMove } from './listbox'
import { formatPaginationLabel } from './pagination'
import type { Props } from './props'
import { stringifyAsLabel } from './value-label'

/** The Tree's model: rows, levels, selection, the cascade, keys, filtering, moves and texts. */

export type TreeOrientation = 'horizontal' | 'vertical'

/** What the value holds under `cascade`. */
export type TreeCascadeValue = 'all' | 'parents' | 'leaves'

/** The check state of an item under `cascade`. */
export type TreeCheckedState = 'checked' | 'unchecked' | 'mixed'

/** Where moved items land relative to the target item. */
export type TreeDropPosition = 'before' | 'after' | 'inside'

/** One item of the tree with its place: the parent, the children, the level and the position. */
export interface TreeNode<Item = any> {
  value: Item
  parent: TreeNode<Item> | null
  /** The children; `null` for a parent whose children are not known yet; `undefined` for a leaf. */
  children: TreeNode<Item>[] | null | undefined
  /** 1-based. */
  level: number
  /** 1-based position among its siblings. */
  posinset: number
  setsize: number
  /** Disabled itself or through an ancestor. */
  disabled: boolean
  selectable: boolean
  label: string
  /** The position in document (depth-first) order. */
  order: number
}

export interface TreeModel<Item = any> {
  roots: TreeNode<Item>[]
  /** Every node in depth-first order. */
  nodes: TreeNode<Item>[]
  /** The node whose value equals `value`. */
  find(value: unknown): TreeNode<Item> | undefined
}

/** A registered item, in document order: what the nested shape knows of each mounted item. */
export interface TreeEntry {
  value: unknown
  /** The value of the enclosing item, `null` at the root. */
  parent: unknown
  disabled?: boolean | undefined
  selectable?: boolean | undefined
  /** Whether the item is a parent (it renders a group or sets `expandable`). */
  branch?: boolean | undefined
  /** Whether a parent without registered children is known to have none (loaded empty). */
  empty?: boolean | undefined
  label?: string | undefined
}

/** A matcher over a list of values: `Object.is` hashes, a custom comparer scans. */
export function createTreeValueMatcher(
  values: readonly unknown[] | null | undefined,
  comparer: ItemEqualityComparer = defaultItemEquality,
): (value: unknown) => boolean {
  const list = values ?? []
  if (comparer === defaultItemEquality) {
    const set = new Set(list)
    return (value) => set.has(value)
  }
  return (value) => list.some((entry) => compareItemEquality(value, entry, comparer))
}

function indexModel<Item>(
  roots: TreeNode<Item>[],
  comparer: ItemEqualityComparer,
): TreeModel<Item> {
  const nodes: TreeNode<Item>[] = []
  const visit = (list: TreeNode<Item>[]) => {
    for (const node of list) {
      node.order = nodes.length
      nodes.push(node)
      if (node.children) {
        visit(node.children)
      }
    }
  }
  visit(roots)
  const byValue = new Map<unknown, TreeNode<Item>>()
  for (const node of nodes) {
    if (!byValue.has(node.value)) {
      byValue.set(node.value, node)
    }
  }
  return {
    roots,
    nodes,
    find(value) {
      const hit = byValue.get(value)
      if (hit || comparer === defaultItemEquality || value == null) {
        return hit
      }
      return nodes.find((node) => compareItemEquality(node.value, value, comparer))
    },
  }
}

function placeSiblings<Item>(list: TreeNode<Item>[]) {
  list.forEach((node, index) => {
    node.posinset = index + 1
    node.setsize = list.length
  })
}

/**
 * The model of a declarative tree from its registered items in document order. A parent whose
 * group is not mounted has unknown children (`null`); one known to be empty has `[]`.
 */
export function createTreeModel(
  entries: readonly TreeEntry[],
  comparer: ItemEqualityComparer = defaultItemEquality,
): TreeModel {
  const created: TreeNode[] = []
  const roots: TreeNode[] = []
  const findCreated = (value: unknown) =>
    created.find((node) => compareItemEquality(node.value, value, comparer))
  for (const entry of entries) {
    const parent = entry.parent == null ? null : (findCreated(entry.parent) ?? null)
    const node: TreeNode = {
      value: entry.value,
      parent,
      children: entry.branch ? (entry.empty ? [] : null) : undefined,
      level: parent ? parent.level + 1 : 1,
      posinset: 1,
      setsize: 1,
      disabled: Boolean(entry.disabled) || Boolean(parent?.disabled),
      selectable: entry.selectable ?? true,
      label: entry.label ?? '',
      order: 0,
    }
    created.push(node)
    if (parent) {
      if (!parent.children) {
        parent.children = []
      }
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  }
  for (const node of created) {
    if (node.children) {
      placeSiblings(node.children)
    }
  }
  placeSiblings(roots)
  return indexModel(roots, comparer)
}

export interface TreeItemsOptions<Item> {
  /** An array (a parent, possibly empty), `null` (a parent not loaded yet) or `undefined` (a leaf). */
  getItemChildren?: ((item: Item) => readonly Item[] | null | undefined) | undefined
  isItemDisabled?: ((item: Item) => boolean) | undefined
  isItemSelectable?: ((item: Item) => boolean) | undefined
  itemToStringLabel?: ((item: Item) => string) | undefined
  isItemEqualToValue?: ItemEqualityComparer | undefined
}

/** The model of a tree given as data: `items` and `getItemChildren`. */
export function createTreeModelFromItems<Item>(
  items: readonly Item[],
  options: TreeItemsOptions<Item> = {},
): TreeModel<Item> {
  const { getItemChildren, isItemDisabled, isItemSelectable, itemToStringLabel } = options
  const build = (list: readonly Item[], parent: TreeNode<Item> | null): TreeNode<Item>[] => {
    const nodes = list.map((item, index) => {
      const node: TreeNode<Item> = {
        value: item,
        parent,
        children: undefined,
        level: parent ? parent.level + 1 : 1,
        posinset: index + 1,
        setsize: list.length,
        disabled: Boolean(parent?.disabled) || Boolean(isItemDisabled?.(item)),
        selectable: isItemSelectable ? isItemSelectable(item) : true,
        label: stringifyAsLabel(item, itemToStringLabel),
        order: 0,
      }
      const children = getItemChildren?.(item)
      node.children = children === null ? null : children ? build(children, node) : undefined
      return node
    })
    return nodes
  }
  return indexModel(build(items, null), options.isItemEqualToValue ?? defaultItemEquality)
}

/** Whether the node is a parent: it has children, or children that are not known yet. */
export function isTreeBranch(node: TreeNode): boolean {
  return node.children !== undefined
}

/** The node's ancestors, nearest first. */
export function getTreeAncestors<Item>(node: TreeNode<Item>): TreeNode<Item>[] {
  const result: TreeNode<Item>[] = []
  for (let current = node.parent; current; current = current.parent) {
    result.push(current)
  }
  return result
}

/** Whether `node` is `ancestor` or inside its subtree. */
export function isTreeNodeWithin(node: TreeNode, ancestor: TreeNode): boolean {
  for (let current: TreeNode | null = node; current; current = current.parent) {
    if (current === ancestor) {
      return true
    }
  }
  return false
}

// ---------------------------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------------------------

/** One visible row, as the flat shape renders it. */
export interface TreeRow<Item = any> {
  item: Item
  value: Item
  level: number
  posinset: number
  setsize: number
  /** The parent's value, `null` at the root. */
  parent: Item | null
  /** Whether the row is a parent. */
  expandable: boolean
  expanded: boolean
  /** `false` for a parent whose children are not loaded yet. */
  loaded: boolean
  disabled: boolean
  node: TreeNode<Item>
}

function toRow<Item>(
  node: TreeNode<Item>,
  expanded: boolean,
  posinset: number,
  setsize: number,
): TreeRow<Item> {
  return {
    item: node.value,
    value: node.value,
    level: node.level,
    posinset,
    setsize,
    parent: node.parent ? node.parent.value : null,
    expandable: node.children !== undefined,
    expanded,
    loaded: node.children !== null,
    disabled: node.disabled,
    node,
  }
}

/**
 * The visible rows of a model in order: every node whose ancestors are all expanded, and, when
 * `shown` is given, only those in it (a filter), with positions counted among the shown siblings.
 */
export function getTreeModelRows<Item>(
  model: TreeModel<Item>,
  isExpanded: (node: TreeNode<Item>) => boolean,
  shown?: ReadonlySet<TreeNode<Item>> | undefined,
): TreeRow<Item>[] {
  const rows: TreeRow<Item>[] = []
  const visit = (list: TreeNode<Item>[]) => {
    const visible = shown ? list.filter((node) => shown.has(node)) : list
    visible.forEach((node, index) => {
      const expanded = node.children !== undefined && isExpanded(node)
      rows.push(
        toRow(
          node,
          expanded,
          shown ? index + 1 : node.posinset,
          shown ? visible.length : node.setsize,
        ),
      )
      if (expanded && node.children) {
        visit(node.children)
      }
    })
  }
  visit(model.roots)
  return rows
}

export interface TreeRowsOptions<Item> extends TreeItemsOptions<Item> {
  /** The values of the open items. */
  expanded: readonly unknown[]
  /** Shows only the matches and their ancestors, the ancestors expanded for the filter only. */
  filter?: ((item: Item) => boolean) | undefined
}

/**
 * The visible rows of a tree given as data, in order: what the flat (`virtualized`) shape renders.
 * Without a filter it visits only the open branches, so it is linear in the visible count.
 */
export function getTreeRows<Item>(
  items: readonly Item[],
  options: TreeRowsOptions<Item>,
): TreeRow<Item>[] {
  const comparer = options.isItemEqualToValue ?? defaultItemEquality
  const isOpen = createTreeValueMatcher(options.expanded, comparer)
  if (options.filter) {
    const model = createTreeModelFromItems(items, options)
    const result = filterTreeModel(model, (node) => options.filter!(node.value))
    const revealed = new Set(result.revealed)
    return getTreeModelRows(model, (node) => revealed.has(node) || isOpen(node.value), result.shown)
  }
  const rows: TreeRow<Item>[] = []
  const { getItemChildren, isItemDisabled, isItemSelectable, itemToStringLabel } = options
  const visit = (list: readonly Item[], parent: TreeNode<Item> | null) => {
    list.forEach((item, index) => {
      const children = getItemChildren?.(item)
      const node: TreeNode<Item> = {
        value: item,
        parent,
        children: children === null ? null : children ? [] : undefined,
        level: parent ? parent.level + 1 : 1,
        posinset: index + 1,
        setsize: list.length,
        disabled: Boolean(parent?.disabled) || Boolean(isItemDisabled?.(item)),
        selectable: isItemSelectable ? isItemSelectable(item) : true,
        label: stringifyAsLabel(item, itemToStringLabel),
        order: rows.length,
      }
      const expanded = children !== undefined && isOpen(item)
      rows.push(toRow(node, expanded, node.posinset, node.setsize))
      if (expanded && children) {
        visit(children, node)
      }
    })
  }
  visit(items, null)
  return rows
}

/** The value of every parent of a tree given as data: what "expand all" sets. */
export function getTreeBranchValues<Item>(
  items: readonly Item[],
  getItemChildren: (item: Item) => readonly Item[] | null | undefined,
): Item[] {
  const result: Item[] = []
  const visit = (list: readonly Item[]) => {
    for (const item of list) {
      const children = getItemChildren(item)
      if (children !== undefined) {
        result.push(item)
        if (children) {
          visit(children)
        }
      }
    }
  }
  visit(items)
  return result
}

// ---------------------------------------------------------------------------------------------
// Tab stop and focus
// ---------------------------------------------------------------------------------------------

/** The nearest row of `node`: itself when visible, else its nearest visible ancestor. */
export function getTreeVisibleNode<Item>(
  node: TreeNode<Item> | undefined,
  isVisible: (node: TreeNode<Item>) => boolean,
): TreeNode<Item> | null {
  for (let current = node ?? null; current; current = current.parent) {
    if (isVisible(current)) {
      return current
    }
  }
  return null
}

/**
 * The item that holds the tab stop. Afterwards the last focused item (or, hidden by a collapse,
 * its nearest visible ancestor); on first entry the `active` item, else the first selected visible
 * item, else the nearest visible ancestor of the first selected item, else the first enabled item.
 */
export function getTreeTabStop<Item>(options: {
  model: TreeModel<Item>
  rows: readonly TreeRow<Item>[]
  focused?: unknown
  active?: unknown
  /** The selected (or checked) values. */
  selected: readonly unknown[]
}): TreeNode<Item> | null {
  const { model, rows } = options
  if (rows.length === 0) {
    return null
  }
  const visible = new Set(rows.map((row) => row.node))
  const isVisible = (node: TreeNode<Item>) => visible.has(node)
  if (options.focused != null) {
    const node = getTreeVisibleNode(model.find(options.focused), isVisible)
    if (node) {
      return node
    }
  }
  if (options.active != null) {
    const node = getTreeVisibleNode(model.find(options.active), isVisible)
    if (node) {
      return node
    }
  }
  const selectedNodes = options.selected
    .map((value) => model.find(value))
    .filter((node): node is TreeNode<Item> => node != null)
    .sort((a, b) => a.order - b.order)
  const visibleSelected = selectedNodes.find(isVisible)
  if (visibleSelected) {
    return visibleSelected
  }
  if (selectedNodes.length > 0) {
    const ancestor = getTreeVisibleNode(selectedNodes[0], isVisible)
    if (ancestor) {
      return ancestor
    }
  }
  return (rows.find((row) => !row.disabled) ?? rows[0]).node
}

/**
 * Where the tab stop goes when the focused item is removed: its next sibling that is still
 * there, else its previous one, else its parent (or that parent's nearest remaining ancestor).
 */
export function getTreeRemovalTarget<Item>(
  previous: TreeNode<Item>,
  previousModel: TreeModel<Item>,
  current: TreeModel<Item>,
): TreeNode<Item> | null {
  const list = previous.parent ? (previous.parent.children ?? []) : previousModel.roots
  const index = list.indexOf(previous)
  const remaining = (node: TreeNode<Item>) => current.find(node.value)
  for (let i = index + 1; i < list.length; i += 1) {
    const node = remaining(list[i])
    if (node) {
      return node
    }
  }
  for (let i = index - 1; i >= 0; i -= 1) {
    const node = remaining(list[i])
    if (node) {
      return node
    }
  }
  for (let ancestor = previous.parent; ancestor; ancestor = ancestor.parent) {
    const node = remaining(ancestor)
    if (node) {
      return node
    }
  }
  return null
}

/** What a key does in the tree's frame: next/previous along it, into or out of a branch. */
export type TreeKeyMove = ListboxMove | 'in' | 'out'

/**
 * The move a key makes. Vertical: Down/Up are next/previous, Right/Left in/out. Horizontal swaps
 * Down/Right and Up/Left. Right-to-left swaps Right and Left.
 */
export function getTreeKeyMove(
  key: string,
  orientation: TreeOrientation,
  direction: 'ltr' | 'rtl',
): TreeKeyMove | null {
  switch (key) {
    case 'Home':
      return 'first'
    case 'End':
      return 'last'
    case 'PageUp':
      return 'pageUp'
    case 'PageDown':
      return 'pageDown'
    default:
      break
  }
  const rtl = direction === 'rtl'
  const right = rtl ? 'ArrowLeft' : 'ArrowRight'
  const left = rtl ? 'ArrowRight' : 'ArrowLeft'
  if (orientation === 'vertical') {
    if (key === 'ArrowDown') {
      return 'next'
    }
    if (key === 'ArrowUp') {
      return 'previous'
    }
    if (key === right) {
      return 'in'
    }
    if (key === left) {
      return 'out'
    }
    return null
  }
  if (key === right) {
    return 'next'
  }
  if (key === left) {
    return 'previous'
  }
  if (key === 'ArrowDown') {
    return 'in'
  }
  if (key === 'ArrowUp') {
    return 'out'
  }
  return null
}

/** What a key does at a row. */
export type TreeKeyAction<Item = any> =
  | { type: 'focus'; index: number }
  | { type: 'expand'; node: TreeNode<Item> }
  | { type: 'collapse'; node: TreeNode<Item> }

/**
 * Where a navigation key lands from the row at `from`: Up/Down/Home/End/Page over the rows
 * (disabled items included, they are focusable), Right on a closed parent expands it and on an
 * open one moves to its first child, Left on an open parent collapses it and elsewhere moves to the
 * parent. A disabled item does not expand or collapse.
 */
export function getTreeKeyTarget<Item>(options: {
  move: TreeKeyMove
  rows: readonly TreeRow<Item>[]
  from: number
  loop: boolean
}): TreeKeyAction<Item> | null {
  const { move, rows, from, loop } = options
  if (move !== 'in' && move !== 'out') {
    const index = getListboxTargetIndex({
      move,
      from,
      count: rows.length,
      isDisabled: () => false,
      loop,
    })
    return index == null || index === from ? null : { type: 'focus', index }
  }
  const row = rows[from]
  if (!row) {
    return null
  }
  if (move === 'in') {
    if (!row.expandable) {
      return null
    }
    if (!row.expanded) {
      return row.disabled ? null : { type: 'expand', node: row.node }
    }
    const next = rows[from + 1]
    return next && next.node.parent === row.node ? { type: 'focus', index: from + 1 } : null
  }
  if (row.expandable && row.expanded) {
    return row.disabled ? null : { type: 'collapse', node: row.node }
  }
  const parent = row.node.parent
  if (!parent) {
    return null
  }
  const index = rows.findIndex((entry) => entry.node === parent)
  return index === -1 ? null : { type: 'focus', index }
}

/** `*`: the closed, enabled parents among the node's siblings (itself included). */
export function getTreeSiblingsToExpand<Item>(
  model: TreeModel<Item>,
  node: TreeNode<Item>,
  isExpanded: (node: TreeNode<Item>) => boolean,
): TreeNode<Item>[] {
  const siblings = node.parent ? (node.parent.children ?? []) : model.roots
  return siblings.filter(
    (sibling) => sibling.children !== undefined && !sibling.disabled && !isExpanded(sibling),
  )
}

/** Whether the key event reports `*`, from the main keys or the numpad, with or without Shift. */
export function isTreeExpandSiblingsKey(event: { key: string; code?: string | undefined }) {
  return event.key === '*' || event.code === 'NumpadMultiply'
}

/** The rows that a range, a select all or a typeahead may act on as values and flags. */
export function getTreeRowSelectionData<Item>(rows: readonly TreeRow<Item>[]) {
  return {
    itemValues: rows.map((row) => row.value),
    disabled: rows.map((row) => row.disabled || !row.node.selectable),
  }
}

// ---------------------------------------------------------------------------------------------
// Cascade
// ---------------------------------------------------------------------------------------------

/** Whether the node holds a check of its own: a leaf, an empty parent, or unknown children. */
function isAtom(node: TreeNode) {
  return !node.children || node.children.length === 0
}

function forEachDescendant(node: TreeNode, callback: (node: TreeNode) => void) {
  if (!node.children) {
    return
  }
  for (const child of node.children) {
    callback(child)
    forEachDescendant(child, callback)
  }
}

/** The check state of the tree: what is stored per atom plus values the model does not hold. */
export interface TreeCheckedSet {
  atoms: Set<TreeNode>
  /** Values that match no node (an unmounted subtree in the nested shape): kept as they are. */
  unknown: unknown[]
}

/**
 * The value (in any `cascadeValue` form) as the stored check state: a checked parent checks its
 * enabled descendants, so all three forms round-trip; a value the model does not hold is kept.
 */
export function normalizeTreeCascadeValue(
  model: TreeModel,
  value: readonly unknown[] | null | undefined,
): TreeCheckedSet {
  const atoms = new Set<TreeNode>()
  const unknown: unknown[] = []
  for (const entry of value ?? []) {
    const node = model.find(entry)
    if (!node) {
      unknown.push(entry)
      continue
    }
    if (isAtom(node)) {
      atoms.add(node)
      continue
    }
    forEachDescendant(node, (descendant) => {
      if (isAtom(descendant) && !descendant.disabled) {
        atoms.add(descendant)
      }
    })
  }
  return { atoms, unknown }
}

/** How the cascade counts disabled items. */
export interface TreeCascadeOptions {
  /**
   * Whether a disabled unchecked descendant keeps its parent from being checked (Cascader,
   * decision 19). Tree's rule leaves it out: a parent is checked once its enabled children are.
   */
  countDisabled?: boolean | undefined
}

/** The check state of every node, computed bottom-up from the stored atoms. */
export function getTreeCheckedStates(
  model: TreeModel,
  set: TreeCheckedSet,
  options: TreeCascadeOptions = {},
): Map<TreeNode, TreeCheckedState> {
  const states = new Map<TreeNode, TreeCheckedState>()
  const visit = (node: TreeNode): TreeCheckedState => {
    if (isAtom(node)) {
      const state = set.atoms.has(node) ? 'checked' : 'unchecked'
      states.set(node, state)
      return state
    }
    const children = node.children!
    const childStates = children.map(visit)
    if (options.countDisabled) {
      const state: TreeCheckedState = childStates.every((s) => s === 'checked')
        ? 'checked'
        : childStates.some((s) => s !== 'unchecked')
          ? 'mixed'
          : 'unchecked'
      states.set(node, state)
      return state
    }
    const enabled = children
      .map((child, index) => ({ child, state: childStates[index] }))
      .filter(({ child }) => !child.disabled)
    let state: TreeCheckedState
    if (enabled.length > 0 && enabled.every(({ state: s }) => s === 'checked')) {
      state = 'checked'
    } else if (childStates.some((s) => s !== 'unchecked')) {
      state =
        enabled.length === 0 && childStates.every((s) => s === 'checked') ? 'checked' : 'mixed'
    } else {
      state = 'unchecked'
    }
    states.set(node, state)
    return state
  }
  model.roots.forEach(visit)
  return states
}

/** The check state of one item under `cascade`. */
export function getTreeCheckedState(
  model: TreeModel,
  value: readonly unknown[] | null | undefined,
  itemValue: unknown,
): TreeCheckedState {
  const node = model.find(itemValue)
  if (!node) {
    return 'unchecked'
  }
  return (
    getTreeCheckedStates(model, normalizeTreeCascadeValue(model, value)).get(node) ?? 'unchecked'
  )
}

/** The stored check state as the value: `'all'`, `'parents'` or `'leaves'`. */
export function projectTreeCascadeValue(
  model: TreeModel,
  set: TreeCheckedSet,
  cascadeValue: TreeCascadeValue,
  options: TreeCascadeOptions = {},
): unknown[] {
  const states = getTreeCheckedStates(model, set, options)
  const result: unknown[] = []
  for (const node of model.nodes) {
    if (states.get(node) !== 'checked') {
      continue
    }
    if (cascadeValue === 'leaves' && !isAtom(node)) {
      continue
    }
    if (cascadeValue === 'parents' && node.parent && states.get(node.parent) === 'checked') {
      continue
    }
    result.push(node.value)
  }
  return result.concat(set.unknown)
}

/** The values checked and unchecked between two values, for the change details. */
export function getTreeCascadeChanges(
  model: TreeModel,
  before: readonly unknown[] | null | undefined,
  after: readonly unknown[] | null | undefined,
  options: TreeCascadeOptions = {},
) {
  const previous = getTreeCheckedStates(model, normalizeTreeCascadeValue(model, before), options)
  const next = getTreeCheckedStates(model, normalizeTreeCascadeValue(model, after), options)
  const checked: unknown[] = []
  const unchecked: unknown[] = []
  for (const node of model.nodes) {
    const was = previous.get(node) === 'checked'
    const is = next.get(node) === 'checked'
    if (was && !is) {
      unchecked.push(node.value)
    } else if (!was && is) {
      checked.push(node.value)
    }
  }
  return { checked, unchecked }
}

/**
 * Toggles an item under `cascade`: a checked item is unchecked with every enabled descendant;
 * an unchecked or mixed one is checked with every enabled descendant. Disabled items never change.
 * Returns the new value in the `cascadeValue` form, or `undefined` when nothing changes.
 */
export function toggleTreeChecked(options: {
  model: TreeModel
  value: readonly unknown[] | null | undefined
  itemValue: unknown
  cascadeValue: TreeCascadeValue
  /** Check (`true`) or uncheck (`false`) instead of toggling. */
  force?: boolean | undefined
  countDisabled?: boolean | undefined
}): unknown[] | undefined {
  const { model, cascadeValue, countDisabled } = options
  const node = model.find(options.itemValue)
  if (!node || node.disabled) {
    return undefined
  }
  const set = normalizeTreeCascadeValue(model, options.value)
  let checked: boolean
  if (countDisabled) {
    // A parent held back by a disabled child toggles on its enabled descendants alone.
    const enabled: TreeNode[] = isAtom(node) ? [node] : []
    forEachDescendant(node, (descendant) => {
      if (isAtom(descendant) && !descendant.disabled) {
        enabled.push(descendant)
      }
    })
    checked = enabled.length > 0 && enabled.every((atom) => set.atoms.has(atom))
  } else {
    checked = getTreeCheckedStates(model, set).get(node) === 'checked'
  }
  const check = options.force ?? !checked
  const apply = (target: TreeNode) => {
    if (!isAtom(target) || target.disabled) {
      return
    }
    if (check) {
      set.atoms.add(target)
    } else {
      set.atoms.delete(target)
    }
  }
  apply(node)
  forEachDescendant(node, apply)
  return projectTreeCascadeValue(model, set, cascadeValue, { countDisabled })
}

/**
 * Ctrl/Cmd+A under `cascade`: checks every enabled root, or unchecks them when they are all
 * checked already.
 */
export function toggleTreeCheckedAll(options: {
  model: TreeModel
  value: readonly unknown[] | null | undefined
  cascadeValue: TreeCascadeValue
}): unknown[] {
  const { model, cascadeValue } = options
  const set = normalizeTreeCascadeValue(model, options.value)
  const states = getTreeCheckedStates(model, set)
  const roots = model.roots.filter((root) => !root.disabled)
  const check = !roots.every((root) => states.get(root) === 'checked')
  let value: readonly unknown[] = projectTreeCascadeValue(model, set, cascadeValue)
  for (const root of roots) {
    value =
      toggleTreeChecked({ model, value, itemValue: root.value, cascadeValue, force: check }) ??
      value
  }
  return value.slice()
}

/** Under `'leaves'`, the checked parents whose children are not loaded: loaded before they count. */
export function getTreeUnloadedChecked(
  model: TreeModel,
  value: readonly unknown[] | null | undefined,
): TreeNode[] {
  const set = normalizeTreeCascadeValue(model, value)
  return Array.from(set.atoms).filter((node) => node.children === null)
}

// ---------------------------------------------------------------------------------------------
// Selection without cascade
// ---------------------------------------------------------------------------------------------

/** Whether the item is selected (no cascade). */
export function isTreeItemSelected(
  value: unknown,
  itemValue: unknown,
  multiple: boolean,
  comparer: ItemEqualityComparer = defaultItemEquality,
) {
  if (multiple) {
    return (
      Array.isArray(value) && value.some((entry) => compareItemEquality(itemValue, entry, comparer))
    )
  }
  return value != null && compareItemEquality(itemValue, value, comparer)
}

/** The selected values as a list: the value itself in single mode, when set. */
export function getTreeSelectedValues(value: unknown, multiple: boolean): unknown[] {
  if (multiple) {
    return Array.isArray(value) ? value.slice() : []
  }
  return value == null ? [] : [value]
}

/** The default value: `null` for a single tree, an empty list for a multiple one. */
export function getTreeDefaultValue(multiple: boolean, defaultValue: unknown) {
  return multiple ? (defaultValue ?? []) : (defaultValue ?? null)
}

/** Whether the Field counts the tree as filled. */
export function isTreeFilled(value: unknown, multiple: boolean) {
  return isListboxFilled(value, multiple)
}

/** Whether the value differs from the initial one. */
export function isTreeDirty(value: unknown, initialValue: unknown, comparer: ItemEqualityComparer) {
  return isSelectedValueDirty(value, initialValue, comparer)
}

// ---------------------------------------------------------------------------------------------
// Filtering
// ---------------------------------------------------------------------------------------------

export interface TreeFilterResult<Item = any> {
  /** The nodes whose text matches. */
  matches: Set<TreeNode<Item>>
  /** The matches and their ancestors. */
  shown: Set<TreeNode<Item>>
  /** The ancestors of the matches: open for the duration of the filter. */
  revealed: TreeNode<Item>[]
}

/** Filters a model: the matches, and their ancestors shown and revealed. Unloaded branches stay so. */
export function filterTreeModel<Item>(
  model: TreeModel<Item>,
  predicate: (node: TreeNode<Item>) => boolean,
): TreeFilterResult<Item> {
  const matches = new Set<TreeNode<Item>>()
  const shown = new Set<TreeNode<Item>>()
  const revealed = new Set<TreeNode<Item>>()
  for (const node of model.nodes) {
    if (!predicate(node)) {
      continue
    }
    matches.add(node)
    shown.add(node)
    for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
      shown.add(ancestor)
      revealed.add(ancestor)
    }
  }
  return {
    matches,
    shown,
    revealed: model.nodes.filter((node) => revealed.has(node)),
  }
}

/**
 * Filters a tree given as data: the matching items, the items shown (matches and ancestors) and
 * the ancestors to show open while the filter applies. `expanded` is not touched.
 */
export function filterTreeItems<Item>(
  items: readonly Item[],
  options: TreeItemsOptions<Item> & { filter: (item: Item) => boolean },
) {
  const model = createTreeModelFromItems(items, options)
  const result = filterTreeModel(model, (node) => options.filter(node.value))
  const values = (set: Iterable<TreeNode<Item>>) =>
    model.nodes.filter((node) => (set as Set<TreeNode<Item>>).has(node)).map((node) => node.value)
  return {
    matches: values(result.matches),
    shown: values(result.shown),
    revealed: result.revealed.map((node) => node.value),
  }
}

// ---------------------------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------------------------

/** A move, in terms of the tree after it: `null` target with `inside` is the root. */
export interface TreeMoveDetails<Value = any> {
  items: Value[]
  target: Value | null
  position: TreeDropPosition
}

/**
 * Whether a move may happen: never into a moved item's own subtree, onto a disabled target, with a
 * disabled moved item, or when `canMove` refuses it.
 */
export function getTreeMoveValidity(options: {
  model: TreeModel
  details: TreeMoveDetails
  canMove?: ((details: TreeMoveDetails) => boolean) | undefined
}): boolean {
  const { model, details } = options
  if (details.items.length === 0) {
    return false
  }
  const moved = details.items.map((value) => model.find(value))
  if (moved.some((node) => !node || node.disabled)) {
    return false
  }
  if (details.target == null) {
    if (details.position !== 'inside') {
      return false
    }
  } else {
    const target = model.find(details.target)
    if (!target || target.disabled) {
      return false
    }
    if (moved.some((node) => isTreeNodeWithin(target, node!))) {
      return false
    }
  }
  return options.canMove ? options.canMove(details) : true
}

/** The drop position from the pointer's block offset in a row: top quarter, bottom quarter, inside. */
export function getTreeDropPosition(options: {
  offset: number
  size: number
  /** Whether the row may take items inside it. */
  acceptsInside: boolean
}): TreeDropPosition {
  const { offset, size, acceptsInside } = options
  if (!acceptsInside) {
    return offset < size / 2 ? 'before' : 'after'
  }
  if (offset < size / 4) {
    return 'before'
  }
  if (offset > (size * 3) / 4) {
    return 'after'
  }
  return 'inside'
}

/** Where the keyboard drop lands: inside the focused parent (at its end), after a focused leaf. */
export function getTreeKeyboardDrop(node: TreeNode): {
  target: unknown
  position: TreeDropPosition
} {
  return node.children !== undefined
    ? { target: node.value, position: 'inside' }
    : { target: node.value, position: 'after' }
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface TreeLabels {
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
  /** Announced after `*`. */
  expandedSiblings: string
  /** Announced after Ctrl/Cmd+A selected the items. */
  selectedAll: string
  /** Announced after Ctrl/Cmd+A cleared them. */
  clearedAll: string
  /** Announced when a keyboard move of several items starts. */
  cut: string
  /** Announced when a keyboard move of one item starts. */
  cutOne: string
  /** Announced after several items moved inside a target. */
  moved: string
  /** Announced after one item moved inside a target. */
  movedOne: string
  /** Announced after several items moved before a target. */
  movedBefore: string
  /** Announced after one item moved before a target. */
  movedBeforeOne: string
  /** Announced after several items moved after a target. */
  movedAfter: string
  /** Announced after one item moved after a target. */
  movedAfterOne: string
  /** Announced when a keyboard move is canceled. */
  moveCanceled: string
  /** Announced when an item expands; empty is not announced. */
  expanded: string
  /** Announced when an item collapses; empty is not announced. */
  collapsed: string
  /** Announced when an item is selected; empty is not announced. */
  selected: string
  /** Announced when an item is deselected; empty is not announced. */
  deselected: string
  /** The name of the root, the target of a move to the top level. */
  root: string
}

export const DEFAULT_TREE_LABELS: TreeLabels = {
  loading: 'Loading {name}',
  loaded: '{name} loaded, {count} items',
  loadedOne: '{name} loaded, 1 item',
  empty: '{name} is empty',
  loadError: '{name} could not be loaded',
  expandedSiblings: '{count} items expanded',
  selectedAll: '{count} items selected',
  clearedAll: 'Selection cleared',
  cut: '{count} items ready to move',
  cutOne: '{name} ready to move',
  moved: '{count} items moved into {target}',
  movedOne: '{name} moved into {target}',
  movedBefore: '{count} items moved before {target}',
  movedBeforeOne: '{name} moved before {target}',
  movedAfter: '{count} items moved after {target}',
  movedAfterOne: '{name} moved after {target}',
  moveCanceled: 'Move canceled',
  expanded: '',
  collapsed: '',
  selected: '',
  deselected: '',
  root: 'the top level',
}

/** The texts with the given ones replacing the defaults. */
export function getTreeLabels(labels: Partial<TreeLabels> | undefined): TreeLabels {
  const result = { ...DEFAULT_TREE_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof TreeLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Replaces the `{placeholder}`s of `template`; an unknown one stays as written. */
export function formatTreeLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatPaginationLabel(template, values)
}

/** What the status region announces. */
export type TreeAnnouncement =
  | {
      type: 'loading' | 'empty' | 'loadError' | 'expanded' | 'collapsed' | 'selected' | 'deselected'
      name: string
    }
  | { type: 'loaded'; name: string; count: number }
  | { type: 'expandedSiblings'; count: number }
  | { type: 'selectedAll'; count: number }
  | { type: 'clearedAll' }
  | { type: 'cut'; names: string[] }
  | { type: 'moved'; names: string[]; target: string; position: TreeDropPosition }
  | { type: 'moveCanceled' }

function formatCount(count: number, locale: Intl.LocalesArgument | undefined) {
  return new Intl.NumberFormat(locale).format(count)
}

/** The text of an announcement; empty when its label is empty. */
export function getTreeAnnouncement(
  announcement: TreeAnnouncement,
  labels: TreeLabels,
  locale?: Intl.LocalesArgument | undefined,
): string {
  switch (announcement.type) {
    case 'loaded':
      return announcement.count === 1
        ? formatTreeLabel(labels.loadedOne, { name: announcement.name })
        : formatTreeLabel(labels.loaded, {
            name: announcement.name,
            count: formatCount(announcement.count, locale),
          })
    case 'expandedSiblings':
    case 'selectedAll':
      return formatTreeLabel(labels[announcement.type], {
        count: formatCount(announcement.count, locale),
      })
    case 'clearedAll':
    case 'moveCanceled':
      return labels[announcement.type]
    case 'cut':
      return announcement.names.length === 1
        ? formatTreeLabel(labels.cutOne, { name: announcement.names[0] })
        : formatTreeLabel(labels.cut, { count: formatCount(announcement.names.length, locale) })
    case 'moved': {
      const key =
        announcement.position === 'inside'
          ? 'moved'
          : announcement.position === 'before'
            ? 'movedBefore'
            : 'movedAfter'
      const one = announcement.names.length === 1
      return formatTreeLabel(labels[one ? (`${key}One` as const) : key], {
        name: announcement.names[0],
        count: formatCount(announcement.names.length, locale),
        target: announcement.target,
      })
    }
    default:
      return formatTreeLabel(labels[announcement.type], { name: announcement.name })
  }
}

// ---------------------------------------------------------------------------------------------
// ARIA and state
// ---------------------------------------------------------------------------------------------

/** The ARIA attributes of the tree element. Focus is roving, so there is no `aria-activedescendant`. */
export function getTreeAriaProps(options: {
  id: string | undefined
  labelledBy: string | undefined
  multiple: boolean
  orientation: TreeOrientation
  disabled: boolean | undefined
  required: boolean | undefined
}): Props {
  return {
    id: options.id,
    role: 'tree',
    'aria-multiselectable': options.multiple || undefined,
    'aria-orientation': options.orientation,
    'aria-disabled': options.disabled || undefined,
    'aria-required': options.required || undefined,
    'aria-labelledby': options.labelledBy,
  }
}

/**
 * The ARIA attributes of an item: level, position and size always; `aria-expanded` for parents
 * only; `aria-selected` for a selectable item without `cascade`, or `aria-checked` with it.
 */
export function getTreeItemAriaProps(options: {
  id: string | undefined
  level: number
  posinset: number
  setsize: number
  /** `undefined` for a leaf. */
  expanded: boolean | undefined
  selectable: boolean
  cascade: boolean
  selected: boolean
  checked: TreeCheckedState
  disabled: boolean
  busy: boolean
  active: boolean
  labelledBy: string | undefined
}): Props {
  const { selectable, cascade } = options
  return {
    id: options.id,
    role: 'treeitem',
    'aria-level': options.level,
    'aria-posinset': options.posinset,
    'aria-setsize': options.setsize,
    'aria-expanded': options.expanded,
    'aria-selected': selectable && !cascade ? options.selected : undefined,
    'aria-checked':
      selectable && cascade
        ? options.checked === 'mixed'
          ? 'mixed'
          : options.checked === 'checked'
        : undefined,
    'aria-disabled': options.disabled || undefined,
    'aria-busy': options.busy || undefined,
    'aria-current': options.active ? 'page' : undefined,
    'aria-labelledby': options.labelledBy,
  }
}

/** The state of an item, as the item parts and their data attributes read it. */
export interface TreeItemState {
  expanded: boolean
  selected: boolean
  checked: boolean
  indeterminate: boolean
  disabled: boolean
  highlighted: boolean
  active: boolean
  loading: boolean
  loadError: boolean
  leaf: boolean
  level: number
  match: boolean
  moving: boolean
  dropTarget: TreeDropPosition | null
}

/** The state of an item from its place and the tree's state. */
export function getTreeItemState(options: {
  expanded: boolean
  leaf: boolean
  level: number
  selected: boolean
  checked: TreeCheckedState
  cascade: boolean
  disabled: boolean
  highlighted: boolean
  active: boolean
  loading: boolean
  loadError: boolean
  match: boolean
  moving: boolean
  dropTarget: TreeDropPosition | null
}): TreeItemState {
  return {
    expanded: options.expanded,
    selected: !options.cascade && options.selected,
    checked: options.cascade && options.checked === 'checked',
    indeterminate: options.cascade && options.checked === 'mixed',
    disabled: options.disabled,
    highlighted: options.highlighted,
    active: options.active,
    loading: options.loading,
    loadError: options.loadError,
    leaf: options.leaf,
    level: options.level,
    match: options.match,
    moving: options.moving,
    dropTarget: options.dropTarget,
  }
}

const NO_ATTRIBUTE = () => null

/** The data attributes of an item's state (`data-load-error`, `data-drop-target`, `data-level`). */
export const treeItemStateAttributes = {
  loadError: (value: boolean) => (value ? { 'data-load-error': '' } : null),
  dropTarget: (value: TreeDropPosition | null) => (value ? { 'data-drop-target': value } : null),
  level: (value: number) => ({ 'data-level': String(value) }),
}

/** The data attributes of the toggle and the indicator: only the keys they show. */
export const treeItemPartStateAttributes = {
  ...treeItemStateAttributes,
  level: NO_ATTRIBUTE,
}

/** The Field's validity attributes on the root. */
export const treeStateAttributes = fieldValidityMapping

/** The state object of the root. */
export function getTreeState<FieldState extends { disabled: boolean }>(
  fieldState: FieldState,
  options: {
    disabled: boolean | undefined
    readOnly: boolean | undefined
    required: boolean | undefined
    multiple: boolean
    cascade: boolean
    orientation: TreeOrientation
    empty?: boolean | undefined
    moving?: boolean | undefined
  },
) {
  return {
    ...fieldState,
    disabled: options.disabled ?? false,
    readOnly: options.readOnly ?? false,
    required: options.required ?? false,
    multiple: options.multiple,
    cascade: options.cascade,
    orientation: options.orientation,
    empty: options.empty ?? false,
    moving: options.moving ?? false,
  }
}

/** The CSS variable of a row's indentation. */
export function getTreeItemContentStyle(level: number) {
  return { '--tree-item-level': String(level) }
}

/** The size variables of an animated group, from the collapsible panel's measurements. */
export function getTreeGroupSizeStyle(dimensions: {
  height: number | undefined
  width: number | undefined
}) {
  return {
    '--tree-group-height': dimensions.height === undefined ? 'auto' : `${dimensions.height}px`,
    '--tree-group-width': dimensions.width === undefined ? 'auto' : `${dimensions.width}px`,
  }
}
