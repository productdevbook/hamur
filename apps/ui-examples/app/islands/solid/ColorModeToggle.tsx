import { Toggle } from '@hamur/ui-solid/toggle'
import { createColorMode, useColorMode } from '@hamur/ui-solid/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-toggle', darkClass: null })

export default function ColorModeToggleExample() {
  const { mode, forced, setPreference } = useColorMode(colorMode)
  return (
    <div class="stack">
      <div class="row">
        <Toggle
          class="toggle"
          pressed={mode() === 'dark'}
          onPressedChange={(pressed: boolean) => setPreference(pressed ? 'dark' : 'light')}
          disabled={forced()}
        >
          Dark mode
        </Toggle>
      </div>
      <p class="color-mode-card" data-mode={mode()}>
        {mode() ? `Showing ${mode()} mode` : 'Waiting for the system setting'}
      </p>
    </div>
  )
}
