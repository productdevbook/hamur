import { Component } from '@angular/core'
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuPortal,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@hamur/ui/angular/context-menu/context-menu'

@Component({
  selector: 'ui-context-menu-demo',
  imports: [
    ContextMenu,
    ContextMenuCheckboxItem,
    ContextMenuContent,
    ContextMenuGroup,
    ContextMenuItem,
    ContextMenuLabel,
    ContextMenuPortal,
    ContextMenuRadioGroup,
    ContextMenuRadioItem,
    ContextMenuSeparator,
    ContextMenuShortcut,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
  ],
  template: `
    <ng-container uiContextMenu>
      <div
        uiContextMenuTrigger
        class="flex h-[150px] w-[300px] items-center justify-center rounded-md border border-dashed text-sm"
      >
        Right click here
      </div>
      <ng-template uiContextMenuPortal>
        <div uiContextMenuContent class="w-52">
          <div uiContextMenuGroup>
            <div uiContextMenuItem inset>
              Back
              <span uiContextMenuShortcut>⌘[</span>
            </div>
            <div uiContextMenuItem inset disabled>
              Forward
              <span uiContextMenuShortcut>⌘]</span>
            </div>
            <div uiContextMenuItem inset>
              Reload
              <span uiContextMenuShortcut>⌘R</span>
            </div>
            <ng-container uiContextMenuSub>
              <div uiContextMenuSubTrigger inset>More Tools</div>
              <ng-template uiContextMenuPortal>
                <div uiContextMenuSubContent class="w-44">
                  <div uiContextMenuGroup>
                    <div uiContextMenuItem>Save Page...</div>
                    <div uiContextMenuItem>Create Shortcut...</div>
                    <div uiContextMenuItem>Name Window...</div>
                  </div>
                  <div uiContextMenuSeparator></div>
                  <div uiContextMenuGroup>
                    <div uiContextMenuItem>Developer Tools</div>
                  </div>
                  <div uiContextMenuSeparator></div>
                  <div uiContextMenuGroup>
                    <div uiContextMenuItem variant="destructive">Delete</div>
                  </div>
                </div>
              </ng-template>
            </ng-container>
          </div>
          <div uiContextMenuSeparator></div>
          <div uiContextMenuGroup>
            <div uiContextMenuCheckboxItem [defaultChecked]="true">Show Bookmarks</div>
            <div uiContextMenuCheckboxItem>Show Full URLs</div>
          </div>
          <div uiContextMenuSeparator></div>
          <div uiContextMenuRadioGroup defaultValue="pedro">
            <div uiContextMenuLabel inset>People</div>
            <div uiContextMenuRadioItem value="pedro">Pedro Duarte</div>
            <div uiContextMenuRadioItem value="colm">Colm Tuite</div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
