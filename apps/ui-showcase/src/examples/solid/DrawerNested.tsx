import { Drawer } from '@hamur/ui-solid/drawer'

export default function DrawerNestedExample() {
  return (
    <Drawer.Root>
      <Drawer.Trigger class="button">Open drawer stack</Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop class="backdrop drawer-backdrop" />
        <Drawer.Viewport class="sheet-viewport">
          <Drawer.Popup class="sheet sheet-stack">
            <div class="sheet-handle" />
            <Drawer.Content class="sheet-content">
              <Drawer.Title class="sheet-title">Account</Drawer.Title>
              <Drawer.Description class="sheet-description">
                Nested drawers can be styled to stack, while each drawer remains independently focus
                managed.
              </Drawer.Description>

              <div class="sheet-actions end">
                <div class="sheet-actions-left">
                  <Drawer.Root>
                    <Drawer.Trigger class="button">Security settings</Drawer.Trigger>
                    <Drawer.Portal>
                      <Drawer.Viewport class="sheet-viewport">
                        <Drawer.Popup class="sheet sheet-stack">
                          <div class="sheet-handle" />
                          <Drawer.Content class="sheet-content">
                            <Drawer.Title class="sheet-title">Security</Drawer.Title>
                            <Drawer.Description class="sheet-description">
                              Review sign-in activity and update your security preferences.
                            </Drawer.Description>

                            <ul class="sheet-list">
                              <li>Passkeys enabled</li>
                              <li>2FA via authenticator app</li>
                              <li>3 signed-in devices</li>
                            </ul>

                            <div class="sheet-actions end">
                              <div class="sheet-actions-left">
                                <Drawer.Root>
                                  <Drawer.Trigger class="button">Advanced options</Drawer.Trigger>
                                  <Drawer.Portal>
                                    <Drawer.Viewport class="sheet-viewport">
                                      <Drawer.Popup class="sheet sheet-stack">
                                        <div class="sheet-handle" />
                                        <Drawer.Content class="sheet-content">
                                          <Drawer.Title class="sheet-title">Advanced</Drawer.Title>
                                          <Drawer.Description class="sheet-description">
                                            This drawer is taller to demonstrate variable-height
                                            stacking.
                                          </Drawer.Description>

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
                                              value="Rotate recovery codes and revoke older sessions."
                                              rows={3}
                                            />
                                          </div>

                                          <div class="sheet-actions end">
                                            <Drawer.Close class="button">Done</Drawer.Close>
                                          </div>
                                        </Drawer.Content>
                                      </Drawer.Popup>
                                    </Drawer.Viewport>
                                  </Drawer.Portal>
                                </Drawer.Root>
                              </div>

                              <Drawer.Close class="button">Close</Drawer.Close>
                            </div>
                          </Drawer.Content>
                        </Drawer.Popup>
                      </Drawer.Viewport>
                    </Drawer.Portal>
                  </Drawer.Root>
                </div>

                <Drawer.Close class="button">Close</Drawer.Close>
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
