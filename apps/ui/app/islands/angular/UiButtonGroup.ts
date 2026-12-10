import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import { ButtonGroup } from '@hamur/ui/angular/button-group/button-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@hamur/ui/angular/dropdown-menu/dropdown-menu'

@Component({
  selector: 'ui-button-group-demo',
  imports: [
    Button,
    ButtonGroup,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuPortal,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
  ],
  template: `
    <div uiButtonGroup>
      <div uiButtonGroup class="hidden sm:flex">
        <button uiButton variant="outline" size="icon" aria-label="Go Back">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
          </svg>
        </button>
      </div>
      <div uiButtonGroup>
        <button uiButton variant="outline">Archive</button>
        <button uiButton variant="outline">Report</button>
      </div>
      <div uiButtonGroup>
        <button uiButton variant="outline">Snooze</button>
        <ng-container uiDropdownMenu>
          <button
            uiDropdownMenuTrigger
            uiButton
            variant="outline"
            size="icon"
            aria-label="More Options"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="1" />
              <circle cx="19" cy="12" r="1" />
              <circle cx="5" cy="12" r="1" />
            </svg>
          </button>
          <ng-template uiDropdownMenuPortal>
            <div uiDropdownMenuContent align="end" class="w-52">
              <div uiDropdownMenuGroup>
                <div uiDropdownMenuItem>Mark as Read</div>
                <div uiDropdownMenuItem>Archive</div>
              </div>
              <div uiDropdownMenuSeparator></div>
              <div uiDropdownMenuGroup>
                <div uiDropdownMenuItem>Snooze</div>
                <div uiDropdownMenuItem>Add to Calendar</div>
                <div uiDropdownMenuItem>Add to List</div>
                <ng-container uiDropdownMenuSub>
                  <div uiDropdownMenuSubTrigger>Label As...</div>
                  <ng-template uiDropdownMenuPortal>
                    <div uiDropdownMenuSubContent>
                      <div uiDropdownMenuRadioGroup defaultValue="personal">
                        <div uiDropdownMenuRadioItem value="personal">Personal</div>
                        <div uiDropdownMenuRadioItem value="work">Work</div>
                        <div uiDropdownMenuRadioItem value="other">Other</div>
                      </div>
                    </div>
                  </ng-template>
                </ng-container>
              </div>
              <div uiDropdownMenuSeparator></div>
              <div uiDropdownMenuGroup>
                <div uiDropdownMenuItem variant="destructive">Trash</div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      </div>
    </div>
  `,
})
export default class Example {}
