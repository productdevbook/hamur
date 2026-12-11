import { Menu } from '@hamur/ui-react/menu'

// The submenu sits 4px off its trigger, and lines up with the parent popup's padding.
const offset = ({ side }: { side: string }) => (side === 'top' || side === 'bottom' ? 4 : -4)

export default function MenuSubmenuExample() {
  return (
    <Menu.Root>
      <Menu.Trigger className="button">
        Song <CaretDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start">
          <Menu.Popup className="menu">
            <Menu.Item className="menu-item">Add to Library</Menu.Item>
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger className="menu-item">Add to Playlist</Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={offset} alignOffset={offset}>
                  <Menu.Popup className="menu">
                    <Menu.Item className="menu-item">Get Up!</Menu.Item>
                    <Menu.Item className="menu-item">Inside Out</Menu.Item>
                    <Menu.Item className="menu-item">Night Beats</Menu.Item>
                    <Menu.Separator className="menu-separator" />
                    <Menu.Item className="menu-item">New playlist…</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
            <Menu.Separator className="menu-separator" />
            <Menu.Item className="menu-item">Play Next</Menu.Item>
            <Menu.Item className="menu-item">Play Last</Menu.Item>
            <Menu.Separator className="menu-separator" />
            <Menu.Item className="menu-item">Favorite</Menu.Item>
            <Menu.Item className="menu-item">Share</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

function CaretDownIcon() {
  return (
    <svg className="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M12 6H4l4 4.5z" />
    </svg>
  )
}
