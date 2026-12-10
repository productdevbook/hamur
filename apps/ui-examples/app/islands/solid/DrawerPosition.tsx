import { Drawer } from '@hamur/ui-solid/drawer'

export default function DrawerPositionExample() {
  return (
    <Drawer.Root>
      <Drawer.Trigger class="button">Open bottom drawer</Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop class="backdrop drawer-backdrop" />
        <Drawer.Viewport class="sheet-viewport">
          <Drawer.Popup class="sheet">
            <div class="sheet-handle" />
            <Drawer.Content class="sheet-content">
              <Drawer.Title class="sheet-title">Notifications</Drawer.Title>
              <Drawer.Description class="sheet-description">
                You are all caught up. Good job!
              </Drawer.Description>
              <div class="sheet-actions">
                <Drawer.Close class="button">Close</Drawer.Close>
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
