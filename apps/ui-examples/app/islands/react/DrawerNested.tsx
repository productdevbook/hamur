import { Drawer } from '@hamur/ui-react/drawer'

export default function DrawerNestedExample() {
  return (
    <Drawer.Root>
      <Drawer.Trigger className="button">Open drawer stack</Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className="backdrop drawer-backdrop" />
        <Drawer.Viewport className="sheet-viewport">
          <Drawer.Popup className="sheet sheet-stack">
            <div className="sheet-handle" />
            <Drawer.Content className="sheet-content">
              <Drawer.Title className="sheet-title">Account</Drawer.Title>
              <Drawer.Description className="sheet-description">
                Nested drawers can be styled to stack, while each drawer remains independently focus
                managed.
              </Drawer.Description>

              <div className="sheet-actions end">
                <div className="sheet-actions-left">
                  <Drawer.Root>
                    <Drawer.Trigger className="button">Security settings</Drawer.Trigger>
                    <Drawer.Portal>
                      <Drawer.Viewport className="sheet-viewport">
                        <Drawer.Popup className="sheet sheet-stack">
                          <div className="sheet-handle" />
                          <Drawer.Content className="sheet-content">
                            <Drawer.Title className="sheet-title">Security</Drawer.Title>
                            <Drawer.Description className="sheet-description">
                              Review sign-in activity and update your security preferences.
                            </Drawer.Description>

                            <ul className="sheet-list">
                              <li>Passkeys enabled</li>
                              <li>2FA via authenticator app</li>
                              <li>3 signed-in devices</li>
                            </ul>

                            <div className="sheet-actions end">
                              <div className="sheet-actions-left">
                                <Drawer.Root>
                                  <Drawer.Trigger className="button">
                                    Advanced options
                                  </Drawer.Trigger>
                                  <Drawer.Portal>
                                    <Drawer.Viewport className="sheet-viewport">
                                      <Drawer.Popup className="sheet sheet-stack">
                                        <div className="sheet-handle" />
                                        <Drawer.Content className="sheet-content">
                                          <Drawer.Title className="sheet-title">
                                            Advanced
                                          </Drawer.Title>
                                          <Drawer.Description className="sheet-description">
                                            This drawer is taller to demonstrate variable-height
                                            stacking.
                                          </Drawer.Description>

                                          <div className="sheet-field">
                                            <label htmlFor="device-name">Device name</label>
                                            <input
                                              id="device-name"
                                              className="input"
                                              defaultValue="Personal laptop"
                                            />
                                          </div>

                                          <div className="sheet-field">
                                            <label htmlFor="notes">Notes</label>
                                            <textarea
                                              id="notes"
                                              className="textarea"
                                              defaultValue="Rotate recovery codes and revoke older sessions."
                                              rows={3}
                                            />
                                          </div>

                                          <div className="sheet-actions end">
                                            <Drawer.Close className="button">Done</Drawer.Close>
                                          </div>
                                        </Drawer.Content>
                                      </Drawer.Popup>
                                    </Drawer.Viewport>
                                  </Drawer.Portal>
                                </Drawer.Root>
                              </div>

                              <Drawer.Close className="button">Close</Drawer.Close>
                            </div>
                          </Drawer.Content>
                        </Drawer.Popup>
                      </Drawer.Viewport>
                    </Drawer.Portal>
                  </Drawer.Root>
                </div>

                <Drawer.Close className="button">Close</Drawer.Close>
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
