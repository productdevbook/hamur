import { Menu } from '@hamur/ui-solid/menu'

export default function MenuOpenOnHoverExample() {
  return (
    <Menu.Root>
      <Menu.Trigger openOnHover class="button">
        Add to playlist <CaretDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start">
          <Menu.Popup class="menu">
            <Menu.Item class="menu-item">Get Up!</Menu.Item>
            <Menu.Item class="menu-item">Inside Out</Menu.Item>
            <Menu.Item class="menu-item">Night Beats</Menu.Item>
            <Menu.Separator class="menu-separator" />
            <Menu.Item class="menu-item">New playlist…</Menu.Item>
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
