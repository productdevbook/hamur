import { Component, signal } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'
import { OverflowList } from '@hamur/ui-angular/overflow-list'
import type { OverflowListRootHiddenItem } from '@hamur/ui-angular/overflow-list'

@Component({
  selector: 'overflow-list-example',
  imports: [Menu, OverflowList],
  template: `
    <div class="stack">
      <div class="overflow-list-frame">
        <div
          hamurOverflowListRoot
          #list="hamurOverflowListRoot"
          class="overflow-list"
          [labels]="labels"
          [onHiddenItemsChange]="changed"
        >
          @for (team of teams; track team) {
            <div hamurOverflowListItem [value]="team" class="overflow-list-chip">{{ team }}</div>
          }
          <div
            hamurOverflowListIndicator
            #indicator="hamurOverflowListIndicator"
            class="overflow-list-indicator"
          >
            <ng-container hamurMenuRoot>
              <button hamurMenuTrigger class="button" [attr.aria-label]="indicator.state().label">
                {{ indicator.state().hiddenCount }} more
              </button>
              <ng-template hamurMenuPortal>
                <div hamurMenuPositioner [sideOffset]="6">
                  <div hamurMenuPopup class="menu">
                    @for (entry of list.hiddenItems(); track entry.index) {
                      <div hamurMenuItem class="menu-item">{{ entry.value }}</div>
                    }
                  </div>
                </div>
              </ng-template>
            </ng-container>
          </div>
        </div>
      </div>
      <p class="muted">
        {{ hidden().length ? 'Hidden: ' + hidden().join(', ') : 'Nothing hidden' }}
      </p>
    </div>
  `,
})
export default class Example {
  labels = { indicator: '{count} more items' }
  teams = ['Design', 'Engineering', 'Marketing', 'Sales', 'Support', 'Legal', 'Finance', 'People']
  hidden = signal<string[]>([])
  changed = (items: OverflowListRootHiddenItem[]) =>
    this.hidden.set(items.map((item) => item.value ?? ''))
}
