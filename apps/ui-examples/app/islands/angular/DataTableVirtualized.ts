import { Component, computed, signal } from '@angular/core'
import { DataTable } from '@hamur/ui-angular/data-table'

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

@Component({
  selector: 'data-table-virtualized-example',
  imports: [DataTable],
  template: `
    <div #scroller class="data-table-scroller" (scroll)="scrollTop.set(scroller.scrollTop)">
      <table
        hamurDataTableRoot
        class="data-table data-table-virtual"
        aria-label="1,000 orders"
        grid
        [rows]="orders"
        virtualized
        (rowHighlighted)="scrollToIndex(scroller, $event.details.index)"
      >
        <thead hamurDataTableHeader class="data-table-virtual-head">
          <tr hamurDataTableRow class="data-table-virtual-row">
            <th hamurDataTableColumnHeader class="data-table-head">Order</th>
            <th hamurDataTableColumnHeader class="data-table-head">Customer</th>
            <th hamurDataTableColumnHeader class="data-table-head data-table-number">Total</th>
          </tr>
        </thead>
        <tbody hamurDataTableBody class="data-table-virtual-body" [style.height.px]="COUNT * ROW">
          @for (order of rows(); track order; let offset = $index) {
            <tr
              hamurDataTableRow
              [value]="order"
              [index]="first() + offset"
              class="data-table-row data-table-virtual-row"
              [style.transform]="'translateY(' + (first() + offset) * ROW + 'px)'"
            >
              <th hamurDataTableRowHeader class="data-table-cell">{{ label(order) }}</th>
              <td hamurDataTableCell class="data-table-cell">
                {{ customers[order % customers.length] }}
              </td>
              <td hamurDataTableCell class="data-table-cell data-table-number">
                {{ total(order) }}
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export default class Example {
  readonly ROW = ROW
  readonly COUNT = COUNT
  readonly orders = orders
  readonly label = label
  readonly customers = customers
  readonly total = total
  scrollTop = signal(0)

  // The table asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
  scrollToIndex(scroller: HTMLElement, index: number) {
    const top = index * ROW
    if (top < scroller.scrollTop) {
      scroller.scrollTop = top
    } else if (top + ROW + HEAD > scroller.scrollTop + scroller.clientHeight) {
      scroller.scrollTop = top + ROW + HEAD - scroller.clientHeight
    }
    this.scrollTop.set(scroller.scrollTop)
  }

  first = computed(() => Math.max(0, Math.floor(this.scrollTop() / ROW) - OVERSCAN))
  rows = computed(() =>
    orders.slice(
      this.first(),
      Math.min(COUNT, Math.ceil((this.scrollTop() + VIEWPORT) / ROW) + OVERSCAN),
    ),
  )
}
