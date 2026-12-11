import { Drawer } from '@hamur/ui-solid/drawer'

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
      <Drawer.Trigger class="button">Open keyboard-aware drawer</Drawer.Trigger>
      <Drawer.VirtualKeyboardProvider>
        <Drawer.Portal>
          <Drawer.Backdrop class="backdrop drawer-backdrop" />
          <Drawer.Viewport class="vk-viewport">
            <Drawer.Popup class="vk-sheet">
              <div class="vk-header">
                <div class="sheet-handle" />
                <div class="vk-header-actions">
                  <Drawer.Close class="button">Cancel</Drawer.Close>
                  <Drawer.Title class="sheet-title">Delivery details</Drawer.Title>
                  <Drawer.Close class="button">Save</Drawer.Close>
                </div>
              </div>

              <Drawer.Content class="vk-scroll">
                <div class="vk-form">
                  {fields.map(([label, placeholder]) => (
                    <label class="vk-field">
                      <span>{label}</span>
                      <input class="input" placeholder={placeholder} type="text" />
                    </label>
                  ))}

                  <label class="vk-field">
                    <span>Instructions</span>
                    <textarea
                      class="textarea"
                      placeholder="Gate code, drop-off spot, or anything else the driver should know"
                    />
                  </label>
                </div>
              </Drawer.Content>

              <div class="vk-footer-slot">
                <div class="vk-footer">
                  <label class="vk-composer">
                    <span>Delivery note</span>
                    <input class="input" placeholder="Add a note for the driver" type="text" />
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
