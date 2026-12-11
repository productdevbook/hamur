import { Component, signal } from '@angular/core'
import { JsonTreeView } from '@hamur/ui-angular/json-tree-view'

const order = {
  id: 'A-1042',
  customer: { name: 'Ada Lovelace', email: 'ada@example.com' },
  address: { city: 'London', geo: { lat: 51.5072, lng: -0.1276 } },
  items: [
    { sku: 'KB-100', name: 'Keyboard', qty: 1, price: 89.5 },
    { sku: 'MS-200', name: 'Mouse', qty: 2, price: 24 },
    { sku: 'CB-300', name: 'Cable', qty: 3, price: 6.25 },
  ],
  paid: true,
  note: null,
}

@Component({
  selector: 'json-tree-view-search-example',
  imports: [JsonTreeView],
  template: `
    <div class="stack">
      <div class="row">
        <input
          class="input"
          type="search"
          aria-label="Search the order"
          placeholder="Search keys and values"
          [value]="query()"
          (input)="onQuery($event)"
        />
      </div>
      <p class="json-tree-readout">
        {{ query() ? count() + (count() === 1 ? ' match' : ' matches') : 'Type to search' }}
      </p>
      <div
        hamurJsonTreeViewRoot
        class="json-tree"
        aria-label="Order"
        [value]="order"
        [query]="query()"
        (matchCountChange)="count.set($event)"
      >
        <ng-template hamurJsonTreeViewItemTemplate let-node>
          <div hamurJsonTreeViewItem [node]="node" class="json-tree-item">
            <div hamurJsonTreeViewItemContent class="json-tree-row">
              <span hamurJsonTreeViewItemToggle keepMounted class="json-tree-toggle">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" />
                </svg>
              </span>
              <bdi hamurJsonTreeViewKey class="json-tree-key"></bdi>
              @if (node.key !== null) {
                <ng-container>{{ ': ' }}</ng-container>
              }
              <bdi hamurJsonTreeViewValue class="json-tree-value"></bdi>
              <span hamurJsonTreeViewCount class="json-tree-count"></span>
            </div>
            <div hamurJsonTreeViewGroup></div>
          </div>
        </ng-template>
      </div>
    </div>
  `,
})
export default class Example {
  order = order
  query = signal('')
  count = signal(0)

  onQuery(event: Event) {
    this.query.set((event.target as HTMLInputElement).value)
  }
}
