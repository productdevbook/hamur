import { Component } from '@angular/core'
import { Menu, createMenuHandle } from '@hamur/ui-angular/menu'

const menus = {
  library: {
    heading: 'Library',
    groups: [
      ['Add to library', 'Add to favorites'],
      ['Create playlist', 'Create station'],
    ],
  },
  playback: {
    heading: 'Playback',
    groups: [
      ['Play now', 'Add to queue'],
      ['Play next', 'Play last', 'Sleep timer'],
    ],
  },
  share: {
    heading: 'Share',
    groups: [
      ['Copy link', 'Copy embed code'],
      ['Share to contacts', 'Share to social'],
    ],
  },
}
type MenuKey = keyof typeof menus

@Component({
  selector: 'menu-detached-triggers-full-example',
  imports: [Menu],
  template: `
    <div class="menu-row">
      <button hamurMenuTrigger class="button" [handle]="mediaMenu" [payload]="'library'">
        Library
      </button>
      <button hamurMenuTrigger class="button" [handle]="mediaMenu" [payload]="'playback'">
        Playback
      </button>
      <button hamurMenuTrigger class="button" [handle]="mediaMenu" [payload]="'share'">
        Share
      </button>
      <ng-container hamurMenuRoot #root="hamurMenuRoot" [handle]="mediaMenu" [modal]="false">
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner class="menu-morph-positioner" [sideOffset]="8" align="start">
            <div hamurMenuPopup class="menu menu-morph">
              <div hamurMenuViewport class="menu-viewport">
                @if (menuOf(root.payload()); as menu) {
                  @for (group of menu.groups; track $index; let index = $index, last = $last) {
                    <div hamurMenuGroup>
                      @if (index === 0) {
                        <div hamurMenuGroupLabel class="menu-label">{{ menu.heading }}</div>
                      }
                      @for (item of group; track item) {
                        <div hamurMenuItem class="menu-item">{{ item }}</div>
                      }
                    </div>
                    @if (!last) {
                      <div hamurMenuSeparator class="menu-separator"></div>
                    }
                  }
                }
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {
  mediaMenu = createMenuHandle<MenuKey>()

  menuOf(payload: unknown) {
    return payload ? menus[payload as MenuKey] : null
  }
}
