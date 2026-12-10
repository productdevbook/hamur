import { Component, signal } from '@angular/core'
import { Menu, createMenuHandle, type MenuOpenChangeEvent } from '@hamur/ui-angular/menu'

const itemGroups = {
  library: ['Add to library', 'Add to favorites'],
  playback: ['Play', 'Add to queue'],
  share: ['Share', 'Copy link'],
}
type MenuKey = keyof typeof itemGroups

@Component({
  selector: 'menu-detached-triggers-controlled-example',
  imports: [Menu],
  template: `
    <div class="menu-row">
      <button
        hamurMenuTrigger
        class="button"
        [handle]="mediaMenu"
        id="menu-trigger-1"
        [payload]="'library'"
      >
        Library
      </button>
      <button
        hamurMenuTrigger
        class="button"
        [handle]="mediaMenu"
        id="menu-trigger-2"
        [payload]="'playback'"
      >
        Playback
      </button>
      <button
        hamurMenuTrigger
        class="button"
        [handle]="mediaMenu"
        id="menu-trigger-3"
        [payload]="'share'"
      >
        Share
      </button>
      <button type="button" class="button" (click)="openPlayback()">
        Open playback (controlled)
      </button>
    </div>
    <ng-container
      hamurMenuRoot
      #menu="hamurMenuRoot"
      [handle]="mediaMenu"
      [open]="open()"
      [triggerId]="activeTrigger()"
      (openChange)="handleOpenChange($event)"
    >
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner [sideOffset]="8" align="start">
          <div hamurMenuPopup class="menu">
            @for (label of itemsOf(menu.payload()); track label) {
              <div hamurMenuItem class="menu-item">{{ label }}</div>
            }
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  mediaMenu = createMenuHandle<MenuKey>()
  open = signal(false)
  activeTrigger = signal<string | null>(null)

  itemsOf(payload: unknown) {
    return payload ? itemGroups[payload as MenuKey] : []
  }

  handleOpenChange({ open, details }: MenuOpenChangeEvent) {
    this.open.set(open)
    if (open) this.activeTrigger.set(details.trigger?.id ?? null)
  }

  openPlayback() {
    this.activeTrigger.set('menu-trigger-2')
    this.open.set(true)
  }
}
