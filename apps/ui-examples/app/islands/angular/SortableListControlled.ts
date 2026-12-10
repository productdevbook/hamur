import { Component, signal } from '@angular/core'
import { SortableList } from '@hamur/ui-angular/sortable-list'
import type { SortableListValueChangeEvent } from '@hamur/ui-angular/sortable-list'

@Component({
  selector: 'sortable-list-controlled-example',
  imports: [SortableList],
  template: `
    <div class="stack">
      <div
        hamurSortableListRoot
        class="sortable-list"
        [value]="value()"
        (valueChange)="onValueChange($event)"
      >
        <ol
          hamurSortableListList
          #list="hamurSortableListList"
          class="sortable-list-list"
          aria-label="Release steps"
        >
          @for (item of list.items(); track item) {
            <li hamurSortableListItem class="sortable-list-item" [value]="item">
              <button hamurSortableListHandle class="sortable-list-handle">
                <svg
                  class="sortable-list-icon"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
                </svg>
              </button>
              <span class="sortable-list-text">{{ item }}</span>
              <button hamurSortableListMoveButton class="sortable-list-move" to="previous">
                <svg
                  class="sortable-list-icon"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M6 15l6-6 6 6" />
                </svg>
              </button>
              <button hamurSortableListMoveButton class="sortable-list-move" to="next">
                <svg
                  class="sortable-list-icon"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
            </li>
          }
        </ol>
      </div>
      <div class="row">
        <button type="button" class="button sortable-list-reset" (click)="reset()">Reset</button>
      </div>
      <p class="muted sortable-list-value">Order: {{ value().join(', ') }}</p>
      <p class="muted sortable-list-change">Last change: {{ change() }}</p>
    </div>
  `,
})
export default class Example {
  initial = ['Ship it', 'Write tests', 'Review docs', 'Tag the release']
  value = signal<string[]>(this.initial)
  change = signal('none yet')

  onValueChange({ value, details }: SortableListValueChangeEvent<string>) {
    this.value.set([...value])
    this.change.set(
      `${details.item} from ${details.from + 1} to ${details.to + 1} by ${details.reason}`,
    )
  }

  reset() {
    this.value.set(this.initial)
    this.change.set('reset by the app')
  }
}
