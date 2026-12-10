import { Component, signal } from '@angular/core'
import { Clipboard } from '@hamur/ui-angular/clipboard'
import {
  JsonTreeView,
  formatJsonTreeViewPath,
  getJsonTreeViewContainerIds,
  getJsonTreeViewCopyText,
} from '@hamur/ui-angular/json-tree-view'
import type { JsonTreeViewNode } from '@hamur/ui-angular/json-tree-view'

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
  selector: 'json-tree-view-toolbar-example',
  imports: [JsonTreeView, Clipboard],
  template: `
    <div class="stack">
      <div class="json-tree-toolbar">
        <button type="button" class="button" (click)="expandAll()">Expand all</button>
        <button type="button" class="button" (click)="expanded.set([])">Collapse all</button>
        <div hamurClipboardRoot [disabled]="!focused()" [value]="copyValue">
          <button hamurClipboardTrigger class="button">Copy value</button>
        </div>
        <div hamurClipboardRoot [disabled]="!focused()" [value]="copyPath">
          <button hamurClipboardTrigger class="button">Copy path</button>
        </div>
      </div>
      <p class="json-tree-readout">
        Path: <code>{{ path() }}</code>
      </p>
      <div
        hamurJsonTreeViewRoot
        class="json-tree"
        aria-label="Order"
        [value]="order"
        [expanded]="expanded()"
        (expandedChange)="expanded.set([...$event.value])"
        (highlightChange)="focused.set($event)"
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
  expanded = signal<string[]>(getJsonTreeViewContainerIds(order, { depth: 1 }))
  focused = signal<JsonTreeViewNode | null>(null)

  copyValue = () => {
    const focused = this.focused()
    return focused ? getJsonTreeViewCopyText(focused) : ''
  }

  copyPath = () => {
    const focused = this.focused()
    return focused ? formatJsonTreeViewPath(focused.path) : ''
  }

  path() {
    const focused = this.focused()
    return focused ? formatJsonTreeViewPath(focused.path) : 'focus a row'
  }

  expandAll() {
    this.expanded.set(getJsonTreeViewContainerIds(order))
  }
}
