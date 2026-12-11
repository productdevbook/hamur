import { Component } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'
import { Menubar } from '@hamur/ui-angular/menubar'

@Component({
  selector: 'menubar-example',
  imports: [Menu, Menubar],
  template: `
    <div hamurMenubar style="display: flex; gap: 4px">
      @for (menu of menus; track menu.label) {
        <ng-container hamurMenuRoot>
          <button hamurMenuTrigger class="button">{{ menu.label }}</button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner [sideOffset]="6">
              <div hamurMenuPopup class="menu">
                @for (item of menu.items; track item) {
                  <div hamurMenuItem class="menu-item">{{ item }}</div>
                }
              </div>
            </div>
          </ng-template>
        </ng-container>
      }
    </div>
  `,
})
export default class Example {
  menus = [
    { label: 'File', items: ['New file', 'Open...', 'Save'] },
    { label: 'Edit', items: ['Undo', 'Redo', 'Cut', 'Copy', 'Paste'] },
    { label: 'View', items: ['Zoom in', 'Zoom out', 'Full screen'] },
  ]
}
