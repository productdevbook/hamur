import { Component, signal } from '@angular/core'
import { Pagination } from '@hamur/ui-angular/pagination'

@Component({
  selector: 'pagination-page-size-example',
  imports: [Pagination],
  template: `
    <div class="stack">
      <nav
        hamurPaginationRoot
        class="pagination pagination-compact"
        [itemCount]="95"
        [value]="page()"
        (valueChange)="page.set($event.value); reason.set($event.details.reason)"
        [pageSize]="pageSize()"
        (pageSizeChange)="pageSize.set($event.pageSize)"
        [labels]="labels"
      >
        <label class="pagination-page-size-label">
          Rows per page
          <select hamurPaginationPageSize class="pagination-page-size" [options]="options">
            @for (size of options; track size) {
              <option [value]="size">{{ size }}</option>
            }
          </select>
        </label>
        <span hamurPaginationValue class="pagination-value" #value="hamurPaginationValue">
          Showing {{ value.values().start }}–{{ value.values().end }} of
          {{ value.values().itemCount }}
        </span>
        <button hamurPaginationPrevious class="pagination-control">‹</button>
        <button hamurPaginationNext class="pagination-control">›</button>
        <div hamurPaginationStatus></div>
      </nav>
      <p class="muted">
        Page: {{ page() }}. Page size: {{ pageSize() }}. Last reason: {{ reason() }}
      </p>
    </div>
  `,
})
export default class Example {
  labels = { pageSize: 'Rows per page' }
  options = [10, 20, 50]
  page = signal(5)
  pageSize = signal(10)
  reason = signal('none')
}
