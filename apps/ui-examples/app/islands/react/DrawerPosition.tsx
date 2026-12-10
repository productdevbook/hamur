import { Drawer } from '@hamur/ui-react/drawer'

export default function DrawerPositionExample() {
  return (
    <Drawer.Root>
      <Drawer.Trigger className="button">Open bottom drawer</Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className="backdrop drawer-backdrop" />
        <Drawer.Viewport className="sheet-viewport">
          <Drawer.Popup className="sheet">
            <div className="sheet-handle" />
            <Drawer.Content className="sheet-content">
              <Drawer.Title className="sheet-title">Notifications</Drawer.Title>
              <Drawer.Description className="sheet-description">
                You are all caught up. Good job!
              </Drawer.Description>
              <div className="sheet-actions">
                <Drawer.Close className="button">Close</Drawer.Close>
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
