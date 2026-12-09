import { createSignal } from 'solid-js'
import { FloatingPanel } from '@hamur/ui-solid/floating-panel'
import type { FloatingPanelPosition, FloatingPanelSize } from '@hamur/ui-solid/floating-panel'
import { play } from '../play'

const MARGIN = 16
const NUDGE = 10

export default function FloatingPanelMoveExample() {
  const [position, setPosition] = createSignal<FloatingPanelPosition>({ x: MARGIN, y: MARGIN })
  const [size, setSize] = createSignal<FloatingPanelSize>({ width: 300, height: 240 })

  const room = () => {
    const root = document.documentElement
    return { x: root.clientWidth - size().width, y: root.clientHeight - size().height }
  }
  const corner = (right: boolean, bottom: boolean) => {
    const max = room()
    setPosition({ x: right ? max.x - MARGIN : MARGIN, y: bottom ? max.y - MARGIN : MARGIN })
  }
  const nudge = (dx: number, dy: number) => {
    const max = room()
    setPosition({
      x: Math.min(Math.max(position().x + dx, 0), max.x),
      y: Math.min(Math.max(position().y + dy, 0), max.y),
    })
  }

  return (
    <FloatingPanel.Root
      position={position()}
      onPositionChange={(next) => setPosition(next)}
      size={size()}
      onSizeChange={(next) => setSize(next)}
      {...play('Root')}
    >
      <FloatingPanel.Trigger class="button" {...play('Trigger')}>
        Open panel
      </FloatingPanel.Trigger>
      <FloatingPanel.Portal {...play('Portal')}>
        <FloatingPanel.Popup class="floating-panel" {...play('Popup')}>
          <FloatingPanel.DragHandle class="floating-panel-bar" {...play('DragHandle')}>
            <FloatingPanel.Title class="floating-panel-title" {...play('Title')}>
              Position
            </FloatingPanel.Title>
            <FloatingPanel.Close
              class="floating-panel-button"
              aria-label="Close position"
              {...play('Close')}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </FloatingPanel.Close>
          </FloatingPanel.DragHandle>
          <FloatingPanel.Body class="floating-panel-body" {...play('Body')}>
            <output class="floating-panel-readout">
              {Math.round(position().x)}, {Math.round(position().y)}
            </output>
            <div class="floating-panel-grid" role="group" aria-label="Corners">
              <button type="button" class="button" onClick={() => corner(false, false)}>
                Top left
              </button>
              <button type="button" class="button" onClick={() => corner(true, false)}>
                Top right
              </button>
              <button type="button" class="button" onClick={() => corner(false, true)}>
                Bottom left
              </button>
              <button type="button" class="button" onClick={() => corner(true, true)}>
                Bottom right
              </button>
            </div>
            <div class="floating-panel-nudge" role="group" aria-label="Nudge by 10 pixels">
              <button type="button" class="button" onClick={() => nudge(-NUDGE, 0)}>
                Left
              </button>
              <button type="button" class="button" onClick={() => nudge(0, -NUDGE)}>
                Up
              </button>
              <button type="button" class="button" onClick={() => nudge(0, NUDGE)}>
                Down
              </button>
              <button type="button" class="button" onClick={() => nudge(NUDGE, 0)}>
                Right
              </button>
            </div>
          </FloatingPanel.Body>
          <FloatingPanel.ResizeHandle
            class="floating-panel-resize"
            position="bottom-right"
            {...play('ResizeHandle')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 13 13 21M21 19l-2 2" />
            </svg>
          </FloatingPanel.ResizeHandle>
        </FloatingPanel.Popup>
      </FloatingPanel.Portal>
    </FloatingPanel.Root>
  )
}
