import { Component } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'

@Component({
  selector: 'drawer-example',
  imports: [Drawer],
  template: `
    <ng-container hamurDrawerRoot swipeDirection="right">
      <button hamurDrawerTrigger class="button">Open drawer</button>
      <ng-template hamurDrawerPortal>
        <div hamurDrawerBackdrop class="backdrop drawer-backdrop"></div>
        <div hamurDrawerViewport class="drawer-viewport">
          <div hamurDrawerPopup class="drawer">
            <div hamurDrawerContent>
              <h2 hamurDrawerTitle class="dialog-title">Filters</h2>
              <p hamurDrawerDescription class="muted">
                Narrow the list down. Swipe right or press Esc to close.
              </p>
              <div class="actions">
                <button hamurDrawerClose class="button">Done</button>
              </div>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
