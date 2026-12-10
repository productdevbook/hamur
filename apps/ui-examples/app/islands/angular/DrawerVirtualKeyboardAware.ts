import { Component } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'

@Component({
  selector: 'drawer-virtual-keyboard-aware-example',
  imports: [Drawer],
  template: `
    <ng-container hamurDrawerRoot>
      <button hamurDrawerTrigger class="button">Open keyboard-aware drawer</button>
      <ng-container hamurDrawerVirtualKeyboardProvider>
        <ng-template hamurDrawerPortal>
          <div hamurDrawerBackdrop class="backdrop drawer-backdrop"></div>
          <div hamurDrawerViewport class="vk-viewport">
            <div hamurDrawerPopup class="vk-sheet">
              <div class="vk-header">
                <div class="sheet-handle"></div>
                <div class="vk-header-actions">
                  <button hamurDrawerClose class="button">Cancel</button>
                  <h2 hamurDrawerTitle class="sheet-title">Delivery details</h2>
                  <button hamurDrawerClose class="button">Save</button>
                </div>
              </div>

              <div hamurDrawerContent class="vk-scroll">
                <div class="vk-form">
                  @for (field of fields; track field[0]) {
                    <label class="vk-field">
                      <span>{{ field[0] }}</span>
                      <input class="input" [placeholder]="field[1]" type="text" />
                    </label>
                  }

                  <label class="vk-field">
                    <span>Instructions</span>
                    <textarea
                      class="textarea"
                      placeholder="Gate code, drop-off spot, or anything else the driver should know"
                    ></textarea>
                  </label>
                </div>
              </div>

              <div class="vk-footer-slot">
                <div class="vk-footer">
                  <label class="vk-composer">
                    <span>Delivery note</span>
                    <input class="input" placeholder="Add a note for the driver" type="text" />
                  </label>
                </div>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </ng-container>
  `,
})
export default class Example {
  readonly fields = [
    ['Name', 'Ada Lovelace'],
    ['Phone', '+1 (555) 123-4567'],
    ['Street address', '12 Computing Way'],
    ['Apartment', 'Unit 4B'],
    ['City', 'San Francisco'],
    ['Postal code', '94107'],
    ['Delivery window', 'After 6 PM'],
    ['Backup contact', 'Grace Hopper'],
  ]
}
