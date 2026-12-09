import { Component } from '@angular/core'
import { TooltipPortal } from '@hamur/ui-angular/tooltip'
import { Button } from '@/components/ui/button/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip/tooltip'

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
export class Example {}
