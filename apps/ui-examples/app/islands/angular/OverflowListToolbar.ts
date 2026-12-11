import { Component, signal } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'
import { OverflowList } from '@hamur/ui-angular/overflow-list'
import { Toolbar } from '@hamur/ui-angular/toolbar'

@Component({
  selector: 'overflow-list-toolbar-example',
  imports: [Menu, OverflowList, Toolbar],
  template: `
    <div class="stack">
      <div class="overflow-list-frame">
        <div
          hamurToolbarRoot
          hamurOverflowListRoot
          #list="hamurOverflowListRoot"
          class="toolbar overflow-list-toolbar"
          [labels]="labels"
          aria-label="Formatting"
        >
          @for (action of actions; track action) {
            <button
              hamurToolbarButton
              hamurOverflowListItem
              [value]="action"
              class="toolbar-button"
              (click)="last.set(action)"
            >
              {{ action }}
            </button>
          }
          <div
            hamurOverflowListIndicator
            #indicator="hamurOverflowListIndicator"
            class="overflow-list-indicator"
          >
            <ng-container hamurMenuRoot>
              <button
                hamurToolbarButton
                hamurMenuTrigger
                class="toolbar-button"
                [attr.aria-label]="indicator.state().label"
              >
                {{ indicator.state().hiddenCount }} more
              </button>
              <ng-template hamurMenuPortal>
                <div hamurMenuPositioner [sideOffset]="6">
                  <div hamurMenuPopup class="menu">
                    @for (entry of list.hiddenItems(); track entry.index) {
                      <div hamurMenuItem class="menu-item" (click)="last.set(entry.value ?? '')">
                        {{ entry.value }}
                      </div>
                    }
                  </div>
                </div>
              </ng-template>
            </ng-container>
          </div>
        </div>
      </div>
      <p class="muted">Last pressed: {{ last() }}</p>
    </div>
  `,
})
export default class Example {
  actions = ['Bold', 'Italic', 'Underline', 'Strike', 'Code', 'Link', 'Quote']
  labels = { indicator: '{count} more items' }
  last = signal('nothing yet')
}
