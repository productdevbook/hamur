import { Drawer } from '@hamur/ui-react/drawer'
import { play } from './_play'

export default function DrawerExample() {
  return (
    <Drawer.Root swipeDirection="right" {...play('Root')}>
      <Drawer.Trigger className="button" {...play('Trigger')}>
        Open drawer
      </Drawer.Trigger>
      <Drawer.Portal {...play('Portal')}>
        <Drawer.Backdrop className="backdrop drawer-backdrop" {...play('Backdrop')} />
        <Drawer.Viewport className="drawer-viewport" {...play('Viewport')}>
          <Drawer.Popup className="drawer" {...play('Popup')}>
            <Drawer.Content {...play('Content')}>
              <Drawer.Title className="dialog-title" {...play('Title')}>
                Filters
              </Drawer.Title>
              <Drawer.Description className="muted" {...play('Description')}>
                Narrow the list down. Swipe right or press Esc to close.
              </Drawer.Description>
              <div className="actions">
                <Drawer.Close className="button" {...play('Close')}>
                  Done
                </Drawer.Close>
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
