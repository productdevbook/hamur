import * as React from 'react'
import { DataTable } from '@hamur/ui-react/data-table'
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
  const scrollerRef = React.useRef<HTMLDivElement | null>(null)
  const [scrollTop, setScrollTop] = React.useState(0)
  const first = Math.max(0, Math.floor(scrollTop / ROW) - OVERSCAN)
  const last = Math.min(COUNT, Math.ceil((scrollTop + VIEWPORT) / ROW) + OVERSCAN)
  // The table asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
  function scrollToIndex(index: number) {
    const scroller = scrollerRef.current
    if (!scroller) {
      return
    }
    const top = index * ROW
    if (top < scroller.scrollTop) {
      scroller.scrollTop = top
    } else if (top + ROW + HEAD > scroller.scrollTop + scroller.clientHeight) {
      scroller.scrollTop = top + ROW + HEAD - scroller.clientHeight
    }
    setScrollTop(scroller.scrollTop)
  }

  return (
    <div
      ref={scrollerRef}
      className="data-table-scroller"
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    >
      <DataTable.Root
        className="data-table data-table-virtual"
        aria-label="1,000 orders"
        grid
        rows={orders}
        virtualized
        {...play('Root', {
          onRowHighlighted: (_row: number, { index }: { index: number }) => scrollToIndex(index),
        })}
      >
        <DataTable.Header className="data-table-virtual-head">
          <DataTable.Row className="data-table-virtual-row">
            <DataTable.ColumnHeader className="data-table-head">Order</DataTable.ColumnHeader>
            <DataTable.ColumnHeader className="data-table-head">Customer</DataTable.ColumnHeader>
            <DataTable.ColumnHeader className="data-table-head data-table-number">
              Total
            </DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body className="data-table-virtual-body" style={{ height: COUNT * ROW }}>
          {orders.slice(first, last).map((order, offset) => (
            <DataTable.Row
              key={order}
              value={order}
              index={first + offset}
              className="data-table-row data-table-virtual-row"
              style={{ transform: `translateY(${(first + offset) * ROW}px)` }}
              {...play('Row')}
            >
              <DataTable.RowHeader className="data-table-cell" {...play('RowHeader')}>
                {label(order)}
              </DataTable.RowHeader>
              <DataTable.Cell className="data-table-cell" {...play('Cell')}>
                {customers[order % customers.length]}
              </DataTable.Cell>
              <DataTable.Cell className="data-table-cell data-table-number">
                {total(order)}
              </DataTable.Cell>
            </DataTable.Row>
          ))}
        </DataTable.Body>
      </DataTable.Root>
    </div>
  )
}
