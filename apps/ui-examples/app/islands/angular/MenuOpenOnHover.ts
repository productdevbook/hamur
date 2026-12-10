import { Component } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'menu-open-on-hover-example',
  imports: [Menu],
  template: `
    <ng-container hamurMenuRoot>
      <button hamurMenuTrigger [openOnHover]="true" class="button">
        Add to playlist
        <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M12 6H4l4 4.5z" />
        </svg>
      </button>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner [sideOffset]="8" align="start">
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
  `,
})
export default class Example {}
