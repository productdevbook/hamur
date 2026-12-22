import { For } from 'solid-js'
import { SegmentGroup } from '@hamur/ui-solid/segment-group'
import { createColorMode, useColorMode, type ColorModePreference } from '@hamur/ui-solid/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-segment', darkClass: null })
const choices: { value: ColorModePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

export default function ColorModeSegmentExample() {
  const { preference, mode, forced, setPreference } = useColorMode(colorMode)
  return (
    <div class="stack">
      <SegmentGroup.Root
        class="segment-group"
        aria-label="Color mode"
        value={mode() ? preference() : null}
        onValueChange={setPreference}
        disabled={forced()}
      >
        <SegmentGroup.Indicator class="segment-group-indicator" />
        <For each={choices}>
          {(choice) => (
            <SegmentGroup.Item class="segment-group-item" value={choice.value}>
              {choice.label}
            </SegmentGroup.Item>
          )}
        </For>
      </SegmentGroup.Root>
      <p class="color-mode-card" data-mode={mode()}>
        {mode() ? `Showing ${mode()} mode` : 'Waiting for the system setting'}
      </p>
    </div>
  )
}
