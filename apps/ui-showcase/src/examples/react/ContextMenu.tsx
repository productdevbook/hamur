import { ContextMenu } from '@hamur/ui-react/context-menu'
import { play } from '../play'

const areaStyle = {
  padding: '32px 48px',
  border: '1px dashed var(--demo-border)',
  borderRadius: 12,
  color: 'var(--demo-muted)',
  fontSize: 14,
  userSelect: 'none',
  WebkitUserSelect: 'none',
} as const

export default function ContextMenuExample() {
  return (
    <ContextMenu.Root {...play('Root')}>
      <ContextMenu.Trigger style={areaStyle} {...play('Trigger')}>
        Right click here
      </ContextMenu.Trigger>
      <ContextMenu.Portal {...play('Portal')}>
        <ContextMenu.Positioner {...play('Positioner')}>
          <ContextMenu.Popup className="menu" {...play('Popup')}>
            <ContextMenu.Item className="menu-item" {...play('Item')}>
              Back
            </ContextMenu.Item>
            <ContextMenu.Item className="menu-item" {...play('Item')}>
              Forward
            </ContextMenu.Item>
            <ContextMenu.Item className="menu-item" {...play('Item')}>
              Reload
            </ContextMenu.Item>
            <ContextMenu.Item className="menu-item" {...play('Item')}>
              Save as...
            </ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
