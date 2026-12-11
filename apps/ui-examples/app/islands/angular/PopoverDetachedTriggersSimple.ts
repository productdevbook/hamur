import { Component } from '@angular/core'
import { Popover, createPopoverHandle } from '@hamur/ui-angular/popover'

const demoPopover = createPopoverHandle()

@Component({
  selector: 'popover-detached-triggers-simple-example',
  imports: [Popover],
  template: `
    <button hamurPopoverTrigger class="button" [handle]="demoPopover">Notifications</button>

    <ng-container hamurPopoverRoot [handle]="demoPopover">
      <ng-template hamurPopoverPortal>
        <div hamurPopoverPositioner [sideOffset]="8">
          <div hamurPopoverPopup class="popover">
            <div hamurPopoverArrow class="arrow"></div>
            <h2 hamurPopoverTitle class="popover-title">Notifications</h2>
            <p hamurPopoverDescription class="muted">You are all caught up. Good job!</p>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  demoPopover = demoPopover
}
