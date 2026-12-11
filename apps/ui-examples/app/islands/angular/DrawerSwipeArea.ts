import { Component } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'

@Component({
  selector: 'drawer-swipe-area-example',
  imports: [Drawer],
  template: `
    <div #portalContainer class="swipe-root">
      <ng-container hamurDrawerRoot swipeDirection="right" [modal]="false">
        <div hamurDrawerSwipeArea class="swipe-area">
          <span class="swipe-label">Swipe here</span>
        </div>
        <div class="swipe-center">
          <p class="swipe-hint">Swipe from the right edge to open the drawer.</p>
        </div>
        <ng-template hamurDrawerPortal [container]="portalContainer">
          <div hamurDrawerBackdrop class="backdrop drawer-backdrop contained"></div>
          <div hamurDrawerViewport class="drawer-viewport contained">
            <div hamurDrawerPopup class="drawer">
              <div hamurDrawerContent>
                <h2 hamurDrawerTitle class="dialog-title">Library</h2>
                <p hamurDrawerDescription class="muted">
                  Swipe from the edge whenever you want to jump back into your playlists.
                </p>
                <div class="actions">
                  <button hamurDrawerClose class="button">Close</button>
                </div>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {}
