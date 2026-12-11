import { Component } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'menu-submenu-example',
  imports: [Menu],
  template: `
    <ng-container hamurMenuRoot>
      <button hamurMenuTrigger class="button">
        Song
        <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M12 6H4l4 4.5z" />
        </svg>
      </button>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner [sideOffset]="8" align="start">
          <div hamurMenuPopup class="menu">
            <div hamurMenuItem class="menu-item">Add to Library</div>
            <ng-container hamurMenuSubmenuRoot>
              <div hamurMenuSubmenuTrigger class="menu-item">Add to Playlist</div>
              <ng-template hamurMenuPortal>
                <div hamurMenuPositioner [sideOffset]="offset" [alignOffset]="offset">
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
export default class Example {
  // The submenu sits 4px off its trigger, and lines up with the parent popup's padding.
  offset = ({ side }: { side: string }) => (side === 'top' || side === 'bottom' ? 4 : -4)
}
