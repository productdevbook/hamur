import { Component } from '@angular/core'
import { Tooltip } from '@hamur/ui-angular/tooltip'

@Component({
  selector: 'tooltip-example',
  imports: [Tooltip],
  template: `
    <div hamurTooltipProvider class="row">
      <ng-container hamurTooltipRoot>
        <button hamurTooltipTrigger class="button" aria-label="Bold">B</button>
        <ng-template hamurTooltipPortal>
          <div hamurTooltipPositioner [sideOffset]="8">
            <div hamurTooltipPopup class="tooltip">
              <div hamurTooltipArrow class="arrow"></div>
              Bold
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {}
