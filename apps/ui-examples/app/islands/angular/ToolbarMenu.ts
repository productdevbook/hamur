import { Component, signal } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'
import { Toolbar } from '@hamur/ui-angular/toolbar'

@Component({
  selector: 'toolbar-menu-example',
  imports: [Menu, Toolbar],
  template: `
    <div class="stack">
      <div hamurToolbarRoot class="toolbar" aria-label="Formatting">
        <button hamurToolbarButton class="toolbar-button" (click)="last.set('Bold')">Bold</button>
        <button hamurToolbarButton class="toolbar-button" (click)="last.set('Italic')">
          Italic
        </button>
        <div hamurToolbarSeparator class="toolbar-separator"></div>
        <ng-container hamurMenuRoot>
          <button hamurToolbarButton hamurMenuTrigger class="toolbar-button">Insert</button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner [sideOffset]="6" align="start">
              <div hamurMenuPopup class="menu">
                @for (name of insert; track name) {
                  <div hamurMenuItem class="menu-item" (click)="last.set('Insert ' + name)">
                    {{ name }}
                  </div>
                }
              </div>
            </div>
          </ng-template>
        </ng-container>
      </div>
      <p class="muted">Last pressed: {{ last() }}</p>
    </div>
  `,
})
export default class Example {
  insert = ['Table', 'Image', 'Divider']
  last = signal('nothing yet')
}
