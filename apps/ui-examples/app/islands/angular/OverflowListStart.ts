import { Component } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'
import { OverflowList } from '@hamur/ui-angular/overflow-list'

@Component({
  selector: 'overflow-list-start-example',
  imports: [Menu, OverflowList],
  template: `
    <div class="stack">
      <div class="overflow-list-frame">
        <nav aria-label="Breadcrumb">
          <div
            hamurOverflowListRoot
            #list="hamurOverflowListRoot"
            class="overflow-list"
            collapseFrom="start"
          >
            @for (name of trail; track name; let index = $index) {
              <div
                hamurOverflowListItem
                [value]="name"
                [pinned]="index === 0 || index === trail.length - 1"
                class="overflow-list-crumb"
              >
                <a class="breadcrumb-link" [href]="'#' + name">{{ name }}</a>
              </div>
              @if (index === 0) {
                <div
                  hamurOverflowListIndicator
                  #indicator="hamurOverflowListIndicator"
                  class="overflow-list-crumb"
                >
                  <ng-container hamurMenuRoot>
                    <button
                      hamurMenuTrigger
                      class="breadcrumb-ellipsis-trigger"
                      [attr.aria-label]="indicator.state().label"
                    >
                      …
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
              }
            }
          </div>
        </nav>
      </div>
      <p class="muted">The first and last crumbs stay; the rest hide from the start.</p>
    </div>
  `,
})
export default class Example {
  trail = ['Home', 'Docs', 'Components', 'Navigation', 'Overflow List', 'Examples']
}
