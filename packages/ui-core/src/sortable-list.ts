import type { TextDirection } from './direction'
import type { ChangeEventDetails, REASONS } from './events'
import type { FieldRootState } from './field'
import { fieldValidityMapping } from './field'
import { compareItemEquality, defaultItemEquality } from './item-equality'
import type { ItemEqualityComparer } from './item-equality'
import { getListMoveToIndex } from './list-reorder'
import type { Props, StateAttributesMapping } from './props'
import { formatTagListLabel } from './tag-list'

export type SortableListOrientation = 'vertical' | 'horizontal' | 'grid'

export type SortableListDragActivator = 'handle' | 'item'

export type SortableListMoveTarget = 'previous' | 'next' | 'first' | 'last'

export type SortableListChangeEventReason =
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.pointer
  | typeof REASONS.triggerPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export interface SortableListMoveDetails<Item = unknown> {
  item: Item
  from: number
  to: number
}

export interface SortableListCanMoveDetails<Item = unknown> extends SortableListMoveDetails<Item> {
  value: readonly Item[]
}

export type SortableListCanMove<Item = any> = (details: SortableListCanMoveDetails<Item>) => boolean

export type SortableListChangeEventDetails<Item = unknown> =
  ChangeEventDetails<SortableListChangeEventReason> & SortableListMoveDetails<Item>

export interface SortableListActions<Item = unknown> {
  move(item: Item, to: number): boolean
  cancel(): void
}

export interface SortableListLabels {
  handle: string
  instructions: string
  pickedUp: string
  step: string
  dropped: string
  canceled: string
  moved: string
  moveUp: string
  moveDown: string
  moveLeft: string
  moveRight: string
  moveToStart: string
  moveToEnd: string
}

/** The state `valueChangeAction` adds (decision 210). */
export interface SortableListActionState {
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface SortableListRootState extends FieldRootState, SortableListActionState {
  orientation: SortableListOrientation
  disabled: boolean
  readOnly: boolean
  empty: boolean
  sorting: boolean
}

export interface SortableListListState extends SortableListActionState {
  orientation: SortableListOrientation
  disabled: boolean
  empty: boolean
  sorting: boolean
}

export interface SortableListItemState extends SortableListActionState {
  index: number
  disabled: boolean
  dragging: boolean
  grabbed: boolean
}

export interface SortableListHandleState extends SortableListActionState {
  disabled: boolean
  dragging: boolean
  grabbed: boolean
}

export interface SortableListMoveButtonState extends SortableListActionState {
  to: SortableListMoveTarget
  disabled: boolean
}

export type SortableListAnnouncementKind = 'pickedUp' | 'step' | 'dropped' | 'canceled' | 'moved'

export interface SortableListRect {
  left: number
  top: number
  width: number
  height: number
}

export interface SortableListPoint {
  x: number
  y: number
}

export const SORTABLE_LIST_DRAG_THRESHOLD = 5

export const SORTABLE_LIST_HOLD_DISTANCE = 8

export const SORTABLE_LIST_STEP_STATUS_DELAY = 300

export const SORTABLE_LIST_KEYSHORTCUTS = 'Alt+ArrowUp Alt+ArrowDown'

/** What a press on never starts a drag: form controls, links, labels and opted-out elements. */
export const SORTABLE_LIST_INTERACTIVE_SELECTOR =
  'input,textarea,select,button,a[href],[contenteditable],label,[data-sortable-list-ignore]'

export const DEFAULT_SORTABLE_LIST_LABELS: SortableListLabels = {
  handle: 'Reorder {name}',
  instructions:
    'Press Space or Enter to pick up, move with the arrow keys, then press Space or Enter to drop or Escape to cancel. Alt with Up or Down Arrow moves one place.',
  pickedUp: '{name} picked up, position {position} of {count}',
  step: '{name}, position {position} of {count}',
  dropped: '{name} dropped, position {position} of {count}',
  canceled: 'Move canceled, {name} back at position {position} of {count}',
  moved: '{name} moved to position {position} of {count}',
  moveUp: 'Move {name} up',
  moveDown: 'Move {name} down',
  moveLeft: 'Move {name} left',
  moveRight: 'Move {name} right',
  moveToStart: 'Move {name} to start',
  moveToEnd: 'Move {name} to end',
}

export function getSortableListIndex(
  value: readonly unknown[],
  item: unknown,
  comparer: ItemEqualityComparer = defaultItemEquality,
) {
  return value.findIndex((entry) => compareItemEquality(entry, item, comparer))
}

/** The value with `item` at the final index `to`, or `null` when nothing changes. */
export function getSortableListMove<Item>(options: {
  value: readonly Item[]
  item: Item
  to: number
  comparer?: ItemEqualityComparer | undefined
}): Item[] | null {
  const { value, item, to } = options
  const comparer = options.comparer ?? defaultItemEquality
  const from = getSortableListIndex(value, item, comparer)
  if (from === -1 || to < 0 || to >= value.length || to === from) {
    return null
  }
  return getListMoveToIndex({
    value,
    moving: [value[from]],
    index: to > from ? to + 1 : to,
    comparer,
  })
}

function isAllowed<Item>(options: {
  value: readonly Item[]
  item: Item
  from: number
  to: number
  canMove: SortableListCanMove<Item> | undefined
}) {
  const { value, item, from, to, canMove } = options
  if (to < 0 || to >= value.length) {
    return false
  }
  if (to === from || !canMove) {
    return true
  }
  return canMove({ item, from, to, value })
}

/**
 * The next place from `at` by `step` that `canMove` allows, passing over refused ones, or `null`
 * at an end. `from` is the item's committed index; the place it started from is always allowed.
 */
export function getSortableListAllowedTarget<Item>(options: {
  value: readonly Item[]
  item: Item
  from: number
  at?: number | undefined
  step: number
  canMove: SortableListCanMove<Item> | undefined
}): number | null {
  const { value, item, from, step, canMove } = options
  if (step === 0) {
    return null
  }
  let to = (options.at ?? from) + step
  while (to >= 0 && to < value.length) {
    if (isAllowed({ value, item, from, to, canMove })) {
      return to
    }
    to += step
  }
  return null
}

/** The first (`edge` `start`) or last allowed place of the list. */
export function getSortableListEdgeTarget<Item>(options: {
  value: readonly Item[]
  item: Item
  from: number
  edge: 'start' | 'end'
  canMove: SortableListCanMove<Item> | undefined
}): number {
  const { value, item, from, edge, canMove } = options
  const count = value.length
  for (let offset = 0; offset < count; offset += 1) {
    const to = edge === 'start' ? offset : count - 1 - offset
    if (isAllowed({ value, item, from, to, canMove })) {
      return to
    }
  }
  return from
}

/** A projected place `canMove` refuses falls back toward `from` to the nearest allowed one. */
export function getSortableListAllowedProjection<Item>(options: {
  value: readonly Item[]
  item: Item
  from: number
  to: number
  canMove: SortableListCanMove<Item> | undefined
}): number {
  const { value, item, from, canMove } = options
  let to = Math.max(0, Math.min(options.to, value.length - 1))
  const step = to > from ? -1 : 1
  while (to !== from && !isAllowed({ value, item, from, to, canMove })) {
    to += step
  }
  return to
}

/**
 * What a key does to a grab: a signed step of places, `'start'` / `'end'`, or `null` when the
 * key is not handled. Modifiers are checked by the caller.
 */
export function getSortableListKeyTarget(options: {
  key: string
  orientation: SortableListOrientation
  direction: TextDirection
  columns: number
}): number | 'start' | 'end' | null {
  const { key, orientation, direction, columns } = options
  const inline = direction === 'rtl' ? -1 : 1
  switch (key) {
    case 'Home':
      return 'start'
    case 'End':
      return 'end'
    case 'ArrowUp':
    case 'ArrowDown': {
      const sign = key === 'ArrowDown' ? 1 : -1
      if (orientation === 'vertical') {
        return sign
      }
      if (orientation === 'grid') {
        return sign * Math.max(1, columns)
      }
      return null
    }
    case 'ArrowLeft':
    case 'ArrowRight': {
      if (orientation === 'vertical') {
        return null
      }
      return (key === 'ArrowRight' ? 1 : -1) * inline
    }
    default:
      return null
  }
}

/** The row length of a wrapping grid: the items whose top equals the first item's, within 1 px. */
export function getSortableListColumns(rects: readonly SortableListRect[]) {
  if (rects.length === 0) {
    return 1
  }
  const top = rects[0].top
  let columns = 0
  for (const rect of rects) {
    if (Math.abs(rect.top - top) > 1) {
      break
    }
    columns += 1
  }
  return Math.max(1, columns)
}

interface AxisSlot {
  start: number
  end: number
  centre: number
}

function toAxis(rect: SortableListRect, horizontal: boolean, rtl: boolean): AxisSlot {
  if (!horizontal) {
    return { start: rect.top, end: rect.top + rect.height, centre: rect.top + rect.height / 2 }
  }
  if (rtl) {
    const start = -(rect.left + rect.width)
    return { start, end: start + rect.width, centre: start + rect.width / 2 }
  }
  return { start: rect.left, end: rect.left + rect.width, centre: rect.left + rect.width / 2 }
}

function centreOf(rect: SortableListRect): SortableListPoint {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

/**
 * The place of the moving item translated by `delta`: in a list the count of the other items
 * whose slot centre is before its centre on the list's axis, in a grid the nearest slot.
 */
export function getSortableListProjection(options: {
  slots: readonly SortableListRect[]
  from: number
  delta: SortableListPoint
  orientation: SortableListOrientation
  direction: TextDirection
}): number {
  const { slots, from, delta, orientation, direction } = options
  const moving = slots[from]
  if (!moving) {
    return from
  }
  if (orientation === 'grid') {
    const centre = centreOf(moving)
    const x = centre.x + delta.x
    const y = centre.y + delta.y
    let best = from
    let bestDistance = Infinity
    slots.forEach((slot, index) => {
      const point = centreOf(slot)
      const distance = Math.hypot(point.x - x, point.y - y)
      if (distance < bestDistance) {
        best = index
        bestDistance = distance
      }
    })
    return best
  }
  const horizontal = orientation === 'horizontal'
  const rtl = horizontal && direction === 'rtl'
  const shift = horizontal ? (rtl ? -delta.x : delta.x) : delta.y
  const centre = toAxis(moving, horizontal, rtl).centre + shift
  let place = 0
  slots.forEach((slot, index) => {
    if (index !== from && toAxis(slot, horizontal, rtl).centre < centre) {
      place += 1
    }
  })
  return place
}

/**
 * The translation of every item when the item at `from` is shown at `to`: the displaced items
 * move by the moving item's extent plus the gap after it (slot to slot in a grid), and the moving
 * item to its slot at `to`.
 */
export function getSortableListTranslations(options: {
  slots: readonly SortableListRect[]
  from: number
  to: number
  orientation: SortableListOrientation
  direction: TextDirection
}): SortableListPoint[] {
  const { slots, from, to, orientation, direction } = options
  const result = slots.map(() => ({ x: 0, y: 0 }))
  if (from === to || !slots[from] || !slots[to]) {
    return result
  }
  if (orientation === 'grid') {
    const offset = (a: number, b: number) => ({
      x: slots[b].left - slots[a].left,
      y: slots[b].top - slots[a].top,
    })
    if (to > from) {
      for (let index = from + 1; index <= to; index += 1) {
        result[index] = offset(index, index - 1)
      }
    } else {
      for (let index = to; index < from; index += 1) {
        result[index] = offset(index, index + 1)
      }
    }
    result[from] = offset(from, to)
    return result
  }
  const horizontal = orientation === 'horizontal'
  const rtl = horizontal && direction === 'rtl'
  const axis = slots.map((slot) => toAxis(slot, horizontal, rtl))
  const toPoint = (shift: number): SortableListPoint =>
    horizontal ? { x: rtl ? -shift : shift, y: 0 } : { x: 0, y: shift }
  if (to > from) {
    const shift = -(axis[from + 1].start - axis[from].start)
    for (let index = from + 1; index <= to; index += 1) {
      result[index] = toPoint(shift)
    }
    result[from] = toPoint(axis[to].end - axis[from].end)
  } else {
    const shift = axis[from].end - axis[from - 1].end
    for (let index = to; index < from; index += 1) {
      result[index] = toPoint(shift)
    }
    result[from] = toPoint(axis[to].start - axis[from].start)
  }
  return result
}

function scrollAxisDelta(start: number, size: number, outerStart: number, outerSize: number) {
  if (start < outerStart || size > outerSize) {
    return start - outerStart
  }
  if (start + size > outerStart + outerSize) {
    return start + size - (outerStart + outerSize)
  }
  return 0
}

/** How far to scroll `container` so `box` is fully inside it; the start wins when it cannot be. */
export function getSortableListScrollDelta(
  box: SortableListRect,
  container: SortableListRect,
): SortableListPoint {
  return {
    x: scrollAxisDelta(box.left, box.width, container.left, container.width),
    y: scrollAxisDelta(box.top, box.height, container.top, container.height),
  }
}

/** The final index a MoveButton moves the item at `from` to, or `null` when it does not apply. */
export function getSortableListMoveButtonTarget<Item>(options: {
  value: readonly Item[]
  item: Item
  from: number
  to: SortableListMoveTarget
  canMove: SortableListCanMove<Item> | undefined
}): number | null {
  const { value, item, from, to, canMove } = options
  if (from < 0) {
    return null
  }
  if (to === 'previous' || to === 'next') {
    return getSortableListAllowedTarget({
      value,
      item,
      from,
      step: to === 'next' ? 1 : -1,
      canMove,
    })
  }
  const target = getSortableListEdgeTarget({
    value,
    item,
    from,
    edge: to === 'first' ? 'start' : 'end',
    canMove,
  })
  return target === from ? null : target
}

export function isSortableListMoveApplicable<Item>(options: {
  value: readonly Item[]
  item: Item
  from: number
  to: SortableListMoveTarget
  canMove: SortableListCanMove<Item> | undefined
  disabled: boolean
}) {
  return !options.disabled && getSortableListMoveButtonTarget(options) !== null
}

export function getSortableListMoveLabel(
  to: SortableListMoveTarget,
  orientation: SortableListOrientation,
  direction: TextDirection,
  labels: SortableListLabels,
  name: string,
): string {
  let template: string
  if (to === 'first') {
    template = labels.moveToStart
  } else if (to === 'last') {
    template = labels.moveToEnd
  } else if (orientation === 'vertical') {
    template = to === 'previous' ? labels.moveUp : labels.moveDown
  } else {
    const earlier = to === 'previous'
    template = earlier === (direction === 'rtl') ? labels.moveRight : labels.moveLeft
  }
  return formatTagListLabel(template, { name })
}

export function getSortableListHandleLabel(
  labels: SortableListLabels,
  values: { name: string; position: number; count: number },
) {
  return formatTagListLabel(labels.handle, values)
}

export function getSortableListAnnouncement(
  kind: SortableListAnnouncementKind,
  labels: SortableListLabels,
  values: { name: string; position: number; count: number },
) {
  return formatTagListLabel(labels[kind], values)
}

function booleanAttribute(name: string) {
  return (value: boolean): Record<string, string> | null => (value ? { [name]: '' } : null)
}

export const sortableListRootStateAttributes: StateAttributesMapping<SortableListRootState> = {
  ...fieldValidityMapping,
  readOnly: booleanAttribute('data-readonly'),
}

export const sortableListItemStateAttributes: StateAttributesMapping<SortableListItemState> = {
  index: (index) => ({ 'data-index': String(index) }),
}

export function getSortableListListAriaProps(): Props {
  return { role: 'list' }
}

export function getSortableListItemAriaProps(): Props {
  return { role: 'listitem' }
}

export function getSortableListHandleAriaProps(options: {
  grabbed: boolean
  label: string | undefined
  describedBy: string | undefined
}): Props {
  return {
    'aria-label': options.label || undefined,
    'aria-pressed': options.grabbed,
    'aria-describedby': options.describedBy || undefined,
    'aria-keyshortcuts': SORTABLE_LIST_KEYSHORTCUTS,
    style: { touchAction: 'none' },
  }
}

/** The app's `aria-describedby` and the instructions' id, in that order. */
export function mergeSortableListDescribedBy(
  own: string | undefined,
  instructionsId: string | undefined,
) {
  const tokens = [own, instructionsId].filter((token): token is string => Boolean(token?.trim()))
  return tokens.length > 0 ? tokens.join(' ') : undefined
}

export const SORTABLE_LIST_ITEM_NOT_IN_VALUE_WARNING =
  "SortableList.Item received a value that is not in the Root's value. It cannot be moved. " +
  "Render one Item per entry of the value, from the List's children function."

export function getSortableListEqualItemsWarning(first: number, second: number) {
  return (
    `SortableList value holds two equal items at indices ${first} and ${second}, so moves ` +
    'cannot tell them apart. Give each item a unique identity, or pass isItemEqualToValue.'
  )
}

export const SORTABLE_LIST_OUT_OF_ORDER_WARNING =
  'SortableList.Item elements are rendered in an order that differs from the value. Drags and ' +
  "announcements follow the value. Render the Items in the value's order."

export const SORTABLE_LIST_NO_CONTROL_WARNING =
  'SortableList.Item has neither a SortableList.Handle nor a SortableList.MoveButton, so a ' +
  'keyboard user cannot move it. Render a Handle in each Item.'

export function getSortableListOutsideItemWarning(part: 'Handle' | 'MoveButton') {
  return (
    `SortableList.${part} must be inside SortableList.Item. Outside an Item it has nothing to ` +
    'move. Render it as a child of the Item.'
  )
}

export const SORTABLE_LIST_HANDLE_TEXT_WARNING =
  'SortableList.Handle has visible text and an aria-label from labels.handle, so its name does ' +
  'not contain its text (WCAG 2.5.3). Pass the text in the name with aria-label, or render an ' +
  'icon.'
