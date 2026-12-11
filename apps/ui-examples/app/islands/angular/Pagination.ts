import { Component } from '@angular/core'
import { Pagination, type PaginationValueChangeEvent } from '@hamur/ui-angular/pagination'

@Component({
  selector: 'pagination-example',
  imports: [Pagination],
  template: `
    <nav
      hamurPaginationRoot
      class="pagination"
      [totalPages]="10"
      [defaultValue]="4"
      [getPageHref]="href"
      (valueChange)="stay($event)"
    >
      <ul class="pagination-list">
        <li><a hamurPaginationPrevious class="pagination-control">Previous</a></li>
        <ng-template hamurPaginationCollection let-entry>
          <li>
            @if (entry.type === 'page') {
              <a hamurPaginationItem [value]="entry.value" class="pagination-item">{{
                entry.value
              }}</a>
            } @else {
              <span hamurPaginationEllipsis class="pagination-ellipsis"></span>
            }
          </li>
        </ng-template>
        <li><a hamurPaginationNext class="pagination-control">Next</a></li>
      </ul>
    </nav>
  `,
})
export default class Example {
  href = (page: number) => `?page=${page}`
  // A router takes the link here; the example stays on its page.
  stay(event: PaginationValueChangeEvent) {
    event.details.event.preventDefault()
  }
}
