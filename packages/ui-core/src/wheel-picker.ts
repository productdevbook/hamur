import type { ChangeEventDetails } from './events'
import { compareItemEquality, defaultItemEquality, findItemIndex } from './item-equality'
import type { ItemEqualityComparer } from './item-equality'
import { getListboxTargetIndex } from './listbox'
import type { REASONS } from './events'

/**
 * The pure decisions of WheelPicker: which item is at the centre for a value or a scroll position,
 * what the value becomes when the items change, where the keys go, which label names which column,
 * the CSS that sizes a column, and the development warnings. Nothing here reads the DOM.
 */

export type WheelPickerChangeReason =
  | typeof REASONS.scroll
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.itemPress
  | typeof REASONS.none

export type WheelPickerChangeEventDetails = ChangeEventDetails<WheelPickerChangeReason>

export const WHEEL_PICKER_DEFAULTS = {
  disabled: false,
  readOnly: false,
}

/** The custom property an app sets to the height of a row. */
export const WHEEL_PICKER_ITEM_HEIGHT = '--wheel-picker-item-height'
/** The custom property an app sets to the number of rows in view, an odd number. */
export const WHEEL_PICKER_VISIBLE_COUNT = '--wheel-picker-visible-count'
export const WHEEL_PICKER_DEFAULT_ITEM_HEIGHT = '2.5rem'
export const WHEEL_PICKER_DEFAULT_VISIBLE_COUNT = 5

const ROW = `var(${WHEEL_PICKER_ITEM_HEIGHT},${WHEEL_PICKER_DEFAULT_ITEM_HEIGHT})`
const ROWS = `var(${WHEEL_PICKER_VISIBLE_COUNT},${WHEEL_PICKER_DEFAULT_VISIBLE_COUNT})`

/** The `scroll-snap-type` of a column at rest. */
export const WHEEL_PICKER_SNAP_TYPE = 'y mandatory'

/**
 * A column: a scroller as high as its rows in view, padded so its first and its last item reach the
 * centre. A disabled one does not scroll by hand.
 */
export function getWheelPickerColumnStyle(options: { disabled: boolean; dragging: boolean }) {
  return {
    boxSizing: 'border-box',
    position: 'relative',
    height: `calc(${ROW} * ${ROWS})`,
    paddingBlock: `calc(${ROW} * (${ROWS} - 1) / 2)`,
    overflowX: 'hidden',
    overflowY: options.disabled ? 'hidden' : 'auto',
    scrollSnapType: options.dragging ? 'none' : WHEEL_PICKER_SNAP_TYPE,
    overscrollBehavior: 'contain',
    ...(options.dragging && { userSelect: 'none', WebkitUserSelect: 'none' }),
  }
}

export const WHEEL_PICKER_ITEM_STYLE = {
  boxSizing: 'border-box',
  height: ROW,
  scrollSnapAlign: 'center',
}

export const WHEEL_PICKER_INDICATOR_STYLE = {
  boxSizing: 'border-box',
  height: ROW,
  pointerEvents: 'none',
}

type IsDisabled = (index: number) => boolean

/**
 * The enabled index nearest to `index`, itself included. Of two as near, the one in `direction`.
 * `null` when none is enabled.
 */
export function getNearestEnabledIndex(options: {
  index: number
  count: number
  isDisabled: IsDisabled
  direction: 1 | -1
}): number | null {
  const { count, isDisabled, direction } = options
  if (count <= 0) return null
  const index = Math.min(Math.max(options.index, 0), count - 1)
  for (let distance = 0; distance < count; distance += 1) {
    for (const each of [index + distance * direction, index - distance * direction]) {
      if (each >= 0 && each < count && !isDisabled(each)) return each
    }
  }
  return null
}

/**
 * The index a column shows once its items no longer hold its value: the same index, else the last,
 * else the nearest enabled one (the earlier of two). `null` when none is enabled.
 */
export function getWheelPickerRepairIndex(options: {
  previous: number | null
  count: number
  isDisabled: IsDisabled
}): number | null {
  const { previous, count, isDisabled } = options
  return getNearestEnabledIndex({ index: previous ?? 0, count, isDisabled, direction: -1 })
}

/**
 * The index of the item a column shows: the value's, the first enabled one while the value is
 * `undefined`, or the repaired one when the items do not hold it. -1 when nothing can be shown.
 */
export function getWheelPickerIndex(options: {
  items: readonly unknown[]
  value: unknown
  /** The index the value had before the items changed. */
  previous: () => number | null
  isItemEqualToValue?: ItemEqualityComparer | undefined
  isDisabled: IsDisabled
}): number {
  const { items, value, previous, isDisabled } = options
  const count = items.length
  if (value === undefined) {
    return getWheelPickerRepairIndex({ previous: 0, count, isDisabled }) ?? -1
  }
  const index = findItemIndex(items, value, options.isItemEqualToValue ?? defaultItemEquality)
  if (index !== -1) return index
  return getWheelPickerRepairIndex({ previous: previous(), count, isDisabled }) ?? -1
}

/** Whether two lists hold the same items in the same order. */
export function areWheelPickerItemsEqual(
  a: readonly unknown[],
  b: readonly unknown[],
  isItemEqualToValue: ItemEqualityComparer = defaultItemEquality,
) {
  return (
    a === b ||
    (a.length === b.length &&
      a.every((item, index) => compareItemEquality(item, b[index], isItemEqualToValue)))
  )
}

/**
 * The item a scroll position comes to rest on: the nearest row, then the nearest enabled one, going
 * on the way the column moved from `from`. `tops` are the positions that centre each item, `null`
 * for one that is not rendered. `null` when no row can be chosen.
 */
export function getWheelPickerRestIndex(options: {
  tops: readonly (number | null)[]
  scrollTop: number
  from: number
  isDisabled: IsDisabled
}): number | null {
  const { tops, scrollTop, from, isDisabled } = options
  let nearest = -1
  let distance = Infinity
  tops.forEach((top, index) => {
    if (top === null) return
    const away = Math.abs(top - scrollTop)
    if (away < distance) {
      nearest = index
      distance = away
    }
  })
  if (nearest === -1) return null
  return getNearestEnabledIndex({
    index: nearest,
    count: tops.length,
    isDisabled: (index) => tops[index] === null || isDisabled(index),
    direction: nearest < from ? -1 : 1,
  })
}

/** How many rows Page Up and Page Down move: one less than the rows in view. */
export function getWheelPickerPageSize(visibleCount: number) {
  return Number.isFinite(visibleCount) ? Math.max(1, Math.round(visibleCount) - 1) : 1
}

const MOVES = {
  ArrowUp: 'previous',
  ArrowDown: 'next',
  Home: 'first',
  End: 'last',
} as const

/** The keys that move the value of a column. */
export const WHEEL_PICKER_VALUE_KEYS: ReadonlySet<string> = new Set([
  ...Object.keys(MOVES),
  'PageUp',
  'PageDown',
])

/**
 * The index a key selects from `from` (-1 while nothing is selected): one enabled item up or down
 * in the order on screen, a page, or an end. `null` for another key and where there is no item.
 */
export function getWheelPickerKeyTarget(options: {
  key: string
  from: number
  count: number
  pageSize: number
  isDisabled: IsDisabled
}): number | null {
  const { key, from, count, pageSize, isDisabled } = options
  if (key === 'PageUp' || key === 'PageDown') {
    const direction = key === 'PageDown' ? 1 : -1
    const target = getNearestEnabledIndex({
      index: Math.max(from, 0) + direction * pageSize,
      count,
      isDisabled,
      direction: direction === 1 ? -1 : 1,
    })
    return target === null || (target - from) * direction < 0 ? null : target
  }
  if (!Object.hasOwn(MOVES, key)) return null
  return getListboxTargetIndex({
    move: MOVES[key as keyof typeof MOVES],
    from,
    count,
    isDisabled,
    loop: false,
  })
}

/** Whether typed text matches a label from its start; the label's leading zeros may be left out. */
export function matchesWheelPickerLabel(label: string, typed: string) {
  const name = label.toLowerCase()
  const text = typed.toLowerCase()
  return name.startsWith(text) || name.replace(/^0+(?=\d)/, '').startsWith(text)
}

/** A label, a column that has a name of its own, or one that takes a label. */
export type WheelPickerNamedPart = 'label' | 'named' | 'unnamed'

/**
 * Which label names which column, as positions in `parts`, given in document order: each column
 * without a name of its own takes the first label before it that no other column took. So a label
 * right before its column and a row of labels above a row of columns both work.
 */
export function pairWheelPickerLabels(parts: readonly WheelPickerNamedPart[]): Map<number, number> {
  const pairs = new Map<number, number>()
  const waiting: number[] = []
  parts.forEach((part, position) => {
    if (part === 'label') {
      waiting.push(position)
    } else if (part === 'unnamed') {
      const label = waiting.shift()
      if (label !== undefined) pairs.set(position, label)
    }
  })
  return pairs
}

export const WHEEL_PICKER_NAME_WARNING =
  'WheelPicker: a Column has no accessible name, so screen readers announce a list of options ' +
  'without saying what is chosen. Render a <WheelPicker.ColumnLabel> before it, or pass ' +
  '`aria-label` or `aria-labelledby` to <WheelPicker.Column>.'
