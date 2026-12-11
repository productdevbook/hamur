import { Component } from '@angular/core'
import { Menu, createMenuHandle } from '@hamur/ui-angular/menu'

@Component({
  selector: 'menu-detached-triggers-simple-example',
  imports: [Menu],
  template: `
    <button
      hamurMenuTrigger
      class="button button-square"
      [handle]="projectMenu"
      aria-label="Project actions"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <circle cx="3" cy="8" r="1" />
        <circle cx="8" cy="8" r="1" />
        <circle cx="13" cy="8" r="1" />
      </svg>
    </button>
    <ng-container hamurMenuRoot [handle]="projectMenu">
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner [sideOffset]="8" align="start">
          <div hamurMenuPopup class="menu">
            <div hamurMenuItem class="menu-item">Rename</div>
            <div hamurMenuItem class="menu-item">Duplicate</div>
            <div hamurMenuItem class="menu-item">Move to folder</div>
            <div hamurMenuSeparator class="menu-separator"></div>
            <div hamurMenuItem class="menu-item">Archive</div>
            <div hamurMenuItem class="menu-item">Delete</div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  projectMenu = createMenuHandle()
}
