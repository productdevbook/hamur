import { ColorPicker } from '@hamur/ui-react/color-picker'

export default function ColorPickerOklchExample() {
  return (
    <ColorPicker.Root
      className="color-picker"
      aria-label="Brand green"
      colorSpace="oklch"
      gamut="display-p3"
      format="oklch"
      defaultValue="oklch(70% 0.15 150)"
    >
      <ColorPicker.Area className="color-picker-area">
        <ColorPicker.AreaThumb className="color-picker-thumb" />
      </ColorPicker.Area>
      <ColorPicker.ChannelSlider channel="hue" className="color-picker-slider">
        <ColorPicker.ChannelSliderThumb className="color-picker-thumb" />
      </ColorPicker.ChannelSlider>
      <dl className="color-picker-values">
        <dt>OKLCH</dt>
        <dd>
          <ColorPicker.Value className="color-picker-value" />
        </dd>
        <dt>Display P3</dt>
        <dd>
          <ColorPicker.Value className="color-picker-value" format="display-p3" />
        </dd>
      </dl>
    </ColorPicker.Root>
  )
}
