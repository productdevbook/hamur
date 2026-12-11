import * as React from 'react'
import { ColorPicker } from '@hamur/ui-react/color-picker'

export default function ColorPickerInlineExample() {
  const [committed, setCommitted] = React.useState<string | null>('#6699cc')
  return (
    <div className="stack">
      <ColorPicker.Root
        className="color-picker"
        aria-label="Background"
        defaultValue="#6699cc"
        onValueCommitted={(value) => setCommitted(value)}
      >
        <ColorPicker.Area className="color-picker-area">
          <ColorPicker.AreaThumb className="color-picker-thumb" />
        </ColorPicker.Area>
        <ColorPicker.ChannelSlider channel="hue" className="color-picker-slider">
          <ColorPicker.ChannelSliderThumb className="color-picker-thumb" />
        </ColorPicker.ChannelSlider>
        <div className="color-picker-row">
          <ColorPicker.Swatch className="color-swatch" />
          <ColorPicker.Input className="input color-picker-input" />
          <ColorPicker.EyeDropper className="button color-picker-eye-dropper">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M10.5 2.5l3 3M9 4l3 3-6.5 6.5H3v-3z" />
            </svg>
          </ColorPicker.EyeDropper>
        </div>
      </ColorPicker.Root>
      <p className="muted">Committed: {committed ?? 'none'}</p>
    </div>
  )
}
