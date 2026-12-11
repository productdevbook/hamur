import { Component } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'menu-arrow-example',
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
        <div hamurMenuPositioner [sideOffset]="sideOffset">
          <div hamurMenuPopup class="menu">
            <div hamurMenuArrow class="arrow"></div>
            <div hamurMenuItem class="menu-item">Add to Library</div>
            <div hamurMenuItem class="menu-item">Add to Playlist</div>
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
  sideOffset = ({ side }: { side: string }) => (side === 'top' ? 12 : 8)
}
