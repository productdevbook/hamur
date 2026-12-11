import { createMemo, createSignal, For } from 'solid-js'
import { DataTable } from '@hamur/ui-solid/data-table'
import { play } from './_play'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 36
const HEAD = 36
const VIEWPORT = 288
const OVERSCAN = 10
const COUNT = 1000

// Every row's value, mounted or not: Ctrl+End, the page keys and select-all work on it.
const orders = Array.from({ length: COUNT }, (_, index) => index + 1)
const label = (order: number) => `Order ${String(order).padStart(4, '0')}`
const customers = ['Ada', 'Grace', 'Alan', 'Katherine', 'Edsger', 'Barbara', 'John']
const total = (order: number) => `$${((order * 37) % 900) + 20}.00`

export default function DataTableVirtualizedExample() {
  const [scroller, setScroller] = createSignal<HTMLDivElement>()
  const [scrollTop, setScrollTop] = createSignal(0)
  const first = createMemo(() => Math.max(0, Math.floor(scrollTop() / ROW) - OVERSCAN))
  const rows = createMemo(() =>
    orders.slice(first(), Math.min(COUNT, Math.ceil((scrollTop() + VIEWPORT) / ROW) + OVERSCAN)),
  )
  // The table asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
  function scrollToIndex(index: number) {
    const element = scroller()
    if (!element) {
      return
    }
    const top = index * ROW
    if (top < element.scrollTop) {
      element.scrollTop = top
    } else if (top + ROW + HEAD > element.scrollTop + element.clientHeight) {
      element.scrollTop = top + ROW + HEAD - element.clientHeight
    }
    setScrollTop(element.scrollTop)
  }

  return (
    <div
      ref={setScroller}
      class="data-table-scroller"
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    >
      <DataTable.Root
        class="data-table data-table-virtual"
        aria-label="1,000 orders"
        grid
        rows={orders}
        virtualized
        {...play('Root', {
          onRowHighlighted: (_row: number, details: { index: number }) =>
            scrollToIndex(details.index),
        })}
      >
        <DataTable.Header class="data-table-virtual-head">
          <DataTable.Row class="data-table-virtual-row">
            <DataTable.ColumnHeader class="data-table-head">Order</DataTable.ColumnHeader>
            <DataTable.ColumnHeader class="data-table-head">Customer</DataTable.ColumnHeader>
            <DataTable.ColumnHeader class="data-table-head data-table-number">
              Total
            </DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body class="data-table-virtual-body" style={{ height: `${COUNT * ROW}px` }}>
          <For each={rows()}>
            {(order, offset) => (
              <DataTable.Row
                value={order}
                index={first() + offset()}
                class="data-table-row data-table-virtual-row"
                style={{ transform: `translateY(${(first() + offset()) * ROW}px)` }}
                {...play('Row')}
              >
                <DataTable.RowHeader class="data-table-cell" {...play('RowHeader')}>
                  {label(order)}
                </DataTable.RowHeader>
                <DataTable.Cell class="data-table-cell" {...play('Cell')}>
                  {customers[order % customers.length]}
                </DataTable.Cell>
                <DataTable.Cell class="data-table-cell data-table-number">
                  {total(order)}
                </DataTable.Cell>
              </DataTable.Row>
            )}
          </For>
        </DataTable.Body>
      </DataTable.Root>
    </div>
  )
}
