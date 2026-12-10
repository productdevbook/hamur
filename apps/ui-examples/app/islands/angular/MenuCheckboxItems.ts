import { Component, signal } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'menu-checkbox-items-example',
  imports: [Menu],
  template: `
    <ng-container hamurMenuRoot>
      <button hamurMenuTrigger class="button">
        Workspace
        <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M12 6H4l4 4.5z" />
        </svg>
      </button>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner [sideOffset]="8" align="start">
          <div hamurMenuPopup class="menu">
            @for (item of items; track item.label) {
              <div
                hamurMenuCheckboxItem
                class="menu-choice"
                [checked]="item.checked()"
                (checkedChange)="item.checked.set($event.checked)"
              >
                <span hamurMenuCheckboxItemIndicator class="menu-choice-indicator">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                    <path d="m2.5 8.5 4 4 7-9" />
                  </svg>
                </span>
                <span class="menu-choice-text">{{ item.label }}</span>
              </div>
            }
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  items = [
    { label: 'Minimap', checked: signal(true) },
    { label: 'Search', checked: signal(true) },
    { label: 'Sidebar', checked: signal(false) },
  ]
}
