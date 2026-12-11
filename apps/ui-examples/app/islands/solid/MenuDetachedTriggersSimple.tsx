import { Menu } from '@hamur/ui-solid/menu'

const projectMenu = Menu.createHandle()

export default function MenuDetachedTriggersSimpleExample() {
  return (
    <>
      <Menu.Trigger class="button button-square" handle={projectMenu} aria-label="Project actions">
        <EllipsisIcon />
      </Menu.Trigger>
      <Menu.Root handle={projectMenu}>
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} align="start">
            <Menu.Popup class="menu">
              <Menu.Item class="menu-item">Rename</Menu.Item>
              <Menu.Item class="menu-item">Duplicate</Menu.Item>
              <Menu.Item class="menu-item">Move to folder</Menu.Item>
              <Menu.Separator class="menu-separator" />
              <Menu.Item class="menu-item">Archive</Menu.Item>
              <Menu.Item class="menu-item">Delete</Menu.Item>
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
