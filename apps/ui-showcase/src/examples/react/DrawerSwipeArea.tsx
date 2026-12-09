import * as React from 'react'
import { Drawer } from '@hamur/ui-react/drawer'

export default function DrawerSwipeAreaExample() {
  const [portalContainer, setPortalContainer] = React.useState<HTMLDivElement | null>(null)

  return (
    <div className="swipe-root" ref={setPortalContainer}>
      <Drawer.Root swipeDirection="right" modal={false}>
        <Drawer.SwipeArea className="swipe-area">
          <span className="swipe-label">Swipe here</span>
        </Drawer.SwipeArea>
        <div className="swipe-center">
          <p className="swipe-hint">Swipe from the right edge to open the drawer.</p>
        </div>
        <Drawer.Portal container={portalContainer}>
          <Drawer.Backdrop className="backdrop drawer-backdrop contained" />
          <Drawer.Viewport className="drawer-viewport contained">
            <Drawer.Popup className="drawer">
              <Drawer.Content>
                <Drawer.Title className="dialog-title">Library</Drawer.Title>
                <Drawer.Description className="muted">
                  Swipe from the edge whenever you want to jump back into your playlists.
                </Drawer.Description>
                <div className="actions">
                  <Drawer.Close className="button">Close</Drawer.Close>
                </div>
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    </div>
  )
}
