import { ColorPicker } from '@hamur/ui-solid/color-picker'

export default function ColorPickerWheelExample() {
  return (
    <ColorPicker.Root class="color-picker" aria-label="Highlight" defaultValue="#6699cc">
      <ColorPicker.Wheel class="color-picker-wheel">
        <ColorPicker.WheelThumb class="color-picker-thumb color-picker-wheel-thumb" />
      </ColorPicker.Wheel>
      <div class="color-picker-row">
        <ColorPicker.Swatch class="color-swatch" />
        <ColorPicker.Value class="color-picker-value" />
      </div>
    </ColorPicker.Root>
  )
}
