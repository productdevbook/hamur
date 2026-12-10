import * as React from 'react'
import { Drawer } from '@hamur/ui-react/drawer'

export default function DrawerIndentProviderExample() {
  const [portalContainer, setPortalContainer] = React.useState<HTMLDivElement | null>(null)

  return (
    <Drawer.Provider>
      <div className="indent-root" ref={setPortalContainer}>
        <Drawer.IndentBackground className="indent-background" />
        <Drawer.Indent className="indent">
          <div className="indent-center">
            <Drawer.Root modal={false}>
              <Drawer.Trigger className="button">Open drawer</Drawer.Trigger>
              <Drawer.Portal container={portalContainer}>
                <Drawer.Backdrop className="backdrop drawer-backdrop contained" />
                <Drawer.Viewport className="sheet-viewport contained">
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
          </div>
        </Drawer.Indent>
      </div>
    </Drawer.Provider>
  )
}
