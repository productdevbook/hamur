import { Component } from '@angular/core'
import { Popover } from '@hamur/ui-angular/popover'

@Component({
  selector: 'popover-toggletip-example',
  imports: [Popover],
  template: `
    <div class="toggletip-line">
      <span>Billing date</span>
      <ng-container hamurPopoverRoot [announce]="true">
        <button hamurPopoverTrigger class="button toggletip-button" aria-label="More about billing">
          i
        </button>
        <div hamurPopoverPositioner [sideOffset]="8">
          <div hamurPopoverPopup class="popover toggletip-note">
            <div hamurPopoverArrow class="arrow"></div>
            Charged on the first of each month.
          </div>
        </div>
      </ng-container>
    </div>
  `,
})
export default class Example {}
