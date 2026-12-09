import { createSignal } from 'solid-js'
import { Drawer } from '@hamur/ui-solid/drawer'

export default function DrawerSwipeAreaExample() {
  const [portalContainer, setPortalContainer] = createSignal<HTMLDivElement | null>(null)

  return (
    <div class="swipe-root" ref={setPortalContainer}>
      <Drawer.Root swipeDirection="right" modal={false}>
        <Drawer.SwipeArea class="swipe-area">
          <span class="swipe-label">Swipe here</span>
        </Drawer.SwipeArea>
        <div class="swipe-center">
          <p class="swipe-hint">Swipe from the right edge to open the drawer.</p>
        </div>
        <Drawer.Portal container={portalContainer()}>
          <Drawer.Backdrop class="backdrop drawer-backdrop contained" />
          <Drawer.Viewport class="drawer-viewport contained">
            <Drawer.Popup class="drawer">
              <Drawer.Content>
                <Drawer.Title class="dialog-title">Library</Drawer.Title>
                <Drawer.Description class="muted">
                  Swipe from the edge whenever you want to jump back into your playlists.
                </Drawer.Description>
                <div class="actions">
                  <Drawer.Close class="button">Close</Drawer.Close>
                </div>
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    </div>
  )
}
