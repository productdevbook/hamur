import { Component } from '@angular/core'
import { Popover } from '@hamur/ui-angular/popover'

@Component({
  selector: 'popover-example',
  imports: [Popover],
  template: `
    <ng-container hamurPopoverRoot>
      <button hamurPopoverTrigger class="button">Notifications</button>
      <ng-template hamurPopoverPortal>
        <div hamurPopoverPositioner [sideOffset]="8">
          <div hamurPopoverPopup class="popover">
            <div hamurPopoverArrow class="arrow"></div>
            <h2 hamurPopoverTitle class="popover-title">Notifications</h2>
            <p hamurPopoverDescription class="muted">You are all caught up.</p>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
