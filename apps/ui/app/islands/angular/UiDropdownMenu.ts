import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@hamur/ui/angular/dropdown-menu/dropdown-menu'

@Component({
  selector: 'ui-dropdown-menu-demo',
  imports: [
    Button,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
  ],
  template: `
    <ng-container uiDropdownMenu>
      <button uiDropdownMenuTrigger uiButton variant="outline">Open</button>
      <ng-template uiDropdownMenuPortal>
        <div uiDropdownMenuContent class="w-56" align="start">
          <div uiDropdownMenuGroup>
            <div uiDropdownMenuLabel>My Account</div>
            <div uiDropdownMenuItem>
              Profile
              <span uiDropdownMenuShortcut>⇧⌘P</span>
            </div>
            <div uiDropdownMenuItem>
              Billing
              <span uiDropdownMenuShortcut>⌘B</span>
            </div>
            <div uiDropdownMenuItem>
              Settings
              <span uiDropdownMenuShortcut>⌘S</span>
            </div>
            <div uiDropdownMenuItem>
              Keyboard shortcuts
              <span uiDropdownMenuShortcut>⌘K</span>
            </div>
          </div>
          <div uiDropdownMenuSeparator></div>
          <div uiDropdownMenuGroup>
            <div uiDropdownMenuItem>Team</div>
            <ng-container uiDropdownMenuSub>
              <div uiDropdownMenuSubTrigger>Invite users</div>
              <ng-template uiDropdownMenuPortal>
                <div uiDropdownMenuSubContent>
                  <div uiDropdownMenuItem>Email</div>
                  <div uiDropdownMenuItem>Message</div>
                  <div uiDropdownMenuSeparator></div>
                  <div uiDropdownMenuItem>More...</div>
                </div>
              </ng-template>
            </ng-container>
            <div uiDropdownMenuItem>
              New Team
              <span uiDropdownMenuShortcut>⌘+T</span>
            </div>
          </div>
          <div uiDropdownMenuSeparator></div>
          <div uiDropdownMenuGroup>
            <div uiDropdownMenuItem>GitHub</div>
            <div uiDropdownMenuItem>Support</div>
            <div uiDropdownMenuItem disabled>API</div>
          </div>
          <div uiDropdownMenuSeparator></div>
          <div uiDropdownMenuGroup>
            <div uiDropdownMenuItem>
              Log out
              <span uiDropdownMenuShortcut>⇧⌘Q</span>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
