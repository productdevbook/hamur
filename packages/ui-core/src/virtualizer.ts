import type { StateAttributesMapping } from './props'

/**
 * Virtualizer, a component upstream has not released (`docs/design/log/virtualizer.md`): the
 * windowing math. The size ledger, the range, the retained split, alignment, anchoring, edge
 * detection, the grid rows, the RTL offset, the row ARIA and the state. Dom's
 * `VirtualizerController` reads the DOM and calls these.
 */

/** How many enabled items Page Up and Page Down move in a list. */
export const LIST_PAGE_SIZE = 10

export type VirtualizerOrientation = 'vertical' | 'horizontal'
export type VirtualizerLayout = 'list' | 'table' | 'grid'
export type VirtualizerItemAria = 'set' | 'row' | 'none'
export type VirtualizerAlign = 'auto' | 'start' | 'center' | 'end'
export type VirtualizerAnchor = 'start' | 'end'
export type VirtualizerSizeEstimate = number | ((index: number) => number)
export type VirtualizerScrollDirection = 'forward' | 'backward' | 'none'

export interface VirtualizerRange {
  start: number
  end: number
}

export interface VirtualizerItemMetrics {
  offset: number
  size: number
}

export interface VirtualizerScrollToIndexOptions {
  align?: VirtualizerAlign | undefined
  paddingStart?: number | undefined
  paddingEnd?: number | undefined
}

export interface VirtualizerActiveItem extends VirtualizerScrollToIndexOptions {
  index: number
  /** Whether a change of the active item scrolls it into view; `false` for a hover. */
  scroll?: boolean | undefined
}

/** A measured position: the scroll offset and the measured size of each key. */
export interface VirtualizerSnapshot {
  offset: number
  sizes: Record<string, number>
}

class Fenwick {
  private tree: Float64Array

  constructor(size: number) {
    this.tree = new Float64Array(size + 1)
  }

  add(index: number, delta: number) {
    for (let node = index + 1; node < this.tree.length; node += node & -node) {
      this.tree[node] += delta
    }
  }

  /** The sum of the values before `index`. */
  prefix(index: number) {
    let sum = 0
    for (let node = index; node > 0; node -= node & -node) {
      sum += this.tree[node]
    }
    return sum
  }
}

export interface SizeLedgerOptions {
  /** The number of entries: items and group headers. */
  count: number
  /** The estimate of an item: a number (refined by the running average) or by item index. */
  estimate: VirtualizerSizeEstimate
  /** The size of every item; items are then never measured. */
  fixed?: number | undefined
  /** The entry indices that are group headers, ascending. */
  headers?: readonly number[] | undefined
  /** The estimate of a header, by group index. Defaults to the item estimate. */
  headerEstimate?: VirtualizerSizeEstimate | undefined
  /** Measured items before a numeric estimate is replaced by their average. */
  sampleCount?: number | undefined
}

/**
 * The sizes of a list's entries (items and group headers): measured where known, estimated
 * elsewhere. Offsets and the reverse lookup are O(log n) through Fenwick trees over the measured
 * entries; the estimates are a prefix array. A numeric item estimate becomes the average of the
 * measured items once `sampleCount` of them are measured; a function is never replaced.
 */
export class SizeLedger {
  readonly count: number
  private readonly fixed: number | undefined
  private readonly numeric: number | null
  private readonly sampleCount: number
  private readonly header: Uint8Array | null
  private readonly baseSizes: Float64Array
  private readonly basePrefix: Float64Array
  private readonly itemPrefix: Int32Array | null
  private measured: Float64Array
  private measuredSize: Fenwick
  private measuredBase: Fenwick
  private measuredItems: Fenwick
  private sampleSum = 0
  private samples = 0

  constructor(options: SizeLedgerOptions) {
    const count = Math.max(0, options.count)
    this.count = count
    this.fixed = options.fixed
    this.numeric =
      options.fixed == null && typeof options.estimate === 'number' ? options.estimate : null
    this.sampleCount = options.sampleCount ?? 3
    const headers = options.headers ?? []
    this.header = headers.length > 0 ? new Uint8Array(count) : null
    for (const entry of headers) {
      if (entry >= 0 && entry < count) {
        this.header![entry] = 1
      }
    }
    this.baseSizes = new Float64Array(count)
    this.basePrefix = new Float64Array(count + 1)
    this.itemPrefix = this.header ? new Int32Array(count + 1) : null
    const itemEstimate = options.fixed ?? options.estimate
    const headerEstimate = options.headerEstimate ?? itemEstimate
    let item = 0
    let group = 0
    for (let entry = 0; entry < count; entry += 1) {
      const isHeader = this.header?.[entry] === 1
      const size = isHeader
        ? readEstimate(headerEstimate, group++)
        : readEstimate(itemEstimate, item++)
      this.baseSizes[entry] = size
      this.basePrefix[entry + 1] = this.basePrefix[entry] + size
      if (this.itemPrefix) {
        this.itemPrefix[entry + 1] = item
      }
    }
    this.measured = new Float64Array(count).fill(Number.NaN)
    this.measuredSize = new Fenwick(count)
    this.measuredBase = new Fenwick(count)
    this.measuredItems = new Fenwick(count)
  }

  isHeader(entry: number) {
    return this.header?.[entry] === 1
  }

  /** Whether an entry has a measured (or fixed) size. */
  isMeasured(entry: number) {
    return (this.fixed != null && !this.isHeader(entry)) || !Number.isNaN(this.measured[entry])
  }

  private averageShift() {
    return this.numeric != null && this.samples >= this.sampleCount
      ? Math.round(this.sampleSum / this.samples) - this.numeric
      : 0
  }

  /** The size of an entry: measured, else estimated. */
  sizeOf(entry: number) {
    if (entry < 0 || entry >= this.count) {
      return 0
    }
    if (!Number.isNaN(this.measured[entry])) {
      return this.measured[entry]
    }
    return this.baseSizes[entry] + (this.isHeader(entry) ? 0 : this.averageShift())
  }

  /** The offset of the start of an entry; `offsetOf(count)` is the total. */
  offsetOf(entry: number) {
    const index = Math.min(Math.max(0, entry), this.count)
    if (this.fixed != null && !this.header) {
      return index * this.fixed
    }
    let offset =
      this.basePrefix[index] - this.measuredBase.prefix(index) + this.measuredSize.prefix(index)
    const shift = this.averageShift()
    if (shift !== 0) {
      const items = this.itemPrefix ? this.itemPrefix[index] : index
      offset += shift * (items - this.measuredItems.prefix(index))
    }
    return offset
  }

  total() {
    return this.offsetOf(this.count)
  }

  /** The entry at an offset, clamped to the entries; `-1` when there are none. */
  indexAtOffset(offset: number) {
    if (this.count === 0) {
      return -1
    }
    if (this.fixed != null && !this.header) {
      return Math.min(this.count - 1, Math.max(0, Math.floor(offset / this.fixed)))
    }
    let low = 0
    let high = this.count - 1
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if (this.offsetOf(middle) <= offset) {
        low = middle
      } else {
        high = middle - 1
      }
    }
    return low
  }

  /** Records a measured size. A fixed-size item ignores it. */
  set(entry: number, size: number) {
    if (entry < 0 || entry >= this.count || (this.fixed != null && !this.isHeader(entry))) {
      return
    }
    const previous = this.measured[entry]
    if (previous === size) {
      return
    }
    if (Number.isNaN(previous)) {
      this.measuredSize.add(entry, size)
      this.measuredBase.add(entry, this.baseSizes[entry])
      if (!this.isHeader(entry)) {
        this.measuredItems.add(entry, 1)
        this.samples += 1
        this.sampleSum += size
      }
    } else {
      this.measuredSize.add(entry, size - previous)
      if (!this.isHeader(entry)) {
        this.sampleSum += size - previous
      }
    }
    this.measured[entry] = size
  }

  /** Drops every measured size. */
  reset() {
    this.measured.fill(Number.NaN)
    this.measuredSize = new Fenwick(this.count)
    this.measuredBase = new Fenwick(this.count)
    this.measuredItems = new Fenwick(this.count)
    this.samples = 0
    this.sampleSum = 0
  }
}

function readEstimate(estimate: VirtualizerSizeEstimate, index: number) {
  const value = typeof estimate === 'function' ? estimate(index) : estimate
  return Number.isFinite(value) && value > 0 ? value : 0
}

/** The overscan of a list without `overscanPx`: 150 px, or the first estimate when larger. */
export function getDefaultOverscanPx(firstEstimate: number, minimum = 150) {
  return Math.max(minimum, firstEstimate)
}

/**
 * The entries to render, end exclusive: the viewport plus the overscan, split half before and half
 * after at rest and all ahead while scrolling, with at least `minRows` entries.
 */
export function getRange(options: {
  offset: number
  viewport: number
  overscanPx: number
  minRows: number
  direction: VirtualizerScrollDirection
  count: number
  ledger: Pick<SizeLedger, 'indexAtOffset' | 'offsetOf'>
}): VirtualizerRange {
  const { offset, viewport, overscanPx, minRows, direction, count, ledger } = options
  if (count <= 0) {
    return { start: 0, end: 0 }
  }
  const before = direction === 'none' ? overscanPx / 2 : direction === 'backward' ? overscanPx : 0
  const after = direction === 'none' ? overscanPx / 2 : direction === 'forward' ? overscanPx : 0
  const from = Math.max(0, offset - before)
  const to = Math.max(from, offset + Math.max(0, viewport) + after)
  let start = Math.max(0, ledger.indexAtOffset(from))
  let last = Math.max(start, ledger.indexAtOffset(to))
  if (last > start && ledger.offsetOf(last) >= to) {
    last -= 1
  }
  let end = Math.min(count, last + 1)
  const rows = Math.min(count, minRows)
  if (end - start < rows) {
    end = Math.min(count, start + rows)
    start = Math.max(0, end - rows)
  }
  return { start, end }
}

/**
 * The retained indices outside the range, in DOM order: `before` holds the ones below `start`,
 * `after` the ones at or above `end` (end exclusive), sorted and without duplicates. Indices in
 * the range or outside `[0, count)` are dropped.
 */
export function splitRetained(
  range: VirtualizerRange,
  retained: ReadonlyArray<number | null | undefined>,
  count: number,
) {
  const before: number[] = []
  const after: number[] = []
  const seen = new Set<number>()
  for (const index of retained) {
    if (
      index == null ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= count ||
      seen.has(index)
    ) {
      continue
    }
    seen.add(index)
    if (index < range.start) {
      before.push(index)
    } else if (index >= range.end) {
      after.push(index)
    }
  }
  before.sort((a, b) => a - b)
  after.sort((a, b) => a - b)
  return { before, after }
}

/**
 * The scroll offset that shows an entry with its alignment. `auto` keeps `current` when the entry
 * is fully visible inside the padding, else aligns the nearer edge. Clamped to `[0, total -
 * viewport]` when `total` is given.
 */
export function getAlignedOffset(
  metrics: VirtualizerItemMetrics,
  align: VirtualizerAlign,
  viewport: number,
  paddingStart: number,
  paddingEnd: number,
  current: number,
  total?: number,
) {
  const start = metrics.offset - paddingStart
  const end = metrics.offset + metrics.size + paddingEnd - viewport
  let target: number
  if (align === 'start') {
    target = start
  } else if (align === 'end') {
    target = end
  } else if (align === 'center') {
    target = metrics.offset + metrics.size / 2 - viewport / 2
  } else if (start >= current && end <= current) {
    target = current
  } else if (start < current || metrics.size + paddingStart + paddingEnd > viewport) {
    target = start
  } else {
    target = end
  }
  const max = total == null ? Number.POSITIVE_INFINITY : Math.max(0, total - viewport)
  return Math.min(max, Math.max(0, target))
}

/**
 * How far the scroll offset moves so the anchor entry stays where it was on screen: the change of
 * its offset since `anchor.offset` was read. Growth at or below the anchor does not move it.
 */
export function getAnchorCorrection(
  ledger: Pick<SizeLedger, 'offsetOf'>,
  anchor: { index: number; offset: number } | null,
) {
  if (!anchor || anchor.index < 0) {
    return 0
  }
  return ledger.offsetOf(anchor.index) - anchor.offset
}

export type VirtualizerEdgeChange =
  | { type: 'prepend'; count: number }
  | { type: 'append'; count: number }
  | { type: 'reset' }

/**
 * How a keyed collection changed at its edges. A prepend moves the first visible key down by the
 * prepended count with every previous key following in order; an append keeps every previous key
 * at its index; anything else (a filter, a reorder) is a reset.
 */
export function diffEdges(
  previousKeys: ReadonlyArray<string | number>,
  nextKeys: ReadonlyArray<string | number>,
  firstVisibleKey: string | number | null,
): VirtualizerEdgeChange {
  const startsWith = (offset: number) => {
    if (nextKeys.length < previousKeys.length + offset) {
      return false
    }
    for (let index = 0; index < previousKeys.length; index += 1) {
      if (nextKeys[index + offset] !== previousKeys[index]) {
        return false
      }
    }
    return true
  }
  if (previousKeys.length === 0) {
    return nextKeys.length === 0 ? { type: 'append', count: 0 } : { type: 'reset' }
  }
  if (startsWith(0)) {
    return { type: 'append', count: nextKeys.length - previousKeys.length }
  }
  const anchor = firstVisibleKey ?? previousKeys[0]
  const from = previousKeys.indexOf(anchor)
  const to = nextKeys.indexOf(anchor)
  if (from !== -1 && to > from && startsWith(to - from)) {
    return { type: 'prepend', count: to - from }
  }
  return { type: 'reset' }
}

/**
 * What a collection change writes to the scroll position: `anchor` keeps the first visible row in
 * place (a prepend, under either `anchor`), `end` follows the end (an `anchor="end"` list that was
 * at its end), `null` leaves it.
 */
export function getVirtualizerChangeScroll(
  change: VirtualizerEdgeChange,
  options: { anchor: VirtualizerAnchor; hasFirstVisible: boolean; wasAtEnd: boolean },
): 'anchor' | 'end' | null {
  if (change.type === 'prepend' && options.hasFirstVisible) {
    return 'anchor'
  }
  if (options.anchor === 'end' && options.wasAtEnd) {
    return 'end'
  }
  return null
}

/**
 * An end detector that fires once per arrival within `threshold` px of an edge. It re-arms when
 * the user leaves the threshold or the collection grows on that side.
 */
export function createEdgeTrigger(threshold: number) {
  let armed = true
  return {
    /** `distance` from the edge in px; `grew` when the collection grew on that side. */
    update(distance: number, grew = false) {
      if (grew) {
        armed = true
      }
      if (distance > threshold) {
        armed = true
        return false
      }
      if (!armed) {
        return false
      }
      armed = false
      return true
    },
    reset() {
      armed = true
    },
  }
}

/** The rows of a grid of `count` items, `columns` per row. */
export function getGridRows(count: number, columns: number) {
  const perRow = Math.max(1, Math.floor(columns) || 1)
  const rows = Math.ceil(Math.max(0, count) / perRow)
  return {
    count: rows,
    rowOf: (index: number) => Math.floor(index / perRow),
    start: (row: number) => row * perRow,
    end: (row: number) => Math.min(count, (row + 1) * perRow),
  }
}

/**
 * A horizontal scroll position as a logical offset from the start: RTL scrollers report
 * `scrollLeft` from `0` down to `-(scrollWidth - clientWidth)`.
 */
export function toLogicalOffset(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number,
  rtl: boolean,
) {
  const max = Math.max(0, scrollWidth - clientWidth)
  return Math.min(max, Math.max(0, rtl ? -scrollLeft : scrollLeft))
}

/** The `scrollLeft` that shows a logical offset. */
export function fromLogicalOffset(offset: number, rtl: boolean) {
  return rtl ? -offset : offset
}

/** The row ARIA of a mode: `'set'` the position in the set, `'row'` the row index. */
export function getVirtualizerItemAria(
  mode: VirtualizerItemAria,
  index: number,
  setSize: number,
): Record<string, number> {
  if (mode === 'set') {
    return { 'aria-posinset': index + 1, 'aria-setsize': setSize }
  }
  if (mode === 'row') {
    return { 'aria-rowindex': index + 1 }
  }
  return {}
}

/** A host's `itemAria` wins; else the prop; else `'set'` in a list and `'row'` otherwise. */
export function resolveVirtualizerItemAria(options: {
  host: VirtualizerItemAria | undefined
  prop: VirtualizerItemAria | undefined
  layout: VirtualizerLayout
}): VirtualizerItemAria {
  return options.host ?? options.prop ?? (options.layout === 'list' ? 'set' : 'row')
}

export interface VirtualizerState {
  empty: boolean
  totalSize: number
  orientation: VirtualizerOrientation
}

export function getVirtualizerState(options: VirtualizerState): VirtualizerState {
  return {
    empty: options.empty,
    totalSize: options.totalSize,
    orientation: options.orientation,
  }
}

/** `data-empty` and `data-orientation`; the size is the `--total-size` variable. */
export const virtualizerStateAttributes: StateAttributesMapping<VirtualizerState> = {
  empty: (value) => (value ? { 'data-empty': '' } : null),
  orientation: (value) => ({ 'data-orientation': value }),
  totalSize: () => null,
}

export const VirtualizerCssVars = {
  /** The size of every row along the scroll axis, in px. */
  totalSize: '--total-size',
  /** The size of every column, in px, with column windowing. */
  totalColumnSize: '--total-column-size',
  /** The start offset of a row's first rendered column, in px, with column windowing. */
  columnOffset: '--column-offset',
} as const

/** The rows a server and the first client render show: from `initialIndex`, or the last ones. */
export function getInitialRange(options: {
  count: number
  initialItemCount: number
  initialIndex?: number | undefined
  anchor: VirtualizerAnchor
}): VirtualizerRange {
  const size = Math.min(options.count, Math.max(0, options.initialItemCount))
  if (options.anchor === 'end' && options.initialIndex == null) {
    return { start: options.count - size, end: options.count }
  }
  const start = Math.min(Math.max(0, options.initialIndex ?? 0), options.count - size)
  return { start: Math.max(0, start), end: Math.max(0, start) + size }
}

const PREFIX = 'Base UI: '

export const VIRTUALIZER_OBJECT_KEY_WARNING =
  PREFIX +
  '<Virtualizer> received object items without `getItemKey`. ' +
  'Rows are then keyed by index, so a row keeps its element and measured size when the ' +
  'collection reorders, and prepends and the snapshot cannot follow the items. ' +
  'Pass `getItemKey` that returns a stable key for each item.'

export const VIRTUALIZER_ITEMS_IN_HOST_WARNING =
  PREFIX +
  '<Virtualizer> received `items` inside a component that provides its own collection. ' +
  'The host component’s items are used and `items` is ignored. ' +
  'Remove `items` from <Virtualizer> and pass the collection to the host component.'

export const VIRTUALIZER_STATIC_ITEMS_WARNING =
  PREFIX +
  'Found static Items rendered next to a <Virtualizer> instead of inside its children function. ' +
  'They are not windowed, and keyboard navigation counts them as part of the virtualized ' +
  'collection. Render every item from the <Virtualizer> children function.'

export const VIRTUALIZER_TABLE_ROW_WARNING =
  PREFIX +
  '<Virtualizer layout="table"> rendered a row that did not spread the third argument ' +
  '(`props`) of its children function. ' +
  'Without its ref the row is never measured and without its attributes it is not positioned ' +
  'or described. Spread the `props` argument onto the `<tr>` the children function returns.'

export const VIRTUALIZER_UNBOUNDED_WARNING =
  PREFIX +
  '<Virtualizer> has a scroll element without a constrained height: it grows with its ' +
  'content, so every row is in view and nothing is windowed. Give the scroll element a fixed ' +
  'height (or width when horizontal) or a `max-height`.'

export const VIRTUALIZER_TWO_IN_HOST_WARNING =
  PREFIX +
  'A component registered more than one <Virtualizer>. ' +
  'Only the first one drives navigation and scrolling. Render one <Virtualizer> per list.'

export const VIRTUALIZER_WIDTH_ON_VERTICAL_WARNING =
  PREFIX +
  '<Virtualizer> received `itemWidth` or `estimatedItemWidth` with a vertical orientation. ' +
  'Width props are only read with `orientation="horizontal"`. ' +
  'Use `itemHeight` or `estimatedItemHeight`, or set `orientation="horizontal"`.'

export const VIRTUALIZER_HEIGHT_ON_HORIZONTAL_WARNING =
  PREFIX +
  '<Virtualizer> received `itemHeight` or `estimatedItemHeight` with `orientation="horizontal"`. ' +
  'Height props are only read in a vertical list. ' +
  'Use `itemWidth` or `estimatedItemWidth` instead.'
