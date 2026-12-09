import { ContextMenu } from '@hamur/ui-solid/context-menu'
import { play } from '../play'

const areaStyle = {
  padding: '32px 48px',
  border: '1px dashed var(--demo-border)',
  'border-radius': '12px',
  color: 'var(--demo-muted)',
  'font-size': '14px',
  'user-select': 'none',
  '-webkit-user-select': 'none',
}

export default function ContextMenuExample() {
  return (
    <ContextMenu.Root {...play('Root')}>
      <ContextMenu.Trigger style={areaStyle} {...play('Trigger')}>
        Right click here
      </ContextMenu.Trigger>
      <ContextMenu.Portal {...play('Portal')}>
        <ContextMenu.Positioner {...play('Positioner')}>
          <ContextMenu.Popup class="menu" {...play('Popup')}>
            <ContextMenu.Item class="menu-item" {...play('Item')}>
              Back
            </ContextMenu.Item>
            <ContextMenu.Item class="menu-item" {...play('Item')}>
              Forward
            </ContextMenu.Item>
            <ContextMenu.Item class="menu-item" {...play('Item')}>
              Reload
            </ContextMenu.Item>
            <ContextMenu.Item class="menu-item" {...play('Item')}>
              Save as...
            </ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
