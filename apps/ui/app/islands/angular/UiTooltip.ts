import { Component } from '@angular/core'
import { TooltipPortal } from '@hamur/ui-angular/tooltip'
import { Button } from '@hamur/ui/angular/button/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@hamur/ui/angular/tooltip/tooltip'

@Component({
  selector: 'ui-tooltip-demo',
  imports: [Button, Tooltip, TooltipContent, TooltipPortal, TooltipProvider, TooltipTrigger],
  template: `
    <ng-container uiTooltipProvider>
      <ng-container uiTooltip>
        <button uiTooltipTrigger uiButton variant="outline">Hover</button>
        <ng-template hamurTooltipPortal>
          <div uiTooltipContent><p>Add to library</p></div>
        </ng-template>
      </ng-container>
    </ng-container>
  `,
})
export default class Example {}
