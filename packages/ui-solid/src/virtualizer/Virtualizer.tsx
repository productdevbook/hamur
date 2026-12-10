import {
  createComponent,
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  Show,
  untrack,
  useContext,
} from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styleToString } from '@hamur/ui-core'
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
import { optionKeys } from '@hamur/ui-core/primitive/index'
import { getVirtualizerHeaderProps } from '@hamur/ui-dom'
import type {
  VirtualizerItemProps,
  VirtualizerRow,
  VirtualizerScrollElement,
  VirtualizerSection,
} from '@hamur/ui-dom'
import {
  getVirtualizerPartLayout,
  getVirtualizerPartLayoutStyles,
  getVirtualizerPartView,
  virtualizerPrimitive,
  virtualizerTags,
} from '@hamur/ui-dom/virtualizer'
import type { VirtualizerApi, VirtualizerOptions, VirtualizerView } from '@hamur/ui-dom/virtualizer'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { withLiveProps, withProps } from '../internals/withProps'
import { useDirection } from '../direction-provider'
import {
  VirtualizerHostContext,
  VirtualizerHostStateContext,
  VirtualizerItemContext,
} from './context'
import type { VirtualizerItemView } from './context'

const OPTIONS = optionKeys(virtualizerPrimitive)

/** Runs `run` after each change of `deps`, once the parts that mounted in the same pass are bound. */
function createCommit(deps: () => unknown, run: () => void) {
  const [pass, setPass] = createSignal(0, { ownedWrite: true })
  createEffect(deps, () => {
    setPass((count) => count + 1)
  })
  createEffect(pass, () => untrack(run), { defer: true })
}

function createItemPropsView(read: Accessor<VirtualizerItemProps>): VirtualizerItemProps {
  const value = (name: string) => {
    const current = read() as unknown as Record<string, unknown>
    const entry = current[name]
    return name === 'style' && entry && typeof entry === 'object'
      ? styleToString(entry as Record<string, unknown>) || undefined
      : entry
  }
  const keys = () => Object.keys(read())
  return new Proxy({} as VirtualizerItemProps, {
    get: (_, name) => (typeof name === 'string' ? value(name) : undefined),
    has: (_, name) => typeof name === 'string' && name in read(),
    ownKeys: () => keys(),
    getOwnPropertyDescriptor: (_, name) =>
      typeof name === 'string' && keys().includes(name)
        ? { configurable: true, enumerable: true, get: () => value(name) }
        : undefined,
  })
}

const view = (state: VirtualizerView, options: VirtualizerOptions) =>
  getVirtualizerPartView(state, options)

/**
 * The rows, the groups and the trailing content the controller windows, drawn from the instance's
 * view; the controller reads the params after every commit of the Root.
 */
const virtualizerRoot: RootCapability = (instance, options, props) => {
  const id = useBaseUiId()
  const snapshot = useSelect(instance, (state, o) => view(state, o).snapshot)
  const collection = useSelect(instance, (state, o) => view(state, o).collection)
  const groups = useSelect(instance, (state, o) => view(state, o).groups)
  const table = useSelect(instance, (_, o) => getVirtualizerPartLayout(o) === 'table')
  const styles = useSelect(instance, getVirtualizerPartLayoutStyles)
  const spacer = createMemo(() => Boolean(styles().spacer))
  const windowed = createMemo(() => Boolean(styles().window))
  const channelKey = useSelect(
    instance,
    (_, o) =>
      `${o.itemAria}|${o.totalItems}|${getVirtualizerPartLayout(o)}|${o.columns}|${o.hostState?.columns}|${o.host?.itemAria}`,
  )
  const controller = untrack(
    () => view(instance.state as never, instance.options as never).controller,
  )
  const count = () => collection().length

  const measured = new Map<string, Element>()
  const attach = (key: string, target: Element) => {
    measured.set(key, target)
    controller.measureRef(key)(target)
  }
  const detach = (key: string, target: Element | null) => {
    if (target && measured.get(key) === target) {
      measured.delete(key)
      controller.measureRef(key)(null)
    }
  }

  function renderItem(index: number, row: Accessor<VirtualizerRow>) {
    const channel = createMemo(() => {
      snapshot()
      channelKey()
      return controller.getItemChannel(index, row().retained)
    })
    const key = untrack(row).key
    let rowElement: Element | null = null
    const tableRef = (target: Element | null) => {
      if (target) {
        rowElement = target
        attach(key, target)
      } else {
        detach(key, rowElement)
      }
    }
    if (untrack(table)) {
      onCleanup(() => detach(key, rowElement))
    }
    const itemProps = createMemo((): VirtualizerItemProps => {
      const current = channel().props
      if (!current.ref) {
        return current
      }
      return Object.defineProperties(
        { ...current, ref: tableRef },
        {
          columnStart: { value: current.columnStart, enumerable: false },
          columnEnd: { value: current.columnEnd, enumerable: false },
        },
      )
    })
    const itemView: VirtualizerItemView = {
      index,
      get props() {
        return itemProps()
      },
      get elementProps() {
        const current = channel()
        return current.elementProps === (current.props as unknown)
          ? (itemProps() as unknown as Record<string, unknown>)
          : current.elementProps
      },
    }
    const templateProps = createItemPropsView(itemProps)
    const item = untrack(() => collection()[index])
    return (
      <VirtualizerItemContext value={itemView}>
        {untrack(() => props.children(item, index, templateProps))}
      </VirtualizerItemContext>
    )
  }

  function Row(rowProps: { row: Accessor<VirtualizerRow> }) {
    const { row } = rowProps
    const items = () => <For each={row().items}>{(index) => renderItem(index, row)}</For>
    if (untrack(table)) {
      return items()
    }
    return usePart(
      instance,
      'row',
      {
        key: untrack(row).key,
        get row() {
          return row()
        },
        get measured() {
          return snapshot().enabled
        },
        get children() {
          return items()
        },
      },
      'div',
    )
  }

  function renderRows(rows: Accessor<readonly VirtualizerRow[]>) {
    return (
      <For each={rows()} keyed={(row: VirtualizerRow) => row.key}>
        {(row) => (
          <Show when={!row().items.some((index) => index >= count())}>
            <Row row={row} />
          </Show>
        )}
      </For>
    )
  }

  function GroupSection(sectionProps: { section: Accessor<VirtualizerSection> }) {
    const { section } = sectionProps
    const headerId = () => `${id()}-group-${section().group}`
    const groupIndex = untrack(section).group
    let headerElement: Element | null = null
    const headerKey = () => {
      const current = section()
      return snapshot().enabled && current.header === 'shown' ? current.headerKey : null
    }
    createEffect(headerKey, (key) => {
      if (!key || !headerElement) {
        return undefined
      }
      const target = headerElement
      attach(key, target)
      return () => detach(key, target)
    })
    const headerRef = (target: Element | null) => {
      headerElement = target
    }
    const headerProps = createMemo(() => ({
      ...getVirtualizerHeaderProps({
        id: headerId(),
        hidden: section().header === 'hidden',
        ref: headerRef,
      }),
      'aria-hidden': 'true',
    }))
    const render = untrack(() => props.renderGroupHeader)
    const header = render
      ? untrack(() =>
          render(
            groups()?.[groupIndex] as VirtualizerGroup<unknown>,
            groupIndex,
            createItemPropsView(headerProps as never) as unknown as VirtualizerHeaderProps,
          ),
        )
      : null
    return usePart(
      instance,
      'group',
      {
        key: untrack(section).key,
        get labelledBy() {
          return header != null ? headerId() : undefined
        },
        get children() {
          return [header, renderRows(() => section().rows)]
        },
      },
      'div',
    )
  }

  const content = () => (
    <For each={snapshot().sections} keyed={(section: VirtualizerSection) => section.key}>
      {(section) =>
        untrack(() => section().group === -1 || !groups()) ? (
          renderRows(() => section().rows)
        ) : (
          <GroupSection section={section} />
        )
      }
    </For>
  )

  const trailing = createMemo(() => props.trailing)

  function Trailing() {
    if (untrack(table)) {
      return <>{trailing()}</>
    }
    return usePart(
      instance,
      'trailing',
      {
        get measured() {
          return snapshot().enabled
        },
        get children() {
          return trailing()
        },
      },
      'div',
    )
  }

  const trailingContent = () => (
    <Show when={trailing() != null && snapshot().showTrailing}>
      <Trailing />
    </Show>
  )

  const body = untrack(() =>
    table() ? (
      <>
        {content()}
        {trailingContent()}
      </>
    ) : (
      <>
        <Show when={spacer()}>{usePart(instance, 'spacer', {}, 'div')}</Show>
        <Show
          when={windowed()}
          fallback={
            <>
              {content()}
              {trailingContent()}
            </>
          }
        >
          {usePart(
            instance,
            'window',
            {
              get children() {
                return [content(), trailingContent()]
              },
            },
            'div',
          )}
        </Show>
      </>
    ),
  )

  const padded = () => snapshot().enabled
  const padding = (key: 'before' | 'after') => (
    <Show when={padded()}>
      <tbody>{usePart(instance, 'padding', { key }, 'tr')}</tbody>
    </Show>
  )
  const author = untrack(() => props.render) as
    | ((elementProps: Record<string, unknown>, state: unknown) => JSX.Element)
    | undefined
  // The table layout's leading padding row is a `<tbody>` before the Root's own.
  const tableRender = (elementProps: Record<string, unknown>, state: unknown) => [
    padding('before'),
    typeof author === 'function' ? author(elementProps, state) : <tbody {...elementProps} />,
  ]
  const rest = withProps(props, {}, 'renderGroupHeader')
  return {
    props: withProps(
      rest,
      {
        render: { value: untrack(table) ? tableRender : author, enumerable: true },
        children: { value: body, enumerable: true },
      },
      'trailing',
    ),
    after: () => {
      createCommit(
        () =>
          [
            snapshot(),
            collection(),
            groups(),
            ...OPTIONS.map((name) => (options as Record<string, unknown>)[name]),
          ] as const,
        () => {
          ;(instance.api as unknown as VirtualizerApi).afterRender()
        },
      )
      return untrack(table) ? padding('after') : undefined
    },
  }
}

const parts = createParts(virtualizerPrimitive, virtualizerTags, virtualizerRoot)

/**
 * Renders only the rows of a long collection that are near the scroll position, keeping the
 * focused, active and kept rows mounted. Inside Listbox, Combobox, Autocomplete, Select, Tree,
 * Tree Select, Cascader, Grid List or DataTable it windows that component's items.
 * Renders a `<div>` element (a `<tbody>` in the table layout).
 *
 * Not in upstream's release (mui/base-ui#5466).
 */
export function Virtualizer<Item = any>(props: VirtualizerProps<Item>): JSX.Element {
  const host = useContext(VirtualizerHostContext)
  const hostState = useContext(VirtualizerHostStateContext)
  const direction = useDirection()
  return createComponent(
    parts.Root,
    withLiveProps(props, {
      host: { value: host, enumerable: true },
      hostState: { get: () => (host && hostState ? hostState() : null), enumerable: true },
      direction: { get: () => direction(), enumerable: true },
    }) as never,
  )
}

export interface VirtualizerGroup<Item = unknown> {
  items: readonly Item[]
}

export type VirtualizerHeaderProps = ReturnType<typeof getVirtualizerHeaderProps>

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

export interface VirtualizerProps<Item = any>
  extends
    Omit<PartProps<VirtualizerState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {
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
   * Renders the row of an item, once per key and index. Spread `props` onto the row when it is a
   * `<tr>`: they follow the window.
   */
  children: (item: Item, index: number, props: VirtualizerItemProps) => JSX.Element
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
   * Renders the header of a group, once per group. Spread `props` onto it: its `id` names the
   * group.
   */
  renderGroupHeader?:
    | ((
        group: VirtualizerGroup<Item>,
        groupIndex: number,
        props: VirtualizerHeaderProps,
      ) => JSX.Element)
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
  trailing?: JSX.Element
  /**
   * Whether rows are windowed. With `false` every row renders in flow.
   * @default true
   */
  enabled?: boolean | undefined
  /**
   * Receives the imperative actions: a `{ current }` object or a callback.
   */
  actionsRef?:
    | { current: VirtualizerActions | null }
    | ((actions: VirtualizerActions | null) => void)
    | undefined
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
