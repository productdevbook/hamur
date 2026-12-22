import { SegmentGroup } from '@hamur/ui-react/segment-group'
import { createColorMode, useColorMode, type ColorModePreference } from '@hamur/ui-react/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-segment', darkClass: null })
const choices: { value: ColorModePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

export default function ColorModeSegmentExample() {
  const { preference, mode, forced, setPreference } = useColorMode(colorMode)
  return (
    <div className="stack">
      <SegmentGroup.Root
        className="segment-group"
        aria-label="Color mode"
        value={mode ? preference : null}
        onValueChange={setPreference}
        disabled={forced}
      >
        <SegmentGroup.Indicator className="segment-group-indicator" />
        {choices.map((choice) => (
          <SegmentGroup.Item key={choice.value} className="segment-group-item" value={choice.value}>
            {choice.label}
          </SegmentGroup.Item>
        ))}
      </SegmentGroup.Root>
      <p className="color-mode-card" data-mode={mode}>
        {mode ? `Showing ${mode} mode` : 'Waiting for the system setting'}
      </p>
    </div>
  )
}
