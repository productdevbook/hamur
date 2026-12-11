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
  selector: 'ui-tooltip-side',
  imports: [Button, Tooltip, TooltipContent, TooltipPortal, TooltipProvider, TooltipTrigger],
  template: `
    <div uiTooltipProvider class="flex flex-wrap gap-2">
      @for (side of sides; track side) {
        <ng-container uiTooltip>
          <button uiTooltipTrigger uiButton variant="outline" class="w-fit capitalize">
            {{ side }}
          </button>
          <ng-template hamurTooltipPortal>
            <div uiTooltipContent [side]="side"><p>Add to library</p></div>
          </ng-template>
        </ng-container>
      }
    </div>
  `,
})
export default class Example {
  readonly sides = ['left', 'top', 'bottom', 'right'] as const
}
