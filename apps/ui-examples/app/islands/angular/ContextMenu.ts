import { Component } from '@angular/core'
import { ContextMenu } from '@hamur/ui-angular/context-menu'

@Component({
  selector: 'context-menu-example',
  imports: [ContextMenu],
  template: `
    <ng-container hamurContextMenuRoot>
      <div hamurContextMenuTrigger class="context-area">Right click here</div>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner>
          <div hamurMenuPopup class="menu">
            <div hamurMenuItem class="menu-item">Back</div>
            <div hamurMenuItem class="menu-item">Forward</div>
            <div hamurMenuItem class="menu-item">Reload</div>
            <div hamurMenuItem class="menu-item">Save as...</div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
