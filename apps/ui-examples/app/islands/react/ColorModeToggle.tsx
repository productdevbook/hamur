import { Toggle } from '@hamur/ui-react/toggle'
import { createColorMode, useColorMode } from '@hamur/ui-react/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-toggle', darkClass: null })

export default function ColorModeToggleExample() {
  const { mode, forced, setPreference } = useColorMode(colorMode)
  return (
    <div className="stack">
      <div className="row">
        <Toggle
          className="toggle"
          pressed={mode === 'dark'}
          onPressedChange={(pressed) => setPreference(pressed ? 'dark' : 'light')}
          disabled={forced}
        >
          Dark mode
        </Toggle>
      </div>
      <p className="color-mode-card" data-mode={mode}>
        {mode ? `Showing ${mode} mode` : 'Waiting for the system setting'}
      </p>
    </div>
  )
}
