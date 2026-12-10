import { Menu } from '@hamur/ui-react/menu'

const projectMenu = Menu.createHandle()

export default function MenuDetachedTriggersSimpleExample() {
  return (
    <>
      <Menu.Trigger
        className="button button-square"
        handle={projectMenu}
        aria-label="Project actions"
      >
        <EllipsisIcon />
      </Menu.Trigger>
      <Menu.Root handle={projectMenu}>
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} align="start">
            <Menu.Popup className="menu">
              <Menu.Item className="menu-item">Rename</Menu.Item>
              <Menu.Item className="menu-item">Duplicate</Menu.Item>
              <Menu.Item className="menu-item">Move to folder</Menu.Item>
              <Menu.Separator className="menu-separator" />
              <Menu.Item className="menu-item">Archive</Menu.Item>
              <Menu.Item className="menu-item">Delete</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </>
  )
}

function EllipsisIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <circle cx="3" cy="8" r="1" />
      <circle cx="8" cy="8" r="1" />
      <circle cx="13" cy="8" r="1" />
    </svg>
  )
}
