import { Component } from '@angular/core'
import { ContextMenu } from '@hamur/ui-angular/context-menu'

@Component({
  selector: 'context-menu-example',
  imports: [ContextMenu],
  template: `
    <ng-container hamurContextMenuRoot>
      <div
        hamurContextMenuTrigger
        style="padding: 32px 48px; border: 1px dashed var(--demo-border); border-radius: 12px; color: var(--demo-muted); font-size: 14px; user-select: none; -webkit-user-select: none;"
      >
        Right click here
      </div>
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
