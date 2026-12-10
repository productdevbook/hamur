import { ColorPicker } from '@hamur/ui-solid/color-picker'

export default function ColorPickerOklchExample() {
  return (
    <ColorPicker.Root
      class="color-picker"
      aria-label="Brand green"
      colorSpace="oklch"
      gamut="display-p3"
      format="oklch"
      defaultValue="oklch(70% 0.15 150)"
    >
      <ColorPicker.Area class="color-picker-area">
        <ColorPicker.AreaThumb class="color-picker-thumb" />
      </ColorPicker.Area>
      <ColorPicker.ChannelSlider channel="hue" class="color-picker-slider">
        <ColorPicker.ChannelSliderThumb class="color-picker-thumb" />
      </ColorPicker.ChannelSlider>
      <dl class="color-picker-values">
        <dt>OKLCH</dt>
        <dd>
          <ColorPicker.Value class="color-picker-value" />
        </dd>
        <dt>Display P3</dt>
        <dd>
          <ColorPicker.Value class="color-picker-value" format="display-p3" />
        </dd>
      </dl>
    </ColorPicker.Root>
  )
}
