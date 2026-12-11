import { Component } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'

@Component({
  selector: 'drawer-position-example',
  imports: [Drawer],
  template: `
    <ng-container hamurDrawerRoot>
      <button hamurDrawerTrigger class="button">Open bottom drawer</button>
      <ng-template hamurDrawerPortal>
        <div hamurDrawerBackdrop class="backdrop drawer-backdrop"></div>
        <div hamurDrawerViewport class="sheet-viewport">
          <div hamurDrawerPopup class="sheet">
            <div class="sheet-handle"></div>
            <div hamurDrawerContent class="sheet-content">
              <h2 hamurDrawerTitle class="sheet-title">Notifications</h2>
              <p hamurDrawerDescription class="sheet-description">
                You are all caught up. Good job!
              </p>
              <div class="sheet-actions">
                <button hamurDrawerClose class="button">Close</button>
              </div>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
