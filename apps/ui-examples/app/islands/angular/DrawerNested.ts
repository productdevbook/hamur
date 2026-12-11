import { Component } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'

@Component({
  selector: 'drawer-nested-example',
  imports: [Drawer],
  template: `
    <ng-container hamurDrawerRoot>
      <button hamurDrawerTrigger class="button">Open drawer stack</button>
      <ng-template hamurDrawerPortal>
        <div hamurDrawerBackdrop class="backdrop drawer-backdrop"></div>
        <div hamurDrawerViewport class="sheet-viewport">
          <div hamurDrawerPopup class="sheet sheet-stack">
            <div class="sheet-handle"></div>
            <div hamurDrawerContent class="sheet-content">
              <h2 hamurDrawerTitle class="sheet-title">Account</h2>
              <p hamurDrawerDescription class="sheet-description">
                Nested drawers can be styled to stack, while each drawer remains independently focus
                managed.
              </p>

              <div class="sheet-actions end">
                <div class="sheet-actions-left">
                  <ng-container hamurDrawerRoot>
                    <button hamurDrawerTrigger class="button">Security settings</button>
                    <ng-template hamurDrawerPortal>
                      <div hamurDrawerViewport class="sheet-viewport">
                        <div hamurDrawerPopup class="sheet sheet-stack">
                          <div class="sheet-handle"></div>
                          <div hamurDrawerContent class="sheet-content">
                            <h2 hamurDrawerTitle class="sheet-title">Security</h2>
                            <p hamurDrawerDescription class="sheet-description">
                              Review sign-in activity and update your security preferences.
                            </p>

                            <ul class="sheet-list">
                              <li>Passkeys enabled</li>
                              <li>2FA via authenticator app</li>
                              <li>3 signed-in devices</li>
                            </ul>

                            <div class="sheet-actions end">
                              <div class="sheet-actions-left">
                                <ng-container hamurDrawerRoot>
                                  <button hamurDrawerTrigger class="button">
                                    Advanced options
                                  </button>
                                  <ng-template hamurDrawerPortal>
                                    <div hamurDrawerViewport class="sheet-viewport">
                                      <div hamurDrawerPopup class="sheet sheet-stack">
                                        <div class="sheet-handle"></div>
                                        <div hamurDrawerContent class="sheet-content">
                                          <h2 hamurDrawerTitle class="sheet-title">Advanced</h2>
                                          <p hamurDrawerDescription class="sheet-description">
                                            This drawer is taller to demonstrate variable-height
                                            stacking.
                                          </p>

                                          <div class="sheet-field">
                                            <label for="device-name">Device name</label>
                                            <input
                                              id="device-name"
                                              class="input"
                                              value="Personal laptop"
                                            />
                                          </div>

                                          <div class="sheet-field">
                                            <label for="notes">Notes</label>
                                            <textarea
                                              id="notes"
                                              class="textarea"
                                              rows="3"
                                              [value]="notes"
                                            ></textarea>
                                          </div>

                                          <div class="sheet-actions end">
                                            <button hamurDrawerClose class="button">Done</button>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </ng-template>
                                </ng-container>
                              </div>

                              <button hamurDrawerClose class="button">Close</button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </ng-template>
                  </ng-container>
                </div>

                <button hamurDrawerClose class="button">Close</button>
              </div>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly notes = 'Rotate recovery codes and revoke older sessions.'
}
