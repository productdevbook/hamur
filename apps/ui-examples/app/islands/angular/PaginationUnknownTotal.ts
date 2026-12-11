import { Component, signal } from '@angular/core'
import { Pagination } from '@hamur/ui-angular/pagination'

// A cursor-paged feed: the server says whether more pages follow, never how many there are.
const LOADED_PAGES = 4

@Component({
  selector: 'pagination-unknown-total-example',
  imports: [Pagination],
  template: `
    <div class="stack">
      <nav
        hamurPaginationRoot
        class="pagination"
        [value]="page()"
        (valueChange)="page.set($event.value)"
        [hasNextPage]="page() < loadedPages"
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
        <span hamurPaginationValue class="pagination-value"></span>
      </nav>
      <p class="muted">{{ page() < loadedPages ? 'More results follow.' : 'No more results.' }}</p>
    </div>
  `,
})
export default class Example {
  loadedPages = LOADED_PAGES
  page = signal(1)
}
