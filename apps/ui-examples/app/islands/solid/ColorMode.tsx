import { For } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'
import { createColorMode, useColorMode, type ColorModePreference } from '@hamur/ui-solid/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-menu', darkClass: null })
const choices: { value: ColorModePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

export default function ColorModeExample() {
  const { preference, mode, forced, setPreference } = useColorMode(colorMode)
  return (
    <div class="stack">
      <div>
        <Menu.Root>
          <Menu.Trigger class="button" disabled={forced()}>
            Color mode
            <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M12 6H4l4 4.5z" />
            </svg>
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={8} align="start">
              <Menu.Popup class="menu">
                <Menu.RadioGroup value={preference()} onValueChange={setPreference}>
                  <For each={choices}>
                    {(choice) => (
                      <Menu.RadioItem class="menu-choice" value={choice.value} closeOnClick>
                        <Menu.RadioItemIndicator class="menu-choice-indicator">
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="currentColor"
                          >
                            <path d="m2.5 8.5 4 4 7-9" />
                          </svg>
                        </Menu.RadioItemIndicator>
                        <span class="menu-choice-text">{choice.label}</span>
                      </Menu.RadioItem>
                    )}
                  </For>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
      <p class="color-mode-card" data-mode={mode()}>
        {mode() ? `Showing ${mode()} mode` : 'Waiting for the system setting'}
      </p>
    </div>
  )
}
