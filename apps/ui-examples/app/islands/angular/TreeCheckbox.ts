import { Component, signal } from '@angular/core'
import { Tree } from '@hamur/ui-angular/tree'

@Component({
  selector: 'tree-checkbox-example',
  imports: [Tree],
  template: `
    <div class="stack">
      <div
        hamurTreeRoot
        class="tree"
        aria-label="Toppings"
        multiple
        cascade
        [defaultExpanded]="['cheese', 'vegetables']"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        @for (group of toppings; track group.value) {
          <div hamurTreeItem [value]="group.value" class="tree-item">
            <div hamurTreeItemContent class="tree-row">
              <span hamurTreeItemToggle keepMounted class="tree-toggle">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" />
                </svg>
              </span>
              <span hamurTreeItemIndicator keepMounted class="tree-check">
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                  <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                  <path class="tree-check-dash" d="M4 8h8" />
                </svg>
              </span>
              <span hamurTreeItemText class="tree-text">{{ group.label }}</span>
            </div>
            <div hamurTreeGroup class="tree-group">
              @for (topping of group.children; track topping.value) {
                <div hamurTreeItem [value]="topping.value" class="tree-item">
                  <div hamurTreeItemContent class="tree-row">
                    <span hamurTreeItemToggle keepMounted class="tree-toggle"></span>
                    <span hamurTreeItemIndicator keepMounted class="tree-check">
                      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                        <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                        <path class="tree-check-dash" d="M4 8h8" />
                      </svg>
                    </span>
                    <span hamurTreeItemText class="tree-text">{{ topping.label }}</span>
                  </div>
                </div>
              }
            </div>
          </div>
        }
      </div>
      <p class="muted">Checked: {{ value().join(', ') || 'none' }}</p>
    </div>
  `,
})
export default class Example {
  toppings = [
    {
      value: 'cheese',
      label: 'Cheese',
      children: [
        { value: 'mozzarella', label: 'Mozzarella' },
        { value: 'parmesan', label: 'Parmesan' },
      ],
    },
    {
      value: 'vegetables',
      label: 'Vegetables',
      children: [
        { value: 'olives', label: 'Olives' },
        { value: 'peppers', label: 'Peppers' },
        { value: 'onions', label: 'Onions' },
      ],
    },
  ]
  value = signal<string[]>(['mozzarella'])
}
