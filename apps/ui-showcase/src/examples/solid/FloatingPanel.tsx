import { For } from 'solid-js'
import { FloatingPanel } from '@hamur/ui-solid/floating-panel'
import { play } from '../play'

const layers = ['Header', 'Hero image', 'Headline', 'Body copy', 'Sign-up form', 'Footer']

export default function FloatingPanelExample() {
  return (
    <FloatingPanel.Root defaultSize={{ width: 320, height: 260 }} {...play('Root')}>
      <FloatingPanel.Trigger class="button" {...play('Trigger')}>
        Open layers
      </FloatingPanel.Trigger>
      <FloatingPanel.Portal {...play('Portal')}>
        <FloatingPanel.Popup class="floating-panel" {...play('Popup')}>
          <FloatingPanel.DragHandle class="floating-panel-bar" {...play('DragHandle')}>
            <FloatingPanel.Title class="floating-panel-title" {...play('Title')}>
              Layers
            </FloatingPanel.Title>
            <FloatingPanel.Minimize class="floating-panel-button" {...play('Minimize')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14" />
              </svg>
            </FloatingPanel.Minimize>
            <FloatingPanel.Maximize class="floating-panel-button" {...play('Maximize')}>
              <svg class="floating-panel-icon-maximize" viewBox="0 0 24 24" aria-hidden="true">
                <rect width="16" height="16" x="4" y="4" />
              </svg>
              <svg class="floating-panel-icon-restore" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 8V4h12v12h-4M4 8h12v12H4z" />
              </svg>
            </FloatingPanel.Maximize>
            <FloatingPanel.Close
              class="floating-panel-button"
              aria-label="Close layers"
              {...play('Close')}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </FloatingPanel.Close>
          </FloatingPanel.DragHandle>
          <FloatingPanel.Body class="floating-panel-body" {...play('Body')}>
            <FloatingPanel.Description class="muted" {...play('Description')}>
              Drag the title bar to move the panel. Focused, the arrow keys move it and Alt with the
              arrow keys resizes it.
            </FloatingPanel.Description>
            <ul class="floating-panel-list">
              <For each={layers}>{(layer) => <li>{layer}</li>}</For>
            </ul>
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
