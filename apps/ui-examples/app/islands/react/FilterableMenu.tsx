import { Menu } from '@hamur/ui-react/menu'

export default function FilterableMenuExample() {
  return (
    <Menu.FilterProvider>
      <Menu.Root>
        <Menu.Trigger className="button">Add label</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={6}>
            <Menu.Popup className="menu">
              <Menu.Input
                className="input"
                aria-label="Filter labels"
                placeholder="Filter labels"
              />
              <Menu.List>
                <Menu.Item className="menu-item">Bug</Menu.Item>
                <Menu.Item className="menu-item">Documentation</Menu.Item>
                <Menu.Item className="menu-item">Enhancement</Menu.Item>
                <Menu.Item className="menu-item">Question</Menu.Item>
              </Menu.List>
              <Menu.Empty className="muted">No labels found</Menu.Empty>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menu.FilterProvider>
  )
}
