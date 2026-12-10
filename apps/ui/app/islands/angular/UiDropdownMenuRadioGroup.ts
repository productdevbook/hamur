import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@hamur/ui/angular/dropdown-menu/dropdown-menu'

@Component({
  selector: 'ui-dropdown-menu-radio-group',
  imports: [
    Button,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  ],
  template: `
    <ng-container uiDropdownMenu>
      <button uiDropdownMenuTrigger uiButton variant="outline">Open</button>
      <ng-template uiDropdownMenuPortal>
        <div uiDropdownMenuContent class="w-56">
          <div uiDropdownMenuGroup>
            <div uiDropdownMenuLabel>Panel Position</div>
            <div uiDropdownMenuSeparator></div>
            <div uiDropdownMenuRadioGroup defaultValue="bottom">
              <div uiDropdownMenuRadioItem value="top">Top</div>
              <div uiDropdownMenuRadioItem value="bottom">Bottom</div>
              <div uiDropdownMenuRadioItem value="right">Right</div>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
