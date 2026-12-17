import { Component } from '@angular/core'
import { Badge } from '@hamur/ui/angular/badge/badge'
import { Button } from '@hamur/ui/angular/button/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuTrigger,
} from '@hamur/ui/angular/dropdown-menu/dropdown-menu'
import {
  OverflowList,
  OverflowListIndicator,
  OverflowListItem,
} from '@hamur/ui/angular/overflow-list/overflow-list'

@Component({
  selector: 'ui-overflow-list-demo',
  imports: [
    Badge,
    Button,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuPortal,
    DropdownMenuTrigger,
    OverflowList,
    OverflowListIndicator,
    OverflowListItem,
  ],
  template: `
    <div class="flex flex-col gap-2">
      <div class="w-72 max-w-full min-w-32 resize-x overflow-hidden rounded-lg border p-2">
        <div uiOverflowList #list="uiOverflowList" [labels]="labels">
          @for (team of teams; track team) {
            <div uiOverflowListItem [value]="team">
              <span uiBadge variant="secondary">{{ team }}</span>
            </div>
          }
          <div uiOverflowListIndicator #indicator="uiOverflowListIndicator">
            <ng-container uiDropdownMenu>
              <button
                uiDropdownMenuTrigger
                uiButton
                variant="outline"
                size="xs"
                [attr.aria-label]="indicator.state().label"
              >
                {{ indicator.state().hiddenCount }} more
              </button>
              <ng-template uiDropdownMenuPortal>
                <div uiDropdownMenuContent align="end">
                  @for (entry of list.hiddenItems(); track entry.index) {
                    <div uiDropdownMenuItem>{{ entry.value }}</div>
                  }
                </div>
              </ng-template>
            </ng-container>
          </div>
        </div>
      </div>
      <p class="text-sm text-muted-foreground">Drag the corner to resize the row.</p>
    </div>
  `,
})
export default class Example {
  readonly labels = { indicator: '{count} more teams' }
  readonly teams = [
    'Design',
    'Engineering',
    'Marketing',
    'Sales',
    'Support',
    'Legal',
    'Finance',
    'People',
  ]
}
