import { Component } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'

@Component({
  selector: 'drawer-indent-provider-example',
  imports: [Drawer],
  template: `
    <ng-container hamurDrawerProvider>
      <div #portalContainer class="indent-root">
        <div hamurDrawerIndentBackground class="indent-background"></div>
        <div hamurDrawerIndent class="indent">
          <div class="indent-center">
            <ng-container hamurDrawerRoot [modal]="false">
              <button hamurDrawerTrigger class="button">Open drawer</button>
              <ng-template hamurDrawerPortal [container]="portalContainer">
                <div hamurDrawerBackdrop class="backdrop drawer-backdrop contained"></div>
                <div hamurDrawerViewport class="sheet-viewport contained">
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
          </div>
        </div>
      </div>
    </ng-container>
  `,
})
export default class Example {}
