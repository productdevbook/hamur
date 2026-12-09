import { useState } from 'react'
import { Menu } from '@hamur/ui-react/menu'

export default function MenuGroupLabelsExample() {
  const [value, setValue] = useState('date')
  const [showMinimap, setShowMinimap] = useState(true)
  const [showSearch, setShowSearch] = useState(true)
  const [showSidebar, setShowSidebar] = useState(false)

  return (
    <Menu.Root>
      <Menu.Trigger className="button">
        View <CaretDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start">
          <Menu.Popup className="menu">
            <Menu.RadioGroup value={value} onValueChange={setValue}>
              <Menu.GroupLabel className="menu-label">Sort</Menu.GroupLabel>
              <Menu.RadioItem className="menu-choice" value="date">
                <Menu.RadioItemIndicator className="menu-choice-indicator">
                  <CheckIcon />
                </Menu.RadioItemIndicator>
                <span className="menu-choice-text">Date</span>
              </Menu.RadioItem>
              <Menu.RadioItem className="menu-choice" value="name">
                <Menu.RadioItemIndicator className="menu-choice-indicator">
                  <CheckIcon />
                </Menu.RadioItemIndicator>
                <span className="menu-choice-text">Name</span>
              </Menu.RadioItem>
              <Menu.RadioItem className="menu-choice" value="type">
                <Menu.RadioItemIndicator className="menu-choice-indicator">
                  <CheckIcon />
                </Menu.RadioItemIndicator>
                <span className="menu-choice-text">Type</span>
              </Menu.RadioItem>
            </Menu.RadioGroup>

            <Menu.Separator className="menu-separator" />

            <Menu.Group>
              <Menu.GroupLabel className="menu-label">Workspace</Menu.GroupLabel>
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
            </Menu.Group>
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
