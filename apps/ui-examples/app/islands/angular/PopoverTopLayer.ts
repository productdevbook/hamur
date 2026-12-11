import { Component } from '@angular/core'
import { Popover } from '@hamur/ui-angular/popover'

@Component({
  selector: 'popover-top-layer-example',
  imports: [Popover],
  template: `
    <div style="overflow: hidden; transform: translateZ(0); padding: 8px">
      <ng-container hamurPopoverRoot>
        <button hamurPopoverTrigger class="button">Notifications</button>
        <div hamurPopoverPositioner [sideOffset]="8">
          <div hamurPopoverPopup class="popover">
            <div hamurPopoverArrow class="arrow"></div>
            <h2 hamurPopoverTitle class="popover-title">Notifications</h2>
            <p hamurPopoverDescription class="muted">
              Written without a Portal, so it stays here and opens in the top layer.
            </p>
          </div>
        </div>
      </ng-container>
    </div>
  `,
})
export default class Example {}
