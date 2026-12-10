import { Component } from '@angular/core'
import { JsonTreeView } from '@hamur/ui-angular/json-tree-view'

const directory = {
  users: Array.from({ length: 5000 }, (_, index) => ({ id: index + 1, name: `User ${index + 1}` })),
}

@Component({
  selector: 'json-tree-view-virtualized-example',
  imports: [JsonTreeView],
  template: `
    <div
      hamurJsonTreeViewRoot
      class="json-tree json-tree-scroll json-tree-virtual"
      [virtualized]="true"
      aria-label="Directory"
      [value]="directory"
      [rangeThreshold]="infinity"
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
        </div>
      </ng-template>
    </div>
  `,
})
export default class Example {
  directory = directory
  infinity = Infinity
}
