/** The base colors as keys, each cap in its own preset's colors. */
import type { CSSProperties } from 'react'
import { Cap } from '../components/Cap'
import type { ThemePreset } from '../lib/ui-code'

export function PresetCaps({
  presets,
  value,
  onChange,
}: {
  presets: ThemePreset[]
  value: string
  onChange: (name: string) => void
}) {
  return (
    <div className="ui-caps ui-presets" role="group" aria-label="Base color">
      {presets.map((preset) => (
        <Cap
          key={preset.name}
          aria-pressed={preset.name === value}
          data-ui-theme-preset={preset.name}
          style={
            {
              width: 'auto',
              '--cap': preset.light.primary,
              '--cap-side': preset.light['muted-foreground'],
              '--cap-leg': preset.light['primary-foreground'],
            } as CSSProperties
          }
          onClick={() => onChange(preset.name)}
        >
          {preset.title}
        </Cap>
      ))}
    </div>
  )
}
