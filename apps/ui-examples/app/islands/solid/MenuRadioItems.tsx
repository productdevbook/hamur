import { createSignal } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'

export default function MenuRadioItemsExample() {
  const [value, setValue] = createSignal('date')
  return (
    <Menu.Root>
      <Menu.Trigger class="button">
        Sort <CaretDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start">
          <Menu.Popup class="menu">
            <Menu.RadioGroup value={value()} onValueChange={(next: string) => setValue(next)}>
              <Menu.RadioItem class="menu-choice" value="date">
                <Menu.RadioItemIndicator class="menu-choice-indicator">
                  <CheckIcon />
                </Menu.RadioItemIndicator>
                <span class="menu-choice-text">Date</span>
              </Menu.RadioItem>
              <Menu.RadioItem class="menu-choice" value="name">
                <Menu.RadioItemIndicator class="menu-choice-indicator">
                  <CheckIcon />
                </Menu.RadioItemIndicator>
                <span class="menu-choice-text">Name</span>
              </Menu.RadioItem>
              <Menu.RadioItem class="menu-choice" value="type">
                <Menu.RadioItemIndicator class="menu-choice-indicator">
                  <CheckIcon />
                </Menu.RadioItemIndicator>
                <span class="menu-choice-text">Type</span>
              </Menu.RadioItem>
            </Menu.RadioGroup>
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
