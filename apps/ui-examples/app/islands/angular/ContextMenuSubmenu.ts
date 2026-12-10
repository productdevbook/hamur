import { Component } from '@angular/core'
import { ContextMenu } from '@hamur/ui-angular/context-menu'

@Component({
  selector: 'context-menu-submenu-example',
  imports: [ContextMenu],
  template: `
    <ng-container hamurContextMenuRoot>
      <div hamurContextMenuTrigger class="context-area">Right click here</div>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner>
          <div hamurMenuPopup class="menu">
            <div hamurMenuItem class="menu-item">Add to Library</div>
            <ng-container hamurMenuSubmenuRoot>
              <div hamurMenuSubmenuTrigger class="menu-item">Add to Playlist</div>
              <ng-template hamurMenuPortal>
                <div hamurMenuPositioner [alignOffset]="-4" [sideOffset]="-4">
                  <div hamurMenuPopup class="menu">
                    <div hamurMenuItem class="menu-item">Get Up!</div>
                    <div hamurMenuItem class="menu-item">Inside Out</div>
                    <div hamurMenuItem class="menu-item">Night Beats</div>
                    <div hamurMenuSeparator class="menu-separator"></div>
                    <div hamurMenuItem class="menu-item">New playlist…</div>
                  </div>
                </div>
              </ng-template>
            </ng-container>
            <div hamurMenuSeparator class="menu-separator"></div>
            <div hamurMenuItem class="menu-item">Play Next</div>
            <div hamurMenuItem class="menu-item">Play Last</div>
            <div hamurMenuSeparator class="menu-separator"></div>
            <div hamurMenuItem class="menu-item">Favorite</div>
            <div hamurMenuItem class="menu-item">Share</div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
