import { Component } from '@angular/core'
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarMenu,
  MenubarPortal,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from '@hamur/ui/angular/menubar/menubar'

@Component({
  selector: 'ui-menubar-demo',
  imports: [
    Menubar,
    MenubarCheckboxItem,
    MenubarContent,
    MenubarGroup,
    MenubarItem,
    MenubarMenu,
    MenubarPortal,
    MenubarRadioGroup,
    MenubarRadioItem,
    MenubarSeparator,
    MenubarShortcut,
    MenubarSub,
    MenubarSubContent,
    MenubarSubTrigger,
    MenubarTrigger,
  ],
  template: `
    <div uiMenubar>
      <ng-container uiMenubarMenu>
        <button uiMenubarTrigger>File</button>
        <ng-template uiMenubarPortal>
          <div uiMenubarContent>
            <div uiMenubarGroup>
              <div uiMenubarItem>New Tab <span uiMenubarShortcut>⌘T</span></div>
              <div uiMenubarItem>New Window <span uiMenubarShortcut>⌘N</span></div>
              <div uiMenubarItem disabled>New Incognito Window</div>
            </div>
            <div uiMenubarSeparator></div>
            <div uiMenubarGroup>
              <ng-container uiMenubarSub>
                <div uiMenubarSubTrigger>Share</div>
                <ng-template uiMenubarPortal>
                  <div uiMenubarSubContent>
                    <div uiMenubarGroup>
                      <div uiMenubarItem>Email link</div>
                      <div uiMenubarItem>Messages</div>
                      <div uiMenubarItem>Notes</div>
                    </div>
                  </div>
                </ng-template>
              </ng-container>
            </div>
            <div uiMenubarSeparator></div>
            <div uiMenubarGroup>
              <div uiMenubarItem>Print... <span uiMenubarShortcut>⌘P</span></div>
            </div>
          </div>
        </ng-template>
      </ng-container>
      <ng-container uiMenubarMenu>
        <button uiMenubarTrigger>Edit</button>
        <ng-template uiMenubarPortal>
          <div uiMenubarContent>
            <div uiMenubarGroup>
              <div uiMenubarItem>Undo <span uiMenubarShortcut>⌘Z</span></div>
              <div uiMenubarItem>Redo <span uiMenubarShortcut>⇧⌘Z</span></div>
            </div>
            <div uiMenubarSeparator></div>
            <div uiMenubarGroup>
              <ng-container uiMenubarSub>
                <div uiMenubarSubTrigger>Find</div>
                <ng-template uiMenubarPortal>
                  <div uiMenubarSubContent>
                    <div uiMenubarGroup>
                      <div uiMenubarItem>Search the web</div>
                    </div>
                    <div uiMenubarSeparator></div>
                    <div uiMenubarGroup>
                      <div uiMenubarItem>Find...</div>
                      <div uiMenubarItem>Find Next</div>
                      <div uiMenubarItem>Find Previous</div>
                    </div>
                  </div>
                </ng-template>
              </ng-container>
            </div>
            <div uiMenubarSeparator></div>
            <div uiMenubarGroup>
              <div uiMenubarItem>Cut</div>
              <div uiMenubarItem>Copy</div>
              <div uiMenubarItem>Paste</div>
            </div>
          </div>
        </ng-template>
      </ng-container>
      <ng-container uiMenubarMenu>
        <button uiMenubarTrigger>View</button>
        <ng-template uiMenubarPortal>
          <div uiMenubarContent class="w-44">
            <div uiMenubarGroup>
              <div uiMenubarCheckboxItem>Bookmarks Bar</div>
              <div uiMenubarCheckboxItem [defaultChecked]="true">Full URLs</div>
            </div>
            <div uiMenubarSeparator></div>
            <div uiMenubarGroup>
              <div uiMenubarItem inset>Reload <span uiMenubarShortcut>⌘R</span></div>
              <div uiMenubarItem disabled inset>
                Force Reload <span uiMenubarShortcut>⇧⌘R</span>
              </div>
            </div>
            <div uiMenubarSeparator></div>
            <div uiMenubarGroup>
              <div uiMenubarItem inset>Toggle Fullscreen</div>
            </div>
            <div uiMenubarSeparator></div>
            <div uiMenubarGroup>
              <div uiMenubarItem inset>Hide Sidebar</div>
            </div>
          </div>
        </ng-template>
      </ng-container>
      <ng-container uiMenubarMenu>
        <button uiMenubarTrigger>Profiles</button>
        <ng-template uiMenubarPortal>
          <div uiMenubarContent>
            <div uiMenubarRadioGroup defaultValue="benoit">
              <div uiMenubarRadioItem value="andy">Andy</div>
              <div uiMenubarRadioItem value="benoit">Benoit</div>
              <div uiMenubarRadioItem value="Luis">Luis</div>
            </div>
            <div uiMenubarSeparator></div>
            <div uiMenubarGroup>
              <div uiMenubarItem inset>Edit...</div>
            </div>
            <div uiMenubarSeparator></div>
            <div uiMenubarGroup>
              <div uiMenubarItem inset>Add Profile...</div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {}
