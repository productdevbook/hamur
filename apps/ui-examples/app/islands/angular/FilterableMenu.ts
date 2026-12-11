import { Component } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'filterable-menu-example',
  imports: [Menu],
  template: `
    <ng-container hamurMenuFilterProvider>
      <ng-container hamurMenuRoot>
        <button hamurMenuTrigger class="button">Add label</button>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner [sideOffset]="6">
            <div hamurMenuPopup class="menu">
              <input
                hamurMenuInput
                class="input"
                aria-label="Filter labels"
                placeholder="Filter labels"
              />
              <div hamurMenuList>
                <div hamurMenuItem class="menu-item">Bug</div>
                <div hamurMenuItem class="menu-item">Documentation</div>
                <div hamurMenuItem class="menu-item">Enhancement</div>
                <div hamurMenuItem class="menu-item">Question</div>
              </div>
              <div hamurMenuEmpty class="muted">No labels found</div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </ng-container>
  `,
})
export default class Example {}
