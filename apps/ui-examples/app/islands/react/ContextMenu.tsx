import { ContextMenu } from '@hamur/ui-react/context-menu'
import { play } from './_play'

export default function ContextMenuExample() {
  return (
    <ContextMenu.Root {...play('Root')}>
      <ContextMenu.Trigger className="context-area" {...play('Trigger')}>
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
