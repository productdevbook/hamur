import { ColorPicker } from '@hamur/ui-react/color-picker'

export default function ColorPickerWheelExample() {
  return (
    <ColorPicker.Root className="color-picker" aria-label="Highlight" defaultValue="#6699cc">
      <ColorPicker.Wheel className="color-picker-wheel">
        <ColorPicker.WheelThumb className="color-picker-thumb color-picker-wheel-thumb" />
      </ColorPicker.Wheel>
      <div className="color-picker-row">
        <ColorPicker.Swatch className="color-swatch" />
        <ColorPicker.Value className="color-picker-value" />
      </div>
    </ColorPicker.Root>
  )
}
