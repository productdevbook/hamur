import { Component } from '@angular/core'
import { SortableList } from '@hamur/ui-angular/sortable-list'

@Component({
  selector: 'sortable-list-move-buttons-example',
  imports: [SortableList],
  template: `
    <div class="stack">
      <div hamurSortableListRoot class="sortable-list" [defaultValue]="drinks">
        <ol
          hamurSortableListList
          #list="hamurSortableListList"
          class="sortable-list-list"
          aria-label="Drinks"
        >
          @for (item of list.items(); track item) {
            <li hamurSortableListItem class="sortable-list-item" [value]="item">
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
    </div>
  `,
})
export default class Example {
  drinks = ['Espresso', 'Americano', 'Flat white', 'Cortado']
}
