import { Component, signal } from '@angular/core'
import { Pagination } from '@hamur/ui-angular/pagination'

@Component({
  selector: 'pagination-buttons-example',
  imports: [Pagination],
  template: `
    <div class="stack">
      <nav
        hamurPaginationRoot
        class="pagination"
        [totalPages]="20"
        [value]="page()"
        (valueChange)="page.set($event.value); reason.set($event.details.reason)"
      >
        <ul class="pagination-list">
          <li><button hamurPaginationFirst class="pagination-control">«</button></li>
          <li><button hamurPaginationPrevious class="pagination-control">‹</button></li>
          <ng-template hamurPaginationCollection let-entry>
            <li>
              @if (entry.type === 'page') {
                <button hamurPaginationItem [value]="entry.value" class="pagination-item">
                  {{ entry.value }}
                </button>
              } @else {
                <span hamurPaginationEllipsis class="pagination-ellipsis"></span>
              }
            </li>
          </ng-template>
          <li><button hamurPaginationNext class="pagination-control">›</button></li>
          <li><button hamurPaginationLast class="pagination-control">»</button></li>
        </ul>
      </nav>
      <p class="muted">Page: {{ page() }}. Last reason: {{ reason() }}</p>
    </div>
  `,
})
export default class Example {
  page = signal(10)
  reason = signal('none')
}
