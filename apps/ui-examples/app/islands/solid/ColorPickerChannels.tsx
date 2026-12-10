import { createSignal, For } from 'solid-js'
import { ColorPicker } from '@hamur/ui-solid/color-picker'
import { Toggle } from '@hamur/ui-solid/toggle'
import { ToggleGroup } from '@hamur/ui-solid/toggle-group'

type Format = 'hex' | 'rgb' | 'hsl'

const channels = [
  { channel: 'red', short: 'R' },
  { channel: 'green', short: 'G' },
  { channel: 'blue', short: 'B' },
] as const

export default function ColorPickerChannelsExample() {
  const [format, setFormat] = createSignal<Format>('hex')
  return (
    <ColorPicker.Root
      class="color-picker"
      aria-label="Text color"
      defaultValue="#6699cc"
      format={format()}
    >
      <ToggleGroup
        class="toggle-group"
        aria-label="Format"
        value={[format()]}
        onValueChange={(next: string[]) => setFormat((next[0] as Format | undefined) ?? format())}
      >
        <Toggle class="toggle" value="hex">
          Hex
        </Toggle>
        <Toggle class="toggle" value="rgb">
          RGB
        </Toggle>
        <Toggle class="toggle" value="hsl">
          HSL
        </Toggle>
      </ToggleGroup>
      <div class="color-picker-channels">
        <For each={channels}>
          {(item) => (
            <div class="color-picker-channel">
              <span aria-hidden="true">{item.short}</span>
              <ColorPicker.ChannelInput channel={item.channel} class="input" />
            </div>
          )}
        </For>
      </div>
      <div class="color-picker-row">
        <ColorPicker.Swatch class="color-swatch" />
        <ColorPicker.Input class="input color-picker-input" />
      </div>
    </ColorPicker.Root>
  )
}
