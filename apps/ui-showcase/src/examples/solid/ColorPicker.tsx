import { For } from 'solid-js'
import { ColorPicker } from '@hamur/ui-solid/color-picker'
import { ColorSwatchPicker } from '@hamur/ui-solid/color-swatch-picker'
import { Field } from '@hamur/ui-solid/field'
import { play } from '../play'

const presets = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#0090ff', '#8e4ec6']

export default function ColorPickerExample() {
  return (
    <Field.Root class="field">
      <Field.Label>Accent color</Field.Label>
      <ColorPicker.Root class="color-picker-row" defaultValue="#6699cc" {...play('Root')}>
        <ColorPicker.Trigger class="button color-picker-trigger" {...play('Trigger')}>
          <ColorPicker.Swatch class="color-swatch" {...play('Swatch')} />
        </ColorPicker.Trigger>
        <ColorPicker.Value class="color-picker-value" {...play('Value')} />
        <ColorPicker.Portal {...play('Portal')}>
          <ColorPicker.Positioner sideOffset={8} {...play('Positioner')}>
            <ColorPicker.Popup class="popover color-picker-popup" {...play('Popup')}>
              <ColorPicker.Area class="color-picker-area" {...play('Area')}>
                <ColorPicker.AreaThumb class="color-picker-thumb" {...play('AreaThumb')} />
              </ColorPicker.Area>
              <ColorPicker.ChannelSlider
                channel="hue"
                class="color-picker-slider"
                {...play('ChannelSlider')}
              >
                <ColorPicker.ChannelSliderThumb
                  class="color-picker-thumb"
                  {...play('ChannelSliderThumb')}
                />
              </ColorPicker.ChannelSlider>
              <ColorPicker.ChannelSlider
                channel="alpha"
                class="color-picker-slider color-picker-alpha"
                {...play('ChannelSlider')}
              >
                <ColorPicker.ChannelSliderThumb
                  class="color-picker-thumb"
                  {...play('ChannelSliderThumb')}
                />
              </ColorPicker.ChannelSlider>
              <ColorPicker.Input class="input color-picker-input" {...play('Input')} />
              <ColorSwatchPicker.Root class="color-swatch-picker" aria-label="Presets">
                <For each={presets}>
                  {(color) => (
                    <ColorSwatchPicker.Item value={color} class="color-swatch-picker-item" />
                  )}
                </For>
              </ColorSwatchPicker.Root>
              <ColorPicker.Close class="button" {...play('Close')}>
                Done
              </ColorPicker.Close>
            </ColorPicker.Popup>
          </ColorPicker.Positioner>
        </ColorPicker.Portal>
      </ColorPicker.Root>
    </Field.Root>
  )
}
