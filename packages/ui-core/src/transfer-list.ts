import type { ChangeEventDetails, REASONS } from './events'
import type { FieldRootState } from './field'
import { compareItemEquality, defaultItemEquality } from './item-equality'
import type { ItemEqualityComparer } from './item-equality'
import { getListMoveByOne, getListMoveToIndex } from './list-reorder'
import { formatTagListLabel, getFocusAfterTagRemoval } from './tag-list'

export type TransferListSide = 'source' | 'target'

export type TransferListActionName =
  | 'moveToTarget'
  | 'moveAllToTarget'
  | 'moveToSource'
  | 'moveAllToSource'
  | 'moveUp'
  | 'moveDown'

export type TransferListChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.keyboard
  | typeof REASONS.pointer
  | typeof REASONS.drop
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type TransferListDropPosition = 'before' | 'after'

export type TransferListMoveCause = 'key' | 'action' | 'doubleClick' | 'drop'

export interface TransferListChangeEventDetails extends ChangeEventDetails<TransferListChangeEventReason> {
  action: TransferListActionName
  items: unknown[]
  from: TransferListSide
  to: TransferListSide
}

export interface TransferListActions {
  move(action: TransferListActionName): boolean
}

export interface TransferListLabels {
  moved: string
  movedOne: string
  reordered: string
  reorderedMany: string
  filtered: string
  filteredOne: string
  filteredNone: string
  dragCanceled: string
  moveToTarget: string
  moveAllToTarget: string
  moveToSource: string
  moveAllToSource: string
  moveUp: string
  moveDown: string
}

export interface TransferListRootState extends FieldRootState {
  disabled: boolean
  readOnly: boolean
  required: boolean
  dragging: boolean
}

export interface TransferListSideState {
  side: TransferListSide
  empty: boolean
  filtered: boolean
  disabled: boolean
}

export interface TransferListListState extends TransferListSideState {
  orientation: 'vertical' | 'horizontal'
  readOnly: boolean
  dropTarget: boolean
}

export interface TransferListItemState {
  side: TransferListSide
  selected: boolean
  highlighted: boolean
  disabled: boolean
  dragging: boolean
  dropTarget: TransferListDropPosition | null
}

export interface TransferListActionState {
  action: TransferListActionName
  disabled: boolean
}

export const TRANSFER_LIST_ACTIONS: readonly TransferListActionName[] = [
  'moveToTarget',
  'moveAllToTarget',
  'moveToSource',
  'moveAllToSource',
  'moveUp',
  'moveDown',
]

export const TRANSFER_LIST_FILTER_STATUS_DELAY = 500

export const DEFAULT_TRANSFER_LIST_LABELS: TransferListLabels = {
  moved: '{count} items moved to {list}',
  movedOne: '{name} moved to {list}',
  reordered: '{name} moved to position {position} of {count}',
  reorderedMany: '{count} items moved to position {position} of {total}',
  filtered: '{count} items shown',
  filteredOne: '1 item shown',
  filteredNone: 'No items match',
  dragCanceled: 'Move canceled',
  moveToTarget: 'Move selected to {list}',
  moveAllToTarget: 'Move all to {list}',
  moveToSource: 'Move selected to {list}',
  moveAllToSource: 'Move all to {list}',
  moveUp: 'Move up',
  moveDown: 'Move down',
}

function includes(list: readonly unknown[], item: unknown, comparer: ItemEqualityComparer) {
  return list.some((entry) => compareItemEquality(entry, item, comparer))
}

export function getTransferListActionSides(action: TransferListActionName): {
  from: TransferListSide
  to: TransferListSide
} {
  if (action === 'moveToTarget' || action === 'moveAllToTarget') {
    return { from: 'source', to: 'target' }
  }
  if (action === 'moveToSource' || action === 'moveAllToSource') {
    return { from: 'target', to: 'source' }
  }
  return { from: 'target', to: 'target' }
}

export function getTransferListSides<Item>(options: {
  items: readonly Item[]
  value: readonly Item[]
  comparer?: ItemEqualityComparer | undefined
}): Record<TransferListSide, Item[]> {
  const comparer = options.comparer ?? defaultItemEquality
  return {
    source: options.items.filter(
      (item, index) =>
        !includes(options.value, item, comparer) &&
        options.items.findIndex((entry) => compareItemEquality(entry, item, comparer)) === index,
    ),
    target: options.value.slice(),
  }
}

export function getTransferListShown<Item>(options: {
  items: readonly Item[]
  query: string
  filter: (item: Item, query: string) => boolean
}): Item[] {
  const { items, query, filter } = options
  return query ? items.filter((item) => filter(item, query)) : items.slice()
}

export interface TransferListMoveResult {
  value: unknown[]
  moved: unknown[]
  from: TransferListSide
  to: TransferListSide
  action: TransferListActionName
}

export function getTransferListMove(options: {
  action: TransferListActionName
  cause: TransferListMoveCause
  value: readonly unknown[]
  sourceSelection: readonly unknown[]
  targetSelection: readonly unknown[]
  sourceShown: readonly unknown[]
  targetShown: readonly unknown[]
  focused?: unknown
  isItemDisabled?: ((item: any) => boolean) | undefined
  comparer?: ItemEqualityComparer | undefined
  dropIndex?: number | undefined
}): TransferListMoveResult | null {
  const { action, cause, value, focused, dropIndex } = options
  const comparer = options.comparer ?? defaultItemEquality
  const enabled = (item: unknown) => !options.isItemDisabled?.(item)
  const { from, to } = getTransferListActionSides(action)
  const shown = from === 'source' ? options.sourceShown : options.targetShown
  const selection = from === 'source' ? options.sourceSelection : options.targetSelection
  const focusedItem =
    focused !== undefined && enabled(focused)
      ? shown.find((item) => compareItemEquality(item, focused, comparer))
      : undefined
  const hasFocused = focusedItem !== undefined
  const selected = shown.filter((item) => enabled(item) && includes(selection, item, comparer))

  let moving: unknown[]
  if (action === 'moveAllToTarget' || action === 'moveAllToSource') {
    moving = shown.filter(enabled)
  } else if (cause === 'action') {
    moving = selected
  } else if (cause === 'doubleClick') {
    moving = hasFocused ? [focusedItem] : []
  } else if (cause === 'drop') {
    moving =
      hasFocused && includes(selection, focusedItem, comparer)
        ? selected
        : hasFocused
          ? [focusedItem]
          : []
  } else {
    moving = selected.length > 0 ? selected : hasFocused ? [focusedItem] : []
  }
  if (moving.length === 0) {
    return null
  }

  if (from === 'source') {
    const next =
      dropIndex != null
        ? getListMoveToIndex({ value, moving, index: dropIndex, comparer })
        : [...value, ...moving]
    return { value: next, moved: moving, from, to, action }
  }
  if (to === 'source') {
    return {
      value: value.filter((item) => !includes(moving, item, comparer)),
      moved: moving,
      from,
      to,
      action,
    }
  }
  if (dropIndex != null) {
    const next = getListMoveToIndex({ value, moving, index: dropIndex, comparer })
    const before = value.findIndex((item) => compareItemEquality(item, moving[0], comparer))
    const after = next.findIndex((item) => compareItemEquality(item, moving[0], comparer))
    if (next.every((item, index) => compareItemEquality(item, value[index], comparer))) {
      return null
    }
    return { value: next, moved: moving, from, to, action: after < before ? 'moveUp' : 'moveDown' }
  }
  const next = getListMoveByOne({
    value,
    moving,
    direction: action === 'moveUp' ? 'previous' : 'next',
    comparer,
  })
  return next ? { value: next, moved: moving, from, to, action } : null
}

export function isTransferListActionApplicable(options: {
  action: TransferListActionName
  value: readonly unknown[]
  sourceSelection: readonly unknown[]
  targetSelection: readonly unknown[]
  sourceShown: readonly unknown[]
  targetShown: readonly unknown[]
  isItemDisabled?: ((item: any) => boolean) | undefined
  comparer?: ItemEqualityComparer | undefined
  reorderable: boolean
  disabled: boolean
  readOnly: boolean
}) {
  const { action, reorderable, disabled, readOnly } = options
  if (disabled || readOnly) {
    return false
  }
  if ((action === 'moveUp' || action === 'moveDown') && !reorderable) {
    return false
  }
  return getTransferListMove({ ...options, cause: 'action' }) !== null
}

export function getTransferListSelectionAfterMove<Item>(options: {
  selection: readonly Item[]
  moved: readonly unknown[]
  comparer?: ItemEqualityComparer | undefined
}): Item[] {
  const comparer = options.comparer ?? defaultItemEquality
  return options.selection.filter((item) => !includes(options.moved, item, comparer))
}

export function getTransferListSelectionOnSide<Item>(options: {
  selection: readonly Item[]
  shown: readonly unknown[]
  comparer?: ItemEqualityComparer | undefined
}): readonly Item[] {
  const comparer = options.comparer ?? defaultItemEquality
  const next = options.selection.filter((item) => includes(options.shown, item, comparer))
  return next.length === options.selection.length ? options.selection : next
}

export type TransferListFocusTarget = { type: 'item'; item: unknown } | { type: 'list' }

export function getTransferListFocusAfterMove(options: {
  shown: readonly unknown[]
  focused: unknown
  moved: readonly unknown[]
  comparer?: ItemEqualityComparer | undefined
}): TransferListFocusTarget {
  const { shown, focused, moved } = options
  const comparer = options.comparer ?? defaultItemEquality
  if (!includes(moved, focused, comparer)) {
    return { type: 'item', item: focused }
  }
  const index = shown.findIndex((item) => compareItemEquality(item, focused, comparer))
  const removed: number[] = []
  shown.forEach((item, position) => {
    if (includes(moved, item, comparer)) {
      removed.push(position)
    }
  })
  const remaining = shown.filter((item) => !includes(moved, item, comparer))
  const next = getFocusAfterTagRemoval({ index, removed, count: shown.length })
  return next === -1 || remaining[next] === undefined
    ? { type: 'list' }
    : { type: 'item', item: remaining[next] }
}

export function getTransferListKeyshortcuts(
  action: TransferListActionName,
  reorderable: boolean,
): string | undefined {
  switch (action) {
    case 'moveToTarget':
      return 'Enter'
    case 'moveToSource':
      return 'Enter Delete Backspace'
    case 'moveUp':
      return reorderable ? 'Alt+ArrowUp' : undefined
    case 'moveDown':
      return reorderable ? 'Alt+ArrowDown' : undefined
    default:
      return undefined
  }
}

export type TransferListAnnouncementType = 'moved' | 'reordered' | 'filtered' | 'dragCanceled'

export function getTransferListAnnouncement(
  type: TransferListAnnouncementType,
  labels: TransferListLabels,
  values: {
    count?: number | undefined
    name?: string | undefined
    list?: string | undefined
    position?: number | undefined
    total?: number | undefined
  },
  locale?: Intl.LocalesArgument | undefined,
): string {
  const format = (count: number | undefined) =>
    count == null ? undefined : new Intl.NumberFormat(locale).format(count)
  const count = values.count ?? 0
  if (type === 'dragCanceled') {
    return labels.dragCanceled
  }
  if (type === 'filtered') {
    if (count === 0) {
      return labels.filteredNone
    }
    return count === 1
      ? formatTagListLabel(labels.filteredOne, { count: format(count) })
      : formatTagListLabel(labels.filtered, { count: format(count) })
  }
  if (type === 'moved') {
    return count === 1
      ? formatTagListLabel(labels.movedOne, { name: values.name, list: values.list })
      : formatTagListLabel(labels.moved, { count: format(count), list: values.list })
  }
  return count === 1
    ? formatTagListLabel(labels.reordered, {
        name: values.name,
        position: format(values.position),
        count: format(values.total),
      })
    : formatTagListLabel(labels.reorderedMany, {
        count: format(count),
        position: format(values.position),
        total: format(values.total),
      })
}

export function getTransferListActionLabel(
  action: TransferListActionName,
  labels: TransferListLabels,
  list: string,
): string {
  return formatTagListLabel(labels[action], { list })
}
