import { createSignal } from 'solid-js'
import { Drawer } from '@hamur/ui-solid/drawer'

export default function DrawerIndentProviderExample() {
  const [portalContainer, setPortalContainer] = createSignal<HTMLDivElement | null>(null)

  return (
    <Drawer.Provider>
      <div class="indent-root" ref={setPortalContainer}>
        <Drawer.IndentBackground class="indent-background" />
        <Drawer.Indent class="indent">
          <div class="indent-center">
            <Drawer.Root modal={false}>
              <Drawer.Trigger class="button">Open drawer</Drawer.Trigger>
              <Drawer.Portal container={portalContainer()}>
                <Drawer.Backdrop class="backdrop drawer-backdrop contained" />
                <Drawer.Viewport class="sheet-viewport contained">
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
          </div>
        </Drawer.Indent>
      </div>
    </Drawer.Provider>
  )
}
