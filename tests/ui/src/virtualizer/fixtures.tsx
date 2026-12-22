import * as VirtualizerModule from '@base-ui/react/virtualizer'
import { Combobox } from '@base-ui/react/combobox'
import { DataTable } from '@base-ui/react/data-table'
import { Dialog } from '@base-ui/react/dialog'
import { GridList } from '@base-ui/react/grid-list'
import { Listbox } from '@base-ui/react/listbox'
import { ScrollArea } from '@base-ui/react/scroll-area'
import { Select } from '@base-ui/react/select'
import { Tree } from '@base-ui/react/tree'
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest'
import { isJSDOM, wait, waitSingleFrame } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Virtualizer suites. Upstream has not released a Virtualizer (mui/base-ui#5466 is
 * open): `docs/design/log/virtualizer.md` (52 rows, the API and the neutral suite plan) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `Virtualizer`, and the suites skip (`ported`) instead of failing to link.
 *
 * Rows are found by `data-testid`: `row-<index>` (the app's row), `cell-<index>` (grid layout),
 * `cell-<row>-<column>` (table layout), `msg-<id>` (Chat), `item-<index>` (a host's Item, by the
 * index in the full collection), `header-<group>` (group headers). The Virtualizer element is
 * `virtualizer`; an outside scroller is `scroller` (or `viewport` in a ScrollArea).
 */
export const Virtualizer = VirtualizerModule.Virtualizer
export const ported = Virtualizer != null

export const ROW_SIZE = 32
export const VIEWPORT = 256
export const COUNT = 1000

/** `count` indices `0 … count - 1`, the items of the app fixtures. */
export const indices = (count: number) => Array.from({ length: count }, (_, index) => index)

/** 20 to 120 px by index, the sizes of `Variable`. */
export const sizeOf = (index: number) => 20 + ((index * 37) % 101)

const STYLES = `
.vt-row { box-sizing: border-box; height: 32px; margin: 0; }
.vt-item { box-sizing: border-box; height: 32px; }
.vt-cell { box-sizing: border-box; height: 32px; }
.vt-column { box-sizing: border-box; width: 80px; height: 48px; }
.vt-td { box-sizing: border-box; width: 120px; height: 32px; padding: 0; transform: translateX(var(--column-offset)); }
.vt-header { position: sticky; top: 0; height: 24px; background: white; z-index: 1; }
`

/** Adds the fixtures' stylesheet (row sizes, the sticky header, the column recipe) to the suite. */
export function useFixtureStyles() {
  let sheet: HTMLStyleElement | null = null
  beforeAll(() => {
    sheet = document.createElement('style')
    sheet.textContent = STYLES
    document.head.appendChild(sheet)
  })
  afterAll(() => {
    sheet?.remove()
  })
}

const FAKE_SIZES: Record<
  string,
  Partial<Record<'clientHeight' | 'clientWidth' | 'scrollHeight', number>>
> = {
  virtualizer: { clientHeight: VIEWPORT, clientWidth: 320 },
  scroller: { clientHeight: VIEWPORT, clientWidth: 480 },
  // An unbounded scroller: as tall as its content.
  unbounded: { clientHeight: 640, scrollHeight: 640, clientWidth: 320 },
}

/**
 * jsdom has no layout: every size is 0, so a scroller would read as unbounded. The scrollers of the
 * fixtures get the sizes their CSS gives them in a browser; in a browser this does nothing.
 */
export function useJsdomScrollerSizes() {
  if (!isJSDOM) {
    return
  }
  const spies: Array<{ mockRestore(): void }> = []
  beforeEach(() => {
    for (const property of ['clientHeight', 'clientWidth', 'scrollHeight'] as const) {
      const original = Object.getOwnPropertyDescriptor(Element.prototype, property)!.get!
      spies.push(
        vi.spyOn(Element.prototype, property, 'get').mockImplementation(function size(
          this: Element,
        ) {
          const fake = FAKE_SIZES[this.getAttribute('data-testid') ?? '']?.[property]
          return fake ?? original.call(this)
        }),
      )
    }
  })
  afterEach(() => {
    spies.splice(0).forEach((spy) => spy.mockRestore())
  })
}

/** Two animation frames, a pause longer than a scroll's settle timer, and two more frames. */
export async function settle() {
  await act(async () => {
    await waitSingleFrame()
    await waitSingleFrame()
    await wait(150)
    await waitSingleFrame()
    await waitSingleFrame()
  })
}

export async function scrollTop(element: HTMLElement, top: number) {
  await act(async () => {
    element.scrollTop = top
  })
  await settle()
}

export async function scrollLeft(element: HTMLElement, left: number) {
  await act(async () => {
    element.scrollLeft = left
  })
  await settle()
}

/** A scroll event without a position change (the user pushing against an edge). */
export async function nudge(element: HTMLElement | Window) {
  await act(async () => {
    element.dispatchEvent(new Event('scroll'))
  })
  await settle()
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export async function blurAll() {
  await act(async () => {
    ;(document.activeElement as HTMLElement | null)?.blur()
  })
}

export const byId = (testId: string) => screen.getByTestId(testId)
export const queryById = (testId: string) => screen.queryByTestId(testId)
export const virtualizer = () => byId('virtualizer')
export const row = (index: number) => byId(`row-${index}`)
export const queryRow = (index: number) => queryById(`row-${index}`)

/** The indices of the rendered `row-<n>` elements, in document order. */
export function renderedRows(root: ParentNode = document, prefix = 'row-') {
  return Array.from(root.querySelectorAll(`[data-testid^="${prefix}"]`)).map((element) =>
    Number(element.getAttribute('data-testid')!.slice(prefix.length)),
  )
}

export function isBefore(a: Element, b: Element) {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
}

/** Whether the element or an ancestor hides it from assistive technology or interaction. */
export function isHiddenFromAT(element: Element) {
  return element.closest('[hidden], [aria-hidden="true"], [inert]') !== null
}

/** The element's start relative to the scroller's (top, or the logical start of a horizontal list). */
export function offsetIn(
  element: Element,
  scroller: Element,
  edge: 'top' | 'left' | 'right' = 'top',
) {
  const a = element.getBoundingClientRect()
  const b = scroller.getBoundingClientRect()
  if (edge === 'right') {
    return b.right - a.right
  }
  return edge === 'left' ? a.left - b.left : a.top - b.top
}

export function intersects(element: Element, scroller: Element) {
  const a = element.getBoundingClientRect()
  const b = scroller.getBoundingClientRect()
  return a.bottom > b.top && a.top < b.bottom && a.right > b.left && a.left < b.right
}

export interface FixtureProps {
  count?: number
  virtualizerProps?: Record<string, any>
  /** Heights of rows that differ from 32 px, by index. */
  sizes?: Record<number, number>
  before?: boolean
}

/**
 * `List`: `count` (1,000) focusable rows of 32 px in a 256 px scroller, between Before and After.
 * The rows are not tab stops (`tabIndex={-1}`), so Tab leaves the list.
 */
export function List(props: FixtureProps) {
  const { count = COUNT, virtualizerProps = {}, sizes = {}, before = true } = props
  return (
    <div>
      {before ? (
        <button type="button" data-testid="before">
          Before
        </button>
      ) : null}
      <div role="list" aria-label="Rows">
        <Virtualizer
          data-testid="virtualizer"
          items={indices(count)}
          style={{ height: `${VIEWPORT}px` }}
          {...virtualizerProps}
        >
          {(item: number, index: number, rowProps: Record<string, any>) => (
            <div {...rowProps} role="listitem" tabIndex={-1} data-testid={`row-${index}`}>
              <div style={{ height: `${sizes[index] ?? ROW_SIZE}px` }}>{`Row ${item}`}</div>
            </div>
          )}
        </Virtualizer>
      </div>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

/** `Variable`: rows of 20 to 120 px by index (`sizeOf`), estimated at the default 32. */
export function Variable(props: FixtureProps) {
  const { count = COUNT, virtualizerProps = {} } = props
  return (
    <Virtualizer
      data-testid="virtualizer"
      items={indices(count)}
      style={{ height: `${VIEWPORT}px` }}
      {...virtualizerProps}
    >
      {(item: number, index: number, rowProps: Record<string, any>) => (
        <div {...rowProps} tabIndex={-1} data-testid={`row-${index}`}>
          <div style={{ height: `${sizeOf(index)}px` }}>{`Row ${item}`}</div>
        </div>
      )}
    </Virtualizer>
  )
}

/** `Horizontal`: 80 px columns in a 320 px scroller; `dir` sets the direction around it. */
export function Horizontal(props: FixtureProps & { dir?: 'ltr' | 'rtl' }) {
  const { count = COUNT, virtualizerProps = {}, dir = 'ltr' } = props
  return (
    <div dir={dir}>
      <Virtualizer
        data-testid="virtualizer"
        orientation="horizontal"
        items={indices(count)}
        estimatedItemWidth={80}
        style={{ width: '320px', height: '64px' }}
        {...virtualizerProps}
      >
        {(item: number, index: number, rowProps: Record<string, any>) => (
          <div {...rowProps} className="vt-column" tabIndex={-1} data-testid={`row-${index}`}>
            {`Column ${item}`}
          </div>
        )}
      </Virtualizer>
    </div>
  )
}

/** `Grid`: `count` cells of 32 px, 3 per row. */
export function Grid(props: FixtureProps) {
  const { count = 3000, virtualizerProps = {} } = props
  return (
    <Virtualizer
      data-testid="virtualizer"
      layout="grid"
      columns={3}
      items={indices(count)}
      style={{ height: `${VIEWPORT}px` }}
      {...virtualizerProps}
    >
      {(item: number, index: number, cellProps: Record<string, any>) => (
        <div {...cellProps} className="vt-cell" data-testid={`cell-${index}`}>
          {`Cell ${item}`}
        </div>
      )}
    </Virtualizer>
  )
}

export const TABLE_COLUMNS = 50
export const COLUMN_WIDTH = 120

/** The columns a table row renders: `columnStart` to `columnEnd` (exclusive), or all of them. */
export function columnsOf(rowProps: Record<string, any>, total = TABLE_COLUMNS) {
  const start = rowProps.columnStart ?? 0
  const end = rowProps.columnEnd ?? total
  return indices(end - start).map((offset) => start + offset)
}

/**
 * `Table`: a `<table>` in a 256 × 480 px scroller, its `<thead>` outside the Virtualizer's
 * `<tbody>`s; the rows are bare `<tr>`s with `props` spread (unless `spread` is false). With
 * `columns`, 50 columns of 120 px (a `<colgroup>`, which a fixed layout reads) are windowed
 * (`columnCount`).
 */
export function Table(props: FixtureProps & { columns?: boolean; spread?: boolean }) {
  const { count = COUNT, virtualizerProps = {}, columns = false, spread = true } = props
  const columnProps = columns ? { columnCount: TABLE_COLUMNS, columnWidth: COLUMN_WIDTH } : {}
  return (
    <div
      data-testid="scroller"
      style={{ height: `${VIEWPORT}px`, width: '480px', overflow: 'auto' }}
    >
      <table
        aria-label="Rows"
        style={{
          width: columns ? `${TABLE_COLUMNS * COLUMN_WIDTH}px` : '100%',
          tableLayout: 'fixed',
          borderCollapse: 'collapse',
        }}
      >
        {columns ? (
          <colgroup>
            {indices(TABLE_COLUMNS).map((column) => (
              <col key={column} style={{ width: `${COLUMN_WIDTH}px` }} />
            ))}
          </colgroup>
        ) : null}
        <thead data-testid="thead">
          <tr data-testid="head-row">
            <th scope="col">Name</th>
          </tr>
        </thead>
        <Virtualizer
          data-testid="virtualizer"
          layout="table"
          scrollElement={null}
          items={indices(count)}
          {...columnProps}
          {...virtualizerProps}
        >
          {(item: number, index: number, rowProps: Record<string, any>) => {
            const { columnStart, columnEnd, ...trProps } = rowProps
            return (
              <tr {...(spread ? trProps : {})} data-testid={`row-${index}`}>
                {columns ? (
                  columnsOf({ columnStart, columnEnd }).map((column) => (
                    <td
                      key={column}
                      className="vt-td"
                      aria-colindex={column + 1}
                      data-testid={`cell-${index}-${column}`}
                    >
                      {`R${item}C${column}`}
                    </td>
                  ))
                ) : (
                  <td className="vt-row">{`Row ${item}`}</td>
                )}
              </tr>
            )
          }}
        </Virtualizer>
      </table>
    </div>
  )
}

export interface Group {
  label: string
  items: number[]
}

/** 20 groups of 50 rows: "Group 0" holds 0–49, "Group 1" 50–99, … */
export const GROUPS: Group[] = indices(20).map((group) => ({
  label: `Group ${group}`,
  items: indices(50).map((offset) => group * 50 + offset),
}))

/** `Grouped`: `GROUPS` with headers that carry the fixture's sticky CSS. */
export function Grouped(props: FixtureProps & { groups?: Group[] }) {
  const { virtualizerProps = {}, groups = GROUPS } = props
  return (
    <div role="listbox" aria-label="Grouped">
      <Virtualizer
        data-testid="virtualizer"
        items={groups}
        getGroupKey={(group: Group) => group.label}
        renderGroupHeader={(group: Group, groupIndex: number, headerProps: Record<string, any>) => (
          <div {...headerProps} className="vt-header" data-testid={`header-${groupIndex}`}>
            {group.label}
          </div>
        )}
        style={{ height: `${VIEWPORT}px` }}
        {...virtualizerProps}
      >
        {(item: number, index: number, rowProps: Record<string, any>) => (
          <div
            {...rowProps}
            role="option"
            aria-selected={false}
            className="vt-row"
            data-testid={`row-${index}`}
          >
            {`Row ${item}`}
          </div>
        )}
      </Virtualizer>
    </div>
  )
}

/** Message ids `first … first + count - 1`. */
export const messages = (first: number, count: number) =>
  indices(count).map((offset) => first + offset)

/** `Chat`: `anchor="end"` over `messages` (ids), keyed by id, with `onStartReached`. */
export function Chat(props: { messages: number[]; virtualizerProps?: Record<string, any> }) {
  const { virtualizerProps = {} } = props
  return (
    <div role="log" aria-label="Messages">
      <Virtualizer
        data-testid="virtualizer"
        anchor="end"
        items={props.messages}
        style={{ height: `${VIEWPORT}px` }}
        {...virtualizerProps}
      >
        {(id: number, _index: number, rowProps: Record<string, any>) => (
          <div {...rowProps} className="vt-row" data-testid={`msg-${id}`}>
            {`Message ${id}`}
          </div>
        )}
      </Virtualizer>
    </div>
  )
}

export const ABOVE = 300

/**
 * `ChatInPage`: `anchor="end"` over `count` (200) rows in a 256 px scroller of the app's, with
 * 300 px of content above the list and 600 px after it.
 */
export function ChatInPage(props: FixtureProps) {
  const { count = 200, virtualizerProps = {} } = props
  return (
    <div data-testid="scroller" style={{ height: `${VIEWPORT}px`, overflow: 'auto' }}>
      <div style={{ height: `${ABOVE}px` }}>Above</div>
      <Virtualizer
        data-testid="virtualizer"
        anchor="end"
        scrollElement={null}
        items={indices(count)}
        {...virtualizerProps}
      >
        {(item: number, index: number, rowProps: Record<string, any>) => (
          <div {...rowProps} className="vt-row" data-testid={`row-${index}`}>
            {`Row ${item}`}
          </div>
        )}
      </Virtualizer>
      <div style={{ height: '600px' }}>Below</div>
    </div>
  )
}

/**
 * `Feed`: 300 px of content above a `role="feed"` list that scrolls with the window. With
 * `dialog`, a modal Dialog (scroll lock) opens from a fixed button into a fixed popup, so focusing
 * the popup does not scroll the page.
 */
export function Feed(props: FixtureProps & { dialog?: boolean }) {
  const { count = COUNT, virtualizerProps = {}, dialog = false } = props
  return (
    <div>
      <div style={{ height: `${ABOVE}px` }}>Above</div>
      {dialog ? (
        <Dialog.Root>
          <Dialog.Trigger
            data-testid="open"
            style={{ position: 'fixed', top: '0px', right: '0px' }}
          >
            Open
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup
              data-testid="dialog"
              style={{ position: 'fixed', top: '0px', left: '0px' }}
            >
              <Dialog.Close data-testid="close">Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ) : null}
      <div role="feed" aria-label="Posts">
        <Virtualizer
          data-testid="virtualizer"
          scrollElement="window"
          items={indices(count)}
          {...virtualizerProps}
        >
          {(item: number, index: number, rowProps: Record<string, any>) => (
            <article {...rowProps} tabIndex={0} className="vt-row" data-testid={`row-${index}`}>
              {`Post ${item}`}
            </article>
          )}
        </Virtualizer>
      </div>
    </div>
  )
}

/** `InScrollArea`: 300 px of content above the list inside a 256 px ScrollArea viewport. */
export function InScrollArea(props: FixtureProps) {
  const { count = COUNT, virtualizerProps = {} } = props
  return (
    <ScrollArea.Root style={{ height: `${VIEWPORT}px` }}>
      <ScrollArea.Viewport data-testid="viewport" style={{ height: `${VIEWPORT}px` }}>
        <div style={{ height: `${ABOVE}px` }}>Above</div>
        <Virtualizer
          data-testid="virtualizer"
          scrollElement={null}
          items={indices(count)}
          {...virtualizerProps}
        >
          {(item: number, index: number, rowProps: Record<string, any>) => (
            <div {...rowProps} className="vt-row" data-testid={`row-${index}`}>
              {`Row ${item}`}
            </div>
          )}
        </Virtualizer>
      </ScrollArea.Viewport>
    </ScrollArea.Root>
  )
}

/** `Disabled`: `List` with `enabled={false}`. */
export function Disabled(props: FixtureProps) {
  return <List {...props} virtualizerProps={{ enabled: false, ...props.virtualizerProps }} />
}

// The host fixtures. Values `v0 … v999`; every label is "Item <n>" but index 600's, "Zebra", so
// typing "z" reaches an item no first window holds.

export const VALUES = indices(COUNT).map((index) => `v${index}`)
export const ZEBRA = 600
export const labelOf = (value: string) =>
  value === `v${ZEBRA}` ? 'Zebra' : `Item ${value.slice(1)}`
export const indexOf = (value: string) => Number(value.slice(1))
export const LABELS = VALUES.map(labelOf)
export const SELECT_ITEMS = VALUES.map((value) => ({ value, label: labelOf(value) }))

export const item = (index: number) => byId(`item-${index}`)
export const queryItem = (index: number) => queryById(`item-${index}`)

export interface HostFixtureProps {
  rootProps?: Record<string, any>
  virtualizerProps?: Record<string, any>
}

const scrollerStyle = (virtualizerProps: Record<string, any>) => ({
  height: `${VIEWPORT}px`,
  ...virtualizerProps.style,
})

export function ListboxHost(props: HostFixtureProps) {
  const { rootProps = {}, virtualizerProps = {} } = props
  return (
    <Listbox.Root aria-label="Items" items={VALUES} itemToStringLabel={labelOf} {...rootProps}>
      <Virtualizer
        data-testid="virtualizer"
        {...virtualizerProps}
        style={scrollerStyle(virtualizerProps)}
      >
        {(value: string) => (
          <Listbox.Item value={value} className="vt-item" data-testid={`item-${indexOf(value)}`}>
            {labelOf(value)}
          </Listbox.Item>
        )}
      </Virtualizer>
    </Listbox.Root>
  )
}

export function ComboboxHost(props: HostFixtureProps) {
  const { rootProps = {}, virtualizerProps = {} } = props
  return (
    <Combobox.Root items={LABELS} {...rootProps}>
      <Combobox.Input data-testid="input" aria-label="Item" />
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.List>
              <Virtualizer
                data-testid="virtualizer"
                {...virtualizerProps}
                style={scrollerStyle(virtualizerProps)}
              >
                {(label: string) => (
                  <Combobox.Item
                    value={label}
                    className="vt-item"
                    data-testid={`item-${LABELS.indexOf(label)}`}
                  >
                    {label}
                  </Combobox.Item>
                )}
              </Virtualizer>
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

/** Without `virtualized: false` the list holds a Virtualizer; with it, the first 20 items as plain Items. */
export function SelectHost(props: HostFixtureProps & { virtualized?: boolean }) {
  const { rootProps = {}, virtualizerProps = {}, virtualized = true } = props
  return (
    <Select.Root items={SELECT_ITEMS} defaultValue="v0" {...rootProps}>
      <Select.Trigger data-testid="trigger">
        <Select.Value />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner data-testid="positioner">
          <Select.Popup>
            <Select.List>
              {virtualized ? (
                <Virtualizer
                  data-testid="virtualizer"
                  {...virtualizerProps}
                  style={scrollerStyle(virtualizerProps)}
                >
                  {(option: { value: string; label: string }) => (
                    <Select.Item
                      value={option.value}
                      className="vt-item"
                      data-testid={`item-${indexOf(option.value)}`}
                    >
                      <Select.ItemText>{option.label}</Select.ItemText>
                    </Select.Item>
                  )}
                </Virtualizer>
              ) : (
                SELECT_ITEMS.slice(0, 20).map((option) => (
                  <Select.Item
                    key={option.value}
                    value={option.value}
                    data-testid={`item-${indexOf(option.value)}`}
                  >
                    <Select.ItemText>{option.label}</Select.ItemText>
                  </Select.Item>
                ))
              )}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

/** A flat tree: the visible rows are the 1,000 root items (`getTreeRows`). */
export function TreeHost(props: HostFixtureProps) {
  const { rootProps = {}, virtualizerProps = {} } = props
  return (
    <Tree.Root
      aria-label="Items"
      items={VALUES}
      getItemChildren={() => undefined}
      itemToStringLabel={labelOf}
      {...rootProps}
    >
      <Virtualizer
        data-testid="virtualizer"
        {...virtualizerProps}
        style={scrollerStyle(virtualizerProps)}
      >
        {(treeRow: { value: string }) => (
          <Tree.Item
            value={treeRow.value}
            className="vt-item"
            data-testid={`item-${indexOf(treeRow.value)}`}
          >
            <Tree.ItemContent>
              <Tree.ItemText>{labelOf(treeRow.value)}</Tree.ItemText>
            </Tree.ItemContent>
          </Tree.Item>
        )}
      </Virtualizer>
    </Tree.Root>
  )
}

/** A Grid List of one item per row, or with `layout: 'grid'` and `columns: 3`, of 3 per row. */
export function GridListHost(props: HostFixtureProps & { values?: string[] }) {
  const { rootProps = {}, virtualizerProps = {}, values = VALUES } = props
  return (
    <GridList.Root aria-label="Items" items={values} itemToStringLabel={labelOf} {...rootProps}>
      <Virtualizer
        data-testid="virtualizer"
        {...virtualizerProps}
        style={scrollerStyle(virtualizerProps)}
      >
        {(value: string) => (
          <GridList.Item value={value} className="vt-item" data-testid={`item-${indexOf(value)}`}>
            <GridList.ItemContent>
              <GridList.ItemText>{labelOf(value)}</GridList.ItemText>
            </GridList.ItemContent>
          </GridList.Item>
        )}
      </Virtualizer>
    </GridList.Root>
  )
}

export const dataCell = (rowIndex: number, column: number) => byId(`cell-${rowIndex}-${column}`)
export const queryDataCell = (rowIndex: number, column: number) =>
  queryById(`cell-${rowIndex}-${column}`)

/**
 * A DataTable grid in a 256 × 480 px scroller: a header row, the Virtualizer in place of the Body,
 * and an optional footer. `columns` cells per row (the first a RowHeader); with `windowed`, 50
 * columns of 120 px with `columnCount`.
 */
export function DataTableHost(
  props: HostFixtureProps & { columns?: number; footer?: boolean; windowed?: boolean },
) {
  const { rootProps = {}, virtualizerProps = {}, footer = false, windowed = false } = props
  const columnCount = windowed ? TABLE_COLUMNS : (props.columns ?? 3)
  const columns = indices(columnCount)
  const columnProps = windowed ? { columnCount: TABLE_COLUMNS, columnWidth: COLUMN_WIDTH } : {}
  return (
    <div
      data-testid="scroller"
      style={{ height: `${VIEWPORT}px`, width: '480px', overflow: 'auto' }}
    >
      <DataTable.Root
        aria-label="Items"
        data-testid="table"
        grid
        rows={VALUES}
        style={{
          width: windowed ? `${TABLE_COLUMNS * COLUMN_WIDTH}px` : '100%',
          tableLayout: 'fixed',
          borderCollapse: 'collapse',
        }}
        {...rootProps}
      >
        <DataTable.Header data-testid="header">
          <DataTable.Row data-testid="row-head">
            {columns.map((column) => (
              <DataTable.ColumnHeader
                key={column}
                column={`c${column}`}
                columnIndex={column}
                className="vt-td"
                data-testid={`head-${column}`}
              >
                {`Column ${column}`}
              </DataTable.ColumnHeader>
            ))}
          </DataTable.Row>
        </DataTable.Header>
        <Virtualizer
          data-testid="virtualizer"
          layout="table"
          scrollElement={null}
          {...columnProps}
          {...virtualizerProps}
        >
          {(value: string) => (
            <DataTable.Row value={value} data-testid={`row-${indexOf(value)}`}>
              {columns.map((column) =>
                column === 0 ? (
                  <DataTable.RowHeader
                    key={column}
                    columnIndex={column}
                    className="vt-td"
                    data-testid={`cell-${indexOf(value)}-${column}`}
                  >
                    {labelOf(value)}
                  </DataTable.RowHeader>
                ) : (
                  <DataTable.Cell
                    key={column}
                    columnIndex={column}
                    className="vt-td"
                    data-testid={`cell-${indexOf(value)}-${column}`}
                  >
                    {`${labelOf(value)} · ${column}`}
                  </DataTable.Cell>
                ),
              )}
            </DataTable.Row>
          )}
        </Virtualizer>
        {footer ? (
          <DataTable.Footer data-testid="footer">
            <DataTable.Row data-testid="row-foot">
              {columns.map((column) => (
                <DataTable.Cell key={column} columnIndex={column} data-testid={`foot-${column}`}>
                  {column === 0 ? 'Total' : null}
                </DataTable.Cell>
              ))}
            </DataTable.Row>
          </DataTable.Footer>
        ) : null}
      </DataTable.Root>
    </div>
  )
}
