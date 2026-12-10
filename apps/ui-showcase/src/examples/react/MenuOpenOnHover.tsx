import { Menu } from '@hamur/ui-react/menu'

export default function MenuOpenOnHoverExample() {
  return (
    <Menu.Root>
      <Menu.Trigger openOnHover className="button">
        Add to playlist <CaretDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start">
          <Menu.Popup className="menu">
            <Menu.Item className="menu-item">Get Up!</Menu.Item>
            <Menu.Item className="menu-item">Inside Out</Menu.Item>
            <Menu.Item className="menu-item">Night Beats</Menu.Item>
            <Menu.Separator className="menu-separator" />
            <Menu.Item className="menu-item">New playlist…</Menu.Item>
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
