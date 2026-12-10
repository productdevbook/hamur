import { Component } from '@angular/core'
import { Pagination } from '@hamur/ui-angular/pagination'

@Component({
  selector: 'pagination-roving-example',
  imports: [Pagination],
  template: `
    <div class="stack">
      <nav
        hamurPaginationRoot
        class="pagination"
        [totalPages]="10"
        [defaultValue]="5"
        focusMode="roving"
      >
        <ul class="pagination-list">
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
        </ul>
      </nav>
      <p class="muted">
        One Tab stop for the pages. The arrow keys, Home and End move between them; Enter or Space
        opens the focused page.
      </p>
    </div>
  `,
})
export default class Example {}
