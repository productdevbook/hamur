import { Drawer } from '@hamur/ui-react/drawer'

const fields = [
  ['Name', 'Ada Lovelace'],
  ['Phone', '+1 (555) 123-4567'],
  ['Street address', '12 Computing Way'],
  ['Apartment', 'Unit 4B'],
  ['City', 'San Francisco'],
  ['Postal code', '94107'],
  ['Delivery window', 'After 6 PM'],
  ['Backup contact', 'Grace Hopper'],
]

export default function DrawerVirtualKeyboardAwareExample() {
  return (
    <Drawer.Root>
      <Drawer.Trigger className="button">Open keyboard-aware drawer</Drawer.Trigger>
      <Drawer.VirtualKeyboardProvider>
        <Drawer.Portal>
          <Drawer.Backdrop className="backdrop drawer-backdrop" />
          <Drawer.Viewport className="vk-viewport">
            <Drawer.Popup className="vk-sheet">
              <div className="vk-header">
                <div className="sheet-handle" />
                <div className="vk-header-actions">
                  <Drawer.Close className="button">Cancel</Drawer.Close>
                  <Drawer.Title className="sheet-title">Delivery details</Drawer.Title>
                  <Drawer.Close className="button">Save</Drawer.Close>
                </div>
              </div>

              <Drawer.Content className="vk-scroll">
                <div className="vk-form">
                  {fields.map(([label, placeholder]) => (
                    <label className="vk-field" key={label}>
                      <span>{label}</span>
                      <input className="input" placeholder={placeholder} type="text" />
                    </label>
                  ))}

                  <label className="vk-field">
                    <span>Instructions</span>
                    <textarea
                      className="textarea"
                      placeholder="Gate code, drop-off spot, or anything else the driver should know"
                    />
                  </label>
                </div>
              </Drawer.Content>

              <div className="vk-footer-slot">
                <div className="vk-footer">
                  <label className="vk-composer">
                    <span>Delivery note</span>
                    <input className="input" placeholder="Add a note for the driver" type="text" />
                  </label>
                </div>
              </div>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.VirtualKeyboardProvider>
    </Drawer.Root>
  )
}
