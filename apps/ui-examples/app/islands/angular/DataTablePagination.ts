import { Component, computed, signal } from '@angular/core'
import { DataTable } from '@hamur/ui-angular/data-table'
import { Pagination } from '@hamur/ui-angular/pagination'

const PAGE_SIZE = 5
const invoices = Array.from({ length: 23 }, (_, i) => ({
  value: `INV-${1001 + i}`,
  customer: ['Ada', 'Grace', 'Alan', 'Katherine', 'Edsger'][i % 5],
  amount: `$${(120 + i * 15).toFixed(2)}`,
}))

@Component({
  selector: 'data-table-pagination-example',
  imports: [DataTable, Pagination],
  template: `
    <div class="stack">
      <table hamurDataTableRoot class="data-table" aria-label="Invoices" grid>
        <thead hamurDataTableHeader>
          <tr hamurDataTableRow>
            <th hamurDataTableColumnHeader class="data-table-head">Invoice</th>
            <th hamurDataTableColumnHeader class="data-table-head">Customer</th>
            <th hamurDataTableColumnHeader class="data-table-head data-table-number">Amount</th>
          </tr>
        </thead>
        <tbody hamurDataTableBody>
          @for (invoice of rows(); track invoice.value) {
            <tr hamurDataTableRow [value]="invoice.value" class="data-table-row">
              <th hamurDataTableRowHeader class="data-table-cell">{{ invoice.value }}</th>
              <td hamurDataTableCell class="data-table-cell">{{ invoice.customer }}</td>
              <td hamurDataTableCell class="data-table-cell data-table-number">
                {{ invoice.amount }}
              </td>
            </tr>
          }
        </tbody>
      </table>
      <nav
        hamurPaginationRoot
        class="pagination pagination-compact"
        aria-label="Invoice pages"
        [itemCount]="count"
        [pageSize]="pageSize"
        [value]="page()"
        (valueChange)="page.set($event.value)"
      >
        <button hamurPaginationPrevious class="pagination-control">‹</button>
        <span hamurPaginationValue class="pagination-value"></span>
        <button hamurPaginationNext class="pagination-control">›</button>
      </nav>
    </div>
  `,
})
export default class Example {
  readonly count = invoices.length
  readonly pageSize = PAGE_SIZE
  page = signal(1)
  rows = computed(() => invoices.slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE))
}
