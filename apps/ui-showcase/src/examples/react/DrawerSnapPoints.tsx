import * as React from 'react'
import { Drawer } from '@hamur/ui-react/drawer'

const TOP_MARGIN_REM = 1
const VISIBLE_SNAP_POINTS_REM = [30]

function toViewportSnapPoint(heightRem: number) {
  return `${heightRem + TOP_MARGIN_REM}rem`
}

const snapPoints = [...VISIBLE_SNAP_POINTS_REM.map(toViewportSnapPoint), 1]

export default function DrawerSnapPointsExample() {
  return (
    <Drawer.Root snapPoints={snapPoints}>
      <Drawer.Trigger className="button">Open snap drawer</Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className="backdrop drawer-backdrop" />
        <Drawer.Viewport className="snap-viewport">
          <Drawer.Popup
            className="snap-sheet"
            style={{ '--top-margin': `${TOP_MARGIN_REM}rem` } as React.CSSProperties}
          >
            <div className="snap-drag">
              <div className="sheet-handle" />
              <Drawer.Title className="sheet-title">Snap points</Drawer.Title>
            </div>
            <Drawer.Content className="snap-scroll">
              <div className="sheet-content">
                <Drawer.Description className="sheet-description">
                  Drag the sheet to snap between a compact peek and a near full-height view.
                </Drawer.Description>
                <div className="snap-cards" aria-hidden>
                  {Array.from({ length: 20 }, (_, index) => (
                    <div className="snap-card" key={index} />
                  ))}
                </div>
                <div className="sheet-actions end">
                  <Drawer.Close className="button">Close</Drawer.Close>
                </div>
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
