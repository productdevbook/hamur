import { Component } from '@angular/core'
import {
  JsonTreeView,
  JsonTreeViewCount,
  JsonTreeViewGroup,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemTemplate,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewValue,
} from '@hamur/ui/angular/json-tree-view/json-tree-view'

const profile = {
  id: 4821,
  name: 'Ada Lovelace',
  active: true,
  roles: ['admin', 'editor'],
  address: { city: 'London', country: 'GB', geo: { lat: 51.5072, lng: -0.1276 } },
  manager: null,
}

// No shadcn JSON Tree View; the content follows the headless one's demo.
@Component({
  selector: 'ui-json-tree-view-demo',
  imports: [
    JsonTreeView,
    JsonTreeViewCount,
    JsonTreeViewGroup,
    JsonTreeViewItem,
    JsonTreeViewItemContent,
    JsonTreeViewItemTemplate,
    JsonTreeViewItemToggle,
    JsonTreeViewKey,
    JsonTreeViewValue,
  ],
  template: `
    <div
      uiJsonTreeView
      aria-label="Profile"
      [value]="profile"
      [defaultExpandedDepth]="2"
      class="max-w-md"
    >
      <ng-template uiJsonTreeViewItemTemplate let-node>
        <div uiJsonTreeViewItem [node]="node">
          <div uiJsonTreeViewItemContent>
            <span uiJsonTreeViewItemToggle keepMounted></span>
            <bdi uiJsonTreeViewKey></bdi>
            @if (node.key !== null) {
              <ng-container>{{ ': ' }}</ng-container>
            }
            <bdi uiJsonTreeViewValue></bdi>
            <span uiJsonTreeViewCount></span>
          </div>
          <div uiJsonTreeViewGroup></div>
        </div>
      </ng-template>
    </div>
  `,
})
export default class Example {
  readonly profile = profile
}
