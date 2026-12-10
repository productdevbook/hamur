import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@hamur/ui/angular/dropdown-menu/dropdown-menu'

@Component({
  selector: 'ui-dropdown-menu-checkboxes',
  imports: [
    Button,
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  ],
  template: `
    <ng-container uiDropdownMenu>
      <button uiDropdownMenuTrigger uiButton variant="outline">Open</button>
      <ng-template uiDropdownMenuPortal>
        <div uiDropdownMenuContent class="w-56">
          <div uiDropdownMenuGroup>
            <div uiDropdownMenuLabel>Appearance</div>
            <div uiDropdownMenuSeparator></div>
            <div uiDropdownMenuCheckboxItem [defaultChecked]="true">Status Bar</div>
            <div uiDropdownMenuCheckboxItem disabled>Activity Bar</div>
            <div uiDropdownMenuCheckboxItem>Panel</div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
