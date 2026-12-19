import * as React from 'react'
import { ColorSwatchPicker } from '@hamur/ui-react/color-swatch-picker'
import { play } from './_play'

const palette = [
  { name: 'Red', value: '#e5484d' },
  { name: 'Orange', value: '#f76b15' },
  { name: 'Yellow', value: '#ffe629' },
  { name: 'Lime', value: '#bdee63' },
  { name: 'Green', value: '#46a758' },
  { name: 'Teal', value: '#12a594' },
  { name: 'Cyan', value: '#05a2c2' },
  { name: 'Blue', value: '#0090ff' },
  { name: 'Indigo', value: '#3e63dd' },
  { name: 'Purple', value: '#8e4ec6' },
  { name: 'Pink', value: '#d6409f' },
  { name: 'Gray', value: '#8b8d98' },
]

export default function ColorSwatchPickerGridExample() {
  const [value, setValue] = React.useState<string | null>('#0090ff')
  const color = palette.find((c) => c.value === value)
  return (
    <div className="field">
      <span id="color-series-label" className="color-swatch-picker-label">
        Series color
      </span>
      <ColorSwatchPicker.Root
        className="color-swatch-picker color-swatch-picker-grid"
        aria-labelledby="color-series-label"
        value={value}
        loopFocus={false}
        {...play('Root', { onValueChange: setValue })}
      >
        {palette.map((c) => (
          <ColorSwatchPicker.Item
            key={c.value}
            value={c.value}
            aria-label={c.name}
            disabled={c.name === 'Yellow'}
            className="color-swatch-picker-item"
            {...play('Item')}
          />
        ))}
      </ColorSwatchPicker.Root>
      <p className="muted">Selected: {color ? `${color.name} (${color.value})` : 'none'}</p>
      <p className="muted">Yellow is unavailable: the arrow keys skip it and stop at the ends.</p>
    </div>
  )
}
