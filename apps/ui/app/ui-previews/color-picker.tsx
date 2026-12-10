import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelSlider,
  ColorPickerChannelSliderThumb,
  ColorPickerInput,
  ColorPickerSwatch,
} from '@hamur/ui/react/color-picker'

// shadcn has no Color Picker; the content follows the headless Color Picker's demo.
export default function ColorPickerDemo() {
  return (
    <ColorPicker aria-label="Background" defaultValue="#3366ff" className="w-64">
      <ColorPickerArea>
        <ColorPickerAreaThumb />
      </ColorPickerArea>
      <ColorPickerChannelSlider channel="hue">
        <ColorPickerChannelSliderThumb />
      </ColorPickerChannelSlider>
      <ColorPickerChannelSlider channel="alpha">
        <ColorPickerChannelSliderThumb />
      </ColorPickerChannelSlider>
      <div className="flex items-center gap-2">
        <ColorPickerSwatch />
        <ColorPickerInput />
      </div>
    </ColorPicker>
  )
}
