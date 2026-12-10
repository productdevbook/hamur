import { ColorPicker } from '@hamur/ui-react/color-picker'
import { ColorSwatchPicker } from '@hamur/ui-react/color-swatch-picker'
import { Field } from '@hamur/ui-react/field'
import { play } from '../play'

const presets = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#0090ff', '#8e4ec6']

export default function ColorPickerExample() {
  return (
    <Field.Root className="field">
      <Field.Label>Accent color</Field.Label>
      <ColorPicker.Root className="color-picker-row" defaultValue="#6699cc" {...play('Root')}>
        <ColorPicker.Trigger className="button color-picker-trigger" {...play('Trigger')}>
          <ColorPicker.Swatch className="color-swatch" {...play('Swatch')} />
        </ColorPicker.Trigger>
        <ColorPicker.Value className="color-picker-value" {...play('Value')} />
        <ColorPicker.Portal {...play('Portal')}>
          <ColorPicker.Positioner sideOffset={8} {...play('Positioner')}>
            <ColorPicker.Popup className="popover color-picker-popup" {...play('Popup')}>
              <ColorPicker.Area className="color-picker-area" {...play('Area')}>
                <ColorPicker.AreaThumb className="color-picker-thumb" {...play('AreaThumb')} />
              </ColorPicker.Area>
              <ColorPicker.ChannelSlider
                channel="hue"
                className="color-picker-slider"
                {...play('ChannelSlider')}
              >
                <ColorPicker.ChannelSliderThumb
                  className="color-picker-thumb"
                  {...play('ChannelSliderThumb')}
                />
              </ColorPicker.ChannelSlider>
              <ColorPicker.ChannelSlider
                channel="alpha"
                className="color-picker-slider color-picker-alpha"
                {...play('ChannelSlider')}
              >
                <ColorPicker.ChannelSliderThumb
                  className="color-picker-thumb"
                  {...play('ChannelSliderThumb')}
                />
              </ColorPicker.ChannelSlider>
              <ColorPicker.Input className="input color-picker-input" {...play('Input')} />
              <ColorSwatchPicker.Root className="color-swatch-picker" aria-label="Presets">
                {presets.map((color) => (
                  <ColorSwatchPicker.Item
                    key={color}
                    value={color}
                    className="color-swatch-picker-item"
                  />
                ))}
              </ColorSwatchPicker.Root>
              <ColorPicker.Close className="button" {...play('Close')}>
                Done
              </ColorPicker.Close>
            </ColorPicker.Popup>
          </ColorPicker.Positioner>
        </ColorPicker.Portal>
      </ColorPicker.Root>
    </Field.Root>
  )
}
