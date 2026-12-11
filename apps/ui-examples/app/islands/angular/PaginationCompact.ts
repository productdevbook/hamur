import { Component, computed, signal } from '@angular/core'
import { Pagination } from '@hamur/ui-angular/pagination'

const PAGE_SIZE = 5
const invoices = Array.from({ length: 23 }, (_, i) => ({
  id: `INV-${1001 + i}`,
  amount: `$${(120 + i * 15).toFixed(2)}`,
}))

@Component({
  selector: 'pagination-compact-example',
  imports: [Pagination],
  template: `
    <div class="stack">
      <table class="pagination-table">
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ row.id }}</td>
              <td>{{ row.amount }}</td>
            </tr>
          }
        </tbody>
      </table>
      <nav
        hamurPaginationRoot
        class="pagination pagination-compact"
        aria-label="Invoice pages"
        [itemCount]="invoices.length"
        [pageSize]="pageSize"
        [value]="page()"
        (valueChange)="page.set($event.value)"
      >
        <button hamurPaginationFirst class="pagination-control">«</button>
        <button hamurPaginationPrevious class="pagination-control">‹</button>
        <span hamurPaginationValue class="pagination-value"></span>
        <button hamurPaginationNext class="pagination-control">›</button>
        <button hamurPaginationLast class="pagination-control">»</button>
      </nav>
    </div>
  `,
})
export default class Example {
  invoices = invoices
  pageSize = PAGE_SIZE
  page = signal(1)
  rows = computed(() => invoices.slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE))
}
