import { Menu } from '@hamur/ui-react/menu'
import { createColorMode, useColorMode, type ColorModePreference } from '@hamur/ui-react/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-menu', darkClass: null })
const choices: { value: ColorModePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

export default function ColorModeExample() {
  const { preference, mode, forced, setPreference } = useColorMode(colorMode)
  return (
    <div className="stack">
      <div>
        <Menu.Root>
          <Menu.Trigger className="button" disabled={forced}>
            Color mode
            <svg className="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M12 6H4l4 4.5z" />
            </svg>
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={8} align="start">
              <Menu.Popup className="menu">
                <Menu.RadioGroup value={preference} onValueChange={setPreference}>
                  {choices.map((choice) => (
                    <Menu.RadioItem
                      key={choice.value}
                      className="menu-choice"
                      value={choice.value}
                      closeOnClick
                    >
                      <Menu.RadioItemIndicator className="menu-choice-indicator">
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
                      <span className="menu-choice-text">{choice.label}</span>
                    </Menu.RadioItem>
                  ))}
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
      <p className="color-mode-card" data-mode={mode}>
        {mode ? `Showing ${mode} mode` : 'Waiting for the system setting'}
      </p>
    </div>
  )
}
