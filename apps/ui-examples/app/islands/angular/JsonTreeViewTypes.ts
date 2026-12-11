import { Component } from '@angular/core'
import { JsonTreeView } from '@hamur/ui-angular/json-tree-view'

const sample: Record<string, unknown> = {
  string: 'text',
  number: 42,
  boolean: true,
  null: null,
  undefined: undefined,
  bigint: 12345678901234567890n,
  date: new Date(Date.UTC(2026, 10, 13, 10, 30)),
  array: [1, 'two', false],
  object: { nested: { deep: true } },
  empty: {},
}
sample.self = sample

@Component({
  selector: 'json-tree-view-types-example',
  imports: [JsonTreeView],
  template: `
    <div
      hamurJsonTreeViewRoot
      class="json-tree"
      aria-label="Sample"
      [value]="sample"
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
  sample = sample
}
