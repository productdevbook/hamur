'use client'
import * as React from 'react'
import type {
  VirtualizerActiveItem,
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
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { mergeProps } from '@hamur/ui-core/props'
import { getVirtualizerHeaderProps } from '@hamur/ui-dom'
import type { VirtualizerItemProps, VirtualizerRow, VirtualizerScrollElement } from '@hamur/ui-dom'
import {
  getVirtualizerPartLayout,
  getVirtualizerPartLayoutStyles,
  getVirtualizerPartView,
  virtualizerPrimitive,
  virtualizerTags,
} from '@hamur/ui-dom/virtualizer'
import type { VirtualizerApi, VirtualizerOptions, VirtualizerView } from '@hamur/ui-dom/virtualizer'
import type { BaseUIComponentProps } from '../internals/types'
import { useBaseUiId } from '../internals/useBaseUiId'
import { useDirection } from '../internals/direction-context/DirectionContext'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability, UsePartProps } from '../internals/primitive'
import {
  VirtualizerHostContext,
  VirtualizerHostStateContext,
  VirtualizerItemContext,
} from './VirtualizerHostContext'

const selectVersion = (state: VirtualizerView) => state.version

type PartOf = UsePartProps & { instance: AnyInstance }

function Row({ instance, ...props }: PartOf) {
  return usePart(instance, 'row', props, 'div')
}
function Group({ instance, ...props }: PartOf) {
  return usePart(instance, 'group', props, 'div')
}
function Spacer({ instance, ...props }: PartOf) {
  return usePart(instance, 'spacer', props, 'div')
}
function Window({ instance, ...props }: PartOf) {
  return usePart(instance, 'window', props, 'div')
}
function Trailing({ instance, ...props }: PartOf) {
  return usePart(instance, 'trailing', props, 'div')
}
function Padding({ instance, ...props }: PartOf) {
  return <tbody>{usePart(instance, 'padding', props, 'tr')}</tbody>
}

/**
 * Draws the controller's rows, groups and trailing content as the Root's children, with the
 * table layout's padding rows around the Root; the controller reads the props after every commit.
 */
const virtualizerRoot: RootCapability = (instance, _options, props) => {
  const version = useSelect(instance, selectVersion)
  const id = useBaseUiId()
  const {
    children: renderItemContent,
    renderGroupHeader,
    trailing,
    ...rest
  } = props as Virtualizer.Props<unknown> & Record<string, unknown>
  const options = instance.options as VirtualizerOptions
  const state = instance.state as VirtualizerView
  const { controller, snapshot, collection, groups } = getVirtualizerPartView(state, options)
  const table = getVirtualizerPartLayout(options) === 'table'
  const count = collection.length

  function renderItem(index: number, row: VirtualizerRow) {
    const channel = controller.getItemChannel(index, row.retained)
    return (
      <VirtualizerItemContext.Provider key={table ? row.key : index} value={channel}>
        {renderItemContent(collection[index], index, channel.props)}
      </VirtualizerItemContext.Provider>
    )
  }

  function renderRow(row: VirtualizerRow) {
    if (row.items.some((index) => index >= count)) {
      return null
    }
    if (table) {
      return renderItem(row.items[0], row)
    }
    return (
      <Row
        key={row.key}
        instance={instance}
        partKey={row.key}
        row={row}
        measured={snapshot.enabled}
      >
        {row.items.map((index) => renderItem(index, row))}
      </Row>
    )
  }

  const content = snapshot.sections.map((section) => {
    if (section.group === -1 || !groups) {
      return section.rows.map(renderRow)
    }
    const headerId = id ? `${id}-group-${section.group}` : undefined
    const header =
      renderGroupHeader && headerId
        ? renderGroupHeader(
            groups[section.group] as VirtualizerGroup<unknown>,
            section.group,
            getVirtualizerHeaderProps({
              id: headerId,
              hidden: section.header === 'hidden',
              ref:
                snapshot.enabled && section.header === 'shown' && section.headerKey
                  ? controller.measureRef(section.headerKey)
                  : undefined,
            }),
          )
        : null
    return (
      <Group
        key={section.key}
        instance={instance}
        partKey={section.key}
        labelledBy={header != null ? headerId : undefined}
      >
        {header}
        {section.rows.map(renderRow)}
      </Group>
    )
  })

  const trailingContent =
    trailing != null && snapshot.showTrailing ? (
      table ? (
        trailing
      ) : (
        <Trailing instance={instance} measured={snapshot.enabled}>
          {trailing}
        </Trailing>
      )
    ) : null

  const styles = getVirtualizerPartLayoutStyles(state, options)
  const body = table ? (
    <React.Fragment>
      {content}
      {trailingContent}
    </React.Fragment>
  ) : (
    <React.Fragment>
      {styles.spacer && <Spacer instance={instance} />}
      {styles.window ? (
        <Window instance={instance}>
          {content}
          {trailingContent}
        </Window>
      ) : (
        <React.Fragment>
          {content}
          {trailingContent}
        </React.Fragment>
      )}
    </React.Fragment>
  )

  const padded = table && snapshot.enabled
  const author = rest.render as UsePartProps['render']
  // The table layout's leading padding row is a `<tbody>` before the Root's own.
  const tableRender = (elementProps: Record<string, unknown>, partState: unknown) => (
    <React.Fragment>
      {padded ? <Padding instance={instance} partKey="before" /> : null}
      {typeof author === 'function' ? (
        author(elementProps, partState as never)
      ) : React.isValidElement(author) ? (
        React.createElement(author.type, mergeProps(elementProps, author.props as object))
      ) : (
        <tbody {...elementProps} />
      )}
    </React.Fragment>
  )
  return {
    props: { ...rest, render: table ? tableRender : author, children: body },
    after: padded ? <Padding instance={instance} partKey="after" /> : null,
    commit: () => (instance.api as unknown as VirtualizerApi).afterRender(),
    deps: [props, version],
  }
}

const { Root } = createParts(virtualizerPrimitive, virtualizerTags, virtualizerRoot)

/**
 * Renders only the rows of a long collection that are near the scroll position, keeping the
 * focused, active and kept rows mounted. Inside Listbox, Combobox, Autocomplete, Select, Tree,
 * Tree Select, Cascader, Grid List or DataTable it windows that component's items.
 * Renders a `<div>` element (a `<tbody>` in the table layout).
 *
 * Not in upstream's release (mui/base-ui#5466).
 */
export const Virtualizer = function Virtualizer(props: Virtualizer.Props<any>) {
  const host = React.useContext(VirtualizerHostContext)
  const hostState = React.useContext(VirtualizerHostStateContext)
  const direction = useDirection()
  return <Root {...(props as object)} host={host} hostState={hostState} direction={direction} />
} as unknown as VirtualizerComponent

interface VirtualizerComponent {
  <Item = any>(
    props: Virtualizer.Props<Item> & { ref?: React.Ref<HTMLElement> | undefined },
  ): React.JSX.Element
}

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
  BaseUIComponentProps<'div', VirtualizerState>,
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
  children: (item: Item, index: number, props: VirtualizerItemProps) => React.ReactNode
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
   * A snapshot from `actionsRef.current.getSnapshot()`, restored on mount.
   */
  initialSnapshot?: VirtualizerSnapshot | undefined
  /**
   * Called with the rendered range (end exclusive) when it changed and the scroll settled.
   */
  onRangeChange?: ((range: VirtualizerRange) => void) | undefined
  /**
   * Renders the header of a group. Spread `props` onto it: its `id` names the group.
   */
  renderGroupHeader?:
    | ((
        group: VirtualizerGroup<Item>,
        groupIndex: number,
        props: ReturnType<typeof getVirtualizerHeaderProps>,
      ) => React.ReactNode)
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
  trailing?: React.ReactNode
  /**
   * Whether rows are windowed. With `false` every row renders in flow.
   * @default true
   */
  enabled?: boolean | undefined
  /**
   * A ref to imperative actions.
   */
  actionsRef?: React.Ref<VirtualizerActions> | undefined
}

export namespace Virtualizer {
  export type Props<Item = any> = VirtualizerProps<Item>
  export type State = VirtualizerState
}

export type {
  VirtualizerItemProps,
  VirtualizerScrollToIndexOptions,
  VirtualizerActiveItem,
  VirtualizerSnapshot,
}
