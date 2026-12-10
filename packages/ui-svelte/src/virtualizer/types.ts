import type { Snippet } from 'svelte'
import type {
  VirtualizerAlign,
  VirtualizerItemAria,
  VirtualizerItemMetrics,
  VirtualizerLayout,
  VirtualizerOrientation,
  VirtualizerRange,
  VirtualizerScrollToIndexOptions,
  VirtualizerSizeEstimate,
  VirtualizerSnapshot,
} from '@hamur/ui-core'
import type { VirtualizerScrollElement } from '@hamur/ui-dom'
import type { PartProps } from '../internals/primitive.svelte'

export interface VirtualizerGroup<Item = unknown> {
  items: readonly Item[]
}

export interface VirtualizerState {
  /**
   * Whether the collection has no items.
   */
  empty: boolean
  /**
   * The size of every row along the scroll axis, in px.
   */
  totalSize: number
  /**
   * The scroll axis.
   */
  orientation: VirtualizerOrientation
}

/**
 * The template's third argument: spread it onto the row when the row is a `<tr>`. `style` is
 * text and the measuring ref an attachment; `columnStart` and `columnEnd` are read, not spread.
 */
export interface VirtualizerItemProps {
  'data-index': number
  style?: string | undefined
  'aria-posinset'?: number | undefined
  'aria-setsize'?: number | undefined
  'aria-rowindex'?: number | undefined
  readonly columnStart?: number | undefined
  readonly columnEnd?: number | undefined
  [key: symbol]: unknown
}

/** The props of a group header: spread them onto it; its `id` names the group. */
export interface VirtualizerGroupHeaderProps {
  id: string
  'aria-hidden': true
  hidden?: true | undefined
  [key: symbol]: unknown
}

export interface VirtualizerActions {
  /**
   * Scrolls the item at `index` into view, mounted or not.
   */
  scrollToIndex(index: number, options?: VirtualizerScrollToIndexOptions): void
  /**
   * The offset and size of the item at `index`, measured or estimated; `null` out of range.
   */
  getItemMetrics(index: number): VirtualizerItemMetrics | null
  /**
   * The index of the item at an offset from the start of the list; `null` when empty.
   */
  getIndexAtOffset(offset: number): number | null
  /**
   * Drops the measured sizes and measures the rendered rows again, keeping the first visible row.
   */
  remeasure(): void
  /**
   * The scroll offset and the measured size of each key, for `initialSnapshot`.
   */
  getSnapshot(): VirtualizerSnapshot
}

export interface VirtualizerProps<Item = any> extends Omit<
  PartProps<VirtualizerState>,
  'children'
> {
  /**
   * The items, flat or as groups of `{ items }`. Inside a component that has its own collection
   * (Listbox, Combobox, Select, Tree, Grid List, DataTable, Cascader), that collection is used.
   */
  items?: readonly Item[] | readonly VirtualizerGroup<Item>[] | undefined
  /**
   * Returns a stable key for an item. Optional when items are strings or numbers.
   */
  getItemKey?: ((item: Item, index: number) => string | number) | undefined
  /**
   * Renders the row of an item. Spread `props` onto the row when it is a `<tr>`.
   */
  children: Snippet<[item: Item, index: number, props: VirtualizerItemProps]>
  /**
   * The height of every row, in px; rows are then not measured.
   */
  itemHeight?: number | undefined
  /**
   * The width of every item of a horizontal list, in px; items are then not measured.
   */
  itemWidth?: number | undefined
  /**
   * The height of a row before it is measured: a number, refined by the average of the measured
   * rows, or a function of the index.
   * @default 32
   */
  estimatedItemHeight?: VirtualizerSizeEstimate | undefined
  /**
   * The width of an item of a horizontal list before it is measured.
   */
  estimatedItemWidth?: VirtualizerSizeEstimate | undefined
  /**
   * The scroll axis.
   * @default 'vertical'
   */
  orientation?: VirtualizerOrientation | undefined
  /**
   * `list` wraps each row; `table` renders `<tr>` rows in a `<tbody>`; `grid` renders rows of
   * `columns` items.
   * @default 'list'
   */
  layout?: VirtualizerLayout | undefined
  /**
   * Items per row in the grid layout.
   */
  columns?: number | undefined
  /**
   * The number of columns, which windows the columns of the table and grid layouts.
   */
  columnCount?: number | undefined
  /**
   * The width of every column, in px, or a function of the column index.
   */
  columnWidth?: VirtualizerSizeEstimate | undefined
  /**
   * The width of a column, in px, without `columnWidth`.
   * @default 120
   */
  estimatedColumnWidth?: VirtualizerSizeEstimate | undefined
  /**
   * The width rendered beyond the visible columns, in px. By default 150 px, or the first
   * column's width when larger.
   */
  columnOverscanPx?: number | undefined
  /**
   * The size rendered beyond the viewport, in px. By default 150 px, or the first row's estimate
   * when larger, with at least 15 rows.
   */
  overscanPx?: number | undefined
  /**
   * The active item, always mounted. A number scrolls it into view; `scroll: false` does not.
   */
  activeIndex?:
    | number
    | {
        index: number
        scroll?: boolean | undefined
        align?: VirtualizerAlign | undefined
        paddingStart?: number | undefined
        paddingEnd?: number | undefined
      }
    | undefined
  /**
   * Indices kept mounted outside the window, off-screen and exposed.
   */
  keepMounted?: readonly number[] | undefined
  /**
   * The size of the whole set for `aria-setsize`; `-1` when unknown. By default the collection's
   * length.
   */
  totalItems?: number | undefined
  /**
   * The ARIA each row carries: `set` (`aria-posinset`, `aria-setsize`), `row`
   * (`aria-rowindex`) or `none`. By default `set` in a list and `row` in a table or grid.
   */
  itemAria?: VirtualizerItemAria | undefined
  /**
   * Called once each time the end of the list comes within `endReachedThreshold`.
   */
  onEndReached?: (() => void) | undefined
  /**
   * The distance from the end, in px, at which `onEndReached` is called.
   * @default 0
   */
  endReachedThreshold?: number | undefined
  /**
   * Called once each time the start of the list comes within `startReachedThreshold`.
   */
  onStartReached?: (() => void) | undefined
  /**
   * The distance from the start, in px, at which `onStartReached` is called.
   * @default 0
   */
  startReachedThreshold?: number | undefined
  /**
   * `end` starts at the end, follows appended items while at the end, and keeps the first
   * visible row in place when items are prepended.
   * @default 'start'
   */
  anchor?: 'start' | 'end' | undefined
  /**
   * The element that scrolls: the Virtualizer itself, the window, an element, or `null` for the
   * nearest scrollable ancestor.
   * @default 'self'
   */
  scrollElement?: VirtualizerScrollElement | undefined
  /**
   * The item scrolled to on mount, and rendered first on the server.
   */
  initialIndex?: number | undefined
  /**
   * The number of rows rendered on the server and before the first measurement.
   * @default 15
   */
  initialItemCount?: number | undefined
  /**
   * A snapshot from `getSnapshot()`, restored on mount.
   */
  initialSnapshot?: VirtualizerSnapshot | undefined
  /**
   * Called with the rendered range (end exclusive) when it changed and the scroll settled.
   */
  onRangeChange?: ((range: VirtualizerRange) => void) | undefined
  /**
   * Renders the header of a group. Spread `props` onto it: its `id` names the group.
   */
  groupHeader?:
    | Snippet<
        [group: VirtualizerGroup<Item>, groupIndex: number, props: VirtualizerGroupHeaderProps]
      >
    | undefined
  /**
   * Returns a stable key for a group. By default the group index.
   */
  getGroupKey?: ((group: VirtualizerGroup<Item>, groupIndex: number) => string | number) | undefined
  /**
   * The height of a group header before it is measured. By default the item estimate.
   */
  estimatedGroupHeaderHeight?: VirtualizerSizeEstimate | undefined
  /**
   * Content after the last row, such as a loading indicator.
   */
  trailing?: Snippet | undefined
  /**
   * Whether rows are windowed. With `false` every row renders in flow.
   * @default true
   */
  enabled?: boolean | undefined
  /**
   * A ref to imperative actions; the component's own methods (`bind:this`) are the same.
   */
  actionsRef?: { current: VirtualizerActions | null } | undefined
}

/** The generated Root's props: the component's own. */
export type VirtualizerRootProps<Item = any> = VirtualizerProps<Item>
