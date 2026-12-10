import { Component } from '@angular/core'
import { JsonTreeView } from '@hamur/ui-angular/json-tree-view'

const profile = {
  id: 4821,
  name: 'Ada Lovelace',
  active: true,
  roles: ['admin', 'editor'],
  address: { city: 'London', country: 'GB', geo: { lat: 51.5072, lng: -0.1276 } },
  manager: null,
}

@Component({
  selector: 'json-tree-view-example',
  imports: [JsonTreeView],
  template: `
    <div
      hamurJsonTreeViewRoot
      class="json-tree"
      aria-label="Profile"
      [value]="profile"
      [defaultExpandedDepth]="2"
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
  profile = profile
}
