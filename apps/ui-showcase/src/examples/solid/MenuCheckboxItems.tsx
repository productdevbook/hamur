import { createSignal } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'

export default function MenuCheckboxItemsExample() {
  const [showMinimap, setShowMinimap] = createSignal(true)
  const [showSearch, setShowSearch] = createSignal(true)
  const [showSidebar, setShowSidebar] = createSignal(false)

  return (
    <Menu.Root>
      <Menu.Trigger class="button">
        Workspace <CaretDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start">
          <Menu.Popup class="menu">
            <Menu.CheckboxItem
              class="menu-choice"
              checked={showMinimap()}
              onCheckedChange={(checked: boolean) => setShowMinimap(checked)}
            >
              <Menu.CheckboxItemIndicator class="menu-choice-indicator">
                <CheckIcon />
              </Menu.CheckboxItemIndicator>
              <span class="menu-choice-text">Minimap</span>
            </Menu.CheckboxItem>
            <Menu.CheckboxItem
              class="menu-choice"
              checked={showSearch()}
              onCheckedChange={(checked: boolean) => setShowSearch(checked)}
            >
              <Menu.CheckboxItemIndicator class="menu-choice-indicator">
                <CheckIcon />
              </Menu.CheckboxItemIndicator>
              <span class="menu-choice-text">Search</span>
            </Menu.CheckboxItem>
            <Menu.CheckboxItem
              class="menu-choice"
              checked={showSidebar()}
              onCheckedChange={(checked: boolean) => setShowSidebar(checked)}
            >
              <Menu.CheckboxItemIndicator class="menu-choice-indicator">
                <CheckIcon />
              </Menu.CheckboxItemIndicator>
              <span class="menu-choice-text">Sidebar</span>
            </Menu.CheckboxItem>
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

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  )
}
