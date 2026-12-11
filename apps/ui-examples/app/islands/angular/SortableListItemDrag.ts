import { Component } from '@angular/core'
import { SortableList } from '@hamur/ui-angular/sortable-list'

@Component({
  selector: 'sortable-list-item-drag-example',
  imports: [SortableList],
  template: `
    <div class="stack">
      <div hamurSortableListRoot class="sortable-list" [defaultValue]="tracks" dragActivator="item">
        <ol
          hamurSortableListList
          #list="hamurSortableListList"
          class="sortable-list-list"
          aria-label="Playlist"
        >
          @for (item of list.items(); track item) {
            <li
              hamurSortableListItem
              class="sortable-list-item sortable-list-draggable"
              [value]="item"
            >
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
            </li>
          }
        </ol>
      </div>
    </div>
  `,
})
export default class Example {
  tracks = ['Morning light', 'Slow river', 'Paper planes', 'Night shift']
}
