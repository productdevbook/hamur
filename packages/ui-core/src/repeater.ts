import type { ChangeEventDetails, REASONS } from './events'
import { DEFAULT_SORTABLE_LIST_LABELS } from './sortable-list'
import type {
  SortableListCanMove,
  SortableListDragActivator,
  SortableListLabels,
  SortableListMoveDetails,
  SortableListMoveTarget,
  SortableListOrientation,
} from './sortable-list'
import { formatTagListLabel, mergeTagListLabels } from './tag-list'

export type RepeaterOrientation = SortableListOrientation

export type RepeaterDragActivator = SortableListDragActivator

export type RepeaterMoveTarget = SortableListMoveTarget

export type RepeaterCanMove<Item = any> = SortableListCanMove<Item>

export type RepeaterKey = string | number

export type RepeaterChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.itemRemovePress
  | typeof REASONS.undoPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.pointer
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

/** `from` is -1 for an added or restored item, `to` is -1 for a removed one. */
export type RepeaterChangeDetails<Item = unknown> = SortableListMoveDetails<Item>

/** The reasons of a change of one row; a form reset (`none`) changes them all. */
export type RepeaterRowChangeEventReason = Exclude<RepeaterChangeEventReason, typeof REASONS.none>

export type RepeaterChangeEventDetails<Item = unknown> =
  | (ChangeEventDetails<RepeaterRowChangeEventReason> & RepeaterChangeDetails<Item>)
  | ChangeEventDetails<typeof REASONS.none>

export interface RepeaterActions<Item = unknown> {
  /** Adds `item`, or a new one from `createItem`, at `index`, or at the end. */
  add(item?: Item, index?: number): boolean
  remove(key: RepeaterKey): boolean
  move(key: RepeaterKey, to: number): boolean
  undo(): boolean
}

export interface RepeaterLabels extends SortableListLabels {
  remove: string
  added: string
  removed: string
  undoAvailable: string
  undone: string
  atMin: string
  atMax: string
}

export interface RepeaterRow<Item = any> {
  readonly key: RepeaterKey
  readonly item: Item
  readonly index: number
  /** Whether the row was removed and is kept hidden until its removal can no longer be undone. */
  readonly removed: boolean
  /** The name of a field of the row (`lines.0.price`), or of the row; `undefined` once removed. */
  readonly name: (field?: string) => string | undefined
}

/** The last removal, while it can be undone. */
export interface RepeaterRemoval<Item = any> {
  readonly item: Item
  readonly key: unknown
  readonly index: number
  /** The keys the removal left: another value than theirs drops it. */
  readonly rest: readonly unknown[]
}

export interface RepeaterRootState {
  orientation: RepeaterOrientation
  disabled: boolean
  readOnly: boolean
  empty: boolean
  sorting: boolean
  atMin: boolean
  atMax: boolean
}

export interface RepeaterListState {
  orientation: RepeaterOrientation
  disabled: boolean
  empty: boolean
  sorting: boolean
}

export interface RepeaterItemState {
  index: number
  disabled: boolean
  dragging: boolean
  grabbed: boolean
  removed: boolean
}

export interface RepeaterHandleState {
  disabled: boolean
  dragging: boolean
  grabbed: boolean
}

export interface RepeaterMoveButtonState {
  to: RepeaterMoveTarget
  disabled: boolean
}

export interface RepeaterButtonState {
  disabled: boolean
}

export const DEFAULT_REPEATER_LABELS: RepeaterLabels = {
  ...DEFAULT_SORTABLE_LIST_LABELS,
  remove: 'Remove {name}',
  added: '{name} added, position {position} of {count}',
  removed: '{name} removed, {count} left.',
  undoAvailable: 'Undo is available.',
  undone: '{name} restored, position {position} of {count}',
  atMin: 'At least {min} required',
  atMax: 'Limit of {max} reached',
}

/** The wait before a message that follows a focus move, so the focus does not cut it off. */
export const REPEATER_STATUS_DELAY = 100

type GetItemKey = ((item: any) => RepeaterKey) | undefined

const isKey = (value: unknown): value is RepeaterKey =>
  typeof value === 'string' || typeof value === 'number'

/** The key of an item: `getItemKey`, a string or number itself, or its `id`; else the item. */
export function getRepeaterKey(item: unknown, getItemKey?: GetItemKey): unknown {
  if (getItemKey) return getItemKey(item)
  if (isKey(item)) return item
  return (item as { id?: unknown } | null | undefined)?.id ?? item
}

export function getRepeaterKeys(value: readonly unknown[], getItemKey?: GetItemKey) {
  return value.map((item) => getRepeaterKey(item, getItemKey))
}

export function getRepeaterIndex(
  value: readonly unknown[],
  key: unknown,
  getItemKey?: GetItemKey,
): number {
  return value.findIndex((item) => Object.is(getRepeaterKey(item, getItemKey), key))
}

export function addRepeaterItem<Item>(
  value: readonly Item[],
  item: Item,
  index: number = value.length,
): { value: Item[]; index: number } {
  const at = Math.max(0, Math.min(Math.trunc(index) || 0, value.length))
  return { value: [...value.slice(0, at), item, ...value.slice(at)], index: at }
}

export function removeRepeaterItem<Item>(
  value: readonly Item[],
  key: unknown,
  getItemKey?: GetItemKey,
): { value: Item[]; item: Item; index: number } | null {
  const index = getRepeaterIndex(value, key, getItemKey)
  if (index === -1) return null
  return { value: value.filter((_, at) => at !== index), item: value[index], index }
}

export const isRepeaterAtMin = (count: number, min: number) => min > 0 && count <= min

export const isRepeaterAtMax = (count: number, max: number | undefined) =>
  max !== undefined && count >= max

/** `lines`, 0, `price` is `lines.0.price`; without a field, the row's own name. */
export function getRepeaterName(prefix: string | undefined, index: number, field?: string) {
  return [prefix, String(index), field].filter(Boolean).join('.')
}

/** Whether `removal` holds: its item is not in the value, which a controlled one may still hold. */
export const isRepeaterRemovalActive = (
  removal: RepeaterRemoval | null,
  value: readonly unknown[],
  getItemKey?: GetItemKey,
): removal is RepeaterRemoval =>
  removal !== null && getRepeaterIndex(value, removal.key, getItemKey) === -1

/**
 * The rows to render: one for each item, and the removed one, hidden, in the place it had. A row
 * that did not change is the one of `previous`, and so is the list when none did.
 */
export function getRepeaterRows(options: {
  value: readonly unknown[]
  removal: RepeaterRemoval | null
  name: string | undefined
  getItemKey?: GetItemKey
  previous?: readonly RepeaterRow[] | undefined
}): readonly RepeaterRow[] {
  const { value, removal, name: prefix, getItemKey, previous = [] } = options
  const placeOf = (index: number, removed: boolean) => (removed ? -1 : index)
  const before = new Map(previous.map((row) => [placeOf(row.index, row.removed), row]))
  const row = (item: unknown, index: number, removed: boolean): RepeaterRow => {
    const own = getRepeaterKey(item, getItemKey)
    const key = isKey(own) ? own : index
    const last = before.get(placeOf(index, removed))
    if (
      last &&
      Object.is(last.key, key) &&
      Object.is(last.item, item) &&
      last.index === index &&
      last.name() === (removed ? undefined : getRepeaterName(prefix, index))
    ) {
      return last
    }
    return {
      key,
      item,
      index,
      removed,
      name: (field) => (removed ? undefined : getRepeaterName(prefix, index, field)),
    }
  }
  const rows = value.map((item, index) => row(item, index, false))
  if (isRepeaterRemovalActive(removal, value, getItemKey)) {
    rows.splice(removal.index, 0, row(removal.item, removal.index, true))
  }
  return rows.length === previous.length && rows.every((each, index) => each === previous[index])
    ? previous
    : rows
}

/**
 * How the names of the rows' fields change from the keys `from` to the keys `to`: a function that
 * gives the new name, `null` for a field of a removed row; `null` when no row changed its place.
 */
export function getRepeaterRename(
  prefix: string | undefined,
  from: readonly unknown[],
  to: readonly unknown[],
): ((name: string) => string | null) | null {
  const places = from.map((key) => to.indexOf(key))
  if (places.every((place, index) => place === index) || new Set(from).size !== from.length) {
    return null
  }
  const start = prefix ? `${prefix}.` : ''
  return (name) => {
    const index = name.startsWith(start) && /^\d+(?=\.|$)/.exec(name.slice(start.length))?.[0]
    const place = index ? places[Number(index)] : undefined
    if (!index || place === undefined) return name
    return place === -1 ? null : `${start}${place}${name.slice(start.length + index.length)}`
  }
}

export const getRepeaterLabels = (labels: Partial<RepeaterLabels> | undefined): RepeaterLabels =>
  mergeTagListLabels(DEFAULT_REPEATER_LABELS, labels)

export const getRepeaterItemLabel = (
  item: unknown,
  index: number,
  itemToStringLabel: ((item: any, index: number) => string) | undefined,
) => (itemToStringLabel ? itemToStringLabel(item, index) : `item ${index + 1}`)

export const getRepeaterRemoveLabel = (labels: RepeaterLabels, name: string) =>
  formatTagListLabel(labels.remove, { name })

/** The text that describes Remove at `min` and Add at `max`. */
export const getRepeaterLimitText = (
  kind: 'atMin' | 'atMax',
  labels: RepeaterLabels,
  limits: { min: number; max: number | undefined },
) => formatTagListLabel(labels[kind], limits)

export function getRepeaterAnnouncement(
  kind: 'added' | 'removed' | 'undone',
  labels: RepeaterLabels,
  values: { name: string; position: number; count: number; undo?: boolean | undefined },
) {
  const { undo, ...rest } = values
  const text = formatTagListLabel(labels[kind], rest)
  return kind === 'removed' && text && undo ? `${text} ${labels.undoAvailable}`.trim() : text
}

export const REPEATER_KEY_WARNING =
  'Repeater: an item of the value has no key, so what was typed in its row is lost when the rows ' +
  'change. Give each item an `id`, or pass `getItemKey`.'

export const getRepeaterDuplicateKeyWarning = (key: unknown) =>
  `Repeater: two items of the value have the key "${String(key)}", so their rows cannot be told ` +
  'apart. Give each item a key of its own, also the ones `createItem` returns.'

export const REPEATER_CREATE_ITEM_WARNING =
  'Repeater: a row was to be added without `createItem`, so nothing was added. Pass a ' +
  '`createItem` that returns a new item with a key of its own.'

export const getRepeaterMinWarning = (count: number, min: number) =>
  `Repeater: the initial value has ${count} items and \`min\` is ${min}. Rows are not added for ` +
  'the user. Put the missing items in `defaultValue`.'

export const getRepeaterOutsideItemWarning = (part: 'Remove' | 'Handle' | 'MoveButton') =>
  `Repeater.${part} must be inside Repeater.Item. Outside an Item it has no row to act on. ` +
  'Render it as a child of the Item.'

/** The warnings for a value: an item without a key, and the first key that two items have. */
export function getRepeaterValueWarnings(value: readonly unknown[], getItemKey?: GetItemKey) {
  const keys = getRepeaterKeys(value, getItemKey)
  const duplicate = keys.findIndex((key, index) => keys.indexOf(key) !== index)
  return [
    ...(keys.every(isKey) ? [] : [REPEATER_KEY_WARNING]),
    ...(duplicate === -1 ? [] : [getRepeaterDuplicateKeyWarning(keys[duplicate])]),
  ]
}
