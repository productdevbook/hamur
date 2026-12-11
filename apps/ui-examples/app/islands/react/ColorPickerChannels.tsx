import * as React from 'react'
import { ColorPicker } from '@hamur/ui-react/color-picker'
import { Toggle } from '@hamur/ui-react/toggle'
import { ToggleGroup } from '@hamur/ui-react/toggle-group'

type Format = 'hex' | 'rgb' | 'hsl'

const channels = [
  { channel: 'red', short: 'R' },
  { channel: 'green', short: 'G' },
  { channel: 'blue', short: 'B' },
] as const

export default function ColorPickerChannelsExample() {
  const [format, setFormat] = React.useState<Format>('hex')
  return (
    <ColorPicker.Root
      className="color-picker"
      aria-label="Text color"
      defaultValue="#6699cc"
      format={format}
    >
      <ToggleGroup
        className="toggle-group"
        aria-label="Format"
        value={[format]}
        onValueChange={(next) => setFormat((next[0] as Format | undefined) ?? format)}
      >
        <Toggle className="toggle" value="hex">
          Hex
        </Toggle>
        <Toggle className="toggle" value="rgb">
          RGB
        </Toggle>
        <Toggle className="toggle" value="hsl">
          HSL
        </Toggle>
      </ToggleGroup>
      <div className="color-picker-channels">
        {channels.map(({ channel, short }) => (
          <div key={channel} className="color-picker-channel">
            <span aria-hidden="true">{short}</span>
            <ColorPicker.ChannelInput channel={channel} className="input" />
          </div>
        ))}
      </div>
      <div className="color-picker-row">
        <ColorPicker.Swatch className="color-swatch" />
        <ColorPicker.Input className="input color-picker-input" />
      </div>
    </ColorPicker.Root>
  )
}
