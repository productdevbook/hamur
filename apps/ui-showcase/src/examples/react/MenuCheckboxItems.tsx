import { useState } from 'react'
import { Menu } from '@hamur/ui-react/menu'

export default function MenuCheckboxItemsExample() {
  const [showMinimap, setShowMinimap] = useState(true)
  const [showSearch, setShowSearch] = useState(true)
  const [showSidebar, setShowSidebar] = useState(false)

  return (
    <Menu.Root>
      <Menu.Trigger className="button">
        Workspace <CaretDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start">
          <Menu.Popup className="menu">
            <Menu.CheckboxItem
              className="menu-choice"
              checked={showMinimap}
              onCheckedChange={setShowMinimap}
            >
              <Menu.CheckboxItemIndicator className="menu-choice-indicator">
                <CheckIcon />
              </Menu.CheckboxItemIndicator>
              <span className="menu-choice-text">Minimap</span>
            </Menu.CheckboxItem>
            <Menu.CheckboxItem
              className="menu-choice"
              checked={showSearch}
              onCheckedChange={setShowSearch}
            >
              <Menu.CheckboxItemIndicator className="menu-choice-indicator">
                <CheckIcon />
              </Menu.CheckboxItemIndicator>
              <span className="menu-choice-text">Search</span>
            </Menu.CheckboxItem>
            <Menu.CheckboxItem
              className="menu-choice"
              checked={showSidebar}
              onCheckedChange={setShowSidebar}
            >
              <Menu.CheckboxItemIndicator className="menu-choice-indicator">
                <CheckIcon />
              </Menu.CheckboxItemIndicator>
              <span className="menu-choice-text">Sidebar</span>
            </Menu.CheckboxItem>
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

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  )
}
