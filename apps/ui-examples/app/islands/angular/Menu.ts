import { Component } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'menu-example',
  imports: [Menu],
  template: `
    <ng-container hamurMenuRoot>
      <button hamurMenuTrigger class="button">Open menu</button>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner [sideOffset]="6">
          <div hamurMenuPopup class="menu">
            <div hamurMenuItem class="menu-item">Rename</div>
            <div hamurMenuItem class="menu-item">Duplicate</div>
            <div hamurMenuCheckboxItem class="menu-item" [defaultChecked]="true">Show grid</div>
            <ng-container hamurMenuSubmenuRoot>
              <div hamurMenuSubmenuTrigger class="menu-item">Share</div>
              <ng-template hamurMenuPortal>
                <div hamurMenuPositioner>
                  <div hamurMenuPopup class="menu">
                    <div hamurMenuItem class="menu-item">Copy link</div>
                    <div hamurMenuItem class="menu-item">Email</div>
                  </div>
                </div>
              </ng-template>
            </ng-container>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
