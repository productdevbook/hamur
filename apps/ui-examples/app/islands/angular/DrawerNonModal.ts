import { Component } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'

@Component({
  selector: 'drawer-non-modal-example',
  imports: [Drawer],
  template: `
    <ng-container hamurDrawerRoot swipeDirection="right" [modal]="false" disablePointerDismissal>
      <button hamurDrawerTrigger class="button">Open non-modal drawer</button>
      <ng-template hamurDrawerPortal>
        <div hamurDrawerViewport class="drawer-viewport">
          <div hamurDrawerPopup class="drawer">
            <div hamurDrawerContent>
              <h2 hamurDrawerTitle class="dialog-title">Non-modal drawer</h2>
              <p hamurDrawerDescription class="muted">
                This drawer does not trap focus and ignores outside clicks. Use the close button or
                swipe to dismiss it.
              </p>
              <div class="actions">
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
