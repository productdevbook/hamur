import { Component } from '@angular/core'
import { JsonTreeView } from '@hamur/ui-angular/json-tree-view'

const catalog = {
  total: 1250,
  items: Array.from({ length: 1250 }, (_, index) => ({ id: index + 1, name: `Item ${index + 1}` })),
}

@Component({
  selector: 'json-tree-view-large-example',
  imports: [JsonTreeView],
  template: `
    <div
      hamurJsonTreeViewRoot
      class="json-tree json-tree-scroll"
      aria-label="Catalog"
      [value]="catalog"
      [defaultExpandedDepth]="1"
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
  `,
})
export default class Example {
  catalog = catalog
}
