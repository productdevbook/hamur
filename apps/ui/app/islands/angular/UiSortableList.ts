import { Component } from '@angular/core'
import {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
} from '@hamur/ui/angular/sortable-list/sortable-list'

@Component({
  selector: 'ui-sortable-list-demo',
  imports: [
    SortableList,
    SortableListHandle,
    SortableListItem,
    SortableListList,
    SortableListMoveButton,
  ],
  template: `
    <div uiSortableList class="w-64" [defaultValue]="fruits">
      <ol uiSortableListList #list="uiSortableListList" aria-label="Fruits">
        @for (fruit of list.items(); track fruit) {
          <li uiSortableListItem [value]="fruit">
            <button uiSortableListHandle></button>
            <span class="flex-1 text-sm">{{ fruit }}</span>
            <button uiSortableListMoveButton to="previous"></button>
            <button uiSortableListMoveButton to="next"></button>
          </li>
        }
      </ol>
    </div>
  `,
})
export default class Example {
  readonly fruits = ['Apples', 'Bananas', 'Cherries', 'Dates', 'Elderberries']
}
