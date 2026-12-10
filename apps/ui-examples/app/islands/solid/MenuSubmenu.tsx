import { Menu } from '@hamur/ui-solid/menu'

// The submenu sits 4px off its trigger, and lines up with the parent popup's padding.
const offset = ({ side }: { side: string }) => (side === 'top' || side === 'bottom' ? 4 : -4)

export default function MenuSubmenuExample() {
  return (
    <Menu.Root>
      <Menu.Trigger class="button">
        Song <CaretDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start">
          <Menu.Popup class="menu">
            <Menu.Item class="menu-item">Add to Library</Menu.Item>
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger class="menu-item">Add to Playlist</Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={offset} alignOffset={offset}>
                  <Menu.Popup class="menu">
                    <Menu.Item class="menu-item">Get Up!</Menu.Item>
                    <Menu.Item class="menu-item">Inside Out</Menu.Item>
                    <Menu.Item class="menu-item">Night Beats</Menu.Item>
                    <Menu.Separator class="menu-separator" />
                    <Menu.Item class="menu-item">New playlist…</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
            <Menu.Separator class="menu-separator" />
            <Menu.Item class="menu-item">Play Next</Menu.Item>
            <Menu.Item class="menu-item">Play Last</Menu.Item>
            <Menu.Separator class="menu-separator" />
            <Menu.Item class="menu-item">Favorite</Menu.Item>
            <Menu.Item class="menu-item">Share</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

function CaretDownIcon() {
  return (
    <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M12 6H4l4 4.5z" />
    </svg>
  )
}
