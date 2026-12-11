import { ContextMenu } from '@hamur/ui-react/context-menu'

export default function ContextMenuSubmenuExample() {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="context-area">Right click here</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup className="menu">
            <ContextMenu.Item className="menu-item">Add to Library</ContextMenu.Item>
            <ContextMenu.SubmenuRoot>
              <ContextMenu.SubmenuTrigger className="menu-item">
                Add to Playlist
              </ContextMenu.SubmenuTrigger>
              <ContextMenu.Portal>
                <ContextMenu.Positioner alignOffset={-4} sideOffset={-4}>
                  <ContextMenu.Popup className="menu">
                    <ContextMenu.Item className="menu-item">Get Up!</ContextMenu.Item>
                    <ContextMenu.Item className="menu-item">Inside Out</ContextMenu.Item>
                    <ContextMenu.Item className="menu-item">Night Beats</ContextMenu.Item>
                    <ContextMenu.Separator className="menu-separator" />
                    <ContextMenu.Item className="menu-item">New playlist…</ContextMenu.Item>
                  </ContextMenu.Popup>
                </ContextMenu.Positioner>
              </ContextMenu.Portal>
            </ContextMenu.SubmenuRoot>
            <ContextMenu.Separator className="menu-separator" />
            <ContextMenu.Item className="menu-item">Play Next</ContextMenu.Item>
            <ContextMenu.Item className="menu-item">Play Last</ContextMenu.Item>
            <ContextMenu.Separator className="menu-separator" />
            <ContextMenu.Item className="menu-item">Favorite</ContextMenu.Item>
            <ContextMenu.Item className="menu-item">Share</ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
